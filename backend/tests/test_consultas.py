"""Pruebas de consulta de proveedores y resúmenes contractuales por rol."""

from datetime import date
from unittest import TestCase

from app.application.consultas import ActorConsulta, ContratoVista, ServicioConsultas


class GatewayFalso:
    def listar_proveedores(self, *, q=None, sociedad_id=None):
        return [{"id": "P-1", "nombre": "Proveedor Uno", "cif": "B12345678",
                 "sociedad_id": sociedad_id or "BL", "homologado": True}]


class ContratosFalso:
    def listar_resumen(self, *, q=None):
        return [ContratoVista(1, "C-01.pdf", "Proveedor Uno", "Transporte",
                               date(2026, 1, 1), date(2027, 1, 1))]


class TestServicioConsultas(TestCase):
    def setUp(self):
        self.servicio = ServicioConsultas(GatewayFalso(), ContratosFalso())

    def test_todos_los_roles_consultan_proveedores_y_contratos(self):
        for rol in ("solicitante", "comprador", "legal", "responsable"):
            actor = ActorConsulta("E-01", "usuario@example.invalid", rol)
            self.assertEqual(len(self.servicio.listar_proveedores(actor)), 1)
            self.assertEqual(len(self.servicio.listar_contratos(actor)), 1)

    def test_rol_inexistente_no_consulta(self):
        actor = ActorConsulta("E-01", "usuario@example.invalid", "administrador")
        with self.assertRaises(PermissionError):
            self.servicio.listar_proveedores(actor)
        with self.assertRaises(PermissionError):
            self.servicio.listar_contratos(actor)
