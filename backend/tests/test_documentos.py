"""Pruebas de carga e indexación sin PostgreSQL ni modelos externos."""

from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from fastapi.testclient import TestClient
from pypdf import PdfWriter

from app.adapters.inbound.rest.routers.documentos import obtener_rag
from app.adapters.outbound.archivos_rag import AlmacenLocalRAG
from app.adapters.outbound.autorizacion_documentos import ResponsableCompras
from app.adapters.outbound.validar_pdf import ValidarPDF
from app.application.documentos import DocumentoAlmacenado, ServicioDocumentos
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
        self.app = crear_aplicacion()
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
            for _ in range(2):
                r = cliente.post('/api/v1/documentos/upload', data={'tipo': 'politica'},
                                 files={'archivo': ('a.pdf', self.pdf, 'application/pdf')})
                self.assertEqual(r.status_code, 201)
                self.assertEqual(r.json()['id'], 1)
            self.assertEqual(len(self.repo.documentos), 1)
            self.assertEqual(len(list((Path(self.tmp.name) / 'politicas').glob('*.pdf'))), 1)
            self.actor["email"] = "otro@brezo.com"
            self.assertEqual(cliente.post('/api/v1/documentos/1/indexar').status_code, 403)
            self.assertEqual(self.rag.llamadas, [])
            self.actor["email"] = "responsable@brezo.com"
            self.assertEqual(cliente.post('/api/v1/documentos/1/indexar').json()['estado'], 'indexado')
            self.assertEqual(len(self.rag.llamadas), 1)

    def test_listado_solo_responsable(self):
        with TestClient(self.app) as cliente:
            self.repo.documentos["a" * 64] = DocumentoAlmacenado(
                1, "contrato", "contrato.pdf", "a" * 64, "contratos/a.pdf"
            )
            self.repo.documentos["b" * 64] = DocumentoAlmacenado(
                2, "politica", "politica.pdf", "b" * 64, "politicas/b.pdf"
            )
            respuesta = cliente.get("/api/v1/documentos/all")
            self.assertEqual(respuesta.status_code, 200)
            self.assertEqual([d["tipo"] for d in respuesta.json()], ["contrato", "politica"])
            self.actor["rol"] = "comprador"
            self.assertEqual(cliente.get("/api/v1/documentos/all").status_code, 403)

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
            eliminado = cliente.delete(f"/api/v1/documentos/{documento_id}")
            self.assertEqual(eliminado.status_code, 204)
            self.assertEqual(cliente.get(f"/api/v1/documentos/{documento_id}").status_code, 404)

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
