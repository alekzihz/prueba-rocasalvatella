"""Reglas de aprobación por importe de la política de compras v3."""

from dataclasses import dataclass
from decimal import Decimal


@dataclass(frozen=True)
class AprobacionesRequeridas:
    comprador: bool
    legal: bool


def calcular_aprobaciones(importe_referencia: Decimal, homologado: bool) -> AprobacionesRequeridas:
    """Calcula requisitos para un total sin IVA ya determinado por Application.

    La suma de solicitudes previas y la conversión a importe anual requieren
    información adicional y no se realizan en esta función.
    """
    if not isinstance(importe_referencia, Decimal) or not importe_referencia.is_finite() or importe_referencia <= 0:
        raise ValueError("El importe debe ser un Decimal finito mayor que cero")
    if not isinstance(homologado, bool):
        raise TypeError("La homologación debe ser booleana")
    return AprobacionesRequeridas(
        comprador=not homologado or importe_referencia > Decimal("10000"),
        legal=importe_referencia > Decimal("50000"),
    )
