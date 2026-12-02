"""Casos de uso de almacenamiento documental, independientes de HTTP y SQL."""

from dataclasses import dataclass, replace
from hashlib import sha256
from typing import Protocol

from app.application.asistente import ContratoExtraido, Evidencia
from app.domain.permisos import puede_visualizar_documentos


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
    estado: str = "pendiente"


class DocumentoDuplicadoError(ValueError):
    """Indica que el contenido ya está registrado en el catálogo documental."""


@dataclass(frozen=True)
class PaginaDocumento:
    pagina: int
    texto: str


class ExtractorContrato(Protocol):
    def extraer(self, paginas: list[Evidencia]) -> ContratoExtraido: ...


class LectorPaginasPDF(Protocol):
    def leer(self, contenido: bytes) -> list[PaginaDocumento]: ...


class RepositorioExtracciones(Protocol):
    def obtener(self, documento_id: int) -> ContratoExtraido | None: ...


class AutorizadorDocumentos(Protocol):
    def autorizar(self, actor: ActorDocumento, operacion: str = "gestion") -> None: ...


class ValidadorPDF(Protocol):
    def validar(self, contenido: bytes) -> None: ...


class ArchivosDocumentos(Protocol):
    def guardar(self, contenido: bytes, tipo: str, huella: str) -> str: ...
    def existe(self, ruta: str, huella: str) -> bool: ...
    def leer(self, ruta: str, huella: str) -> bytes: ...
    def eliminar(self, ruta: str, huella: str) -> None: ...


class RepositorioDocumentos(Protocol):
    def obtener_por_huella(self, huella: str) -> DocumentoAlmacenado | None: ...
    def guardar(self, actor: ActorDocumento, tipo: str, nombre: str, huella: str, ruta: str) -> DocumentoAlmacenado: ...
    def obtener(self, documento_id: int) -> DocumentoAlmacenado | None: ...
    def listar(self) -> list[DocumentoAlmacenado]: ...
    def eliminar(self, documento_id: int) -> bool: ...


class ServicioDocumentos:
    def __init__(self, autorizador: AutorizadorDocumentos, validador: ValidadorPDF,
                 archivos: ArchivosDocumentos, repositorio: RepositorioDocumentos,
                 extractor: ExtractorContrato | None = None,
                 lector_paginas: LectorPaginasPDF | None = None,
                 repositorio_extracciones: RepositorioExtracciones | None = None) -> None:
        self._autorizador = autorizador
        self._validador = validador
        self._archivos = archivos
        self._repositorio = repositorio
        self._extractor = extractor
        self._lector_paginas = lector_paginas
        self._repositorio_extracciones = repositorio_extracciones

    def subir(self, actor: ActorDocumento, *, tipo: str, nombre: str, contenido: bytes) -> DocumentoAlmacenado:
        self._autorizador.autorizar(actor, "gestion")
        if tipo not in {"contrato", "politica"}:
            raise ValueError("Tipo de documento no válido")
        if not nombre or len(nombre) > 255 or "/" in nombre or "\\" in nombre:
            raise ValueError("Nombre de documento no válido")
        self._validador.validar(contenido)
        huella = sha256(contenido).hexdigest()
        if self._repositorio.obtener_por_huella(huella) is not None:
            raise DocumentoDuplicadoError(
                "El documento ya existe; el contenido de cada documento debe ser único"
            )
        ruta = self._archivos.guardar(contenido, tipo, huella)
        return self._repositorio.guardar(actor, tipo, nombre, huella, ruta)

    def obtener_para_indexar(self, actor: ActorDocumento, documento_id: int) -> tuple[DocumentoAlmacenado, bytes]:
        self._autorizador.autorizar(actor, "gestion")
        documento = self._repositorio.obtener(documento_id)
        if documento is None:
            raise LookupError("Documento no encontrado")
        return documento, self._archivos.leer(documento.ruta, documento.huella)

    def listar(self, actor: ActorDocumento) -> list[DocumentoAlmacenado]:
        self._autorizador.autorizar(actor, "consulta")
        return [documento for documento in self._repositorio.listar()
                if self._archivos.existe(documento.ruta, documento.huella)]

    def obtener(self, actor: ActorDocumento, documento_id: int) -> DocumentoAlmacenado:
        self._autorizador.autorizar(actor, "consulta")
        documento = self._repositorio.obtener(documento_id)
        if documento is None:
            raise LookupError("Documento no encontrado")
        return documento

    def leer(self, actor: ActorDocumento, documento_id: int) -> tuple[DocumentoAlmacenado, bytes]:
        if not puede_visualizar_documentos(actor.rol):
            raise PermissionError("No autorizado para visualizar documentos originales")
        self._autorizador.autorizar(actor, "consulta")
        documento = self._repositorio.obtener(documento_id)
        if documento is None:
            raise LookupError("Documento no encontrado")
        return documento, self._archivos.leer(documento.ruta, documento.huella)

    def extraer_contrato(self, actor: ActorDocumento, documento_id: int) -> ContratoExtraido:
        self._autorizador.autorizar(actor, "gestion")
        documento = self._repositorio.obtener(documento_id)
        if documento is None:
            raise LookupError("Documento no encontrado")
        if documento.tipo != "contrato":
            raise ValueError("La extracción estructurada solo está disponible para contratos")
        if self._extractor is None or self._lector_paginas is None:
            raise RuntimeError("La extracción contractual no está configurada")
        contenido = self._archivos.leer(documento.ruta, documento.huella)
        paginas = self._lector_paginas.leer(contenido)
        evidencias = [Evidencia(documento.id, pagina.pagina, pagina.texto, documento.huella)
                      for pagina in paginas if pagina.texto.strip()]
        return self._extractor.extraer(evidencias)

    def obtener_extraccion(self, actor: ActorDocumento, documento_id: int) -> ContratoExtraido:
        documento = self.obtener(actor, documento_id)
        if documento.tipo != "contrato":
            raise ValueError("La extracción estructurada solo está disponible para contratos")
        if self._repositorio_extracciones is None:
            raise RuntimeError("La extracción contractual no está configurada")
        contrato = self._repositorio_extracciones.obtener(documento_id)
        if contrato is None:
            raise LookupError("La extracción del contrato todavía no está disponible")
        return _proyectar_extraccion(contrato, actor.rol)

    def eliminar(self, actor: ActorDocumento, documento_id: int) -> None:
        self._autorizador.autorizar(actor, "gestion")
        documento = self._repositorio.obtener(documento_id)
        if documento is None:
            raise LookupError("Documento no encontrado")
        self._archivos.eliminar(documento.ruta, documento.huella)
        if not self._repositorio.eliminar(documento_id):
            raise LookupError("Documento no encontrado")


def _proyectar_extraccion(contrato: ContratoExtraido, rol: str) -> ContratoExtraido:
    if rol != "solicitante":
        return contrato
    referencias = {
        nombre: evidencia
        for nombre, evidencia in contrato.referencias.items()
        if nombre in {"proveedor", "objeto", "fecha_inicio", "fecha_fin"}
    }
    return replace(
        contrato,
        cif=None,
        importe_anual_sin_iva=None,
        renovacion_automatica=None,
        penalizaciones=None,
        referencias=referencias,
    )
