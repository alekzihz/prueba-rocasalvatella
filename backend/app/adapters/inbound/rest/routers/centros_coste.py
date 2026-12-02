"""Consulta de centros de coste del ERP mediante el backend."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.exc import SQLAlchemyError

from app.adapters.inbound.rest.routers.proveedores import ServicioDep, _actor
from app.application.solicitudes import ErpAutenticacion, ErpNoDisponible, ErpNoEncontrado, ErpValidacion
from app.security.auth import ActorHabilitado

router = APIRouter(prefix="/centros-coste", tags=["centros de coste"])


class CentroCosteRespuesta(BaseModel):
    id: str
    nombre: str
    sociedad_id: str


@router.get("", response_model=list[CentroCosteRespuesta])
def listar_centros_coste(
    actor: ActorHabilitado,
    servicio: ServicioDep,
    sociedad_id: Annotated[str | None, Query(min_length=1, max_length=80)] = None,
) -> list[CentroCosteRespuesta]:
    try:
        centros = servicio.listar_centros_coste(_actor(actor), sociedad_id=sociedad_id)
        return [CentroCosteRespuesta(**centro.__dict__) for centro in centros]
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail="No autorizado para consultar centros de coste") from exc
    except (ValueError, ErpValidacion) as exc:
        raise HTTPException(status_code=422, detail="El filtro de centros de coste no es válido") from exc
    except ErpNoEncontrado as exc:
        raise HTTPException(status_code=404, detail="La referencia no existe en el ERP") from exc
    except ErpAutenticacion as exc:
        raise HTTPException(status_code=502, detail="El ERP rechazó la integración configurada") from exc
    except (ErpNoDisponible, SQLAlchemyError) as exc:
        raise HTTPException(status_code=503, detail="El servicio de centros de coste no está disponible") from exc
