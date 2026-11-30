"""Pruebas del adaptador documental sin descargar modelos."""

import unittest
from unittest.mock import patch

from app.adapters.outbound.procesador_rag import ProcesadorRAG
from rag.rag.loaders import PageText


class ModeloFalso:
    def encode(self, textos: list[str], *, normalize_embeddings: bool) -> list[list[float]]:
        if not normalize_embeddings:
            raise AssertionError("Los vectores deben estar normalizados")
        return [[1.0] + [0.0] * 383 for _ in textos]


class TestProcesadorRAG(unittest.TestCase):
    def test_fragmentos_conservan_pagina_y_orden(self) -> None:
        paginas = [PageText("Primera página", 1), PageText("Segunda página", 3)]
        with patch("app.adapters.outbound.procesador_rag.load_pdf_bytes", return_value=paginas):
            fragmentos = ProcesadorRAG(ModeloFalso()).procesar(b"PDF")
        self.assertEqual([(f.pagina, f.posicion, f.texto) for f in fragmentos],
                         [(1, 0, "Primera página"), (3, 1, "Segunda página")])
        self.assertTrue(all(len(f.vector) == 384 for f in fragmentos))


if __name__ == "__main__":
    unittest.main()
