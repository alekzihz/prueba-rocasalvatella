"""Persistencia transaccional y recuperación autorizada con PostgreSQL/pgvector."""

from sqlalchemy import text
from sqlalchemy.orm import Session, sessionmaker

from app.application.rag import Actor, Fragmento, RepositorioRAG, Resultado, proyectar_texto_contrato, validar_vector


def _vector_sql(vector: tuple[float, ...], dimension: int) -> str:
    validar_vector(vector, dimension)
    return "[" + ",".join(str(float(valor)) for valor in vector) + "]"


class PostgresRAG(RepositorioRAG):
    def __init__(self, sesiones: sessionmaker[Session], *, modelo: str,
                 version_pipeline: str, dimension: int) -> None:
        if not modelo.strip() or not version_pipeline.strip() or dimension != 384:
            raise ValueError("Configuración incompatible con el esquema vectorial")
        self._sesiones = sesiones
        self._modelo = modelo
        self._version = version_pipeline
        self._dimension = dimension

    def guardar(self, *, actor: Actor, tipo: str, nombre: str, huella: str,
                ruta: str, fragmentos: list[Fragmento]) -> int:
        with self._sesiones.begin() as sesion:
            sesion.execute(text("""
                INSERT INTO documentos (tipo, nombre, sha256, ruta, empleado_id, estado, clasificacion)
                VALUES (:tipo, :nombre, :huella, :ruta, :empleado_id, 'indexado', 'publico')
                ON CONFLICT (sha256) DO NOTHING
            """), {"tipo": tipo, "nombre": nombre, "huella": huella,
                   "ruta": ruta, "empleado_id": actor.empleado_id})
            doc = sesion.execute(text("""
                SELECT id, tipo, ruta FROM documentos WHERE sha256 = :huella FOR UPDATE
            """), {"huella": huella}).mappings().one()
            if doc["tipo"] != tipo or doc["ruta"] != ruta:
                raise ValueError("El documento ya existe con otra clasificación o ruta")
            sesion.execute(text("DELETE FROM fragmentos_rag WHERE documento_id = :id"), {"id": doc["id"]})
            for fragmento in fragmentos:
                sesion.execute(text("""
                    INSERT INTO fragmentos_rag
                        (documento_id, pagina, posicion, texto, embedding, modelo_embedding, version_pipeline)
                    VALUES (:documento_id, :pagina, :posicion, :texto, CAST(:embedding AS vector), :modelo, :version)
                """), {"documento_id": doc["id"], "pagina": fragmento.pagina,
                       "posicion": fragmento.posicion, "texto": fragmento.texto,
                       "embedding": _vector_sql(fragmento.vector, self._dimension),
                       "modelo": self._modelo, "version": self._version})
            sesion.execute(text("UPDATE documentos SET estado = 'indexado' WHERE id = :id"),
                           {"id": doc["id"]})
            sesion.execute(text("UPDATE documentos SET clasificacion = 'publico' WHERE id = :id"),
                           {"id": doc["id"]})
            return int(doc["id"])

    def buscar(self, *, vector: tuple[float, ...], rol: str, limite: int) -> list[Resultado]:
        if rol not in {"solicitante", "comprador", "legal", "responsable"}:
            raise PermissionError("Rol no autorizado")
        if not 1 <= limite <= 50:
            raise ValueError("Límite no válido")
        with self._sesiones() as sesion:
            filas = sesion.execute(text("""
                SELECT d.id, d.nombre, d.tipo, d.sha256, f.pagina, f.texto,
                       f.embedding <=> CAST(:vector AS vector) AS distancia
                FROM fragmentos_rag f
                JOIN documentos d ON d.id = f.documento_id
                WHERE d.estado = 'indexado'
                  AND f.modelo_embedding = :modelo AND f.version_pipeline = :version
                  AND d.clasificacion = 'publico'
                ORDER BY f.embedding <=> CAST(:vector AS vector)
                LIMIT :limite_busqueda
            """), {"vector": _vector_sql(vector, self._dimension), "modelo": self._modelo,
                   "version": self._version, "limite_busqueda": min(limite * 4, 200)}).mappings().all()
            resultados: list[Resultado] = []
            for fila in filas:
                texto = str(fila["texto"])
                if str(fila["tipo"]) == "contrato":
                    texto = proyectar_texto_contrato(texto, rol)
                if texto.strip():
                    resultados.append(Resultado(int(fila["id"]), fila["nombre"], fila["sha256"],
                                                int(fila["pagina"]), texto, float(fila["distancia"]),
                                                str(fila["tipo"])))
                if len(resultados) >= limite:
                    break
            return resultados
