"""Composición del caso de uso de solicitudes y su gateway ERP."""

from collections.abc import Iterator

from app.adapters.outbound.erp_procurement import crear_erp_desde_entorno
from app.adapters.outbound.idempotencia_memoria import IdempotenciaMemoria
from app.application.solicitudes import ServicioSolicitudes


_idempotencia = IdempotenciaMemoria()


def crear_servicio_solicitudes() -> Iterator[ServicioSolicitudes]:
    """Crea un servicio por petición y cierra su cliente HTTP al finalizar."""

    erp = crear_erp_desde_entorno()
    try:
        yield ServicioSolicitudes(erp, _idempotencia)
    finally:
        cerrar = getattr(erp, "close", None)
        if callable(cerrar):
            cerrar()
