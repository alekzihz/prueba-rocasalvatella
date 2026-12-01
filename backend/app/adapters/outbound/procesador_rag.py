"""Adaptación del lector y fragmentador RAG a los puertos de aplicación."""

from app.application.rag import Fragmento, GeneradorEmbeddings
from rag.rag.chunking import chunk_text
from app.adapters.outbound.validar_pdf import extraer_pdf_aislado as load_pdf_bytes


class ProcesadorRAG:
    def __init__(self, embeddings: GeneradorEmbeddings) -> None:
        self._embeddings = embeddings

    def procesar(self, contenido: bytes) -> list[Fragmento]:
        partes: list[tuple[int, int, str]] = []
        posicion = 0
        for pagina in load_pdf_bytes(contenido):
            if pagina.page is None:
                raise ValueError("La página del PDF no tiene número")
            for texto in chunk_text(pagina.text, 800, 100):
                partes.append((pagina.page, posicion, texto))
                posicion += 1
        if not partes:
            return []
        vectores = self._embeddings.generar([texto for _, _, texto in partes])
        if len(vectores) != len(partes):
            raise ValueError("La cantidad de embeddings no coincide con los fragmentos")
        return [Fragmento(pagina, posicion, texto, vector)
                for (pagina, posicion, texto), vector in zip(partes, vectores, strict=True)]

    def vectorizar_consulta(self, consulta: str) -> tuple[float, ...]:
        vectores = self._embeddings.generar([consulta])
        if len(vectores) != 1:
            raise ValueError("El modelo no devolvió un vector para la consulta")
        return vectores[0]
