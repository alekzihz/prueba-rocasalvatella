"""Casos de uso y contratos para registrar y consultar consumo de LLM."""

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Protocol
from uuid import UUID


@dataclass(frozen=True)
class UsoLLM:
    """Uso observado en una petición efectivamente enviada a un proveedor."""

    operacion: str
    proveedor: str
    modelo: str
    tokens_entrada: int | None
    tokens_salida: int | None
    tokens_totales: int | None
    latencia_ms: int
    coste_estimado: Decimal | None
    moneda: str | None
    estado: str
    codigo_error: str | None
    correlacion_id: UUID
    creado_en: datetime


class RepositorioUsoLLM(Protocol):
    def registrar(self, empleado_id: str, uso: UsoLLM) -> None: ...

    def resumen_propio(
        self, empleado_id: str, desde: datetime | None, hasta: datetime | None
    ) -> "ResumenConsumo": ...

    def resumen_global(
        self, desde: datetime | None, hasta: datetime | None
    ) -> tuple["ResumenConsumo", list["ConsumoPorUsuario"]]: ...


@dataclass(frozen=True)
class ResumenConsumo:
    llamadas: int
    llamadas_con_tokens: int
    tokens_entrada: int | None
    tokens_salida: int | None
    tokens_totales: int | None
    latencia_media_ms: float | None
    errores: int
    coste_estimado: Decimal | None


@dataclass(frozen=True)
class ConsumoPorUsuario:
    empleado_id: str
    email: str
    rol: str
    resumen: ResumenConsumo


@dataclass(frozen=True)
class ResumenUsoLLM:
    propio: ResumenConsumo
    global_: ResumenConsumo | None
    por_usuario: list[ConsumoPorUsuario] | None


@dataclass(frozen=True)
class ActorUsoLLM:
    empleado_id: str
    email: str
    rol: str


class ServicioUsoLLM:
    """Aplica el alcance de lectura de métricas antes de consultar el repositorio."""

    def __init__(self, repositorio: RepositorioUsoLLM) -> None:
        self._repositorio = repositorio

    def resumen(
        self,
        actor: ActorUsoLLM,
        desde: datetime | None = None,
        hasta: datetime | None = None,
    ) -> ResumenUsoLLM:
        self._validar_actor(actor)
        _validar_intervalo(desde, hasta)
        propio = self._repositorio.resumen_propio(actor.empleado_id, desde, hasta)
        if actor.rol != "responsable":
            return ResumenUsoLLM(propio=propio, global_=None, por_usuario=None)
        global_, por_usuario = self._repositorio.resumen_global(desde, hasta)
        return ResumenUsoLLM(propio=propio, global_=global_, por_usuario=por_usuario)

    @staticmethod
    def _validar_actor(actor: ActorUsoLLM) -> None:
        if (not actor.empleado_id or not actor.email
                or actor.rol not in {"solicitante", "comprador", "legal", "responsable"}):
            raise PermissionError("Actor no válido")


def _validar_intervalo(desde: datetime | None, hasta: datetime | None) -> None:
    if desde is not None and hasta is not None and desde > hasta:
        raise ValueError("El intervalo de consumo no es válido")
    for valor in (desde, hasta):
        if valor is not None and valor.tzinfo is None:
            raise ValueError("El intervalo de consumo debe incluir zona horaria")
