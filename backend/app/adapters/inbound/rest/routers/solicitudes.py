"""Entrada REST de solicitudes de compra."""

from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field

from app.application.solicitudes import (
    ActorNoVinculado,
    ActorSolicitud,
    ErpAutenticacion,
    ErpMutacionAmbigua,
    ErpNoDisponible,
    ErpNoEncontrado,
    ErpValidacion,
    FiltroSolicitudes,
    IdempotenciaConflictiva,
    NuevaSolicitud,
    OperacionIndeterminada,
    ServicioSolicitudes,
)
from app.composicion_solicitudes import crear_servicio_solicitudes
from app.security.auth import ActorHabilitado


router = APIRouter(prefix="/solicitudes", tags=["solicitudes"])

Estado = Literal["registrada", "pendiente_aprobacion", "aprobada", "rechazada"]
Tipo = Literal["puntual", "recurrente_anual"]


class NuevaSolicitudBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    sociedad_id: str = Field(min_length=1, max_length=80)
    proveedor_id: str = Field(min_length=1, max_length=80)
    descripcion: str = Field(min_length=3, max_length=500)
    importe_sin_iva: Decimal = Field(gt=0)
    centro_coste: str = Field(min_length=1, max_length=80)
    tipo: Tipo = "puntual"


class DecisionSolicitudBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    decision: Literal["aprobar", "rechazar"]
    comentario: str | None = Field(default=None, max_length=500)


class AprobacionResponse(BaseModel):
    empleado_id: str
    rol: str
    fecha: datetime | None


class HistorialResponse(BaseModel):
    fecha: datetime
    de: str
    a: str
    comentario: str | None


class SolicitudResponse(BaseModel):
    id: str
    sociedad_id: str
    proveedor_id: str
    solicitante_id: str
    descripcion: str
    importe_sin_iva: Decimal
    centro_coste: str
    tipo: str
    estado: Estado
    creada_en: datetime
    aprobaciones: list[AprobacionResponse]
    historial: list[HistorialResponse]


ServicioDep = Annotated[ServicioSolicitudes, Depends(crear_servicio_solicitudes)]
IdempotencyKey = Annotated[str, Header(alias="Idempotency-Key", min_length=8, max_length=200)]


@router.get("", response_model=list[SolicitudResponse])
def listar_solicitudes(
    actor: ActorHabilitado,
    servicio: ServicioDep,
    sociedad_id: Annotated[str | None, Query(min_length=1, max_length=80)] = None,
    proveedor_id: Annotated[str | None, Query(min_length=1, max_length=80)] = None,
    solicitante_id: Annotated[str | None, Query(min_length=1, max_length=80)] = None,
    estado: Estado | None = None,
    desde: datetime | None = None,
) -> list[SolicitudResponse]:
    try:
        resultado = servicio.listar(_actor(actor), FiltroSolicitudes(sociedad_id, proveedor_id, solicitante_id, estado, desde))
        return [_respuesta(item) for item in resultado]
    except Exception as exc:
        _elevar_error(exc)
        raise AssertionError("inalcanzable")


@router.get("/{solicitud_id}", response_model=SolicitudResponse)
def obtener_solicitud(solicitud_id: str, actor: ActorHabilitado, servicio: ServicioDep) -> SolicitudResponse:
    try:
        return _respuesta(servicio.obtener(_actor(actor), solicitud_id))
    except Exception as exc:
        _elevar_error(exc)
        raise AssertionError("inalcanzable")


@router.post("", response_model=SolicitudResponse, status_code=201)
def crear_solicitud(
    datos: NuevaSolicitudBody,
    actor: ActorHabilitado,
    servicio: ServicioDep,
    clave_idempotencia: IdempotencyKey,
) -> SolicitudResponse:
    try:
        solicitud = NuevaSolicitud(
            sociedad_id=datos.sociedad_id, proveedor_id=datos.proveedor_id, descripcion=datos.descripcion,
            importe_sin_iva=datos.importe_sin_iva, centro_coste=datos.centro_coste, tipo=datos.tipo,
        )
        return _respuesta(servicio.crear(_actor(actor), solicitud, clave_idempotencia))
    except Exception as exc:
        _elevar_error(exc)
        raise AssertionError("inalcanzable")


@router.patch("/{solicitud_id}", response_model=SolicitudResponse)
def decidir_solicitud(
    solicitud_id: str,
    datos: DecisionSolicitudBody,
    actor: ActorHabilitado,
    servicio: ServicioDep,
    clave_idempotencia: IdempotencyKey,
) -> SolicitudResponse:
    try:
        return _respuesta(servicio.decidir(
            _actor(actor), solicitud_id, datos.decision, datos.comentario, clave_idempotencia
        ))
    except Exception as exc:
        _elevar_error(exc)
        raise AssertionError("inalcanzable")


def _actor(actor: dict[str, str | bool]) -> ActorSolicitud:
    return ActorSolicitud(str(actor["empleado_id"]), str(actor["email"]), str(actor["rol"]))


def _respuesta(solicitud) -> SolicitudResponse:
    return SolicitudResponse(
        id=solicitud.id, sociedad_id=solicitud.sociedad_id, proveedor_id=solicitud.proveedor_id,
        solicitante_id=solicitud.solicitante_id, descripcion=solicitud.descripcion,
        importe_sin_iva=solicitud.importe_sin_iva, centro_coste=solicitud.centro_coste,
        tipo=solicitud.tipo, estado=solicitud.estado, creada_en=solicitud.creada_en,
        aprobaciones=[AprobacionResponse(**item.__dict__) for item in solicitud.aprobaciones],
        historial=[HistorialResponse(**item.__dict__) for item in solicitud.historial],
    )


def _elevar_error(exc: Exception) -> None:
    if isinstance(exc, HTTPException):
        raise exc
    if isinstance(exc, IdempotenciaConflictiva):
        raise HTTPException(status_code=409, detail="La clave de idempotencia ya se usó para otra operación") from exc
    if isinstance(exc, ActorNoVinculado):
        raise HTTPException(status_code=403, detail="El actor no está vinculado a un empleado ERP") from exc
    if isinstance(exc, PermissionError):
        raise HTTPException(status_code=403, detail="No autorizado para esta operación") from exc
    if isinstance(exc, (LookupError, ErpNoEncontrado)):
        raise HTTPException(status_code=404, detail="Solicitud o referencia no encontrada") from exc
    if isinstance(exc, (ValueError, ErpValidacion)):
        raise HTTPException(status_code=422, detail="Los datos de la solicitud no son válidos") from exc
    if isinstance(exc, (ErpMutacionAmbigua, OperacionIndeterminada)):
        raise HTTPException(status_code=409, detail="La operación ERP quedó pendiente de reconciliación manual") from exc
    if isinstance(exc, ErpAutenticacion):
        raise HTTPException(status_code=502, detail="El ERP rechazó la integración configurada") from exc
    if isinstance(exc, ErpNoDisponible):
        raise HTTPException(status_code=503, detail="El ERP no está disponible para completar la operación") from exc
    raise exc
