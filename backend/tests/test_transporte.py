"""Comprobaciones HTTP de la composición y el cierre seguro de MCP."""

import unittest

from fastapi.testclient import TestClient

from app.main import crear_aplicacion
from brezo_mcp.servidor import crear_servidor


class TestTransporte(unittest.TestCase):
    def test_salud_y_mcp_cerrado(self) -> None:
        with TestClient(crear_aplicacion(auditar=False)) as cliente:
            respuesta = cliente.get("/salud")
            self.assertEqual(respuesta.status_code, 200)
            self.assertEqual(respuesta.json(), {"estado": "ok"})
            for metodo in ("GET", "POST", "DELETE"):
                with self.subTest(metodo=metodo):
                    self.assertEqual(cliente.request(metodo, "/mcp").status_code, 503)
            self.assertEqual(cliente.get("/ruta-inexistente").status_code, 404)

    def test_cada_instancia_inicia_y_cierra(self) -> None:
        for _ in range(2):
            with TestClient(crear_aplicacion(auditar=False)) as cliente:
                self.assertEqual(cliente.get("/salud").status_code, 200)

    def test_transporte_mcp_aislado_responde_al_protocolo(self) -> None:
        servidor = crear_servidor()
        aplicacion = servidor.streamable_http_app(json_response=True)
        with TestClient(aplicacion, base_url="http://127.0.0.1:8000") as cliente:
            respuesta = cliente.post(
                "/mcp",
                headers={"accept": "application/json, text/event-stream"},
                json={
                    "jsonrpc": "2.0",
                    "id": 1,
                    "method": "initialize",
                    "params": {
                        "protocolVersion": "2025-06-18",
                        "capabilities": {},
                        "clientInfo": {"name": "prueba", "version": "1"},
                    },
                },
            )
            self.assertEqual(respuesta.status_code, 200)
            self.assertEqual(respuesta.json()["result"]["serverInfo"]["name"], "Brezo Compras")
