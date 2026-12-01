"""Composición del caso de uso de métricas LLM."""

from app.adapters.outbound.uso_llm_postgres import UsoLLMPostgres
from app.application.uso_llm import ServicioUsoLLM
from app.security.database import SessionLocal


def crear_servicio_uso_llm() -> ServicioUsoLLM:
    return ServicioUsoLLM(UsoLLMPostgres(SessionLocal))
