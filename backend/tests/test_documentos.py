"""Pruebas de carga e indexación sin PostgreSQL ni modelos externos."""

from io import BytesIO
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from datetime import date
from decimal import Decimal

from fastapi.testclient import TestClient
from pypdf import PdfWriter

from app.adapters.inbound.rest.routers.documentos import obtener_rag
from app.adapters.outbound.archivos_rag import AlmacenLocalRAG
from app.adapters.outbound.autorizacion_documentos import ResponsableCompras
from app.adapters.outbound.validar_pdf import ValidarPDF
from app.application.documentos import DocumentoAlmacenado, ServicioDocumentos
from app.application.asistente import ContratoExtraido, Evidencia, ServicioExtraccion
from app.application.documentos import PaginaDocumento
from app.composicion_documentos import crear_servicio_documentos
from app.main import crear_aplicacion
from app.security.auth import actor_actual, actor_habilitado


class RepositorioFalso:
    def __init__(self):
        self.documentos = {}

    def guardar(self, actor, tipo, nombre, huella, ruta):
        documento = self.documentos.get(huella)
        if documento is None:
            documento = DocumentoAlmacenado(1, tipo, nombre, huella, ruta)
            self.documentos[huella] = documento
        return documento

    def obtener_por_huella(self, huella):
        return self.documentos.get(huella)

    def obtener(self, documento_id):
        return next((d for d in self.documentos.values() if d.id == documento_id), None)

    def listar(self):
        return list(self.documentos.values())

    def eliminar(self, documento_id):
        for huella, documento in list(self.documentos.items()):
            if documento.id == documento_id:
                del self.documentos[huella]
                return True
        return False


class RagFalso:
    def __init__(self):
        self.llamadas = []

    def ingestar(self, actor, **datos):
        self.llamadas.append((actor, datos))
        return 1


class LectorPaginasFalso:
    def leer(self, contenido):
        return [PaginaDocumento(1, "Proveedor A CIF B12345678 Mantenimiento 12000 2026-01-01 2027-01-01 Sin renovación Sin penalización")]


class ExtractorDatosFalso:
    def extraer(self, paginas):
        pagina = paginas[0]
        return ContratoExtraido(
            proveedor="Proveedor A", cif="B12345678", objeto="Mantenimiento",
            importe_anual_sin_iva=Decimal("12000"), fecha_inicio=date(2026, 1, 1),
            fecha_fin=date(2027, 1, 1), renovacion_automatica=False,
            penalizaciones="Sin penalización", referencias={
                "proveedor": Evidencia(pagina.documento_id, pagina.pagina, "Proveedor A", pagina.sha256),
                "cif": Evidencia(pagina.documento_id, pagina.pagina, "B12345678", pagina.sha256),
                "objeto": Evidencia(pagina.documento_id, pagina.pagina, "Mantenimiento", pagina.sha256),
                "importe_anual_sin_iva": Evidencia(pagina.documento_id, pagina.pagina, "12000", pagina.sha256),
                "fecha_inicio": Evidencia(pagina.documento_id, pagina.pagina, "2026-01-01", pagina.sha256),
                "fecha_fin": Evidencia(pagina.documento_id, pagina.pagina, "2027-01-01", pagina.sha256),
                "renovacion_automatica": Evidencia(pagina.documento_id, pagina.pagina, "Sin renovación", pagina.sha256),
                "penalizaciones": Evidencia(pagina.documento_id, pagina.pagina, "Sin penalización", pagina.sha256),
            },
        )


class RepositorioExtraccionesFalso:
    def __init__(self):
        self.extracciones = {}

    def guardar(self, documento_id, contrato):
        self.extracciones[documento_id] = contrato

    def obtener(self, documento_id):
        return self.extracciones.get(documento_id)


class TestDocumentos(unittest.TestCase):
    def setUp(self):
        self.tmp = TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.repo = RepositorioFalso()
        self.servicio = ServicioDocumentos(ResponsableCompras(), ValidarPDF(),
                                            AlmacenLocalRAG(Path(self.tmp.name)), self.repo)
        self.rag = RagFalso()
        self.actor = {"empleado_id": "EMP-1", "email": "responsable@brezo.com",
                      "rol": "responsable", "primer_acceso": False}
        self.app = crear_aplicacion(auditar=False)
        self.app.dependency_overrides[crear_servicio_documentos] = lambda: self.servicio
        self.app.dependency_overrides[actor_habilitado] = lambda: self.actor
        self.app.dependency_overrides[obtener_rag] = lambda: self.rag
        buffer = BytesIO()
        pdf = PdfWriter()
        pdf.add_blank_page(width=100, height=100)
        pdf.write(buffer)
        self.pdf = buffer.getvalue()

    def test_subida_y_activacion_solo_responsable(self):
        with TestClient(self.app) as cliente:
            self.actor["email"] = "otro@brezo.com"
            r = cliente.post('/api/v1/documentos/upload', data={'tipo': 'politica'},
                             files={'archivo': ('a.pdf', self.pdf, 'application/pdf')})
            self.assertEqual(r.status_code, 403)
            self.assertFalse(self.repo.documentos)
            self.actor["email"] = "responsable@brezo.com"
            r = cliente.post('/api/v1/documentos/upload', data={'tipo': 'politica'},
                             files={'archivo': ('a.pdf', self.pdf, 'application/pdf')})
            self.assertEqual(r.status_code, 201)
            self.assertEqual(r.json()['id'], 1)
            self.assertEqual(r.json()['estado'], 'pendiente')
            r = cliente.post('/api/v1/documentos/upload', data={'tipo': 'politica'},
                             files={'archivo': ('a-renombrado.pdf', self.pdf, 'application/pdf')})
            self.assertEqual(r.status_code, 422)
            self.assertIn('ya existe', r.json()['detail'])
            self.assertEqual(len(self.repo.documentos), 1)
            self.assertEqual(len(list((Path(self.tmp.name) / 'politicas').glob('*.pdf'))), 1)
            self.actor["email"] = "otro@brezo.com"
            self.assertEqual(cliente.post('/api/v1/documentos/1/indexar').status_code, 403)
            self.assertEqual(self.rag.llamadas, [])
            self.actor["email"] = "responsable@brezo.com"
            self.assertEqual(cliente.post('/api/v1/documentos/1/indexar').json()['estado'], 'indexado')
            self.assertEqual(len(self.rag.llamadas), 1)

    def test_contenido_duplicado_no_crea_archivo_en_otra_categoria(self):
        with TestClient(self.app) as cliente:
            primera = cliente.post('/api/v1/documentos/upload', data={'tipo': 'politica'},
                                   files={'archivo': ('politica.pdf', self.pdf, 'application/pdf')})
            self.assertEqual(primera.status_code, 201)
            segunda = cliente.post('/api/v1/documentos/upload', data={'tipo': 'contrato'},
                                   files={'archivo': ('pepe.pdf', self.pdf, 'application/pdf')})
            self.assertEqual(segunda.status_code, 422)
            self.assertEqual(len(self.repo.documentos), 1)
            self.assertEqual(len(list((Path(self.tmp.name) / 'politicas').glob('*.pdf'))), 1)
            self.assertEqual(len(list((Path(self.tmp.name) / 'contratos').glob('*.pdf'))), 0)

    def test_catalogo_visible_para_roles_de_negocio_y_no_muestra_huerfanos(self):
        with TestClient(self.app) as cliente:
            almacenamiento = AlmacenLocalRAG(Path(self.tmp.name))
            almacenamiento.preparar()
            contenido_a = self.pdf
            contenido_b = self.pdf + b"-segundo"
            huella_a = sha256(contenido_a).hexdigest()
            huella_b = sha256(contenido_b).hexdigest()
            (Path(self.tmp.name) / "contratos" / f"{huella_a}.pdf").write_bytes(contenido_a)
            (Path(self.tmp.name) / "politicas" / f"{huella_b}.pdf").write_bytes(contenido_b)
            self.repo.documentos["a" * 64] = DocumentoAlmacenado(
                1, "contrato", "contrato.pdf", huella_a, f"contratos/{huella_a}.pdf"
            )
            self.repo.documentos["b" * 64] = DocumentoAlmacenado(
                2, "politica", "politica.pdf", huella_b, f"politicas/{huella_b}.pdf"
            )
            self.repo.documentos["c" * 64] = DocumentoAlmacenado(
                3, "contrato", "huérfano.pdf", "c" * 64, f"contratos/{'c' * 64}.pdf"
            )
            respuesta = cliente.get("/api/v1/documentos/all")
            self.assertEqual(respuesta.status_code, 200)
            self.assertEqual([d["tipo"] for d in respuesta.json()], ["contrato", "politica"])
            self.assertEqual([d["estado"] for d in respuesta.json()], ["pendiente", "pendiente"])
            for rol in ("solicitante", "comprador", "legal"):
                self.actor["rol"] = rol
                respuesta = cliente.get("/api/v1/documentos/all")
                self.assertEqual(respuesta.status_code, 200)
                self.assertEqual(len(respuesta.json()), 2)

    def test_obtener_descargar_y_eliminar(self):
        with TestClient(self.app) as cliente:
            subida = cliente.post("/api/v1/documentos/upload", data={"tipo": "contrato"},
                                  files={"archivo": ("contrato.pdf", self.pdf, "application/pdf")})
            self.assertEqual(subida.status_code, 201)
            documento_id = subida.json()["id"]
            detalle = cliente.get(f"/api/v1/documentos/{documento_id}")
            self.assertEqual(detalle.status_code, 200)
            self.assertEqual(detalle.json()["tipo"], "contrato")
            archivo = cliente.get(f"/api/v1/documentos/{documento_id}/archivo")
            self.assertEqual(archivo.status_code, 200)
            self.assertEqual(archivo.headers["content-type"], "application/pdf")
            self.assertEqual(archivo.content, self.pdf)
            huella = next(iter(self.repo.documentos))
            ruta_contrato = Path(self.tmp.name) / "contratos" / f"{huella}.pdf"
            ruta_politica = Path(self.tmp.name) / "politicas" / f"{huella}.pdf"
            ruta_politica.write_bytes(self.pdf)
            self.assertTrue(ruta_contrato.is_file())
            self.assertTrue(ruta_politica.is_file())
            eliminado = cliente.delete(f"/api/v1/documentos/{documento_id}")
            self.assertEqual(eliminado.status_code, 204)
            self.assertEqual(cliente.get(f"/api/v1/documentos/{documento_id}").status_code, 404)
            self.assertFalse(ruta_contrato.exists())
            self.assertFalse(ruta_politica.exists())

    def test_roles_de_negocio_pueden_consultar_metadatos_pero_no_descargar_pdf(self):
        with TestClient(self.app) as cliente:
            subida = cliente.post("/api/v1/documentos/upload", data={"tipo": "politica"},
                                  files={"archivo": ("politica.pdf", self.pdf, "application/pdf")})
            documento_id = subida.json()["id"]
            for rol in ("solicitante", "comprador", "legal"):
                self.actor["rol"] = rol
                self.assertEqual(cliente.get(f"/api/v1/documentos/{documento_id}").status_code, 200)
                self.assertEqual(cliente.get(f"/api/v1/documentos/{documento_id}/archivo").status_code, 403)

    def test_extrae_y_consulta_datos_de_contrato(self):
        extracciones = RepositorioExtraccionesFalso()
        servicio = ServicioDocumentos(
            ResponsableCompras(), ValidarPDF(), AlmacenLocalRAG(Path(self.tmp.name)), self.repo,
            ServicioExtraccion(ExtractorDatosFalso(), extracciones), LectorPaginasFalso(), extracciones,
        )
        self.app.dependency_overrides[crear_servicio_documentos] = lambda: servicio
        with TestClient(self.app) as cliente:
            subida = cliente.post("/api/v1/documentos/upload", data={"tipo": "contrato"},
                                  files={"archivo": ("contrato.pdf", self.pdf, "application/pdf")})
            self.assertEqual(subida.status_code, 201)
            documento_id = subida.json()["id"]
            extraida = cliente.post(f"/api/v1/documentos/{documento_id}/extraer")
            self.assertEqual(extraida.status_code, 200)
            self.assertEqual(extraida.json()["proveedor"], "Proveedor A")
            self.assertEqual(extraida.json()["importe_anual_sin_iva"], "12000")
            self.assertEqual(extraida.json()["referencias"]["proveedor"]["pagina"], 1)
            consultada = cliente.get(f"/api/v1/documentos/{documento_id}/extraccion")
            self.assertEqual(consultada.status_code, 200)
            self.assertEqual(consultada.json()["fecha_fin"], "2027-01-01")
            self.assertEqual(extracciones.obtener(documento_id).estado_revision, "pendiente")
            self.actor["rol"] = "solicitante"
            restringida = cliente.get(f"/api/v1/documentos/{documento_id}/extraccion")
            self.assertEqual(restringida.status_code, 200)
            datos = restringida.json()
            self.assertEqual(datos["proveedor"], "Proveedor A")
            self.assertEqual(datos["objeto"], "Mantenimiento")
            self.assertIsNone(datos["cif"])
            self.assertIsNone(datos["importe_anual_sin_iva"])
            self.assertIsNone(datos["renovacion_automatica"])
            self.assertIsNone(datos["penalizaciones"])
            self.assertNotIn("importe_anual_sin_iva", datos["referencias"])

    def test_eliminar_documento_inexistente(self):
        with TestClient(self.app) as cliente:
            self.assertEqual(cliente.delete("/api/v1/documentos/999").status_code, 404)

    def test_pdf_corrupto_no_se_guarda(self):
        with TestClient(self.app) as cliente:
            r = cliente.post('/api/v1/documentos/upload', data={'tipo': 'contrato'},
                             files={'archivo': ('a.pdf', b'%PDF-invalido', 'application/pdf')})
            self.assertEqual(r.status_code, 422)
            self.assertFalse(self.repo.documentos)

    def test_primer_acceso_impide_la_subida(self):
        del self.app.dependency_overrides[actor_habilitado]
        self.actor["primer_acceso"] = True
        self.app.dependency_overrides[actor_actual] = lambda: self.actor
        with TestClient(self.app) as cliente:
            r = cliente.post('/api/v1/documentos/upload', data={'tipo': 'contrato'},
                             files={'archivo': ('a.pdf', self.pdf, 'application/pdf')})
            self.assertEqual(r.status_code, 403)
            self.assertFalse(self.repo.documentos)

    def test_solicitud_excesiva_se_rechaza_antes_de_guardar(self):
        with TestClient(self.app) as cliente:
            r = cliente.post('/api/v1/documentos/upload', content=b'x' * (11 * 1024 * 1024))
            self.assertEqual(r.status_code, 413)
            self.assertFalse(self.repo.documentos)
