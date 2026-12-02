"""Configuración explícita de los adaptadores Anthropic del asistente."""

import os

from app.adapters.outbound.anthropic_llm import ClienteAnthropic, ExtraccionAnthropic, RespuestasAnthropic
from app.adapters.outbound.conversaciones_postgres import ConversacionesPostgres
from app.adapters.outbound.uso_llm_postgres import UsoLLMPostgres
from app.application.asistente import ServicioAsistente
from app.composicion_rag import crear_servicio_rag
from app.security.database import SessionLocal


def _cliente() -> ClienteAnthropic:
    return ClienteAnthropic(os.environ.get("ANTHROPIC_API_KEY", ""),
                            os.environ.get("ANTHROPIC_MODEL", ""),
                            workspace_id=os.environ.get("ANTHROPIC_WORKSPACE_ID"))


def crear_generador_respuestas() -> RespuestasAnthropic:
    return RespuestasAnthropic(_cliente())


def crear_extractor_contratos() -> ExtraccionAnthropic:
    return ExtraccionAnthropic(_cliente())


class ProveedorNoConfigurado(Exception):
    """Falta la configuración necesaria para conectar el generador."""


class _GeneradorDiferido:
    def __init__(self) -> None:
        self._generador_actual: RespuestasAnthropic | None = None

    @property
    def ultimo_uso(self):
        return self._generador_actual.ultimo_uso if self._generador_actual is not None else None

    @property
    def alertas_seguridad(self):
        return self._generador_actual.alertas_seguridad if self._generador_actual is not None else []

    def responder(self, pregunta, contexto):
        try:
            generador = crear_generador_respuestas()
        except ValueError:
            raise ProveedorNoConfigurado("El proveedor del asistente no está configurado") from None
        self._generador_actual = generador
        return generador.responder(pregunta, contexto)


class _SinPermisoIngesta:
    def autorizar(self, actor, tipo):
        raise PermissionError("La consulta del asistente no permite indexar documentos")


def crear_servicio_asistente() -> ServicioAsistente:
    return ServicioAsistente(crear_servicio_rag(_SinPermisoIngesta()), _GeneradorDiferido(),
                             ConversacionesPostgres(SessionLocal), UsoLLMPostgres(SessionLocal))
