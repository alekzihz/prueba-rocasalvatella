"""Casos frontera de la política de compras v3, secciones 2 y 3."""

import unittest
from decimal import Decimal

from app.domain.politica_compras import calcular_aprobaciones


class TestPoliticaCompras(unittest.TestCase):
    def test_umbrales_y_homologacion(self) -> None:
        casos = [
            ("10000", True, (False, False)),
            ("10000.01", True, (True, False)),
            ("50000", True, (True, False)),
            ("50000.01", True, (True, True)),
            ("1", False, (True, False)),
            ("50000.01", False, (True, True)),
        ]
        for importe, homologado, esperado in casos:
            with self.subTest(importe=importe, homologado=homologado):
                resultado = calcular_aprobaciones(Decimal(importe), homologado)
                self.assertEqual((resultado.comprador, resultado.legal), esperado)

    def test_rechaza_importes_invalidos(self) -> None:
        for importe in (Decimal("0"), Decimal("-1"), Decimal("NaN"), Decimal("Infinity")):
            with self.subTest(importe=importe), self.assertRaises(ValueError):
                calcular_aprobaciones(importe, True)

    def test_no_acepta_homologacion_ambigua(self) -> None:
        with self.assertRaises(TypeError):
            calcular_aprobaciones(Decimal("1"), "false")  # type: ignore[arg-type]
