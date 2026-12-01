"""Contrato REST de solicitudes con Application inyectada."""

from datetime import datetime, timezone
from decimal import Decimal
import unittest

from fastapi.testclient import TestClient

from app.application.solicitudes import SolicitudVista
from app.composicion_solicitudes import crear_servicio_solicitudes
from app.main import crear_aplicacion
from app.security.auth import actor_actual


class ServicioFalso:
    def __init__(self):
        self.llamadas = []
        self.solicitud = SolicitudVista(
            id="S-0001", sociedad_id="BL", proveedor_id="P-1", solicitante_id="E-01",
            descripcion="Servicio de prueba", importe_sin_iva=Decimal("12000"), centro_coste="CC-OPS",
            tipo="puntual", estado="pendiente_aprobacion", creada_en=datetime(2026, 12, 1, tzinfo=timezone.utc),
            aprobaciones=[], historial=[],
        )

    def listar(self, actor, filtros):
        self.llamadas.append(("listar", actor, filtros))
        return [self.solicitud]

    def obtener(self, actor, solicitud_id):
        self.llamadas.append(("obtener", actor, solicitud_id))
        return self.solicitud

    def crear(self, actor, solicitud, clave):
        self.llamadas.append(("crear", actor, solicitud, clave))
        return self.solicitud

    def decidir(self, actor, solicitud_id, decision, comentario, clave):
        self.llamadas.append(("decidir", actor, solicitud_id, decision, comentario, clave))
        return self.solicitud


class TestSolicitudesHTTP(unittest.TestCase):
    def setUp(self):
        self.app = crear_aplicacion(auditar=False)
        self.servicio = ServicioFalso()
        self.actor = {"empleado_id": "E-01", "email": "uno@example.invalid", "rol": "solicitante", "primer_acceso": False}
        self.app.dependency_overrides[crear_servicio_solicitudes] = lambda: self.servicio
        self.app.dependency_overrides[actor_actual] = lambda: self.actor

    def tearDown(self):
        self.app.dependency_overrides.clear()

    def test_lista_solicitudes_con_actor_autenticado(self):
        with TestClient(self.app) as cliente:
            respuesta = cliente.get("/api/v1/solicitudes")
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()[0]["id"], "S-0001")
        self.assertEqual(self.servicio.llamadas[0][0], "listar")
        self.assertEqual(self.servicio.llamadas[0][1].empleado_id, "E-01")

    def test_creacion_exige_idempotencia_y_no_acepta_identidad_cliente(self):
        cuerpo = {"sociedad_id": "BL", "proveedor_id": "P-1", "descripcion": "Servicio nuevo",
                  "importe_sin_iva": "12000", "centro_coste": "CC-OPS", "tipo": "puntual"}
        with TestClient(self.app) as cliente:
            self.assertEqual(cliente.post("/api/v1/solicitudes", json=cuerpo).status_code, 422)
            respuesta = cliente.post("/api/v1/solicitudes", json={**cuerpo, "solicitante_id": "E-99"},
                                     headers={"Idempotency-Key": "clave-001"})
        self.assertEqual(respuesta.status_code, 422)
        self.assertEqual([llamada[0] for llamada in self.servicio.llamadas], [])

    def test_creacion_y_decision_reutilizan_actor_de_sesion(self):
        cuerpo = {"sociedad_id": "BL", "proveedor_id": "P-1", "descripcion": "Servicio nuevo",
                  "importe_sin_iva": "12000", "centro_coste": "CC-OPS", "tipo": "puntual"}
        with TestClient(self.app) as cliente:
            respuesta = cliente.post("/api/v1/solicitudes", json=cuerpo, headers={"Idempotency-Key": "clave-001"})
        self.assertEqual(respuesta.status_code, 201)
        llamada = self.servicio.llamadas[0]
        self.assertEqual(llamada[0], "crear")
        self.assertEqual(llamada[1].empleado_id, "E-01")
        self.assertEqual(llamada[2].proveedor_id, "P-1")

