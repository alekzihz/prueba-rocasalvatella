"""Reglas puras para evaluar y avanzar solicitudes de compra."""

from dataclasses import dataclass
from datetime import datetime, time, timedelta, timezone
from decimal import Decimal
from typing import Iterable, Literal
from zoneinfo import ZoneInfo

from app.domain.permisos import puede_aprobar
from app.domain.politica_compras import AprobacionesRequeridas, calcular_aprobaciones


EstadoSolicitud = Literal["registrada", "pendiente_aprobacion", "aprobada", "rechazada"]
TipoSolicitud = Literal["puntual", "recurrente_anual"]
MADRID = ZoneInfo("Europe/Madrid")


@dataclass(frozen=True)
class SolicitudExistente:
    sociedad_id: str
    proveedor_id: str
    importe_sin_iva: Decimal
    tipo: TipoSolicitud
    estado: EstadoSolicitud
    creada_en: datetime


@dataclass(frozen=True)
class EvaluacionSolicitud:
    importe_referencia: Decimal
    importe_acumulado: Decimal
    aprobaciones: AprobacionesRequeridas
    estado_inicial: EstadoSolicitud


def importe_anual(importe: Decimal, tipo: TipoSolicitud) -> Decimal:
    if not isinstance(importe, Decimal) or not importe.is_finite() or importe <= 0:
        raise ValueError("El importe debe ser un Decimal finito mayor que cero")
    if tipo not in {"puntual", "recurrente_anual"}:
        raise ValueError("El tipo de solicitud no es válido")
    return importe


def inicio_ventana(ahora: datetime) -> datetime:
    """Devuelve el inicio local de la ventana inclusiva de 30 fechas naturales."""
    if ahora.tzinfo is None:
        ahora = ahora.replace(tzinfo=timezone.utc)
    local = ahora.astimezone(MADRID)
    primer_dia = local.date() - timedelta(days=29)
    return datetime.combine(primer_dia, time.min, tzinfo=MADRID)


def evaluar_solicitud(
    *,
    sociedad_id: str,
    proveedor_id: str,
    importe_sin_iva: Decimal,
    tipo: TipoSolicitud,
    proveedor_homologado: bool,
    existentes: Iterable[SolicitudExistente],
    ahora: datetime | None = None,
) -> EvaluacionSolicitud:
    """Aplica homologación, umbrales y anti-fraccionamiento de forma determinista."""
    referencia = importe_anual(importe_sin_iva, tipo)
    evaluacion_en = ahora or datetime.now(timezone.utc)
    inicio = inicio_ventana(evaluacion_en)
    acumulado = referencia
    for solicitud in existentes:
        if (solicitud.sociedad_id != sociedad_id or solicitud.proveedor_id != proveedor_id
                or solicitud.estado == "rechazada"):
            continue
        fecha = solicitud.creada_en
        if fecha.tzinfo is None:
            fecha = fecha.replace(tzinfo=timezone.utc)
        if inicio <= fecha <= evaluacion_en:
            acumulado += importe_anual(solicitud.importe_sin_iva, solicitud.tipo)
    aprobaciones = calcular_aprobaciones(acumulado, proveedor_homologado)
    requiere = aprobaciones.comprador or aprobaciones.legal
    return EvaluacionSolicitud(referencia, acumulado, aprobaciones,
                               "pendiente_aprobacion" if requiere else "aprobada")


def validar_decision(
    *,
    estado: EstadoSolicitud,
    aprobaciones: AprobacionesRequeridas,
    roles_aprobados: set[str],
    rol_actor: str,
    decision: Literal["aprobar", "rechazar"],
) -> EstadoSolicitud:
    """Valida el orden de comprador/legal y devuelve el nuevo estado."""
    if estado in {"aprobada", "rechazada"}:
        raise ValueError("La solicitud ya tiene un estado final")
    if decision not in {"aprobar", "rechazar"}:
        raise ValueError("La decisión no es válida")
    tipo_aprobacion = "compra" if rol_actor == "comprador" else "legal"
    if not puede_aprobar(rol_actor, tipo_aprobacion):
        raise PermissionError("El actor no puede revisar solicitudes")
    if rol_actor == "legal" and (not aprobaciones.comprador or "comprador" not in roles_aprobados):
        raise PermissionError("Legal solo puede actuar después de Compras")
    if rol_actor == "comprador" and not aprobaciones.comprador:
        raise PermissionError("La solicitud no requiere aprobación de Compras")
    if rol_actor == "legal" and not aprobaciones.legal:
        raise PermissionError("La solicitud no requiere revisión Legal")
    if rol_actor in roles_aprobados:
        raise PermissionError("Este rol ya ha aprobado la solicitud")
    if decision == "rechazar":
        return "rechazada"
    nuevos_roles = roles_aprobados | {rol_actor}
    if aprobaciones.comprador and "comprador" not in nuevos_roles:
        return "pendiente_aprobacion"
    if aprobaciones.legal and "legal" not in nuevos_roles:
        return "pendiente_aprobacion"
    return "aprobada"
