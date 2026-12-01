"""Puertos para extracción y respuestas; sin proveedor LLM predeterminado."""

from dataclasses import dataclass, field, fields, replace
from datetime import date, datetime
from decimal import Decimal
import logging
from typing import Protocol

from app.application.rag import Actor, Resultado
from app.application.uso_llm import RepositorioUsoLLM, UsoLLM


logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class Evidencia:
    documento_id: int
    pagina: int
    fragmento: str
    sha256: str


@dataclass(frozen=True)
class ContratoExtraido:
    proveedor: str | None
    cif: str | None
    objeto: str | None
    importe_anual_sin_iva: Decimal | None
    fecha_inicio: date | None
    fecha_fin: date | None
    renovacion_automatica: bool | None
    penalizaciones: str | None
    referencias: dict[str, Evidencia]
    estado_revision: str = "pendiente"


class ExtractorContratos(Protocol):
    def extraer(self, paginas: list[Evidencia]) -> ContratoExtraido: ...


class GeneradorRespuestas(Protocol):
    def responder(self, pregunta: str, contexto: list[Evidencia]) -> str: ...


class RepositorioConversaciones(Protocol):
    def guardar(self, empleado_id: str, email: str, pregunta: str, respuesta: str,
                citas: list[Evidencia]) -> int: ...

    def listar(self, empleado_id: str, limite: int = 20) -> list["ConversacionAsistente"]: ...


class RepositorioContratos(Protocol):
    def guardar(self, documento_id: int, contrato: ContratoExtraido) -> None: ...


class RecuperadorConocimiento(Protocol):
    def buscar(self, actor: Actor, *, consulta: str, limite: int = 5) -> list[Resultado]: ...


@dataclass(frozen=True)
class ActorAsistente:
    empleado_id: str
    email: str
    rol: str


@dataclass(frozen=True)
class RespuestaAsistente:
    conversacion_id: int
    respuesta: str
    fuentes: list[Evidencia] = field(default_factory=list)


@dataclass(frozen=True)
class ConversacionAsistente:
    conversacion_id: int
    pregunta: str
    respuesta: str
    fuentes: list[Evidencia]
    creado_en: datetime


class ServicioAsistente:
    """Coordina recuperación autorizada, respuesta y registro del intercambio."""

    def __init__(self, recuperador: RecuperadorConocimiento, generador: GeneradorRespuestas,
                 conversaciones: RepositorioConversaciones,
                 uso_llm: RepositorioUsoLLM | None = None) -> None:
        self._recuperador = recuperador
        self._generador = generador
        self._conversaciones = conversaciones
        self._uso_llm = uso_llm

    def preguntar(self, actor: ActorAsistente, pregunta: str) -> RespuestaAsistente:
        pregunta = pregunta.strip()
        if not pregunta or len(pregunta) > 4000:
            raise ValueError("La pregunta debe tener entre 1 y 4000 caracteres")
        self._validar_actor(actor)
        resultados = self._recuperador.buscar(Actor(actor.empleado_id, actor.rol), consulta=pregunta, limite=5)
        fuentes = [Evidencia(r.documento_id, r.pagina, r.texto, r.sha256) for r in resultados]
        if fuentes:
            try:
                respuesta = self._generador.responder(pregunta, fuentes)
                if not isinstance(respuesta, str) or not respuesta.strip():
                    raise ValueError("El generador no devolvió una respuesta")
            finally:
                self._registrar_uso(actor)
        else:
            respuesta = "No hay evidencia documental autorizada suficiente para responder."
        conversacion_id = self._conversaciones.guardar(actor.empleado_id, actor.email, pregunta, respuesta, fuentes)
        return RespuestaAsistente(conversacion_id, respuesta, fuentes)

    def _registrar_uso(self, actor: ActorAsistente) -> None:
        if self._uso_llm is None:
            return
        uso = getattr(self._generador, "ultimo_uso", None)
        if not isinstance(uso, UsoLLM):
            return
        try:
            self._uso_llm.registrar(actor.empleado_id, uso)
        except Exception:
            # La métrica no debe alterar la respuesta del asistente ni exponer datos del proveedor.
            logger.error("No se pudo persistir el uso del LLM")

    def historial(self, actor: ActorAsistente, limite: int = 20) -> list[ConversacionAsistente]:
        self._validar_actor(actor)
        if not 1 <= limite <= 50:
            raise ValueError("Límite de historial no válido")
        return self._conversaciones.listar(actor.empleado_id, limite)

    @staticmethod
    def _validar_actor(actor: ActorAsistente) -> None:
        if not actor.empleado_id or not actor.email or actor.rol not in {"solicitante", "comprador", "legal", "responsable"}:
            raise PermissionError("Actor no válido")


class ServicioExtraccion:
    """Exige evidencia verificable y deja los resultados pendientes de revisión."""

    def __init__(self, extractor: ExtractorContratos, repositorio: RepositorioContratos) -> None:
        self._extractor = extractor
        self._repositorio = repositorio

    def extraer(self, paginas: list[Evidencia]) -> ContratoExtraido:
        if not paginas:
            raise ValueError("El documento no tiene texto extraíble")
        documento_id, huella = paginas[0].documento_id, paginas[0].sha256
        if not documento_id or not huella or any(p.documento_id != documento_id or p.sha256 != huella for p in paginas):
            raise ValueError("Las páginas deben pertenecer al mismo documento")
        resultado = self._extractor.extraer(paginas)
        validas = {}
        cambios = {}
        for campo in fields(ContratoExtraido):
            nombre = campo.name
            if nombre in {"referencias", "estado_revision"}:
                continue
            valor = getattr(resultado, nombre)
            evidencia = resultado.referencias.get(nombre)
            fiable = (evidencia is not None and evidencia.documento_id == documento_id
                       and evidencia.sha256 == huella and bool(evidencia.fragmento.strip())
                       and any(p.pagina == evidencia.pagina and evidencia.fragmento in p.fragmento for p in paginas))
            if valor is not None and fiable:
                validas[nombre] = evidencia
            else:
                cambios[nombre] = None
        limpio = replace(resultado, referencias=validas, **cambios)
        self._repositorio.guardar(documento_id, limpio)
        return limpio
