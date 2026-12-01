"""Entrada REST del asistente documental."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.exc import SQLAlchemyError

from app.adapters.outbound.anthropic_llm import ErrorAnthropic
from app.application.asistente import ActorAsistente, ServicioAsistente
from app.composicion_asistente import ProveedorNoConfigurado, crear_servicio_asistente
from app.security.auth import ActorHabilitado


router = APIRouter(prefix="/asistente", tags=["asistente"])


class Pregunta(BaseModel):
    model_config = ConfigDict(extra="forbid")
    pregunta: Annotated[str, Field(min_length=1, max_length=4000)]


class Respuesta(BaseModel):
    conversacion_id: int
    respuesta: str


def obtener_asistente() -> ServicioAsistente:
    try:
        return crear_servicio_asistente()
    except ValueError as exc:
        raise HTTPException(status_code=503, detail="El asistente no está configurado") from exc


AsistenteDep = Annotated[ServicioAsistente, Depends(obtener_asistente)]


@router.post("/preguntar", response_model=Respuesta)
def preguntar(datos: Pregunta, actor: ActorHabilitado, servicio: AsistenteDep) -> Respuesta:
    try:
        identidad = ActorAsistente(str(actor["empleado_id"]), str(actor["email"]), str(actor["rol"]))
        resultado = servicio.preguntar(identidad, datos.pregunta)
        return Respuesta(conversacion_id=resultado.conversacion_id, respuesta=resultado.respuesta)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail="No autorizado") from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="La pregunta no es válida") from exc
    except ProveedorNoConfigurado as exc:
        raise HTTPException(status_code=503, detail="El proveedor del asistente no está configurado") from exc
    except ErrorAnthropic as exc:
        raise HTTPException(status_code=502, detail="El proveedor del asistente no está disponible") from exc
    except (OSError, SQLAlchemyError) as exc:
        raise HTTPException(status_code=503, detail="El asistente no está disponible") from exc
