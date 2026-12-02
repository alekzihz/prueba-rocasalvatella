"""Contratos y casos de uso de ingesta y búsqueda documental."""

from dataclasses import dataclass, replace
from hashlib import sha256
from math import isfinite
from typing import Protocol

from app.domain.permisos import puede_consultar


@dataclass(frozen=True)
class Actor:
    empleado_id: str
    rol: str


@dataclass(frozen=True)
class Fragmento:
    pagina: int
    posicion: int
    texto: str
    vector: tuple[float, ...]


@dataclass(frozen=True)
class Resultado:
    documento_id: int
    documento: str
    sha256: str
    pagina: int
    texto: str
    distancia: float
    tipo: str = "contrato"


class AutorizadorIngesta(Protocol):
    def autorizar(self, actor: Actor, tipo: str) -> None: ...


class ProcesadorDocumental(Protocol):
    def procesar(self, contenido: bytes) -> list[Fragmento]: ...

    def vectorizar_consulta(self, consulta: str) -> tuple[float, ...]: ...


class GeneradorEmbeddings(Protocol):
    def generar(self, textos: list[str]) -> list[tuple[float, ...]]: ...


class RepositorioRAG(Protocol):
    def guardar(self, *, actor: Actor, tipo: str, nombre: str, huella: str,
                ruta: str, fragmentos: list[Fragmento]) -> int: ...

    def buscar(self, *, vector: tuple[float, ...], consulta: str, rol: str, limite: int) -> list[Resultado]: ...


def validar_vector(vector: tuple[float, ...], dimension: int) -> None:
    if (len(vector) != dimension or not all(isfinite(valor) for valor in vector)
            or not any(valor != 0 for valor in vector)):
        raise ValueError("El vector tiene dimensión incorrecta o valores no válidos")


class ServicioRAG:
    def __init__(self, autorizador: AutorizadorIngesta, procesador: ProcesadorDocumental,
                 repositorio: RepositorioRAG, *, dimension: int) -> None:
        if dimension < 1:
            raise ValueError("La dimensión debe ser positiva")
        self._dimension = dimension
        self._autorizador = autorizador
        self._procesador = procesador
        self._repositorio = repositorio

    def ingestar(self, actor: Actor, *, tipo: str, nombre: str, ruta: str, contenido: bytes) -> int:
        if tipo not in {"contrato", "politica"}:
            raise ValueError("Tipo de documento no permitido")
        self._autorizador.autorizar(actor, tipo)
        if not actor.empleado_id or actor.rol not in {"solicitante", "comprador", "legal", "responsable"}:
            raise PermissionError("Actor no válido")
        if not isinstance(contenido, bytes) or not contenido.startswith(b"%PDF-"):
            raise ValueError("El archivo debe ser un PDF")
        if not contenido or len(contenido) > 10 * 1024 * 1024:
            raise ValueError("El archivo supera el límite de 10 MiB")
        if not nombre or len(nombre) > 255 or "/" in nombre or "\\" in nombre:
            raise ValueError("Nombre de documento no válido")
        fragmentos = self._procesador.procesar(contenido)
        if not fragmentos:
            raise ValueError("El documento no contiene texto extraíble")
        for fragmento in fragmentos:
            if fragmento.pagina < 1 or fragmento.posicion < 0 or not fragmento.texto.strip():
                raise ValueError("Fragmento no válido")
            validar_vector(fragmento.vector, self._dimension)
        huella = sha256(contenido).hexdigest()
        return self._repositorio.guardar(actor=actor, tipo=tipo, nombre=nombre, huella=huella,
                                         ruta=ruta, fragmentos=fragmentos)

    def buscar(self, actor: Actor, *, consulta: str, limite: int = 5) -> list[Resultado]:
        if not actor.empleado_id or not puede_consultar(actor.rol):
            raise PermissionError("Actor no válido")
        if not consulta.strip() or not 1 <= limite <= 50:
            raise ValueError("Consulta o límite no válido")
        vector = self._procesador.vectorizar_consulta(consulta)
        validar_vector(vector, self._dimension)
        resultados = self._repositorio.buscar(vector=vector, consulta=consulta, rol=actor.rol, limite=limite)
        proyectados = [proyectar_resultado(actor.rol, resultado) for resultado in resultados]
        return [resultado for resultado in proyectados if resultado.texto.strip()]


def proyectar_resultado(rol: str, resultado: Resultado) -> Resultado:
    """Aplica la proyección económica restringida al solicitante."""
    if rol != "solicitante":
        return resultado
    return replace(resultado, texto=proyectar_texto_contrato(resultado.texto, rol))


def proyectar_texto_contrato(texto: str, rol: str) -> str:
    """Excluye fragmentos económicos del contexto entregado al solicitante."""
    if rol != "solicitante":
        return texto.strip()
    reservadas = (
        "importe", "precio", "tarifa", "penaliz", "coste", "costo", "cuantía", "cuantia",
        "eur", "euro", "€", "iva", "%", "multa", "recargo", "indemniz", "retribu",
        "anual", "mensual", "trimestral", "semestral", "por hora", "por unidad",
        "contraprestación", "contraprestacion", "fee",
        "actualización de precios", "revision de precios", "revisión de precios",
    )
    texto_normalizado = texto.casefold()
    if any(palabra in texto_normalizado for palabra in reservadas):
        return ""
    return texto.strip()
