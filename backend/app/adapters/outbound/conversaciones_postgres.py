"""Persistencia de intercambios del asistente, sin exponer consulta pública."""

from dataclasses import asdict
import json

from sqlalchemy import text

from app.application.asistente import Evidencia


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
