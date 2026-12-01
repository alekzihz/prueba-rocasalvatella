"""Composición explícita de la ingesta y recuperación RAG."""

import os
from pathlib import Path

from app.adapters.outbound.archivos_rag import AlmacenLocalRAG
from app.adapters.outbound.embeddings_rag import EmbeddingsLocales
from app.adapters.outbound.postgres_rag import PostgresRAG
from app.adapters.outbound.procesador_rag import ProcesadorRAG
from app.application.rag import AutorizadorIngesta, ServicioRAG
from app.security.database import SessionLocal


def crear_servicio_rag(autorizador: AutorizadorIngesta) -> ServicioRAG:
    """Exige una política de autorización, sin permitir ingestas por defecto."""
    base = Path(os.environ.get("RAG_DATA_DIR", Path(__file__).resolve().parents[1] / "data"))
    modelo = os.environ.get("RAG_EMBEDDING_MODELO", "paraphrase-multilingual-MiniLM-L12-v2")
    dimension = int(os.environ.get("RAG_EMBEDDING_DIMENSION", "384"))
    version = os.environ.get("RAG_VERSION_PIPELINE", "caracteres-800-100-v1")
    if not version.strip():
        raise ValueError("La versión del pipeline no puede estar vacía")
    # La migración actual declara vector(384); cambiarla requiere una migración y reindexación.
    if dimension != 384:
        raise ValueError("La dimensión configurada no coincide con el esquema pgvector")
    procesador = ProcesadorRAG(EmbeddingsLocales(modelo))
    repo = PostgresRAG(SessionLocal, modelo=modelo, version_pipeline=version, dimension=dimension)
    return ServicioRAG(autorizador, procesador, AlmacenLocalRAG(base), repo, dimension=dimension)
