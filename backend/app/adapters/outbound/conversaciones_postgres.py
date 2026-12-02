"""Persistencia de intercambios del asistente, siempre filtrados por actor."""

from dataclasses import asdict
import json

from sqlalchemy import bindparam, text

from app.application.asistente import ConversacionAsistente, Evidencia


class ConversacionesPostgres:
    def __init__(self, sesiones) -> None:
        self._sesiones = sesiones

    def guardar(self, empleado_id: str, email: str, pregunta: str, respuesta: str,
                citas: list[Evidencia]) -> int:
        if not empleado_id or not email or not pregunta.strip() or not respuesta.strip():
            raise ValueError("El intercambio y el actor deben estar completos")
        with self._sesiones.begin() as sesion:
            resultado = sesion.execute(text("""
                INSERT INTO conversaciones (empleado_id, email, pregunta, respuesta, citas)
                VALUES (:empleado_id, :email, :pregunta, :respuesta, CAST(:citas AS jsonb)) RETURNING id
            """), {"empleado_id": empleado_id, "email": email, "pregunta": pregunta,
                   "respuesta": respuesta, "citas": json.dumps([asdict(cita) for cita in citas])})
            return int(resultado.scalar_one())

    def listar(self, empleado_id: str, limite: int = 20) -> list[ConversacionAsistente]:
        if not empleado_id or not 1 <= limite <= 50:
            raise ValueError("Actor o límite de historial no válido")
        with self._sesiones() as sesion:
            filas = sesion.execute(text("""
                SELECT id, pregunta, respuesta, citas, creado_en
                FROM conversaciones
                WHERE empleado_id = :empleado_id
                ORDER BY creado_en DESC, id DESC
                LIMIT :limite
            """), {"empleado_id": empleado_id, "limite": limite}).mappings().all()
            identificadores = sorted({
                cita["documento_id"]
                for fila in filas
                for cita in (fila["citas"] or [])
                if isinstance(cita, dict) and isinstance(cita.get("documento_id"), int)
            })
            nombres = {}
            if identificadores:
                consulta_nombres = text("""
                    SELECT id, nombre FROM documentos WHERE id IN :identificadores
                """).bindparams(bindparam("identificadores", expanding=True))
                nombres = {int(fila["id"]): str(fila["nombre"])
                           for fila in sesion.execute(consulta_nombres,
                                                      {"identificadores": identificadores}).mappings().all()}
            return [_conversacion(fila, nombres) for fila in filas]

    def actualizar_respuesta(self, empleado_id: str, conversacion_id: int, respuesta: str) -> None:
        if not empleado_id or conversacion_id < 1 or not respuesta.strip():
            raise ValueError("La respuesta y el actor deben estar completos")
        with self._sesiones.begin() as sesion:
            sesion.execute(text("""
                UPDATE conversaciones
                SET respuesta = :respuesta
                WHERE id = :conversacion_id AND empleado_id = :empleado_id
            """), {"respuesta": respuesta, "conversacion_id": conversacion_id,
                   "empleado_id": empleado_id})


def _conversacion(fila, nombres_documentos: dict[int, str] | None = None) -> ConversacionAsistente:
    citas = fila["citas"] or []
    fuentes = [Evidencia(int(cita["documento_id"]), int(cita["pagina"]),
                         str(cita["fragmento"]), str(cita["sha256"]),
                         str(cita.get("nombre_documento") or (nombres_documentos or {}).get(int(cita["documento_id"])))
                         if cita.get("nombre_documento") or int(cita["documento_id"]) in (nombres_documentos or {}) else None)
               for cita in citas]
    return ConversacionAsistente(
        conversacion_id=int(fila["id"]),
        pregunta=str(fila["pregunta"]),
        respuesta=str(fila["respuesta"]),
        fuentes=fuentes,
        creado_en=fila["creado_en"],
    )
