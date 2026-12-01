"""Pruebas del registro HTTP seguro y de la correlación de respuestas."""

import json
import unittest

from fastapi import Request
from fastapi.testclient import TestClient

from app.main import crear_aplicacion
from app.security.auth import actor_actual


class TestAuditoriaHTTP(unittest.TestCase):
    def test_emite_logs_json_seguros_para_rutas_publicas_autenticadas_y_errores(self) -> None:
        aplicacion = crear_aplicacion()

        def actor_de_prueba(request: Request) -> dict[str, str | bool]:
            request.state.actor_id = "E-01"
            return {"empleado_id": "E-01", "email": "persona@example.invalid",
                    "rol": "solicitante", "primer_acceso": False}

        aplicacion.dependency_overrides[actor_actual] = actor_de_prueba
        with self.assertLogs("brezo.api.audit", level="INFO") as registros:
            with TestClient(aplicacion) as cliente:
                salud = cliente.get("/salud")
                identidad = cliente.get(
                    "/api/v1/auth/me",
                    params={"correo": "privado@example.invalid"},
                    headers={"Authorization": "Bearer token-secreto"},
                )
                no_encontrada = cliente.post(
                    "/ruta-inexistente",
                    json={"password": "no-debe-registrarse"},
                )
                mcp = cliente.get("/mcp")

        self.assertEqual([salud.status_code, identidad.status_code, no_encontrada.status_code, mcp.status_code],
                         [200, 200, 404, 503])
        eventos = [json.loads(registro.getMessage()) for registro in registros.records]
        self.assertEqual(len(eventos), 4)
        self.assertEqual(eventos[0]["ruta"], "/salud")
        self.assertIsNone(eventos[0]["actor_id"])
        self.assertEqual(eventos[1]["ruta"], "/auth/me")
        self.assertEqual(eventos[1]["actor_id"], "E-01")
        self.assertEqual(eventos[2]["estado_http"], 404)
        self.assertEqual(eventos[2]["ruta"], "/<sin-ruta>")
        self.assertEqual(eventos[3]["ruta"], "/mcp")
        self.assertEqual(salud.headers["x-correlation-id"], eventos[0]["correlacion_id"])
        texto_eventos = json.dumps(eventos)
        for dato_sensible in ("token-secreto", "no-debe-registrarse", "privado@example.invalid"):
            self.assertNotIn(dato_sensible, texto_eventos)


if __name__ == "__main__":
    unittest.main()
