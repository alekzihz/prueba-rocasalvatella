"""Casos de uso de consulta compartidos por REST, MCP y el asistente."""

from dataclasses import dataclass
from datetime import date
from typing import Mapping, Protocol

from app.domain.permisos import puede_consultar


@dataclass(frozen=True)
class ActorConsulta:
    empleado_id: str
    email: str
    rol: str


@dataclass(frozen=True)
class ProveedorVista:
    id: str
    nombre: str
    cif: str | None
    sociedad_id: str
    homologado: bool


@dataclass(frozen=True)
class CentroCosteVista:
    id: str
    nombre: str
    sociedad_id: str


@dataclass(frozen=True)
class ContratoVista:
    id: int
    nombre: str
    proveedor: str | None
    objeto: str | None
    fecha_inicio: date | None
    fecha_fin: date | None


class GatewayConsultas(Protocol):
    def listar_proveedores(self, *, q: str | None = None,
                           sociedad_id: str | None = None) -> list[Mapping[str, object]]: ...
    def listar_centros_coste(self, *, sociedad_id: str | None = None) -> list[Mapping[str, object]]: ...


class RepositorioContratosConsulta(Protocol):
    def listar_resumen(self, *, q: str | None = None) -> list[ContratoVista]: ...


class ServicioConsultas:
    def __init__(self, gateway: GatewayConsultas, contratos: RepositorioContratosConsulta) -> None:
        self._gateway = gateway
        self._contratos = contratos

    def listar_proveedores(self, actor: ActorConsulta, *, q: str | None = None,
                           sociedad_id: str | None = None) -> list[ProveedorVista]:
        self._validar_actor(actor)
        q = _filtro(q, "La búsqueda de proveedor no puede superar 100 caracteres")
        sociedad_id = _filtro(sociedad_id, "La sociedad no puede superar 80 caracteres")
        return [_proveedor(item) for item in self._gateway.listar_proveedores(q=q, sociedad_id=sociedad_id)]

    def listar_centros_coste(self, actor: ActorConsulta, *, sociedad_id: str | None = None) -> list[CentroCosteVista]:
        self._validar_actor(actor)
        sociedad_id = _filtro(sociedad_id, "La sociedad no puede superar 80 caracteres")
        return [_centro_coste(item) for item in self._gateway.listar_centros_coste(sociedad_id=sociedad_id)]

    def listar_contratos(self, actor: ActorConsulta, *, q: str | None = None) -> list[ContratoVista]:
        self._validar_actor(actor)
        q = _filtro(q, "La búsqueda contractual no puede superar 100 caracteres")
        return self._contratos.listar_resumen(q=q)

    @staticmethod
    def _validar_actor(actor: ActorConsulta) -> None:
        if not actor.empleado_id or not actor.email or not puede_consultar(actor.rol):
            raise PermissionError("Actor no autorizado para consultar")


def _filtro(valor: str | None, mensaje: str) -> str | None:
    if valor is None:
        return None
    limpio = valor.strip()
    if len(limpio) > (100 if "búsqueda" in mensaje else 80):
        raise ValueError(mensaje)
    return limpio or None


def _proveedor(datos: Mapping[str, object]) -> ProveedorVista:
    return ProveedorVista(
        id=_texto(datos, "id"),
        nombre=_texto(datos, "nombre"),
        cif=_texto_opcional(datos, "cif"),
        sociedad_id=_texto(datos, "sociedad_id"),
        homologado=_booleano(datos, "homologado"),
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


def _centro_coste(datos: Mapping[str, object]) -> CentroCosteVista:
    return CentroCosteVista(
        id=_texto(datos, "id"), nombre=_texto(datos, "nombre"), sociedad_id=_texto(datos, "sociedad_id"),
    )
