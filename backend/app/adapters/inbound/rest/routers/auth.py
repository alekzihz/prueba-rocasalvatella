"""Rutas de autenticación con cuentas locales de demo."""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, EmailStr, SecretStr
from sqlalchemy import func, select
from app.security.auth import Actor, Credentials, emitir_sesion, revocar_sesion, verify_password
from app.security.auth import DbSession
from app.security.models import Usuario

router = APIRouter(prefix="/auth", tags=["autenticación"])


class Login(BaseModel):
    email: EmailStr
    password: SecretStr


@router.post("/login")
def login(datos: Login, session: DbSession) -> dict[str, str | int]:
    user = session.scalar(select(Usuario).where(func.lower(Usuario.email) == str(datos.email).lower()))
    if user is None or not user.activo or not verify_password(datos.password.get_secret_value(), user.password_hash):
        raise HTTPException(status_code=401, detail="Credenciales incorrectas")
    return {"access_token": emitir_sesion(user.empleado_id, session), "token_type": "bearer", "expires_in": 2700}


@router.get("/me")
def me(actor: Actor) -> dict[str, str]:
    return actor


@router.post("/logout", status_code=204)
def logout(actor: Actor, credentials: Credentials, session: DbSession) -> None:
    del actor
    if credentials is not None:
        revocar_sesion(credentials.credentials, session)
