"""Adaptadores ERP y PostgreSQL para la importación de cuentas demo."""

from urllib.parse import quote

import httpx
from sqlalchemy import func, select

from app.application.cuentas_demo import CuentaDemo
from app.security.auth import hash_password
from app.security.models import Usuario


class EmpleadosERP:
    def __init__(self, base_url: str, api_key: str) -> None:
        if not base_url.startswith(("http://", "https://")) or not api_key:
            raise ValueError("Configuración ERP incompleta")
        self._url = base_url.rstrip("/")
        self._api_key = api_key

    def existe(self, empleado_id: str) -> bool:
        try:
            respuesta = httpx.get(f"{self._url}/empleados/{quote(empleado_id, safe='')}",
                                  headers={"X-API-Key": self._api_key}, timeout=5.0,
                                  follow_redirects=False)
            return respuesta.status_code == 200 and respuesta.json().get("id") == empleado_id
        except (httpx.HTTPError, ValueError, AttributeError):
            return False


class CuentasPostgres:
    def __init__(self, sesiones) -> None:
        self._sesiones = sesiones

    def crear_si_no_existe(self, cuenta: CuentaDemo, password_inicial: str) -> bool:
        with self._sesiones.begin() as sesion:
            existentes = sesion.scalars(select(Usuario).where(
                (Usuario.empleado_id == cuenta.empleado_id) |
                (func.lower(Usuario.email) == cuenta.email.lower())
            )).all()
            if existentes:
                if (len(existentes) != 1 or existentes[0].empleado_id != cuenta.empleado_id
                        or existentes[0].email.casefold() != cuenta.email.casefold()
                        or existentes[0].rol != cuenta.rol):
                    raise ValueError("La cuenta existente no coincide con los datos importados")
                return False
            sesion.add(Usuario(empleado_id=cuenta.empleado_id, email=cuenta.email,
                               rol=cuenta.rol, activo=True, primer_acceso=True,
                               password_hash=hash_password(password_inicial)))
            return True
