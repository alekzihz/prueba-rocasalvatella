"""Punto de entrada HTTP y composición del servidor MCP."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.adapters.inbound.rest.auditoria_http import AuditoriaHTTPMiddleware
from app.adapters.inbound.rest.limite_carga import LimiteCarga
from app.adapters.inbound.rest.routers import (
    asistente,
    auth,
    contratos,
    centros_coste,
    dashboard,
    documentos,
    proveedores,
    solicitudes,
)
from brezo_mcp.servidor import BloqueoSinAutenticacion, crear_servidor


def crear_aplicacion(*, auditar: bool = True) -> FastAPI:
    servidor_mcp = crear_servidor()
    transporte_mcp = servidor_mcp.streamable_http_app()

    @asynccontextmanager
    async def ciclo_vida(_: FastAPI) -> AsyncIterator[None]:
        async with servidor_mcp.session_manager.run():
            yield

    aplicacion = FastAPI(title="Backend de compras", lifespan=ciclo_vida)
    aplicacion.add_middleware(LimiteCarga)
    if auditar:
        aplicacion.add_middleware(AuditoriaHTTPMiddleware)
    aplicacion.include_router(auth.router, prefix="/api/v1")
    aplicacion.include_router(proveedores.router, prefix="/api/v1")
    aplicacion.include_router(centros_coste.router, prefix="/api/v1")
    aplicacion.include_router(solicitudes.router, prefix="/api/v1")
    aplicacion.include_router(contratos.router, prefix="/api/v1")
    aplicacion.include_router(dashboard.router, prefix="/api/v1")
    aplicacion.include_router(documentos.router, prefix="/api/v1")
    aplicacion.include_router(asistente.router, prefix="/api/v1")

    @aplicacion.get("/salud", tags=["sistema"])
    def salud() -> dict[str, str]:
        return {"estado": "ok"}

    # El montaje raíz conserva la ruta /mcp del SDK. Debe ir tras REST.
    aplicacion.mount("/", BloqueoSinAutenticacion(transporte_mcp))
    return aplicacion


app = crear_aplicacion()
