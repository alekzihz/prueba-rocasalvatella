"""Rutas de autenticación con cuentas locales de demo."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, SecretStr
from app.adapters.outbound.identidad_postgres import IdentidadPostgres, PasswordScrypt
from app.application.identidad import CredencialesInvalidas, ServicioIdentidad
from app.security.auth import Actor, Credentials
from app.security.auth import DbSession

router = APIRouter(prefix="/auth", tags=["autenticación"])


class Login(BaseModel):
    email: EmailStr
    password: SecretStr


class CambioPassword(BaseModel):
    password_actual: SecretStr
    password_nueva: SecretStr


def obtener_identidad(session: DbSession) -> ServicioIdentidad:
    return ServicioIdentidad(IdentidadPostgres(session), PasswordScrypt())


IdentidadDep = Annotated[ServicioIdentidad, Depends(obtener_identidad)]


@router.post("/login")
def login(datos: Login, identidad: IdentidadDep) -> dict[str, str | int]:
    try:
        token = identidad.login(str(datos.email), datos.password.get_secret_value())
    except CredencialesInvalidas as exc:
        raise HTTPException(status_code=401, detail="Credenciales incorrectas") from exc
    return {"access_token": token, "token_type": "bearer", "expires_in": 2700}


@router.get("/me")
def me(actor: Actor) -> dict[str, str | bool]:
    return actor


@router.post("/cambiar-password", status_code=204)
def cambiar_password(datos: CambioPassword, actor: Actor, identidad: IdentidadDep) -> None:
    try:
        identidad.cambiar_password(str(actor["empleado_id"]), datos.password_actual.get_secret_value(),
                                   datos.password_nueva.get_secret_value())
    except CredencialesInvalidas as exc:
        raise HTTPException(status_code=401, detail="Credenciales incorrectas") from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/logout", status_code=204)
def logout(actor: Actor, credentials: Credentials, identidad: IdentidadDep) -> None:
    del actor
    if credentials is not None:
        identidad.logout(credentials.credentials)
