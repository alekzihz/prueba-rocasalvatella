"""Repositorio de documentos cargados en PostgreSQL."""

from sqlalchemy import text

from app.application.documentos import ActorDocumento, DocumentoAlmacenado, DocumentoDuplicadoError


def _documento(fila) -> DocumentoAlmacenado:
    return DocumentoAlmacenado(fila["id"], fila["tipo"], fila["nombre"], fila["sha256"], fila["ruta"], fila.get("estado", "pendiente"))


_ESTADO_DOCUMENTO = """
CASE
  WHEN d.estado = 'indexado' THEN 'indexado'
  ELSE 'pendiente'
END AS estado
"""


class DocumentosPostgres:
    def __init__(self, sesiones) -> None:
        self._sesiones = sesiones

    def guardar(self, actor: ActorDocumento, tipo: str, nombre: str, huella: str, ruta: str) -> DocumentoAlmacenado:
        with self._sesiones.begin() as sesion:
            resultado = sesion.execute(text("""
                INSERT INTO documentos (tipo, nombre, sha256, ruta, empleado_id, estado, clasificacion)
                VALUES (:tipo, :nombre, :huella, :ruta, :empleado_id, 'cargado', 'reservado')
                ON CONFLICT (sha256) DO NOTHING
            """), {"tipo": tipo, "nombre": nombre, "huella": huella,
                   "ruta": ruta, "empleado_id": actor.empleado_id})
            if resultado.rowcount == 0:
                raise DocumentoDuplicadoError(
                    "El documento ya existe; el contenido de cada documento debe ser único"
                )
            fila = sesion.execute(text("""
                SELECT d.id, d.tipo, d.nombre, d.sha256, d.ruta, {estado}
                FROM documentos d WHERE d.sha256 = :huella FOR UPDATE
            """.format(estado=_ESTADO_DOCUMENTO)), {"huella": huella}).mappings().one()
            return _documento(fila)

    def obtener_por_huella(self, huella: str) -> DocumentoAlmacenado | None:
        with self._sesiones() as sesion:
            fila = sesion.execute(text("""
                SELECT d.id, d.tipo, d.nombre, d.sha256, d.ruta, {estado}
                FROM documentos d WHERE d.sha256 = :huella
            """.format(estado=_ESTADO_DOCUMENTO)), {"huella": huella}).mappings().one_or_none()
            return _documento(fila) if fila is not None else None

    def obtener(self, documento_id: int) -> DocumentoAlmacenado | None:
        with self._sesiones() as sesion:
            fila = sesion.execute(text("""
                SELECT d.id, d.tipo, d.nombre, d.sha256, d.ruta, {estado}
                FROM documentos d WHERE d.id = :id
            """.format(estado=_ESTADO_DOCUMENTO)), {"id": documento_id}).mappings().one_or_none()
            return _documento(fila) if fila is not None else None

    def listar(self) -> list[DocumentoAlmacenado]:
        with self._sesiones() as sesion:
            filas = sesion.execute(text("""
                SELECT d.id, d.tipo, d.nombre, d.sha256, d.ruta, {estado}
                FROM documentos d
                ORDER BY d.creado_at DESC, d.id DESC
            """.format(estado=_ESTADO_DOCUMENTO))).mappings().all()
            return [_documento(fila) for fila in filas]

    def eliminar(self, documento_id: int) -> bool:
        with self._sesiones.begin() as sesion:
            resultado = sesion.execute(text("DELETE FROM documentos WHERE id = :id"), {"id": documento_id})
            return bool(resultado.rowcount)
