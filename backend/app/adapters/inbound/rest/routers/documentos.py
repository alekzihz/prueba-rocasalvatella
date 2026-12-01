"""Entrada REST de carga e indexación documental."""

from typing import Annotated
from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from pydantic import BaseModel
from sqlalchemy.exc import SQLAlchemyError

from app.adapters.outbound.validar_pdf import MAX_BYTES
from app.application.asistente import ContratoExtraido, Evidencia
from app.application.documentos import ActorDocumento, ServicioDocumentos
from app.adapters.outbound.anthropic_llm import ErrorAnthropic
from app.application.rag import Actor, ServicioRAG
from app.composicion_documentos import crear_servicio_documentos
from app.composicion_rag import crear_servicio_rag
from app.security.auth import ActorHabilitado
from rag.rag.loaders import DocumentLoadError

router = APIRouter(prefix="/documentos", tags=["documentos"])


class DocumentoRespuesta(BaseModel):
    id: int
    nombre: str
    tipo: str
    estado: str


class EvidenciaRespuesta(BaseModel):
    documento_id: int
    pagina: int
    fragmento: str
    sha256: str


class ExtraccionRespuesta(BaseModel):
    proveedor: str | None
    cif: str | None
    objeto: str | None
    importe_anual_sin_iva: Decimal | None
    fecha_inicio: date | None
    fecha_fin: date | None
    renovacion_automatica: bool | None
    penalizaciones: str | None
    estado_revision: str
    referencias: dict[str, EvidenciaRespuesta]


class _AutorizadorActor:
    def __init__(self, empleado_id: str) -> None:
        self._empleado_id = empleado_id

    def autorizar(self, actor: Actor, tipo: str) -> None:
        if actor.empleado_id != self._empleado_id:
            raise PermissionError("Actor no autorizado")


def obtener_rag(actor: ActorHabilitado) -> ServicioRAG:
    return crear_servicio_rag(_AutorizadorActor(str(actor["empleado_id"])))


ServicioDocumentosDep = Annotated[ServicioDocumentos, Depends(crear_servicio_documentos)]
ServicioRAGDep = Annotated[ServicioRAG, Depends(obtener_rag)]


def _actor(actor: dict[str, str | bool]) -> ActorDocumento:
    return ActorDocumento(str(actor["empleado_id"]), str(actor["email"]), str(actor["rol"]))


def _extraccion_respuesta(contrato: ContratoExtraido) -> ExtraccionRespuesta:
    return ExtraccionRespuesta(
        proveedor=contrato.proveedor, cif=contrato.cif, objeto=contrato.objeto,
        importe_anual_sin_iva=contrato.importe_anual_sin_iva,
        fecha_inicio=contrato.fecha_inicio, fecha_fin=contrato.fecha_fin,
        renovacion_automatica=contrato.renovacion_automatica,
        penalizaciones=contrato.penalizaciones, estado_revision=contrato.estado_revision,
        referencias={nombre: EvidenciaRespuesta(**evidencia.__dict__)
                     for nombre, evidencia in contrato.referencias.items()},
    )


@router.post("/upload", response_model=DocumentoRespuesta, status_code=201)
def subir_documento(actor: ActorHabilitado, servicio: ServicioDocumentosDep,
                    tipo: Annotated[str, Form()], archivo: Annotated[UploadFile, File()]) -> DocumentoRespuesta:
    try:
        contenido = archivo.file.read(MAX_BYTES + 1)
        documento = servicio.subir(_actor(actor), tipo=tipo, nombre=archivo.filename or "", contenido=contenido)
        return DocumentoRespuesta(id=documento.id, nombre=documento.nombre, tipo=documento.tipo, estado=documento.estado)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail="No autorizado") from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except (OSError, SQLAlchemyError) as exc:
        raise HTTPException(status_code=503, detail="Almacenamiento documental no disponible") from exc


@router.get("/all", response_model=list[DocumentoRespuesta])
def listar_documentos(actor: ActorHabilitado, servicio: ServicioDocumentosDep) -> list[DocumentoRespuesta]:
    """Lista el catálogo documental visible para la cuenta responsable."""
    try:
        documentos = servicio.listar(_actor(actor))
        return [DocumentoRespuesta(id=d.id, nombre=d.nombre, tipo=d.tipo, estado=d.estado) for d in documentos]
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail="No autorizado") from exc
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=503, detail="Almacenamiento documental no disponible") from exc


@router.get("/{documento_id}", response_model=DocumentoRespuesta)
def obtener_documento(documento_id: int, actor: ActorHabilitado,
                      servicio: ServicioDocumentosDep) -> DocumentoRespuesta:
    try:
        documento = servicio.obtener(_actor(actor), documento_id)
        return DocumentoRespuesta(id=documento.id, nombre=documento.nombre, tipo=documento.tipo, estado=documento.estado)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail="No autorizado") from exc
    except LookupError as exc:
        raise HTTPException(status_code=404, detail="Documento no encontrado") from exc
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=503, detail="Almacenamiento documental no disponible") from exc


@router.get("/{documento_id}/archivo")
def descargar_documento(documento_id: int, actor: ActorHabilitado,
                        servicio: ServicioDocumentosDep) -> Response:
    try:
        _, contenido = servicio.leer(_actor(actor), documento_id)
        return Response(content=contenido, media_type="application/pdf",
                        headers={"Content-Disposition": "attachment; filename=documento.pdf"})
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail="No autorizado") from exc
    except LookupError as exc:
        raise HTTPException(status_code=404, detail="Documento no encontrado") from exc
    except (OSError, ValueError, SQLAlchemyError) as exc:
        raise HTTPException(status_code=503, detail="Almacenamiento documental no disponible") from exc


@router.delete("/{documento_id}", status_code=204)
def eliminar_documento(documento_id: int, actor: ActorHabilitado,
                       servicio: ServicioDocumentosDep) -> Response:
    try:
        servicio.eliminar(_actor(actor), documento_id)
        return Response(status_code=204)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail="No autorizado") from exc
    except LookupError as exc:
        raise HTTPException(status_code=404, detail="Documento no encontrado") from exc
    except (OSError, ValueError, SQLAlchemyError) as exc:
        raise HTTPException(status_code=503, detail="Almacenamiento documental no disponible") from exc


@router.post("/{documento_id}/extraer", response_model=ExtraccionRespuesta)
def extraer_documento(documento_id: int, actor: ActorHabilitado,
                      servicio: ServicioDocumentosDep) -> ExtraccionRespuesta:
    try:
        return _extraccion_respuesta(servicio.extraer_contrato(_actor(actor), documento_id))
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail="No autorizado") from exc
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ErrorAnthropic as exc:
        raise HTTPException(status_code=502, detail="El proveedor de extracción no está disponible") from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except (OSError, SQLAlchemyError) as exc:
        raise HTTPException(status_code=503, detail="Extracción documental no disponible") from exc


@router.get("/{documento_id}/extraccion", response_model=ExtraccionRespuesta)
def obtener_extraccion(documento_id: int, actor: ActorHabilitado,
                       servicio: ServicioDocumentosDep) -> ExtraccionRespuesta:
    try:
        return _extraccion_respuesta(servicio.obtener_extraccion(_actor(actor), documento_id))
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail="No autorizado") from exc
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=503, detail="Persistencia de extracción no disponible") from exc


@router.post("/{documento_id}/indexar")
def indexar_documento(documento_id: int, actor: ActorHabilitado, servicio: ServicioDocumentosDep,
                       rag: ServicioRAGDep) -> dict[str, int | str]:
    try:
        documento, contenido = servicio.obtener_para_indexar(_actor(actor), documento_id)
        rag_actor = Actor(str(actor["empleado_id"]), str(actor["rol"]))
        resultado = rag.ingestar(rag_actor, tipo=documento.tipo, nombre=documento.nombre,
                                 ruta=documento.ruta, contenido=contenido)
        return {"id": resultado, "estado": "indexado"}
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail="No autorizado") from exc
    except LookupError as exc:
        raise HTTPException(status_code=404, detail="Documento no encontrado") from exc
    except (ValueError, DocumentLoadError) as exc:
        raise HTTPException(status_code=422, detail="No se pudo procesar el documento") from exc
    except (OSError, SQLAlchemyError) as exc:
        raise HTTPException(status_code=503, detail="Indexación no disponible") from exc
