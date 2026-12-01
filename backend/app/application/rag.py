"""Contratos y casos de uso de ingesta y búsqueda documental."""

from dataclasses import dataclass
from hashlib import sha256
from math import isfinite
from typing import Protocol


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


class AutorizadorIngesta(Protocol):
    def autorizar(self, actor: Actor, tipo: str) -> None: ...


class ProcesadorDocumental(Protocol):
    def procesar(self, contenido: bytes) -> list[Fragmento]: ...

    def vectorizar_consulta(self, consulta: str) -> tuple[float, ...]: ...


class GeneradorEmbeddings(Protocol):
    def generar(self, textos: list[str]) -> list[tuple[float, ...]]: ...


class AlmacenArchivos(Protocol):
    def guardar(self, contenido: bytes, tipo: str, huella: str) -> str: ...


class RepositorioRAG(Protocol):
    def guardar(self, *, actor: Actor, tipo: str, nombre: str, huella: str,
                ruta: str, fragmentos: list[Fragmento]) -> int: ...

    def buscar(self, *, vector: tuple[float, ...], rol: str, limite: int) -> list[Resultado]: ...


def validar_vector(vector: tuple[float, ...], dimension: int) -> None:
    if (len(vector) != dimension or not all(isfinite(valor) for valor in vector)
            or not any(valor != 0 for valor in vector)):
        raise ValueError("El vector tiene dimensión incorrecta o valores no válidos")


class ServicioRAG:
    def __init__(self, autorizador: AutorizadorIngesta, procesador: ProcesadorDocumental,
                 archivos: AlmacenArchivos, repositorio: RepositorioRAG, *, dimension: int) -> None:
        if dimension < 1:
            raise ValueError("La dimensión debe ser positiva")
        self._dimension = dimension
        self._autorizador = autorizador
        self._procesador = procesador
        self._archivos = archivos
        self._repositorio = repositorio

    def ingestar(self, actor: Actor, *, tipo: str, nombre: str, contenido: bytes) -> int:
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
        ruta = self._archivos.guardar(contenido, tipo, huella)
        return self._repositorio.guardar(actor=actor, tipo=tipo, nombre=nombre, huella=huella,
                                         ruta=ruta, fragmentos=fragmentos)

    def buscar(self, actor: Actor, *, consulta: str, limite: int = 5) -> list[Resultado]:
        if not actor.empleado_id or actor.rol not in {"solicitante", "comprador", "legal", "responsable"}:
            raise PermissionError("Actor no válido")
        if not consulta.strip() or not 1 <= limite <= 50:
            raise ValueError("Consulta o límite no válido")
        vector = self._procesador.vectorizar_consulta(consulta)
        validar_vector(vector, self._dimension)
        return self._repositorio.buscar(vector=vector, rol=actor.rol, limite=limite)
