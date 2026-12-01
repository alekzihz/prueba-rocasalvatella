"""Middleware ASGI para registrar peticiones HTTP sin contenido sensible."""

import json
import logging
from datetime import datetime, timezone
from time import perf_counter_ns
from uuid import uuid4

from starlette.types import ASGIApp, Message, Receive, Scope, Send

logger = logging.getLogger("brezo.api.audit")
logger.setLevel(logging.INFO)
if not logger.handlers:
    manejador = logging.StreamHandler()
    manejador.setFormatter(logging.Formatter("%(message)s"))
    logger.addHandler(manejador)
logger.propagate = False


class AuditoriaHTTPMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        ocurrido_en = datetime.now(timezone.utc)
        inicio_ns = perf_counter_ns()
        correlacion_id = uuid4()
        estado_http = 500
        estado = scope.setdefault("state", {})

        async def enviar_con_correlacion(mensaje: Message) -> None:
            nonlocal estado_http
            if mensaje["type"] == "http.response.start":
                estado_http = mensaje["status"]
                cabeceras = [
                    (nombre, valor)
                    for nombre, valor in mensaje.get("headers", [])
                    if nombre.lower() != b"x-correlation-id"
                ]
                cabeceras.append((b"x-correlation-id", str(correlacion_id).encode("ascii")))
                mensaje = {**mensaje, "headers": cabeceras}
            await send(mensaje)

        try:
            await self.app(scope, receive, enviar_con_correlacion)
        finally:
            duracion_ms = max(0, (perf_counter_ns() - inicio_ns) // 1_000_000)
            evento = {
                "evento": "peticion_http",
                "ocurrido_en": ocurrido_en.isoformat(),
                "actor_id": estado.get("actor_id"),
                "metodo": scope["method"],
                "ruta": self._ruta_segura(scope),
                "estado_http": estado_http,
                "resultado": self._resultado(estado_http),
                "duracion_ms": duracion_ms,
                "correlacion_id": str(correlacion_id),
            }
            logger.info(json.dumps(evento, ensure_ascii=False, separators=(",", ":")))

    @staticmethod
    def _ruta_segura(scope: Scope) -> str:
        ruta = getattr(scope.get("route"), "path", None)
        if isinstance(ruta, str) and ruta != "/":
            return ruta
        if scope.get("path") == "/mcp":
            return "/mcp"
        return "/<sin-ruta>"

    @staticmethod
    def _resultado(estado_http: int) -> str:
        if estado_http < 400:
            return "exito"
        if estado_http < 500:
            return "error_cliente"
        return "error_servidor"
