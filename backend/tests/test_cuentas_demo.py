"""Importación de cuentas ERP y excepción de la cuenta local responsable."""

import unittest

from app.application.cuentas_demo import CuentaDemo, ImportadorCuentas


class EmpleadosFalsos:
    def __init__(self):
        self.consultados = []

    def existe(self, empleado_id):
        self.consultados.append(empleado_id)
        return empleado_id == "E-01"


class CuentasFalsas:
    def __init__(self):
        self.cuentas = set()

    def crear_si_no_existe(self, cuenta, password_inicial):
        if cuenta.empleado_id in self.cuentas:
            return False
        self.cuentas.add(cuenta.empleado_id)
        return True


class TestCuentasDemo(unittest.TestCase):
    def test_importacion_verifica_erp_y_no_consulta_responsable_local(self):
        empleados = EmpleadosFalsos()
        cuentas = CuentasFalsas()
        servicio = ImportadorCuentas(empleados, cuentas)
        entradas = [CuentaDemo("E-01", "uno@example.invalid", "solicitante"),
                    CuentaDemo("E-02", "dos@example.invalid", "legal"),
                    CuentaDemo("E-05", "responsable@brezo.com", "responsable")]
        self.assertEqual(servicio.importar(entradas, "temporal"), (2, 0, 1))
        self.assertEqual(empleados.consultados, ["E-01", "E-02"])
        self.assertEqual(servicio.importar(entradas, "distinta"), (0, 2, 1))
