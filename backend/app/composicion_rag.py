"""Composición explícita de la ingesta y recuperación RAG."""

import os
from pathlib import Path

from app.adapters.outbound.archivos_rag import AlmacenLocalRAG
from app.adapters.outbound.postgres_rag import PostgresRAG
from app.adapters.outbound.procesador_rag import ProcesadorRAG
from app.application.rag import AutorizadorIngesta, ServicioRAG
from app.security.database import SessionLocal


def crear_servicio_rag(autorizador: AutorizadorIngesta) -> ServicioRAG:
    """Exige una política de autorización, sin permitir ingestas por defecto."""
    base = Path(os.environ.get("RAG_DATA_DIR", Path(__file__).resolve().parents[1] / "data"))
    return ServicioRAG(autorizador, ProcesadorRAG(), AlmacenLocalRAG(base), PostgresRAG(SessionLocal))
