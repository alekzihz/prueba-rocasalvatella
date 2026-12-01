"""Consulta autorizada de proveedores del ERP."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.exc import SQLAlchemyError

from app.application.consultas import ActorConsulta, ServicioConsultas
from app.application.solicitudes import ErpAutenticacion, ErpNoDisponible, ErpNoEncontrado, ErpValidacion
from app.composicion_consultas import crear_servicio_consultas
from app.security.auth import ActorHabilitado

router = APIRouter(prefix="/proveedores", tags=["proveedores"])


class ProveedorRespuesta(BaseModel):
    id: str
    nombre: str
    cif: str | None
    sociedad_id: str
    homologado: bool


ServicioDep = Annotated[ServicioConsultas, Depends(crear_servicio_consultas)]


@router.get("", response_model=list[ProveedorRespuesta])
def listar_proveedores(
    actor: ActorHabilitado,
    servicio: ServicioDep,
    q: Annotated[str | None, Query(min_length=1, max_length=100)] = None,
    sociedad_id: Annotated[str | None, Query(min_length=1, max_length=80)] = None,
) -> list[ProveedorRespuesta]:
    try:
        proveedores = servicio.listar_proveedores(
            _actor(actor), q=q, sociedad_id=sociedad_id,
        )
        return [ProveedorRespuesta(**proveedor.__dict__) for proveedor in proveedores]
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail="No autorizado para consultar proveedores") from exc
    except (ValueError, ErpValidacion) as exc:
        raise HTTPException(status_code=422, detail="Los filtros de proveedores no son válidos") from exc
    except ErpNoEncontrado as exc:
        raise HTTPException(status_code=404, detail="La referencia no existe en el ERP") from exc
    except ErpAutenticacion as exc:
        raise HTTPException(status_code=502, detail="El ERP rechazó la integración configurada") from exc
    except (ErpNoDisponible, SQLAlchemyError) as exc:
        raise HTTPException(status_code=503, detail="El servicio de proveedores no está disponible") from exc


def _actor(actor: dict[str, str | bool]) -> ActorConsulta:
    return ActorConsulta(str(actor["empleado_id"]), str(actor["email"]), str(actor["rol"]))
