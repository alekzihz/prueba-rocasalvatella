"""Dependencias de carga y almacenamiento documental."""

import os
from pathlib import Path

from app.adapters.outbound.archivos_rag import AlmacenLocalRAG
from app.adapters.outbound.autorizacion_documentos import ResponsableCompras
from app.adapters.outbound.documentos_postgres import DocumentosPostgres
from app.adapters.outbound.validar_pdf import ValidarPDF
from app.application.documentos import ServicioDocumentos
from app.security.database import SessionLocal


def crear_servicio_documentos() -> ServicioDocumentos:
    base = Path(os.environ.get("RAG_DATA_DIR", Path(__file__).resolve().parents[1] / "data"))
    almacenamiento = AlmacenLocalRAG(base)
    almacenamiento.preparar()
    return ServicioDocumentos(ResponsableCompras(), ValidarPDF(), almacenamiento,
                              DocumentosPostgres(SessionLocal))
