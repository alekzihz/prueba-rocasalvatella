"""Cliente HTTP del ERP de compras, sin reglas de negocio locales."""

import os
from time import sleep
from collections.abc import Callable, Mapping
from urllib.parse import quote

import httpx

from app.application.solicitudes import (
    ErpAutenticacion,
    ErpMutacionAmbigua,
    ErpNoDisponible,
    ErpNoEncontrado,
    ErpValidacion,
    FiltroSolicitudes,
)


class ErpProcurementHttp:
    def __init__(self, base_url: str, api_key: str, *, timeout: float = 5.0,
                 max_read_retries: int = 2, client: httpx.Client | None = None,
                 esperar: Callable[[float], None] = sleep) -> None:
        if not base_url.startswith(("http://", "https://")) or not api_key or timeout <= 0 or max_read_retries < 0:
            raise ValueError("Configuración ERP incompleta")
        self._url = base_url.rstrip("/")
        self._headers = {"X-API-Key": api_key, "Accept": "application/json"}
        self._timeout = timeout
        self._max_read_retries = max_read_retries
        self._client = client or httpx.Client(follow_redirects=False)
        self._esperar = esperar

    def close(self) -> None:
        """Libera el cliente HTTP cuando termina el ámbito de una petición."""

        self._client.close()

    def obtener_empleado(self, empleado_id: str) -> Mapping[str, object]:
        return self._get(f"/empleados/{quote(empleado_id, safe='')}")

    def obtener_sociedad(self, sociedad_id: str) -> Mapping[str, object]:
        sociedades = self._get("/sociedades")
        for sociedad in sociedades if isinstance(sociedades, list) else []:
            if isinstance(sociedad, dict) and sociedad.get("id") == sociedad_id:
                return sociedad
        raise ErpNoEncontrado(f"Sociedad {sociedad_id} no existe")

    def obtener_centro_coste(self, centro_coste: str) -> Mapping[str, object]:
        centros = self._get("/centros-coste")
        for centro in centros if isinstance(centros, list) else []:
            if isinstance(centro, dict) and centro.get("id") == centro_coste:
                return centro
        raise ErpNoEncontrado(f"Centro de coste {centro_coste} no existe")

    def obtener_proveedor(self, proveedor_id: str) -> Mapping[str, object]:
        return self._get(f"/proveedores/{quote(proveedor_id, safe='')}")

    def listar_proveedores(self, *, q: str | None = None,
                           sociedad_id: str | None = None) -> list[Mapping[str, object]]:
        params: dict[str, str] = {}
        if q:
            params["q"] = q
        if sociedad_id:
            params["sociedad_id"] = sociedad_id
        resultado = self._get("/proveedores", params=params)
        if not isinstance(resultado, list):
            raise ErpNoDisponible("Respuesta de proveedores no válida")
        return [item for item in resultado if isinstance(item, dict)]

    def listar_centros_coste(self, *, sociedad_id: str | None = None) -> list[Mapping[str, object]]:
        params = {"sociedad_id": sociedad_id} if sociedad_id else None
        resultado = self._get("/centros-coste", params=params)
        if not isinstance(resultado, list):
            raise ErpNoDisponible("Respuesta de centros de coste no válida")
        return [item for item in resultado if isinstance(item, dict)]

    def listar_solicitudes(self, filtros: FiltroSolicitudes) -> list[Mapping[str, object]]:
        params: dict[str, str] = {}
        if filtros.sociedad_id:
            params["sociedad_id"] = filtros.sociedad_id
        if filtros.proveedor_id:
            params["proveedor_id"] = filtros.proveedor_id
        if filtros.solicitante_id:
            params["solicitante_id"] = filtros.solicitante_id
        if filtros.estado:
            params["estado"] = filtros.estado
        if filtros.desde:
            params["desde"] = filtros.desde.isoformat()
        resultado = self._get("/solicitudes", params=params)
        if not isinstance(resultado, list):
            raise ErpNoDisponible("Respuesta de solicitudes no válida")
        return [item for item in resultado if isinstance(item, dict)]

    def obtener_solicitud(self, solicitud_id: str) -> Mapping[str, object]:
        return self._get(f"/solicitudes/{quote(solicitud_id, safe='')}")

    def crear_solicitud(self, datos: Mapping[str, object]) -> Mapping[str, object]:
        return self._mutate("POST", "/solicitudes", datos)

    def actualizar_solicitud(self, solicitud_id: str, datos: Mapping[str, object]) -> Mapping[str, object]:
        return self._mutate("PATCH", f"/solicitudes/{quote(solicitud_id, safe='')}", datos)

    def _get(self, ruta: str, *, params: Mapping[str, str] | None = None) -> Mapping[str, object] | list[object]:
        for intento in range(self._max_read_retries + 1):
            try:
                respuesta = self._client.get(self._url + ruta, params=params, headers=self._headers, timeout=self._timeout)
            except httpx.TimeoutException as exc:
                if intento < self._max_read_retries:
                    continue
                raise ErpNoDisponible("El ERP agotó el tiempo de consulta") from exc
            except httpx.RequestError as exc:
                if intento < self._max_read_retries:
                    continue
                raise ErpNoDisponible("El ERP no está disponible") from exc
            if respuesta.status_code == 503 and intento < self._max_read_retries:
                self._esperar(_retry_after(respuesta))
                continue
            return self._respuesta(respuesta)
        raise ErpNoDisponible("El ERP no está disponible")

    def _mutate(self, metodo: str, ruta: str, datos: Mapping[str, object]) -> Mapping[str, object]:
        try:
            respuesta = self._client.request(metodo, self._url + ruta, json=dict(datos), headers=self._headers, timeout=self._timeout)
        except httpx.RequestError as exc:
            raise ErpMutacionAmbigua("El resultado de la mutación ERP es ambiguo") from exc
        if respuesta.status_code == 503 or 500 <= respuesta.status_code < 600:
            raise ErpMutacionAmbigua("El resultado de la mutación ERP es ambiguo")
        return self._respuesta(respuesta)

    @staticmethod
    def _respuesta(respuesta: httpx.Response) -> Mapping[str, object] | list[object]:
        if respuesta.status_code in {401, 403}:
            raise ErpAutenticacion("El ERP rechazó la clave de integración")
        if respuesta.status_code == 404:
            raise ErpNoEncontrado("Recurso no encontrado en ERP")
        if respuesta.status_code == 422:
            raise ErpValidacion("El ERP rechazó los datos de la solicitud")
        if respuesta.status_code < 200 or respuesta.status_code >= 300:
            raise ErpNoDisponible("El ERP devolvió un error no esperado")
        try:
            contenido = respuesta.json()
        except ValueError as exc:
            raise ErpNoDisponible("El ERP devolvió una respuesta no válida") from exc
        if not isinstance(contenido, (dict, list)):
            raise ErpNoDisponible("El ERP devolvió una respuesta no válida")
        return contenido


def _retry_after(respuesta: httpx.Response) -> float:
    valor = respuesta.headers.get("Retry-After", "1")
    try:
        return min(max(float(valor), 0.0), 5.0)
    except ValueError:
        return 1.0


def crear_erp_desde_entorno() -> ErpProcurementHttp:
    return ErpProcurementHttp(
        os.environ.get("ERP_BASE_URL", "http://127.0.0.1:8100"),
        os.environ.get("ERP_API_KEY", ""),
        timeout=float(os.environ.get("ERP_TIMEOUT_SECONDS", "5")),
        max_read_retries=int(os.environ.get("ERP_READ_RETRIES", "2")),
    )
