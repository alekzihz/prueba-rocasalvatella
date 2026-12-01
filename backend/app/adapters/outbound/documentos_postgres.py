"""Repositorio de documentos cargados en PostgreSQL."""

from sqlalchemy import text

from app.application.documentos import ActorDocumento, DocumentoAlmacenado


def _documento(fila) -> DocumentoAlmacenado:
    return DocumentoAlmacenado(fila["id"], fila["tipo"], fila["nombre"], fila["sha256"], fila["ruta"])


class DocumentosPostgres:
    def __init__(self, sesiones) -> None:
        self._sesiones = sesiones

    def guardar(self, actor: ActorDocumento, tipo: str, nombre: str, huella: str, ruta: str) -> DocumentoAlmacenado:
        with self._sesiones.begin() as sesion:
            sesion.execute(text("""
                INSERT INTO documentos (tipo, nombre, sha256, ruta, empleado_id, estado, clasificacion)
                VALUES (:tipo, :nombre, :huella, :ruta, :empleado_id, 'cargado', 'reservado')
                ON CONFLICT (sha256) DO NOTHING
            """), {"tipo": tipo, "nombre": nombre, "huella": huella,
                   "ruta": ruta, "empleado_id": actor.empleado_id})
            fila = sesion.execute(text("""
                SELECT id, tipo, nombre, sha256, ruta FROM documentos WHERE sha256 = :huella FOR UPDATE
            """), {"huella": huella}).mappings().one()
            if fila["tipo"] != tipo or fila["ruta"] != ruta:
                raise ValueError("El documento ya existe con otra clasificación o ruta")
            return _documento(fila)

    def obtener(self, documento_id: int) -> DocumentoAlmacenado | None:
        with self._sesiones() as sesion:
            fila = sesion.execute(text("""
                SELECT id, tipo, nombre, sha256, ruta FROM documentos WHERE id = :id
            """), {"id": documento_id}).mappings().one_or_none()
            return _documento(fila) if fila is not None else None

    def listar(self) -> list[DocumentoAlmacenado]:
        with self._sesiones() as sesion:
            filas = sesion.execute(text("""
                SELECT id, tipo, nombre, sha256, ruta
                FROM documentos
                ORDER BY creado_at DESC, id DESC
            """)).mappings().all()
            return [_documento(fila) for fila in filas]

    def eliminar(self, documento_id: int) -> bool:
        with self._sesiones.begin() as sesion:
            resultado = sesion.execute(text("DELETE FROM documentos WHERE id = :id"), {"id": documento_id})
            return bool(resultado.rowcount)
