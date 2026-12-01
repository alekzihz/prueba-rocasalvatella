"""Contrato REST de consultas para los roles autenticados."""

from datetime import date
from unittest import TestCase

from fastapi.testclient import TestClient

from app.application.consultas import ContratoVista, ProveedorVista, ServicioConsultas
from app.composicion_consultas import crear_servicio_consultas
from app.main import crear_aplicacion
from app.security.auth import actor_actual


class ServicioFalso:
    def listar_proveedores(self, actor, *, q=None, sociedad_id=None):
        return [ProveedorVista("P-1", "Proveedor Uno", "B12345678", "BL", True)]

    def listar_contratos(self, actor, *, q=None):
        return [ContratoVista(1, "C-01.pdf", "Proveedor Uno", "Transporte",
                              date(2026, 1, 1), date(2027, 1, 1))]


class TestConsultasHTTP(TestCase):
    def setUp(self):
        self.app = crear_aplicacion(auditar=False)
        self.actor = {"empleado_id": "E-01", "email": "usuario@example.invalid",
                      "rol": "solicitante", "primer_acceso": False}
        self.app.dependency_overrides[crear_servicio_consultas] = lambda: ServicioFalso()
        self.app.dependency_overrides[actor_actual] = lambda: self.actor

    def tearDown(self):
        self.app.dependency_overrides.clear()

    def test_consultas_disponibles_para_los_tres_roles(self):
        with TestClient(self.app) as cliente:
            for rol in ("solicitante", "comprador", "legal"):
                self.actor["rol"] = rol
                proveedores = cliente.get("/api/v1/proveedores?q=uno")
                contratos = cliente.get("/api/v1/contratos?q=transporte")
                self.assertEqual(proveedores.status_code, 200)
                self.assertEqual(contratos.status_code, 200)
                self.assertEqual(proveedores.json()[0]["id"], "P-1")
                self.assertEqual(contratos.json()[0]["objeto"], "Transporte")
