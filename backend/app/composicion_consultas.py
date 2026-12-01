"""Composición de los casos de uso de consultas."""

from collections.abc import Iterator

from app.adapters.outbound.contratos_postgres import ContratosPostgres
from app.adapters.outbound.erp_procurement import crear_erp_desde_entorno
from app.application.consultas import ServicioConsultas
from app.security.database import SessionLocal


def crear_servicio_consultas() -> Iterator[ServicioConsultas]:
    erp = crear_erp_desde_entorno()
    try:
        yield ServicioConsultas(erp, ContratosPostgres(SessionLocal))
    finally:
        erp.close()
