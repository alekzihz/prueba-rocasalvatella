"""Entrada REST del asistente documental."""

import logging
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.exc import SQLAlchemyError

from app.adapters.outbound.anthropic_llm import ErrorAnthropic
from app.application.asistente import ActorAsistente, Evidencia, ServicioAsistente
from app.composicion_asistente import ProveedorNoConfigurado, crear_servicio_asistente
from app.security.auth import ActorHabilitado


router = APIRouter(prefix="/asistente", tags=["asistente"])
logger = logging.getLogger(__name__)


class Pregunta(BaseModel):
    model_config = ConfigDict(extra="forbid")
    pregunta: Annotated[str, Field(min_length=1, max_length=4000)]


class EvidenciaRespuesta(BaseModel):
    documento_id: int | None = None
    pagina: int | None = None
    fragmento: str
    sha256: str | None = None


class Respuesta(BaseModel):
    conversacion_id: int
    respuesta: str
    citas: list[EvidenciaRespuesta]


class HistorialRespuesta(Respuesta):
    pregunta: str
    creado_en: datetime


def obtener_asistente() -> ServicioAsistente:
    try:
        return crear_servicio_asistente()
    except ValueError as exc:
        raise HTTPException(status_code=503, detail="El asistente no está configurado") from exc


AsistenteDep = Annotated[ServicioAsistente, Depends(obtener_asistente)]


def _evidencia_respuesta(evidencia: Evidencia, rol: str) -> EvidenciaRespuesta:
    if rol == "solicitante":
        return EvidenciaRespuesta(fragmento=evidencia.fragmento)
    return EvidenciaRespuesta(
        documento_id=evidencia.documento_id,
        pagina=evidencia.pagina,
        fragmento=evidencia.fragmento,
        sha256=evidencia.sha256,
    )


@router.post("/preguntar", response_model=Respuesta, response_model_exclude_none=True)
def preguntar(datos: Pregunta, actor: ActorHabilitado, servicio: AsistenteDep) -> Respuesta:
    try:
        identidad = ActorAsistente(str(actor["empleado_id"]), str(actor["email"]), str(actor["rol"]))
        resultado = servicio.preguntar(identidad, datos.pregunta)
        return Respuesta(
            conversacion_id=resultado.conversacion_id,
            respuesta=resultado.respuesta,
            citas=[_evidencia_respuesta(evidencia, identidad.rol) for evidencia in resultado.fuentes],
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail="No autorizado") from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="La pregunta no es válida") from exc
    except ProveedorNoConfigurado as exc:
        raise HTTPException(status_code=503, detail="El proveedor del asistente no está configurado") from exc
    except ErrorAnthropic as exc:
        logger.warning("Fallo de Anthropic en asistente: codigo=%s", exc.codigo)
        raise HTTPException(status_code=502, detail="El proveedor del asistente no está disponible") from exc
    except (OSError, SQLAlchemyError) as exc:
        raise HTTPException(status_code=503, detail="El asistente no está disponible") from exc


@router.get("/historial", response_model=list[HistorialRespuesta], response_model_exclude_none=True)
def historial(actor: ActorHabilitado, servicio: AsistenteDep,
              limite: Annotated[int, Query(ge=1, le=50)] = 20) -> list[HistorialRespuesta]:
    try:
        identidad = ActorAsistente(str(actor["empleado_id"]), str(actor["email"]), str(actor["rol"]))
        conversaciones = servicio.historial(identidad, limite)
        return [HistorialRespuesta(
            conversacion_id=conversacion.conversacion_id,
            pregunta=conversacion.pregunta,
            respuesta=conversacion.respuesta,
            citas=[_evidencia_respuesta(evidencia, identidad.rol) for evidencia in conversacion.fuentes],
            creado_en=conversacion.creado_en,
        ) for conversacion in conversaciones]
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail="No autorizado") from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="El límite de historial no es válido") from exc
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=503, detail="El historial del asistente no está disponible") from exc
