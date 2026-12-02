"""Persistencia transaccional y recuperación autorizada con PostgreSQL/pgvector."""

from sqlalchemy import text
from sqlalchemy.orm import Session, sessionmaker
import re

from app.application.rag import Actor, Fragmento, RepositorioRAG, Resultado, proyectar_texto_contrato, validar_vector


def _vector_sql(vector: tuple[float, ...], dimension: int) -> str:
    validar_vector(vector, dimension)
    return "[" + ",".join(str(float(valor)) for valor in vector) + "]"


def _identificadores(consulta: str) -> list[str]:
    patron = r"(?<!\w)(?:CC[-\s]?(?:OPS|FLOTA|IT|GEN)|[A-Z][-\s]?\d{2,8})(?!\w)"
    return list(dict.fromkeys(re.sub(r"[-\s]", "", m.group()).upper()
                              for m in re.finditer(patron, consulta, re.IGNORECASE)))[:8]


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
                VALUES (:tipo, :nombre, :huella, :ruta, :empleado_id, 'indexado', 'reservado')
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
            return int(doc["id"])

    def buscar(self, *, vector: tuple[float, ...], rol: str, limite: int, consulta: str = "") -> list[Resultado]:
        if rol not in {"solicitante", "comprador", "legal", "responsable"}:
            raise PermissionError("Rol no autorizado")
        if not 1 <= limite <= 50:
            raise ValueError("Límite no válido")
        with self._sesiones() as sesion:
            parametros = {"vector": _vector_sql(vector, self._dimension), "modelo": self._modelo,
                          "version": self._version, "limite_busqueda": min(limite * 4, 200),
                          "es_solicitante": rol == "solicitante"}
            filas = sesion.execute(text("""
                SELECT d.id, d.nombre, d.tipo, d.sha256, f.pagina, f.texto,
                       f.embedding <=> CAST(:vector AS vector) AS distancia
                FROM fragmentos_rag f
                JOIN documentos d ON d.id = f.documento_id
                WHERE d.estado = 'indexado'
                  AND f.modelo_embedding = :modelo AND f.version_pipeline = :version
                  AND (NOT :es_solicitante OR d.tipo = 'contrato')
                ORDER BY f.embedding <=> CAST(:vector AS vector)
                LIMIT :limite_busqueda
            """), parametros).mappings().all()
            codigos = _identificadores(consulta)
            if codigos:
                # El filtro textual amplía candidatos; la coincidencia definitiva se
                # comprueba sobre la proyección autorizada antes de priorizarla.
                condiciones = " OR ".join(
                    f"upper(regexp_replace(f.texto, '[[:space:]-]', '', 'g')) LIKE :codigo_{i}"
                    for i in range(len(codigos))
                )
                parametros.update({f"codigo_{i}": f"%{codigo}%" for i, codigo in enumerate(codigos)})
                adicionales = sesion.execute(text(f"""
                    SELECT d.id, d.nombre, d.tipo, d.sha256, f.pagina, f.texto,
                           f.embedding <=> CAST(:vector AS vector) AS distancia
                    FROM fragmentos_rag f JOIN documentos d ON d.id = f.documento_id
                    WHERE d.estado = 'indexado' AND (NOT :es_solicitante OR d.tipo = 'contrato')
                      AND f.modelo_embedding = :modelo AND f.version_pipeline = :version
                      AND ({condiciones})
                    ORDER BY f.embedding <=> CAST(:vector AS vector)
                    LIMIT :limite_busqueda
                """), parametros).mappings().all()
                filas = list(filas) + list(adicionales)
            resultados: list[Resultado] = []
            vistos: set[tuple[int, int, str]] = set()
            for fila in filas:
                texto = str(fila["texto"])
                if rol == "solicitante":
                    texto = proyectar_texto_contrato(texto, rol)
                if texto.strip():
                    clave = (int(fila["id"]), int(fila["pagina"]), texto)
                    if clave not in vistos:
                        vistos.add(clave)
                        resultados.append(Resultado(int(fila["id"]), fila["nombre"], fila["sha256"],
                                                    int(fila["pagina"]), texto, float(fila["distancia"]),
                                                    str(fila["tipo"])))
            resultados.sort(key=lambda r: (
                -sum(c in re.sub(r"[-\s]", "", r.texto).upper() for c in codigos), r.distancia
            ))
            return resultados[:limite]
