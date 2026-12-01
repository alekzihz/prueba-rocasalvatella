"""Pruebas de las reglas de ingesta sin servicios ni modelos externos."""

from hashlib import sha256
from pathlib import Path
from stat import S_IMODE
from tempfile import TemporaryDirectory
import unittest

from app.adapters.outbound.archivos_rag import AlmacenLocalRAG
from app.application.rag import Actor, Fragmento, Resultado, ServicioRAG


class Permisos:
    def __init__(self, permitir: bool = True) -> None:
        self.permitir = permitir

    def autorizar(self, actor: Actor, tipo: str) -> None:
        if not self.permitir:
            raise PermissionError("No autorizado")


class ProcesadorFalso:
    def __init__(self) -> None:
        self.llamadas = 0

    def procesar(self, contenido: bytes) -> list[Fragmento]:
        self.llamadas += 1
        return [Fragmento(1, 0, "Texto de prueba", tuple([0.1] * 384))]

    def vectorizar_consulta(self, consulta: str) -> tuple[float, ...]:
        return tuple([0.1] * 384)


class RepositorioFalso:
    def __init__(self) -> None:
        self.documentos: dict[str, dict] = {}
        self.busquedas: list[dict] = []

    def guardar(self, **datos: object) -> int:
        huella = str(datos["huella"])
        self.documentos[huella] = datos
        return 1

    def buscar(self, **datos: object) -> list:
        self.busquedas.append(datos)
        return []


class TestIngestaRAG(unittest.TestCase):
    def setUp(self) -> None:
        self.directorio = TemporaryDirectory()
        self.addCleanup(self.directorio.cleanup)
        self.almacen = AlmacenLocalRAG(Path(self.directorio.name) / "data")
        self.procesador = ProcesadorFalso()
        self.repositorio = RepositorioFalso()
        self.servicio = ServicioRAG(Permisos(), self.procesador, self.repositorio, dimension=384)
        self.actor = Actor("E-03", "comprador")

    def test_ingesta_duplicada_reutiliza_archivo_y_conserva_procedencia(self) -> None:
        contenido = b"%PDF-1.4\ncontenido de prueba"
        huella = sha256(contenido).hexdigest()
        ruta = self.almacen.guardar(contenido, "contrato", huella)
        for _ in range(2):
            self.assertEqual(self.servicio.ingestar(self.actor, tipo="contrato", nombre="contrato.pdf",
                                                    ruta=ruta, contenido=contenido), 1)
        self.assertEqual(len(self.repositorio.documentos), 1)
        datos = next(iter(self.repositorio.documentos.values()))
        self.assertEqual(datos["fragmentos"][0].pagina, 1)
        self.assertEqual((Path(self.directorio.name) / "data" / datos["ruta"]).read_bytes(), contenido)
        self.assertEqual(len(list((Path(self.directorio.name) / "data" / "contratos").glob("*.pdf"))), 1)

    def test_preparar_crea_carpetas_privadas(self) -> None:
        base = Path(self.directorio.name) / "data"
        almacen = AlmacenLocalRAG(base)
        almacen.preparar()
        self.assertTrue(base.is_dir())
        self.assertTrue((base / "contratos").is_dir())
        self.assertTrue((base / "politicas").is_dir())
        for carpeta in (base, base / "contratos", base / "politicas"):
            self.assertEqual(S_IMODE(carpeta.stat().st_mode), 0o700)

    def test_denegacion_no_procesa_ni_escribe(self) -> None:
        servicio = ServicioRAG(Permisos(False), self.procesador, self.repositorio, dimension=384)
        with self.assertRaises(PermissionError):
            servicio.ingestar(self.actor, tipo="contrato", nombre="a.pdf", ruta="contratos/a.pdf",
                              contenido=b"%PDF-1.4")
        self.assertEqual(self.procesador.llamadas, 0)
        self.assertEqual(self.repositorio.documentos, {})
        self.assertFalse((Path(self.directorio.name) / "data").exists())

    def test_pdf_y_nombre_invalidos_no_se_guardan(self) -> None:
        for nombre, contenido in [("a.pdf", b"no es pdf"), ("../a.pdf", b"%PDF-1.4")]:
            with self.subTest(nombre=nombre), self.assertRaises(ValueError):
                self.servicio.ingestar(self.actor, tipo="politica", nombre=nombre, ruta="politicas/a.pdf",
                                       contenido=contenido)
        self.assertEqual(self.repositorio.documentos, {})

    def test_busqueda_rechaza_rol_no_autenticado(self) -> None:
        with self.assertRaises(PermissionError):
            self.servicio.buscar(Actor("E-01", "administrador"), consulta="política")
        self.assertEqual(self.repositorio.busquedas, [])

    def test_solicitante_busca_contrato_sin_campos_reservados(self) -> None:
        class RepositorioConContenido(RepositorioFalso):
            def buscar(self, **datos):
                self.busquedas.append(datos)
                return [Resultado(1, "contrato.pdf", "a" * 64, 1,
                                  "Objeto: Transporte\nImporte anual: 12000 EUR\nVigencia: 2026-2027\nPenalizaciones: ninguna",
                                  0.1)]

        repositorio = RepositorioConContenido()
        servicio = ServicioRAG(Permisos(), self.procesador, repositorio, dimension=384)
        resultado = servicio.buscar(Actor("E-01", "solicitante"), consulta="transporte")
        self.assertEqual(len(resultado), 1)
        self.assertIn("Objeto: Transporte", resultado[0].texto)
        self.assertIn("Vigencia: 2026-2027", resultado[0].texto)
        self.assertNotIn("12000", resultado[0].texto)
        self.assertNotIn("Penalizaciones", resultado[0].texto)

    def test_vector_de_dimension_incorrecta_no_se_guarda(self) -> None:
        class ModeloIncorrecto(ProcesadorFalso):
            def procesar(self, contenido: bytes) -> list[Fragmento]:
                return [Fragmento(1, 0, "texto", (1.0, 0.0))]

        servicio = ServicioRAG(Permisos(), ModeloIncorrecto(), self.repositorio, dimension=384)
        with self.assertRaises(ValueError):
            servicio.ingestar(self.actor, tipo="politica", nombre="a.pdf", ruta="politicas/a.pdf",
                              contenido=b"%PDF-1.4")
        self.assertFalse((Path(self.directorio.name) / "data").exists())
        self.assertEqual(self.repositorio.documentos, {})


if __name__ == "__main__":
    unittest.main()
