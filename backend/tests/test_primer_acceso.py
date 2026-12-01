"""Reglas del primer acceso y cambio de credenciales."""

import unittest

from fastapi import HTTPException
from pydantic import SecretStr

from app.adapters.inbound.rest.routers.auth import CambioPassword, cambiar_password
from app.adapters.outbound.identidad_postgres import PasswordScrypt
from app.application.identidad import Cuenta, ServicioIdentidad
from app.security.auth import actor_habilitado, hash_password, verify_password


class RepositorioFalso:
    def __init__(self):
        self.password_hash = hash_password("temporal")
        self.primer_acceso = True
        self.confirmaciones = 0

    def buscar_empleado(self, empleado_id):
        return Cuenta(empleado_id, self.password_hash, True)

    def actualizar_password(self, empleado_id, hash_anterior, nuevo_hash):
        if hash_anterior != self.password_hash:
            return False
        self.password_hash = nuevo_hash
        self.primer_acceso = False
        self.confirmaciones += 1
        return True


class TestPrimerAcceso(unittest.TestCase):
    def setUp(self):
        self.repo = RepositorioFalso()
        self.identidad = ServicioIdentidad(self.repo, PasswordScrypt())
        self.actor = {"empleado_id": "EMP-1", "rol": "comprador", "primer_acceso": True}

    def test_bloquea_operaciones_hasta_cambiar_contrasena(self):
        with self.assertRaises(HTTPException) as error:
            actor_habilitado(self.actor)
        self.assertEqual(error.exception.status_code, 403)
        cambiar_password(CambioPassword(password_actual=SecretStr("temporal"),
                                      password_nueva=SecretStr("nueva")), self.actor, self.identidad)
        self.assertFalse(self.repo.primer_acceso)
        self.assertTrue(verify_password("nueva", self.repo.password_hash))
        self.assertEqual(self.repo.confirmaciones, 1)
        self.actor["primer_acceso"] = False
        self.assertEqual(actor_habilitado(self.actor), self.actor)

    def test_secreto_incorrecto_no_actualiza(self):
        anterior = self.repo.password_hash
        with self.assertRaises(HTTPException) as error:
            cambiar_password(CambioPassword(password_actual=SecretStr("incorrecta"),
                                          password_nueva=SecretStr("nueva")), self.actor, self.identidad)
        self.assertEqual(error.exception.status_code, 401)
        self.assertEqual(self.repo.password_hash, anterior)
        self.assertTrue(self.repo.primer_acceso)
        self.assertEqual(self.repo.confirmaciones, 0)

    def test_rechaza_contrasena_nueva_vacia_sin_actualizar(self):
        anterior = self.repo.password_hash
        with self.assertRaises(HTTPException) as error:
            cambiar_password(CambioPassword(password_actual=SecretStr("temporal"),
                                          password_nueva=SecretStr("")), self.actor, self.identidad)
        self.assertEqual(error.exception.status_code, 422)
        self.assertEqual(self.repo.password_hash, anterior)
        self.assertTrue(self.repo.primer_acceso)
        self.assertEqual(self.repo.confirmaciones, 0)
