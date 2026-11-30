"""Adaptación del lector y fragmentador RAG a los puertos de aplicación."""

from sentence_transformers import SentenceTransformer

from app.application.rag import Fragmento, MODELO
from rag.rag.chunking import chunk_text
from rag.rag.loaders import load_pdf_bytes


class ProcesadorRAG:
    def __init__(self, modelo: SentenceTransformer | None = None) -> None:
        self._modelo = modelo

    def _codificar(self, textos: list[str]) -> list[tuple[float, ...]]:
        if self._modelo is None:
            self._modelo = SentenceTransformer(MODELO)
        return [tuple(float(v) for v in vector) for vector in
                self._modelo.encode(textos, normalize_embeddings=True)]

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
        vectores = self._codificar([texto for _, _, texto in partes])
        if len(vectores) != len(partes):
            raise ValueError("La cantidad de embeddings no coincide con los fragmentos")
        return [Fragmento(pagina, posicion, texto, vector)
                for (pagina, posicion, texto), vector in zip(partes, vectores, strict=True)]

    def vectorizar_consulta(self, consulta: str) -> tuple[float, ...]:
        return self._codificar([consulta])[0]
