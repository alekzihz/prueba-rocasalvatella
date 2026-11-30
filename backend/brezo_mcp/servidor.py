"""Servidor MCP sin herramientas de negocio hasta disponer de autenticación."""

from mcp.server.mcpserver import MCPServer
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send


def crear_servidor() -> MCPServer:
    return MCPServer(name="Brezo Compras", version="0.1.0")


class BloqueoSinAutenticacion:
    """Cierra el transporte mientras no exista un contexto de usuario validado."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http":
            if scope["path"] != "/mcp":
                respuesta = JSONResponse({"detail": "No encontrado"}, status_code=404)
                await respuesta(scope, receive, send)
                return
            respuesta = JSONResponse(
                {"detail": "MCP no está disponible hasta configurar autenticación."},
                status_code=503,
                headers={"Cache-Control": "no-store"},
            )
            await respuesta(scope, receive, send)
            return
        await self.app(scope, receive, send)
