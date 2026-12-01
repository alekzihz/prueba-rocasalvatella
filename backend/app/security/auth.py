"""Sesiones bearer y verificación de credenciales locales."""

from __future__ import annotations

import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.security.database import obtener_sesion
from app.security.models import Sesion, Usuario

bearer = HTTPBearer(auto_error=False)
Credentials = Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]
DbSession = Annotated[Session, Depends(obtener_sesion)]


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
    return f"scrypt${salt.hex()}${digest.hex()}"


def verify_password(password: str, encoded: str) -> bool:
    try:
        algorithm, salt_hex, digest_hex = encoded.split("$", maxsplit=2)
        if algorithm != "scrypt":
            return False
        expected = bytes.fromhex(digest_hex)
        actual = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt_hex), n=2**14, r=8, p=1)
        return hmac.compare_digest(actual, expected)
    except (ValueError, TypeError):
        return False


def actor_actual(
    request: Request, credentials: Credentials, session: DbSession
) -> dict[str, str | bool]:
    if credentials is None:
        raise HTTPException(status_code=401, detail="Autenticación requerida")
    row = session.scalar(
        select(Sesion).where(
            Sesion.token_hash == hash_token(credentials.credentials),
            Sesion.revocada_at.is_(None),
            Sesion.expira_at > datetime.now(timezone.utc),
        )
    )
    user = session.get(Usuario, row.empleado_id) if row else None
    if row is None or user is None or not user.activo:
        raise HTTPException(status_code=401, detail="Sesión no válida o caducada")
    request.state.actor_id = user.empleado_id
    return {"empleado_id": user.empleado_id, "email": user.email, "rol": user.rol,
            "primer_acceso": user.primer_acceso}


Actor = Annotated[dict[str, str | bool], Depends(actor_actual)]


def actor_habilitado(actor: Actor) -> dict[str, str | bool]:
    if actor["primer_acceso"]:
        raise HTTPException(status_code=403, detail="Debe cambiar la contraseña inicial")
    return actor


ActorHabilitado = Annotated[dict[str, str | bool], Depends(actor_habilitado)]


def emitir_sesion(empleado_id: str, session: Session) -> str:
    token = secrets.token_urlsafe(32)
    expira = datetime.now(timezone.utc) + timedelta(minutes=45)
    session.add(Sesion(empleado_id=empleado_id, token_hash=hash_token(token), expira_at=expira))
    session.commit()
    return token


def revocar_sesion(token: str, session: Session) -> None:
    row = session.scalar(select(Sesion).where(Sesion.token_hash == hash_token(token)))
    if row is not None and row.revocada_at is None:
        row.revocada_at = datetime.now(timezone.utc)
        session.commit()
