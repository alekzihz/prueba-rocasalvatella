"""Dependencias de carga y almacenamiento documental."""

import os
from pathlib import Path

from app.adapters.outbound.archivos_rag import AlmacenLocalRAG
from app.adapters.outbound.autorizacion_documentos import ResponsableCompras
from app.adapters.outbound.contratos_postgres import ContratosPostgres
from app.adapters.outbound.documentos_postgres import DocumentosPostgres
from app.adapters.outbound.validar_pdf import ValidarPDF, extraer_pdf_aislado
from app.application.asistente import ServicioExtraccion
from app.application.documentos import PaginaDocumento, ServicioDocumentos
from app.adapters.outbound.extractor_contratos_reglas import ExtractorContratosReglas
from app.security.database import SessionLocal


class _LectorPaginasPDF:
    def leer(self, contenido: bytes) -> list[PaginaDocumento]:
        paginas = extraer_pdf_aislado(contenido)
        return [PaginaDocumento(pagina=pagina.page or indice, texto=pagina.text)
                for indice, pagina in enumerate(paginas, start=1)]


def crear_servicio_documentos() -> ServicioDocumentos:
    base = Path(os.environ.get("RAG_DATA_DIR", Path(__file__).resolve().parents[1] / "data"))
    almacenamiento = AlmacenLocalRAG(base)
    almacenamiento.preparar()
    extracciones = ContratosPostgres(SessionLocal)
    extractor = None
    extractor = ServicioExtraccion(ExtractorContratosReglas(), extracciones)
    return ServicioDocumentos(ResponsableCompras(), ValidarPDF(), almacenamiento,
                              DocumentosPostgres(SessionLocal), extractor, _LectorPaginasPDF(),
                              extracciones)
