"""La extracción no da por válidos datos sin evidencia documental comprobable."""

import unittest
from decimal import Decimal

from app.application.asistente import ContratoExtraido, Evidencia, ServicioExtraccion


class ExtractorFalso:
    def extraer(self, paginas):
        documento = paginas[0]
        return ContratoExtraido(
            proveedor="Proveedor A", cif="inventado", objeto=None,
            importe_anual_sin_iva=Decimal("50000"), fecha_inicio=None, fecha_fin=None,
            renovacion_automatica=False, penalizaciones=None,
            referencias={
                "proveedor": Evidencia(documento.documento_id, 1, "Proveedor A", documento.sha256),
                "importe_anual_sin_iva": Evidencia(documento.documento_id, 2, "50.000", documento.sha256),
                "renovacion_automatica": Evidencia(documento.documento_id, 1, "sin renovación", documento.sha256),
            })


class RepositorioFalso:
    def guardar(self, documento_id, contrato):
        self.valor = (documento_id, contrato)


class TestExtraccion(unittest.TestCase):
    def test_sin_fuente_o_pagina_correcta_no_se_inventa_campo(self):
        repo = RepositorioFalso()
        pagina = Evidencia(7, 1, "Proveedor A, sin renovación, importe 50.000.", "a" * 64)
        resultado = ServicioExtraccion(ExtractorFalso(), repo).extraer([pagina])
        self.assertEqual(resultado.proveedor, "Proveedor A")
        self.assertIs(resultado.renovacion_automatica, False)
        self.assertIsNone(resultado.cif)
        self.assertIsNone(resultado.importe_anual_sin_iva)
        self.assertEqual(set(resultado.referencias), {"proveedor", "renovacion_automatica"})
        self.assertEqual(repo.valor, (7, resultado))
