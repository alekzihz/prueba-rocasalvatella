"""Consulta del asistente con identidad de servidor y evidencia autorizada."""

import unittest
from unittest.mock import patch
import os
from datetime import datetime, timezone

from fastapi.testclient import TestClient
from sqlalchemy.exc import SQLAlchemyError

from app.adapters.inbound.rest.routers.asistente import obtener_asistente
from app.adapters.outbound.anthropic_llm import ErrorAnthropic
from app.application.asistente import ConversacionAsistente, Evidencia, ServicioAsistente
from app.application.rag import Resultado
from app.composicion_asistente import _GeneradorDiferido
from app.main import crear_aplicacion
from app.security.auth import actor_actual


class RecuperadorFalso:
    def __init__(self):
        self.llamadas = []

    def buscar(self, actor, *, consulta, limite=5):
        self.llamadas.append((actor, consulta, limite))
        if actor.rol == "solicitante":
            return []
        return [Resultado(3, "contrato.pdf", "a" * 64, 2, "Cláusula autorizada", 0.1)]


class GeneradorFalso:
    def __init__(self):
        self.llamadas = []
        self.fallar = False

    def responder(self, pregunta, contexto):
        self.llamadas.append((pregunta, contexto))
        if self.fallar:
            raise ErrorAnthropic("detalle privado de prueba")
        return "Respuesta.\n\nFuentes: documento 3, página 2."


class ConversacionesFalsas:
    def __init__(self):
        self.intercambios = []
        self.fallar = False
        self.historial = []
        self.llamadas_historial = []

    def guardar(self, empleado_id, email, pregunta, respuesta, citas):
        if self.fallar:
            raise SQLAlchemyError("detalle privado de prueba")
        self.intercambios.append((empleado_id, email, pregunta, respuesta, citas))
        return 12

    def listar(self, empleado_id, limite=20):
        self.llamadas_historial.append((empleado_id, limite))
        return self.historial[:limite]


class TestAsistenteHTTP(unittest.TestCase):
    def setUp(self):
        self.recuperador = RecuperadorFalso()
        self.generador = GeneradorFalso()
        self.conversaciones = ConversacionesFalsas()
        self.servicio = ServicioAsistente(self.recuperador, self.generador, self.conversaciones)
        self.actor = {"empleado_id": "E-01", "email": "uno@example.invalid", "rol": "solicitante",
                      "primer_acceso": False}
        self.app = crear_aplicacion(auditar=False)
        self.app.dependency_overrides[obtener_asistente] = lambda: self.servicio

    def test_sin_sesion_o_primer_acceso_no_consulta(self):
        with TestClient(self.app) as cliente:
            self.assertEqual(cliente.post('/api/v1/asistente/preguntar', json={"pregunta": "¿Qué dice?"}).status_code, 401)
            self.app.dependency_overrides[actor_actual] = lambda: {**self.actor, "primer_acceso": True}
            self.assertEqual(cliente.post('/api/v1/asistente/preguntar', json={"pregunta": "¿Qué dice?"}).status_code, 403)
        self.assertEqual(self.recuperador.llamadas, [])

    def test_rol_cliente_rechazado_y_solicitante_sin_evidencia_se_abstiene(self):
        self.app.dependency_overrides[actor_actual] = lambda: self.actor
        with TestClient(self.app) as cliente:
            r = cliente.post('/api/v1/asistente/preguntar', json={"pregunta": "¿Qué dice?", "rol": "legal"})
            self.assertEqual(r.status_code, 422)
            self.assertEqual(self.recuperador.llamadas, [])
            r = cliente.post('/api/v1/asistente/preguntar', json={"pregunta": "¿Qué dice?"})
            self.assertEqual(r.status_code, 200)
            self.assertIn("No hay evidencia", r.json()["respuesta"])
            self.assertEqual(self.generador.llamadas, [])
            self.assertEqual(self.recuperador.llamadas[0][0].rol, "solicitante")
            self.assertEqual(self.conversaciones.intercambios[0][1], "uno@example.invalid")
            self.assertEqual(self.conversaciones.intercambios[0][-1], [])

    def test_comprador_envia_y_guarda_solo_evidencia_recuperada(self):
        self.actor["rol"] = "comprador"
        self.app.dependency_overrides[actor_actual] = lambda: self.actor
        with TestClient(self.app) as cliente:
            r = cliente.post('/api/v1/asistente/preguntar', json={"pregunta": " ¿Qué indica? "})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["conversacion_id"], 12)
        self.assertEqual(r.json()["citas"], [{"documento_id": 3, "pagina": 2,
                                              "fragmento": "Cláusula autorizada", "sha256": "a" * 64}])
        self.assertEqual(self.generador.llamadas[0][0], "¿Qué indica?")
        self.assertEqual(self.generador.llamadas[0][1][0].fragmento, "Cláusula autorizada")
        intercambio = self.conversaciones.intercambios[0]
        self.assertEqual(intercambio[0:2], ("E-01", "uno@example.invalid"))
        self.assertEqual(intercambio[-1][0].pagina, 2)

    def test_fallos_del_modelo_o_persistencia_no_filtran_detalles(self):
        self.actor["rol"] = "comprador"
        self.app.dependency_overrides[actor_actual] = lambda: self.actor
        with TestClient(self.app) as cliente:
            self.generador.fallar = True
            r = cliente.post('/api/v1/asistente/preguntar', json={"pregunta": "¿Qué dice?"})
            self.assertEqual(r.status_code, 502)
            self.assertNotIn("privado", r.text)
            self.assertEqual(self.conversaciones.intercambios, [])

            self.generador.fallar = False
            self.conversaciones.fallar = True
            r = cliente.post('/api/v1/asistente/preguntar', json={"pregunta": "¿Qué dice?"})
            self.assertEqual(r.status_code, 503)
            self.assertNotIn("privado", r.text)
            self.assertEqual(self.conversaciones.intercambios, [])

    def test_historial_se_filtra_con_el_actor_autenticado(self):
        self.actor["rol"] = "comprador"
        self.conversaciones.historial = [ConversacionAsistente(
            conversacion_id=8,
            pregunta="¿Qué indica?",
            respuesta="La cláusula indica una revisión.",
            fuentes=[Evidencia(3, 2, "Cláusula autorizada", "a" * 64)],
            creado_en=datetime(2026, 12, 1, 17, 0, tzinfo=timezone.utc),
        )]
        self.app.dependency_overrides[actor_actual] = lambda: self.actor
        with TestClient(self.app) as cliente:
            respuesta = cliente.get('/api/v1/asistente/historial?limite=10')
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()[0]["conversacion_id"], 8)
        self.assertEqual(respuesta.json()[0]["citas"][0]["documento_id"], 3)
        self.assertEqual(self.conversaciones.llamadas_historial, [("E-01", 10)])
    def test_sin_configuracion_solo_necesita_modelo_si_hay_evidencia(self):
        servicio = ServicioAsistente(self.recuperador, _GeneradorDiferido(), self.conversaciones)
        self.app.dependency_overrides[obtener_asistente] = lambda: servicio
        self.app.dependency_overrides[actor_actual] = lambda: self.actor
        with patch.dict(os.environ, {"ANTHROPIC_API_KEY": "", "ANTHROPIC_MODEL": ""}):
            with TestClient(self.app) as cliente:
                r = cliente.post('/api/v1/asistente/preguntar', json={"pregunta": "¿Qué dice?"})
                self.assertEqual(r.status_code, 200)
                self.assertIn("No hay evidencia", r.json()["respuesta"])
                self.actor["rol"] = "comprador"
                r = cliente.post('/api/v1/asistente/preguntar', json={"pregunta": "¿Qué dice?"})
                self.assertEqual(r.status_code, 503)
                self.assertIn("configurado", r.json()["detail"])
