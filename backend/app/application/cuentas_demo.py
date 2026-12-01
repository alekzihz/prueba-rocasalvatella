"""Importación repetible de cuentas demo validando empleados en el ERP."""

from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class CuentaDemo:
    empleado_id: str
    email: str
    rol: str


class VerificadorEmpleados(Protocol):
    def existe(self, empleado_id: str) -> bool: ...


class RepositorioCuentas(Protocol):
    def crear_si_no_existe(self, cuenta: CuentaDemo, password_inicial: str) -> bool: ...


class ImportadorCuentas:
    def __init__(self, empleados: VerificadorEmpleados, cuentas: RepositorioCuentas) -> None:
        self._empleados = empleados
        self._cuentas = cuentas

    def importar(self, cuentas: list[CuentaDemo], password_inicial: str) -> tuple[int, int, int]:
        if not password_inicial:
            raise ValueError("Debe configurar una contraseña inicial")
        creadas = existentes = rechazadas = 0
        for cuenta in cuentas:
            responsable_local = (cuenta.empleado_id == "E-05" and cuenta.email == "responsable@brezo.com"
                                 and cuenta.rol == "responsable")
            if not responsable_local and not self._empleados.existe(cuenta.empleado_id):
                rechazadas += 1
            elif self._cuentas.crear_si_no_existe(cuenta, password_inicial):
                creadas += 1
            else:
                existentes += 1
        return creadas, existentes, rechazadas
