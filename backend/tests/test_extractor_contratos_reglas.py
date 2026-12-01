"""Pruebas del extractor local de los contratos del kit."""

from hashlib import sha256
from pathlib import Path
import unittest

from app.adapters.outbound.extractor_contratos_reglas import ExtractorContratosReglas
from app.adapters.outbound.validar_pdf import extraer_pdf_aislado
from app.application.asistente import Evidencia


class TestExtractorContratosReglas(unittest.TestCase):
    def test_extrae_los_campos_de_los_seis_contratos(self):
        esperado = {
            "C-01_Transportes_Ribera.pdf": ("Transportes Ribera del Tajo, S.L.", "B45219876", "180000", True),
            "C-02_Datacentro_Norte.pdf": ("Datacentro Norte Servicios Cloud, S.A.", "A48771023", "42000", False),
            "C-03_Limpiezas_Albor.pdf": ("Limpiezas Albor, S.L.", "B28344510", "28800", True),
            "C-04_Talleres_Soto.pdf": ("Talleres Mecánicos Soto e Hijos, S.L.", "B19087654", "65000", True),
            "C-05_Consultoria_Kavala.pdf": ("Kavala Consultores Asociados, S.L.", "B66120934", None, False),
            "C-06_Atalaya_Brava.pdf": ("Atalaya Brava Vigilancia, S.A.", "A28990311", "96000", True),
        }
        carpeta = Path(__file__).resolve().parents[2] / "contratos"
        extractor = ExtractorContratosReglas()

        for nombre, (proveedor, cif, importe, renovacion) in esperado.items():
            ruta = carpeta / nombre
            contenido = ruta.read_bytes()
            huella = sha256(contenido).hexdigest()
            paginas = [Evidencia(1, pagina.page, pagina.text, huella)
                       for pagina in extraer_pdf_aislado(contenido)]
            resultado = extractor.extraer(paginas)

            self.assertEqual(resultado.proveedor, proveedor, nombre)
            self.assertEqual(resultado.cif, cif, nombre)
            self.assertEqual(str(resultado.importe_anual_sin_iva) if resultado.importe_anual_sin_iva is not None else None,
                             importe, nombre)
            self.assertIs(resultado.renovacion_automatica, renovacion, nombre)
            self.assertEqual(set(resultado.referencias), {
                "proveedor", "cif", "objeto", "fecha_inicio", "fecha_fin",
                "renovacion_automatica", "penalizaciones",
            } | ({"importe_anual_sin_iva"} if importe is not None else set()), nombre)

    def test_no_inventa_campo_si_la_clausula_no_aparece(self):
        texto = "De otra parte, Proveedor, con CIF B12345678. Cláusula 1. Objeto\nServicio."
        paginas = [Evidencia(3, 1, texto, "a" * 64)]

        resultado = ExtractorContratosReglas().extraer(paginas)

        self.assertEqual(resultado.proveedor, "Proveedor")
        self.assertIsNone(resultado.importe_anual_sin_iva)
        self.assertIsNone(resultado.fecha_inicio)
        self.assertNotIn("importe_anual_sin_iva", resultado.referencias)
