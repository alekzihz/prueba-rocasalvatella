"""Casos de uso de almacenamiento documental, independientes de HTTP y SQL."""

from dataclasses import dataclass
from hashlib import sha256
from typing import Protocol


@dataclass(frozen=True)
class ActorDocumento:
    empleado_id: str
    email: str
    rol: str


@dataclass(frozen=True)
class DocumentoAlmacenado:
    id: int
    tipo: str
    nombre: str
    huella: str
    ruta: str


class AutorizadorDocumentos(Protocol):
    def autorizar(self, actor: ActorDocumento) -> None: ...


class ValidadorPDF(Protocol):
    def validar(self, contenido: bytes) -> None: ...


class ArchivosDocumentos(Protocol):
    def guardar(self, contenido: bytes, tipo: str, huella: str) -> str: ...
    def leer(self, ruta: str, huella: str) -> bytes: ...
    def eliminar(self, ruta: str, huella: str) -> None: ...


class RepositorioDocumentos(Protocol):
    def guardar(self, actor: ActorDocumento, tipo: str, nombre: str, huella: str, ruta: str) -> DocumentoAlmacenado: ...
    def obtener(self, documento_id: int) -> DocumentoAlmacenado | None: ...
    def listar(self) -> list[DocumentoAlmacenado]: ...
    def eliminar(self, documento_id: int) -> bool: ...


class ServicioDocumentos:
    def __init__(self, autorizador: AutorizadorDocumentos, validador: ValidadorPDF,
                 archivos: ArchivosDocumentos, repositorio: RepositorioDocumentos) -> None:
        self._autorizador = autorizador
        self._validador = validador
        self._archivos = archivos
        self._repositorio = repositorio

    def subir(self, actor: ActorDocumento, *, tipo: str, nombre: str, contenido: bytes) -> DocumentoAlmacenado:
        self._autorizador.autorizar(actor)
        if tipo not in {"contrato", "politica"}:
            raise ValueError("Tipo de documento no válido")
        if not nombre or len(nombre) > 255 or "/" in nombre or "\\" in nombre:
            raise ValueError("Nombre de documento no válido")
        self._validador.validar(contenido)
        huella = sha256(contenido).hexdigest()
        ruta = self._archivos.guardar(contenido, tipo, huella)
        return self._repositorio.guardar(actor, tipo, nombre, huella, ruta)

    def obtener_para_indexar(self, actor: ActorDocumento, documento_id: int) -> tuple[DocumentoAlmacenado, bytes]:
        self._autorizador.autorizar(actor)
        documento = self._repositorio.obtener(documento_id)
        if documento is None:
            raise LookupError("Documento no encontrado")
        return documento, self._archivos.leer(documento.ruta, documento.huella)

    def listar(self, actor: ActorDocumento) -> list[DocumentoAlmacenado]:
        self._autorizador.autorizar(actor)
        return self._repositorio.listar()

    def obtener(self, actor: ActorDocumento, documento_id: int) -> DocumentoAlmacenado:
        self._autorizador.autorizar(actor)
        documento = self._repositorio.obtener(documento_id)
        if documento is None:
            raise LookupError("Documento no encontrado")
        return documento

    def leer(self, actor: ActorDocumento, documento_id: int) -> tuple[DocumentoAlmacenado, bytes]:
        documento = self.obtener(actor, documento_id)
        return documento, self._archivos.leer(documento.ruta, documento.huella)

    def eliminar(self, actor: ActorDocumento, documento_id: int) -> None:
        documento = self.obtener(actor, documento_id)
        self._archivos.eliminar(documento.ruta, documento.huella)
        if not self._repositorio.eliminar(documento_id):
            raise LookupError("Documento no encontrado")
