"""Pruebas HTTP del alcance del dashboard de consumo LLM."""

import os
import unittest
from decimal import Decimal

os.environ.setdefault("POSTGRES_USER", "test")
os.environ.setdefault("POSTGRES_PASSWORD", "test")
os.environ.setdefault("POSTGRES_DB", "test")

from fastapi.testclient import TestClient

from app.adapters.inbound.rest.routers.dashboard import crear_servicio_uso_llm
from app.application.uso_llm import ResumenConsumo, ServicioUsoLLM
from app.main import crear_aplicacion
from app.security.auth import actor_actual


class RepositorioFalso:
    def resumen_propio(self, empleado_id, desde, hasta):
        return ResumenConsumo(1, 1, 10, 5, 15, 25.0, 0, Decimal("0.01"))

    def resumen_global(self, desde, hasta):
        return (
            ResumenConsumo(2, 2, 20, 10, 30, 20.0, 1, Decimal("0.02")),
            [
                type("Consumo", (), {
                    "empleado_id": "E-01",
                    "email": "uno@example.invalid",
                    "rol": "solicitante",
                    "resumen": ResumenConsumo(2, 2, 20, 10, 30, 20.0, 1, Decimal("0.02")),
                })(),
            ],
        )


class TestUsoLLMApi(unittest.TestCase):
    def setUp(self):
        self.app = crear_aplicacion(auditar=False)
        self.actor = {"empleado_id": "E-01", "email": "uno@example.invalid", "rol": "comprador",
                      "primer_acceso": False}
        self.app.dependency_overrides[actor_actual] = lambda: self.actor
        self.app.dependency_overrides[crear_servicio_uso_llm] = lambda: ServicioUsoLLM(RepositorioFalso())

    def test_usuario_solo_recibe_su_resumen(self):
        with TestClient(self.app) as cliente:
            respuesta = cliente.get("/api/v1/dashboard/uso-llm")

        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["propio"]["tokens_totales"], 15)
        self.assertIsNone(respuesta.json()["global"])
        self.assertIsNone(respuesta.json()["por_usuario"])

    def test_responsable_recibe_total_y_desglose(self):
        self.actor.update(empleado_id="E-05", email="responsable@example.invalid", rol="responsable")
        with TestClient(self.app) as cliente:
            respuesta = cliente.get("/api/v1/dashboard/uso-llm")

        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["global"]["tokens_totales"], 30)
        self.assertEqual(respuesta.json()["por_usuario"][0]["empleado_id"], "E-01")

    def test_intervalo_invertido_se_rechaza(self):
        with TestClient(self.app) as cliente:
            respuesta = cliente.get(
                "/api/v1/dashboard/uso-llm?desde=2026-12-02T00:00:00Z&hasta=2026-12-01T00:00:00Z"
            )

        self.assertEqual(respuesta.status_code, 422)


if __name__ == "__main__":
    unittest.main()
