"""Persistencia transaccional y recuperación autorizada con PostgreSQL/pgvector."""

from sqlalchemy import text
from sqlalchemy.orm import Session, sessionmaker

from app.application.rag import (
    Actor, Fragmento, MODELO, RepositorioRAG, Resultado, VERSION_PIPELINE, validar_vector,
)


def _vector_sql(vector: tuple[float, ...]) -> str:
    validar_vector(vector)
    return "[" + ",".join(str(float(valor)) for valor in vector) + "]"


class PostgresRAG(RepositorioRAG):
    def __init__(self, sesiones: sessionmaker[Session]) -> None:
        self._sesiones = sesiones

    def guardar(self, *, actor: Actor, tipo: str, nombre: str, huella: str,
                ruta: str, fragmentos: list[Fragmento]) -> int:
        with self._sesiones.begin() as sesion:
            sesion.execute(text("""
                INSERT INTO documentos (tipo, nombre, sha256, ruta, empleado_id, estado)
                VALUES (:tipo, :nombre, :huella, :ruta, :empleado_id, 'indexado')
                ON CONFLICT (sha256) DO NOTHING
            """), {"tipo": tipo, "nombre": nombre, "huella": huella,
                   "ruta": ruta, "empleado_id": actor.empleado_id})
            doc = sesion.execute(text("""
                SELECT id, tipo, ruta FROM documentos WHERE sha256 = :huella FOR UPDATE
            """), {"huella": huella}).mappings().one()
            if doc["tipo"] != tipo or doc["ruta"] != ruta:
                raise ValueError("El documento ya existe con otra clasificación o ruta")
            indice_id = sesion.execute(text("""
                INSERT INTO indices_rag (documento_id, modelo, version_pipeline)
                VALUES (:documento_id, :modelo, :version)
                ON CONFLICT (documento_id, modelo, version_pipeline)
                DO UPDATE SET modelo = EXCLUDED.modelo RETURNING id
            """), {"documento_id": doc["id"], "modelo": MODELO,
                   "version": VERSION_PIPELINE}).scalar_one()
            sesion.execute(text("DELETE FROM fragmentos_rag WHERE indice_id = :id"), {"id": indice_id})
            for fragmento in fragmentos:
                sesion.execute(text("""
                    INSERT INTO fragmentos_rag (indice_id, pagina, posicion, texto, embedding)
                    VALUES (:indice_id, :pagina, :posicion, :texto, CAST(:embedding AS vector))
                """), {"indice_id": indice_id, "pagina": fragmento.pagina,
                       "posicion": fragmento.posicion, "texto": fragmento.texto,
                       "embedding": _vector_sql(fragmento.vector)})
            sesion.execute(text("UPDATE documentos SET estado = 'indexado' WHERE id = :id"),
                           {"id": doc["id"]})
            return int(doc["id"])

    def buscar(self, *, vector: tuple[float, ...], rol: str, limite: int) -> list[Resultado]:
        if rol not in {"solicitante", "comprador", "legal"}:
            raise PermissionError("Rol no autorizado")
        if not 1 <= limite <= 50:
            raise ValueError("Límite no válido")
        with self._sesiones() as sesion:
            filas = sesion.execute(text("""
                SELECT d.id, d.nombre, d.sha256, f.pagina, f.texto,
                       f.embedding <=> CAST(:vector AS vector) AS distancia
                FROM fragmentos_rag f
                JOIN indices_rag i ON i.id = f.indice_id
                JOIN documentos d ON d.id = i.documento_id
                WHERE d.estado = 'indexado'
                  AND i.modelo = :modelo AND i.version_pipeline = :version
                  AND (d.tipo = 'politica' OR (d.tipo = 'contrato' AND :acceso_contratos))
                ORDER BY f.embedding <=> CAST(:vector AS vector)
                LIMIT :limite
            """), {"vector": _vector_sql(vector), "modelo": MODELO,
                   "version": VERSION_PIPELINE, "acceso_contratos": rol in {"comprador", "legal"},
                   "limite": limite}).mappings().all()
            return [Resultado(int(fila["id"]), fila["nombre"], fila["sha256"], int(fila["pagina"]),
                              fila["texto"], float(fila["distancia"])) for fila in filas]
