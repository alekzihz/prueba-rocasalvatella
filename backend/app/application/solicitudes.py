"""Casos de uso de solicitudes; el ERP entra únicamente por un puerto."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from decimal import Decimal, InvalidOperation
import hashlib
import json
from typing import Literal, Mapping, Protocol

from app.domain.solicitudes import (
    EstadoSolicitud,
    EvaluacionSolicitud,
    SolicitudExistente,
    evaluar_solicitud,
    validar_decision,
)


class ErrorERP(Exception):
    """Base de errores públicos del puerto ERP."""


class ErpNoDisponible(ErrorERP):
    pass


class ErpAutenticacion(ErrorERP):
    pass


class ErpNoEncontrado(ErrorERP):
    pass


class ErpValidacion(ErrorERP):
    pass


class ErpMutacionAmbigua(ErrorERP):
    pass


class OperacionIndeterminada(ErrorERP):
    pass


class IdempotenciaConflictiva(ValueError):
    pass


class ActorNoVinculado(LookupError):
    pass


@dataclass(frozen=True)
class ActorSolicitud:
    empleado_id: str
    email: str
    rol: str


@dataclass(frozen=True)
class NuevaSolicitud:
    sociedad_id: str
    proveedor_id: str
    descripcion: str
    importe_sin_iva: Decimal
    centro_coste: str
    tipo: Literal["puntual", "recurrente_anual"]


@dataclass(frozen=True)
class FiltroSolicitudes:
    sociedad_id: str | None = None
    proveedor_id: str | None = None
    solicitante_id: str | None = None
    estado: EstadoSolicitud | None = None
    desde: datetime | None = None


@dataclass(frozen=True)
class AprobacionSolicitud:
    empleado_id: str
    rol: str
    fecha: datetime | None


@dataclass(frozen=True)
class HistorialSolicitud:
    fecha: datetime
    de: str
    a: str
    comentario: str | None


@dataclass(frozen=True)
class SolicitudVista:
    id: str
    sociedad_id: str
    proveedor_id: str
    solicitante_id: str
    descripcion: str
    importe_sin_iva: Decimal
    centro_coste: str
    tipo: str
    estado: EstadoSolicitud
    creada_en: datetime
    aprobaciones: list[AprobacionSolicitud] = field(default_factory=list)
    historial: list[HistorialSolicitud] = field(default_factory=list)


class ErpProcurementGateway(Protocol):
    def obtener_empleado(self, empleado_id: str) -> Mapping[str, object]: ...
    def obtener_sociedad(self, sociedad_id: str) -> Mapping[str, object]: ...
    def obtener_centro_coste(self, centro_coste: str) -> Mapping[str, object]: ...
    def obtener_proveedor(self, proveedor_id: str) -> Mapping[str, object]: ...
    def listar_solicitudes(self, filtros: FiltroSolicitudes) -> list[Mapping[str, object]]: ...
    def obtener_solicitud(self, solicitud_id: str) -> Mapping[str, object]: ...
    def crear_solicitud(self, datos: Mapping[str, object]) -> Mapping[str, object]: ...
    def actualizar_solicitud(self, solicitud_id: str, datos: Mapping[str, object]) -> Mapping[str, object]: ...


class IdempotencyStore(Protocol):
    def obtener(self, clave: str, huella: str) -> SolicitudVista | None: ...
    def guardar(self, clave: str, huella: str, resultado: SolicitudVista) -> None: ...


class ServicioSolicitudes:
    def __init__(self, erp: ErpProcurementGateway, idempotencia: IdempotencyStore) -> None:
        self._erp = erp
        self._idempotencia = idempotencia

    def listar(self, actor: ActorSolicitud, filtros: FiltroSolicitudes) -> list[SolicitudVista]:
        self._validar_actor(actor)
        filtros_efectivos = filtros
        if actor.rol == "solicitante":
            empleado = self._empleado(actor)
            sociedad_actor = _texto(empleado, "sociedad_id")
            if filtros.sociedad_id and filtros.sociedad_id != sociedad_actor:
                return []
            filtros_efectivos = FiltroSolicitudes(
                sociedad_id=sociedad_actor,
                proveedor_id=filtros.proveedor_id,
                solicitante_id=actor.empleado_id,
                estado=filtros.estado,
                desde=filtros.desde,
            )
        elif filtros.solicitante_id and actor.rol not in {"comprador", "legal", "responsable"}:
            return []
        # El ERP puede devolver un estado final incoherente con las aprobaciones
        # requeridas. Proyectamos primero el estado efectivo y filtramos después.
        filtros_erp = FiltroSolicitudes(
            sociedad_id=filtros_efectivos.sociedad_id,
            proveedor_id=filtros_efectivos.proveedor_id,
            solicitante_id=filtros_efectivos.solicitante_id,
            estado=None,
            desde=filtros_efectivos.desde,
        )
        solicitudes = [_vista(item) for item in self._erp.listar_solicitudes(filtros_erp)]
        return [item for item in solicitudes if filtros.estado is None or item.estado == filtros.estado]

    def obtener(self, actor: ActorSolicitud, solicitud_id: str) -> SolicitudVista:
        self._validar_actor(actor)
        resultados = self.listar(actor, FiltroSolicitudes())
        for solicitud in resultados:
            if solicitud.id == solicitud_id:
                return solicitud
        raise LookupError("Solicitud no encontrada")

    def crear(self, actor: ActorSolicitud, solicitud: NuevaSolicitud, clave_idempotencia: str) -> SolicitudVista:
        self._validar_actor(actor)
        if actor.rol == "responsable":
            raise PermissionError("La cuenta responsable local no puede crear solicitudes ERP")
        empleado = self._empleado(actor)
        sociedad_actor = _texto(empleado, "sociedad_id")
        if solicitud.sociedad_id != sociedad_actor:
            raise PermissionError("La sociedad no pertenece al actor autenticado")
        self._validar_referencias(solicitud)
        proveedor = self._erp.obtener_proveedor(solicitud.proveedor_id)
        existentes = self._existentes(solicitud.sociedad_id, solicitud.proveedor_id)
        evaluacion = evaluar_solicitud(
            sociedad_id=solicitud.sociedad_id,
            proveedor_id=solicitud.proveedor_id,
            importe_sin_iva=solicitud.importe_sin_iva,
            tipo=solicitud.tipo,
            proveedor_homologado=_booleano(proveedor, "homologado"),
            existentes=existentes,
        )
        datos = {
            "sociedad_id": solicitud.sociedad_id,
            "proveedor_id": solicitud.proveedor_id,
            "solicitante_id": actor.empleado_id,
            "descripcion": solicitud.descripcion,
            "importe_sin_iva": float(solicitud.importe_sin_iva),
            "centro_coste": solicitud.centro_coste,
            "tipo": solicitud.tipo,
            "estado": evaluacion.estado_inicial,
            "aprobaciones": [],
        }
        huella = _huella("crear", actor.empleado_id, datos)
        anterior = self._idempotencia.obtener(clave_idempotencia, huella)
        if anterior is not None:
            return anterior
        try:
            resultado = self._erp.crear_solicitud(datos)
        except ErpMutacionAmbigua:
            resultado = self._reconciliar_creacion(datos)
        vista = _vista(resultado)
        self._idempotencia.guardar(clave_idempotencia, huella, vista)
        return vista

    def decidir(
        self,
        actor: ActorSolicitud,
        solicitud_id: str,
        decision: Literal["aprobar", "rechazar"],
        comentario: str | None,
        clave_idempotencia: str,
    ) -> SolicitudVista:
        self._validar_actor(actor)
        actual = self.obtener(actor, solicitud_id)
        if actor.rol not in {"comprador", "legal"}:
            raise PermissionError("El actor no puede aprobar o rechazar solicitudes")
        proveedor = self._erp.obtener_proveedor(actual.proveedor_id)
        existentes = [
            _existente(item) for item in self._erp.listar_solicitudes(
                FiltroSolicitudes(sociedad_id=actual.sociedad_id, proveedor_id=actual.proveedor_id)
            ) if item.get("id") != actual.id
        ]
        evaluacion = evaluar_solicitud(
            sociedad_id=actual.sociedad_id,
            proveedor_id=actual.proveedor_id,
            importe_sin_iva=actual.importe_sin_iva,
            tipo=actual.tipo,  # type: ignore[arg-type]
            proveedor_homologado=_booleano(proveedor, "homologado"),
            existentes=existentes,
        )
        roles_aprobados = {aprobacion.rol for aprobacion in actual.aprobaciones}
        nuevo_estado = validar_decision(
            estado=actual.estado,
            aprobaciones=evaluacion.aprobaciones,
            roles_aprobados=roles_aprobados,
            rol_actor=actor.rol,
            decision=decision,
        )
        datos = {
            "estado": nuevo_estado,
            "aprobacion": {"empleado_id": actor.empleado_id, "rol": actor.rol},
            "comentario": comentario,
        }
        huella = _huella("decidir", actor.empleado_id, {"id": solicitud_id, **datos})
        anterior = self._idempotencia.obtener(clave_idempotencia, huella)
        if anterior is not None:
            return anterior
        try:
            resultado = self._erp.actualizar_solicitud(solicitud_id, datos)
        except ErpMutacionAmbigua:
            resultado = self._reconciliar_decision(solicitud_id, nuevo_estado, actor.empleado_id)
        vista = _vista(resultado)
        self._idempotencia.guardar(clave_idempotencia, huella, vista)
        return vista

    def evaluar(self, actor: ActorSolicitud, solicitud: NuevaSolicitud) -> EvaluacionSolicitud:
        """Expone la evaluación sin mutar el ERP para la pantalla de resumen."""
        self._validar_actor(actor)
        self._validar_referencias(solicitud)
        proveedor = self._erp.obtener_proveedor(solicitud.proveedor_id)
        return evaluar_solicitud(
            sociedad_id=solicitud.sociedad_id,
            proveedor_id=solicitud.proveedor_id,
            importe_sin_iva=solicitud.importe_sin_iva,
            tipo=solicitud.tipo,
            proveedor_homologado=_booleano(proveedor, "homologado"),
            existentes=self._existentes(solicitud.sociedad_id, solicitud.proveedor_id),
        )

    def _existentes(self, sociedad_id: str, proveedor_id: str) -> list[SolicitudExistente]:
        return [_existente(item) for item in self._erp.listar_solicitudes(
            FiltroSolicitudes(sociedad_id=sociedad_id, proveedor_id=proveedor_id)
        )]

    def _validar_referencias(self, solicitud: NuevaSolicitud) -> None:
        sociedad = self._erp.obtener_sociedad(solicitud.sociedad_id)
        proveedor = self._erp.obtener_proveedor(solicitud.proveedor_id)
        centro = self._erp.obtener_centro_coste(solicitud.centro_coste)
        if _texto(proveedor, "sociedad_id") != _texto(sociedad, "id"):
            raise ValueError("El proveedor no pertenece a la sociedad")
        if _texto(centro, "sociedad_id") != _texto(sociedad, "id"):
            raise ValueError("El centro de coste no pertenece a la sociedad")
        if len(solicitud.descripcion.strip()) < 3 or len(solicitud.descripcion.strip()) > 500:
            raise ValueError("La descripción debe tener entre 3 y 500 caracteres")
        if solicitud.importe_sin_iva <= 0 or not solicitud.importe_sin_iva.is_finite():
            raise ValueError("El importe debe ser mayor que cero")

    def _empleado(self, actor: ActorSolicitud) -> Mapping[str, object]:
        try:
            return self._erp.obtener_empleado(actor.empleado_id)
        except ErpNoEncontrado as exc:
            raise ActorNoVinculado("El actor no está vinculado a un empleado ERP") from exc

    @staticmethod
    def _validar_actor(actor: ActorSolicitud) -> None:
        if not actor.empleado_id or not actor.email or actor.rol not in {"solicitante", "comprador", "legal", "responsable"}:
            raise PermissionError("Actor no válido")

    def _reconciliar_creacion(self, datos: Mapping[str, object]) -> Mapping[str, object]:
        filtros = FiltroSolicitudes(
            sociedad_id=str(datos["sociedad_id"]),
            proveedor_id=str(datos["proveedor_id"]),
            solicitante_id=str(datos["solicitante_id"]),
        )
        candidatos = [item for item in self._erp.listar_solicitudes(filtros) if _coincide_creacion(item, datos)]
        if len(candidatos) == 1:
            return candidatos[0]
        if len(candidatos) > 1:
            raise OperacionIndeterminada("El ERP devuelve varios resultados compatibles")
        try:
            return self._erp.crear_solicitud(datos)
        except ErpMutacionAmbigua as exc:
            raise OperacionIndeterminada("No se pudo determinar el resultado de la creación") from exc

    def _reconciliar_decision(self, solicitud_id: str, estado: str, empleado_id: str) -> Mapping[str, object]:
        resultado = self._erp.obtener_solicitud(solicitud_id)
        aprobaciones = resultado.get("aprobaciones", [])
        coincide = (resultado.get("estado") == estado
                    and any(isinstance(item, Mapping) and item.get("empleado_id") == empleado_id for item in aprobaciones))
        if coincide:
            return resultado
        raise OperacionIndeterminada("No se pudo determinar el resultado de la decisión")


def _huella(operacion: str, actor: str, datos: Mapping[str, object]) -> str:
    serializado = json.dumps({"operacion": operacion, "actor": actor, "datos": datos}, sort_keys=True, default=str)
    return hashlib.sha256(serializado.encode()).hexdigest()


def _existente(datos: Mapping[str, object]) -> SolicitudExistente:
    return SolicitudExistente(
        sociedad_id=_texto(datos, "sociedad_id"),
        proveedor_id=_texto(datos, "proveedor_id"),
        importe_sin_iva=_decimal(datos.get("importe_sin_iva")),
        tipo=_texto(datos, "tipo"),  # type: ignore[arg-type]
        estado=_texto(datos, "estado"),  # type: ignore[arg-type]
        creada_en=_fecha(datos, "creada_en"),
    )


def _vista(datos: Mapping[str, object]) -> SolicitudVista:
    raw_aprobaciones = datos.get("aprobaciones", [])
    raw_historial = datos.get("historial", [])
    aprobaciones = [
        AprobacionSolicitud(_texto(item, "empleado_id"), _texto(item, "rol"), _fecha_opcional(item, "fecha"))
        for item in raw_aprobaciones if isinstance(item, Mapping)
    ]
    importe = _decimal(datos.get("importe_sin_iva"))
    estado = _texto(datos, "estado")
    roles_aprobados = {aprobacion.rol for aprobacion in aprobaciones}
    if (estado == "aprobada" and importe > Decimal("50000")
            and not {"comprador", "legal"}.issubset(roles_aprobados)):
        estado = "pendiente_aprobacion"
    return SolicitudVista(
        id=_texto(datos, "id"), sociedad_id=_texto(datos, "sociedad_id"), proveedor_id=_texto(datos, "proveedor_id"),
        solicitante_id=_texto(datos, "solicitante_id"), descripcion=_texto(datos, "descripcion"),
        importe_sin_iva=importe, centro_coste=_texto(datos, "centro_coste"),
        tipo=_texto(datos, "tipo"), estado=estado, creada_en=_fecha(datos, "creada_en"),
        aprobaciones=aprobaciones,
        historial=[HistorialSolicitud(_fecha(item, "fecha"), _texto(item, "de"), _texto(item, "a"), _texto_opcional(item, "comentario"))
                   for item in raw_historial if isinstance(item, Mapping)],
    )


def _coincide_creacion(datos: Mapping[str, object], esperado: Mapping[str, object]) -> bool:
    return (
        datos.get("sociedad_id") == esperado.get("sociedad_id")
        and datos.get("proveedor_id") == esperado.get("proveedor_id")
        and datos.get("solicitante_id") == esperado.get("solicitante_id")
        and datos.get("descripcion") == esperado.get("descripcion")
        and Decimal(str(datos.get("importe_sin_iva"))) == Decimal(str(esperado.get("importe_sin_iva")))
        and datos.get("centro_coste") == esperado.get("centro_coste")
        and datos.get("tipo") == esperado.get("tipo")
        and datos.get("estado") == esperado.get("estado")
    )


def _texto(datos: Mapping[str, object], clave: str) -> str:
    valor = datos.get(clave)
    if not isinstance(valor, str) or not valor:
        raise ValueError(f"El ERP no devolvió {clave}")
    return valor


def _texto_opcional(datos: Mapping[str, object], clave: str) -> str | None:
    valor = datos.get(clave)
    return valor if isinstance(valor, str) else None


def _booleano(datos: Mapping[str, object], clave: str) -> bool:
    valor = datos.get(clave)
    if not isinstance(valor, bool):
        raise ValueError(f"El ERP no devolvió {clave}")
    return valor


def _decimal(valor: object) -> Decimal:
    try:
        resultado = Decimal(str(valor))
    except (InvalidOperation, ValueError):
        raise ValueError("El ERP devolvió un importe no válido") from None
    if not resultado.is_finite():
        raise ValueError("El ERP devolvió un importe no válido")
    return resultado


def _fecha(datos: Mapping[str, object], clave: str) -> datetime:
    valor = datos.get(clave)
    if not isinstance(valor, str):
        raise ValueError(f"El ERP no devolvió {clave}")
    try:
        return datetime.fromisoformat(valor.replace("Z", "+00:00"))
    except ValueError:
        raise ValueError(f"El ERP devolvió una fecha no válida en {clave}") from None


def _fecha_opcional(datos: Mapping[str, object], clave: str) -> datetime | None:
    if datos.get(clave) is None:
        return None
    return _fecha(datos, clave)
