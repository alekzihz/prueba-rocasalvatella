"""Adaptador opcional de embeddings con carga diferida del modelo local."""


class EmbeddingsLocales:
    def __init__(self, nombre_modelo: str) -> None:
        if not nombre_modelo.strip():
            raise ValueError("El modelo de embeddings no puede estar vacío")
        self._nombre_modelo = nombre_modelo
        self._modelo = None

    def generar(self, textos: list[str]) -> list[tuple[float, ...]]:
        if not textos:
            return []
        if self._modelo is None:
            from sentence_transformers import SentenceTransformer
            self._modelo = SentenceTransformer(self._nombre_modelo)
        return [tuple(float(valor) for valor in vector)
                for vector in self._modelo.encode(textos, normalize_embeddings=True)]
