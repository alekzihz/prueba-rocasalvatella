"""Consulta autorizada de resúmenes contractuales."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.exc import SQLAlchemyError

from app.application.consultas import ActorConsulta, ServicioConsultas
from app.composicion_consultas import crear_servicio_consultas
from app.security.auth import ActorHabilitado

router = APIRouter(prefix="/contratos", tags=["contratos"])


class ContratoRespuesta(BaseModel):
    id: int
    nombre: str
    proveedor: str | None
    objeto: str | None
    fecha_inicio: str | None
    fecha_fin: str | None


ServicioDep = Annotated[ServicioConsultas, Depends(crear_servicio_consultas)]


@router.get("", response_model=list[ContratoRespuesta])
def listar_contratos(
    actor: ActorHabilitado,
    servicio: ServicioDep,
    q: Annotated[str | None, Query(min_length=1, max_length=100)] = None,
) -> list[ContratoRespuesta]:
    try:
        contratos = servicio.listar_contratos(_actor(actor), q=q)
        return [ContratoRespuesta(
            id=contrato.id, nombre=contrato.nombre, proveedor=contrato.proveedor,
            objeto=contrato.objeto,
            fecha_inicio=contrato.fecha_inicio.isoformat() if contrato.fecha_inicio else None,
            fecha_fin=contrato.fecha_fin.isoformat() if contrato.fecha_fin else None,
        ) for contrato in contratos]
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail="No autorizado para consultar contratos") from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="El filtro contractual no es válido") from exc
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=503, detail="El catálogo contractual no está disponible") from exc


def _actor(actor: dict[str, str | bool]) -> ActorConsulta:
    return ActorConsulta(str(actor["empleado_id"]), str(actor["email"]), str(actor["rol"]))
