"""Casos de uso de identidad sin dependencias de HTTP o persistencia."""

from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class Cuenta:
    empleado_id: str
    password_hash: str
    activo: bool


class RepositorioIdentidad(Protocol):
    def buscar_email(self, email: str) -> Cuenta | None: ...
    def buscar_empleado(self, empleado_id: str) -> Cuenta | None: ...
    def iniciar_sesion(self, empleado_id: str) -> str: ...
    def actualizar_password(self, empleado_id: str, hash_anterior: str, nuevo_hash: str) -> bool: ...
    def revocar(self, token: str) -> None: ...


class ProteccionPassword(Protocol):
    def verificar(self, password: str, password_hash: str) -> bool: ...
    def crear_hash(self, password: str) -> str: ...


class CredencialesInvalidas(Exception):
    pass


class ServicioIdentidad:
    def __init__(self, repositorio: RepositorioIdentidad, passwords: ProteccionPassword) -> None:
        self._repositorio = repositorio
        self._passwords = passwords

    def login(self, email: str, password: str) -> str:
        cuenta = self._repositorio.buscar_email(email)
        if cuenta is None or not cuenta.activo or not self._passwords.verificar(password, cuenta.password_hash):
            raise CredencialesInvalidas()
        return self._repositorio.iniciar_sesion(cuenta.empleado_id)

    def cambiar_password(self, empleado_id: str, actual: str, nueva: str) -> None:
        cuenta = self._repositorio.buscar_empleado(empleado_id)
        if cuenta is None or not cuenta.activo or not self._passwords.verificar(actual, cuenta.password_hash):
            raise CredencialesInvalidas()
        if not nueva:
            raise ValueError("La contraseña nueva no puede estar vacía")
        if nueva == actual:
            raise ValueError("La contraseña nueva debe ser distinta")
        nuevo_hash = self._passwords.crear_hash(nueva)
        if not self._repositorio.actualizar_password(empleado_id, cuenta.password_hash, nuevo_hash):
            raise CredencialesInvalidas()

    def logout(self, token: str) -> None:
        self._repositorio.revocar(token)
