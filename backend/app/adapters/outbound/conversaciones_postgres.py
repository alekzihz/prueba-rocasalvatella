"""Persistencia de intercambios del asistente, siempre filtrados por actor."""

from dataclasses import asdict
import json

from sqlalchemy import text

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
            return [_conversacion(fila) for fila in filas]


def _conversacion(fila) -> ConversacionAsistente:
    citas = fila["citas"] or []
    fuentes = [Evidencia(int(cita["documento_id"]), int(cita["pagina"]),
                         str(cita["fragmento"]), str(cita["sha256"]))
               for cita in citas]
    return ConversacionAsistente(
        conversacion_id=int(fila["id"]),
        pregunta=str(fila["pregunta"]),
        respuesta=str(fila["respuesta"]),
        fuentes=fuentes,
        creado_en=fila["creado_en"],
    )
