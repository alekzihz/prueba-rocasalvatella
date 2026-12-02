"""Integración opcional con PostgreSQL, aislada en una transacción revertida."""

import os
import json
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from uuid import uuid4
from xml.etree import ElementTree

from sqlalchemy import URL, create_engine
from sqlalchemy.orm import sessionmaker
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from fastapi.testclient import TestClient
from pypdf import PdfWriter
from starlette.requests import Request

from app.adapters.outbound.postgres_rag import PostgresRAG
from app.adapters.outbound.cuentas_demo import CuentasPostgres
from app.adapters.outbound.conversaciones_postgres import ConversacionesPostgres
from app.adapters.outbound.anthropic_llm import ClienteAnthropic, RespuestasAnthropic
from app.adapters.outbound.contratos_postgres import ContratosPostgres
from app.application.cuentas_demo import CuentaDemo
from app.application.asistente import ContratoExtraido, Evidencia, ServicioAsistente
from app.adapters.outbound.identidad_postgres import IdentidadPostgres, PasswordScrypt
from app.adapters.outbound.archivos_rag import AlmacenLocalRAG
from app.adapters.outbound.autorizacion_documentos import ResponsableCompras
from app.adapters.outbound.documentos_postgres import DocumentosPostgres
from app.adapters.outbound.validar_pdf import ValidarPDF
from app.application.identidad import ServicioIdentidad
from app.application.rag import Actor, Fragmento, ServicioRAG
from app.application.documentos import ActorDocumento, ServicioDocumentos
from app.adapters.inbound.rest.routers.documentos import obtener_rag
from app.adapters.inbound.rest.routers.asistente import obtener_asistente
from app.composicion_documentos import crear_servicio_documentos
from app.main import crear_aplicacion
from app.security.auth import actor_actual, actor_habilitado
from app.security.database import obtener_sesion


@unittest.skipUnless(os.environ.get("BREZO_RAG_TEST_POSTGRES") == "1", "PostgreSQL de prueba no habilitado")
class TestPostgresRAG(unittest.TestCase):
    def test_migracion_ingesta_reingesta_y_filtro(self):
        url = URL.create("postgresql+psycopg", username=os.environ["POSTGRES_USER"],
                         password=os.environ["POSTGRES_PASSWORD"],
                         host=os.environ.get("POSTGRES_HOST", "localhost"),
                         port=int(os.environ.get("POSTGRES_PORT", "5432")),
                         database=os.environ["POSTGRES_DB"])
        engine = create_engine(url)
        self.addCleanup(engine.dispose)
        with engine.connect() as conn:
            tx = conn.begin()
            try:
                schema = "prueba_rag_" + uuid4().hex
                conn.exec_driver_sql(f'CREATE SCHEMA "{schema}"')
                conn.exec_driver_sql(f'SET LOCAL search_path TO "{schema}", public')
                for name in ("0000_base_identidad.sql", "0000_documentos.sql", "0001_rag_pgvector.sql",
                             "0002_fragmentos_rag_directos.sql", "0003_primer_acceso.sql", "0004_email_unico.sql",
                             "0005_rol_responsable.sql"):
                    sql = (Path(__file__).resolve().parents[1] / "migrations" / name).read_text()
                    conn.exec_driver_sql(sql)
                conn.exec_driver_sql("INSERT INTO usuarios (empleado_id, email, rol, password_hash) VALUES ('EMP-1', 'e@example.invalid', 'comprador', 'sin-password')")
                sesiones = sessionmaker(bind=conn, join_transaction_mode="create_savepoint")
                cuentas = CuentasPostgres(sesiones)
                local = CuentaDemo("E-05", "responsable@brezo.com", "responsable")
                self.assertTrue(cuentas.crear_si_no_existe(local, "inicial"))
                self.assertFalse(cuentas.crear_si_no_existe(local, "otra"))
                with self.assertRaises(ValueError):
                    cuentas.crear_si_no_existe(CuentaDemo("E-06", local.email, "responsable"), "otra")
                with sesiones() as sesion:
                    identidad = ServicioIdentidad(IdentidadPostgres(sesion), PasswordScrypt())
                    def actor_de_prueba(credenciales):
                        return actor_actual(Request({"type": "http", "state": {}}), credenciales, sesion)

                    token = identidad.login(local.email, "inicial")
                    credenciales = HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)
                    actor_sesion = actor_de_prueba(credenciales)
                    with self.assertRaises(HTTPException):
                        actor_habilitado(actor_sesion)
                    identidad.cambiar_password("E-05", "inicial", "nueva")
                    with self.assertRaises(HTTPException):
                        actor_de_prueba(credenciales)
                    nueva_sesion = identidad.login(local.email, "nueva")
                    nuevas_credenciales = HTTPAuthorizationCredentials(scheme="Bearer", credentials=nueva_sesion)
                    self.assertFalse(actor_habilitado(actor_de_prueba(nuevas_credenciales))["primer_acceso"])
                repo = PostgresRAG(sesiones, modelo="modelo-prueba", version_pipeline="v1", dimension=384)
                actor = Actor("E-05", "responsable")
                vector = tuple([1.0] + [0.0] * 383)
                fragmentos = [Fragmento(1, 0, "Texto reservado", vector)]
                with TemporaryDirectory() as directorio:
                    repositorio_documentos = DocumentosPostgres(sesiones)
                    servicio = ServicioDocumentos(ResponsableCompras(), ValidarPDF(),
                                                  AlmacenLocalRAG(Path(directorio)), repositorio_documentos)
                    class Permiso:
                        def autorizar(self, actor, tipo):
                            if actor.empleado_id != "E-05":
                                raise PermissionError()

                    class Procesador:
                        def procesar(self, contenido):
                            return fragmentos

                        def vectorizar_consulta(self, consulta):
                            return vector

                    rag = ServicioRAG(Permiso(), Procesador(), repo, dimension=384)
                    envios = []
                    def transporte_anthropic(solicitud, timeout):
                        payload = json.loads(solicitud.data)
                        entrada = ElementTree.fromstring(payload["messages"][0]["content"])
                        documento = entrada.find("./retrieved_documents/document")
                        pagina = documento.find("page")
                        e = {"documento_id": int(documento.attrib["id"]),
                             "pagina": int(pagina.attrib["number"]), "fragmento": pagina.text,
                             "sha256": documento.attrib["sha256"]}
                        envios.append(e)
                        salida = {"respuesta": "Existe una cláusula.",
                                  "citas": [{"documento_id": e["documento_id"], "pagina": e["pagina"],
                                             "fragmento": e["fragmento"], "sha256": e["sha256"]}]}
                        return json.dumps({"stop_reason": "end_turn", "content": [
                            {"type": "text", "text": json.dumps(salida)}]}).encode()
                    generador = RespuestasAnthropic(ClienteAnthropic("clave-prueba", "modelo-prueba",
                                                                    transporte=transporte_anthropic))
                    asistente = ServicioAsistente(rag, generador, ConversacionesPostgres(sesiones))
                    aplicacion = crear_aplicacion(auditar=False)
                    def sesion_prueba():
                        with sesiones() as sesion:
                            yield sesion
                            sesion.commit()
                    aplicacion.dependency_overrides[obtener_sesion] = sesion_prueba
                    aplicacion.dependency_overrides[crear_servicio_documentos] = lambda: servicio
                    aplicacion.dependency_overrides[obtener_rag] = lambda: rag
                    aplicacion.dependency_overrides[obtener_asistente] = lambda: asistente
                    archivo = BytesIO()
                    pdf = PdfWriter()
                    pdf.add_blank_page(width=100, height=100)
                    pdf.write(archivo)
                    with TestClient(aplicacion) as cliente:
                        headers = {"Authorization": f"Bearer {nueva_sesion}"}
                        subida = cliente.post("/api/v1/documentos/upload", headers=headers, data={"tipo": "contrato"},
                                              files={"archivo": ("a.pdf", archivo.getvalue(), "application/pdf")})
                        self.assertEqual(subida.status_code, 201)
                        doc_id = subida.json()["id"]
                        indexacion = cliente.post(f"/api/v1/documentos/{doc_id}/indexar", headers=headers)
                        self.assertEqual(indexacion.status_code, 200)
                        respuesta = cliente.post("/api/v1/asistente/preguntar", headers=headers,
                                                 json={"pregunta": "¿Qué indica el contrato?"})
                        self.assertEqual(respuesta.status_code, 200)
                        self.assertIn(f"documento {doc_id}", respuesta.json()["respuesta"])
                        self.assertEqual(len(envios), 1)
                        conversacion_id = respuesta.json()["conversacion_id"]
                        fila = conn.exec_driver_sql("SELECT email, pregunta, citas FROM conversaciones WHERE id = %s",
                                                   (conversacion_id,)).one()
                        self.assertEqual(fila.email, "responsable@brezo.com")
                        self.assertEqual(fila.pregunta, "¿Qué indica el contrato?")
                        self.assertEqual(fila.citas[0]["documento_id"], doc_id)
                    doc = repositorio_documentos.obtener(doc_id)
                    self.assertEqual(servicio.obtener_para_indexar(
                        ActorDocumento("E-05", "responsable@brezo.com", "responsable"), doc.id
                    )[1], archivo.getvalue())
                datos = dict(actor=actor, tipo="contrato", nombre="a.pdf", huella=doc.huella,
                             ruta=doc.ruta, fragmentos=fragmentos)
                identificador = repo.guardar(**datos)
                self.assertEqual(repo.guardar(**datos), identificador)
                self.assertEqual(conn.exec_driver_sql("SELECT count(*) FROM fragmentos_rag").scalar_one(), 1)
                self.assertEqual(conn.exec_driver_sql("SELECT clasificacion FROM documentos WHERE id = %s",
                                                     (identificador,)).scalar_one(), "reservado")
                self.assertEqual(repo.buscar(vector=vector, rol="solicitante", limite=5), [])
                self.assertEqual(repo.buscar(vector=vector, rol="comprador", limite=5), [])
                self.assertEqual(repo.buscar(vector=vector, rol="responsable", limite=5)[0].documento_id,
                                 identificador)
                conn.exec_driver_sql("UPDATE documentos SET clasificacion = 'publico' WHERE id = %s", (identificador,))
                resultado = repo.buscar(vector=vector, rol="comprador", limite=5)
                self.assertEqual([(r.documento_id, r.pagina, r.texto) for r in resultado],
                                 [(identificador, 1, "Texto reservado")])
                self.assertEqual(repo.buscar(vector=vector, rol="responsable", limite=5)[0].documento_id,
                                 identificador)
                conn.exec_driver_sql("UPDATE documentos SET clasificacion = 'reservado' WHERE id = %s", (identificador,))
                contratos = ContratosPostgres(sesiones)
                valor = ContratoExtraido("Proveedor A", None, None, None, None, None, False, None,
                                        {"proveedor": Evidencia(identificador, 1, "Proveedor A", doc.huella)})
                contratos.guardar(identificador, valor)
                fila_contrato = conn.exec_driver_sql("SELECT proveedor, estado_revision FROM contratos_extraidos").one()
                self.assertEqual((fila_contrato.proveedor, fila_contrato.estado_revision), ("Proveedor A", "pendiente"))
                politica = dict(actor=actor, tipo="politica", nombre="politica.pdf", huella="b" * 64,
                                ruta="politicas/b.pdf", fragmentos=[Fragmento(1, 0, "Política B45219876", vector)])
                politica_id = repo.guardar(**politica)
                self.assertEqual(repo.buscar(vector=vector, rol="solicitante", limite=5), [])
                lexical = repo.buscar(vector=vector, consulta="B45", rol="responsable", limite=1)
                self.assertEqual(lexical[0].documento_id, politica_id)
                self.assertNotIn(politica_id, [r.documento_id for r in repo.buscar(
                    vector=vector, consulta="B45", rol="comprador", limite=5)])
                conn.exec_driver_sql("UPDATE documentos SET estado = 'cargado' WHERE id = %s", (politica_id,))
                self.assertNotIn(politica_id, [r.documento_id for r in repo.buscar(
                    vector=vector, consulta="B45", rol="responsable", limite=5)])
                conn.exec_driver_sql("UPDATE documentos SET estado = 'indexado' WHERE id = %s", (politica_id,))
                conn.exec_driver_sql("UPDATE documentos SET clasificacion = 'publico' WHERE id = %s", (politica_id,))
                visibles = repo.buscar(vector=vector, rol="solicitante", limite=5)
                self.assertEqual([(r.documento_id, r.texto) for r in visibles], [(politica_id, "Política B45219876")])
                proveedor = dict(actor=actor, tipo="politica", nombre="proveedor.pdf", huella="c" * 64,
                                 ruta="politicas/proveedor.pdf", fragmentos=[Fragmento(
                                     1, 0, "Transportes Ribera del Tajo, S.L., CIF B45219876", vector)])
                proveedor_id = repo.guardar(**proveedor)
                conn.exec_driver_sql("UPDATE documentos SET clasificacion = 'publico' WHERE id = %s", (proveedor_id,))
                encontrados = repo.buscar(vector=vector, consulta="CIF Transportes Ribera B45",
                                          rol="solicitante", limite=5)
                self.assertIn(proveedor_id, [r.documento_id for r in encontrados])
                self.assertTrue(any("B45219876" in r.texto for r in encontrados))
                conversaciones = ConversacionesPostgres(sesiones)
                conversacion_id = conversaciones.guardar("E-05", local.email, "¿Qué indica?", "Política",
                                                        [Evidencia(politica_id, 1, "Política", "b" * 64)])
                fila = conn.exec_driver_sql("SELECT email, pregunta, respuesta, citas FROM conversaciones WHERE id = %s",
                                            (conversacion_id,)).one()
                self.assertEqual((fila.email, fila.pregunta, fila.respuesta), (local.email, "¿Qué indica?", "Política"))
                self.assertEqual(fila.citas[0]["documento_id"], politica_id)
            finally:
                tx.rollback()
