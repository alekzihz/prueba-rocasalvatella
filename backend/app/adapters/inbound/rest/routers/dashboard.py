"""Rutas de métricas agregadas para el dashboard autenticado."""

from datetime import datetime
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.exc import SQLAlchemyError

from app.application.uso_llm import ActorUsoLLM, ResumenConsumo, ServicioUsoLLM
from app.composicion_uso_llm import crear_servicio_uso_llm
from app.security.auth import ActorHabilitado


router = APIRouter(prefix="/dashboard", tags=["dashboard"])


class ResumenConsumoRespuesta(BaseModel):
    llamadas: int
    llamadas_con_tokens: int
    tokens_entrada: int | None
    tokens_salida: int | None
    tokens_totales: int | None
    latencia_media_ms: float | None
    errores: int
    coste_estimado: float | None


class ConsumoUsuarioRespuesta(ResumenConsumoRespuesta):
    empleado_id: str
    email: str
    rol: str


class UsoLLMRespuesta(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    desde: datetime | None
    hasta: datetime | None
    propio: ResumenConsumoRespuesta
    global_: ResumenConsumoRespuesta | None = Field(default=None, alias="global")
    por_usuario: list[ConsumoUsuarioRespuesta] | None = None


UsoLLMDep = Annotated[ServicioUsoLLM, Depends(crear_servicio_uso_llm)]


@router.get("/uso-llm", response_model=UsoLLMRespuesta)
def uso_llm(
    actor: ActorHabilitado,
    servicio: UsoLLMDep,
    desde: Annotated[datetime | None, Query(description="Inicio del intervalo en UTC")] = None,
    hasta: Annotated[datetime | None, Query(description="Fin del intervalo en UTC")] = None,
) -> UsoLLMRespuesta:
    try:
        resultado = servicio.resumen(
            ActorUsoLLM(str(actor["empleado_id"]), str(actor["email"]), str(actor["rol"])),
            desde,
            hasta,
        )
        return UsoLLMRespuesta(
            desde=desde,
            hasta=hasta,
            propio=_resumen(resultado.propio),
            global_=_resumen(resultado.global_) if resultado.global_ is not None else None,
            por_usuario=[
                ConsumoUsuarioRespuesta(
                    empleado_id=consumo.empleado_id,
                    email=consumo.email,
                    rol=consumo.rol,
                    **_resumen_dict(consumo.resumen),
                )
                for consumo in resultado.por_usuario or []
            ] if resultado.por_usuario is not None else None,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="El intervalo de consumo no es válido") from exc
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail="No autorizado") from exc
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=503, detail="El consumo del asistente no está disponible") from exc


def _resumen(resumen: ResumenConsumo) -> ResumenConsumoRespuesta:
    return ResumenConsumoRespuesta(**_resumen_dict(resumen))


def _resumen_dict(resumen: ResumenConsumo) -> dict[str, int | float | None]:
    return {
        "llamadas": resumen.llamadas,
        "llamadas_con_tokens": resumen.llamadas_con_tokens,
        "tokens_entrada": resumen.tokens_entrada,
        "tokens_salida": resumen.tokens_salida,
        "tokens_totales": resumen.tokens_totales,
        "latencia_media_ms": resumen.latencia_media_ms,
        "errores": resumen.errores,
        "coste_estimado": _float_or_none(resumen.coste_estimado),
    }


def _float_or_none(valor: Decimal | None) -> float | None:
    return None if valor is None else float(valor)
