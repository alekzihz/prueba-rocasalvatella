"""Adaptador de identidad PostgreSQL y hash de contraseñas."""

from sqlalchemy import func, select, update

from app.application.identidad import Cuenta
from app.security.auth import emitir_sesion, hash_password, revocar_sesion, verify_password
from app.security.models import Sesion, Usuario


def _cuenta(usuario: Usuario | None) -> Cuenta | None:
    return Cuenta(usuario.empleado_id, usuario.password_hash, usuario.activo) if usuario else None


class PasswordScrypt:
    def verificar(self, password: str, password_hash: str) -> bool:
        return verify_password(password, password_hash)

    def crear_hash(self, password: str) -> str:
        return hash_password(password)


class IdentidadPostgres:
    def __init__(self, sesion) -> None:
        self._sesion = sesion

    def buscar_email(self, email: str) -> Cuenta | None:
        return _cuenta(self._sesion.scalar(select(Usuario).where(func.lower(Usuario.email) == email.lower())))

    def buscar_empleado(self, empleado_id: str) -> Cuenta | None:
        return _cuenta(self._sesion.get(Usuario, empleado_id))

    def iniciar_sesion(self, empleado_id: str) -> str:
        return emitir_sesion(empleado_id, self._sesion)

    def actualizar_password(self, empleado_id: str, hash_anterior: str, nuevo_hash: str) -> bool:
        resultado = self._sesion.execute(update(Usuario).where(
            Usuario.empleado_id == empleado_id, Usuario.password_hash == hash_anterior, Usuario.activo.is_(True)
        ).values(password_hash=nuevo_hash, primer_acceso=False))
        if resultado.rowcount == 1:
            self._sesion.execute(update(Sesion).where(
                Sesion.empleado_id == empleado_id, Sesion.revocada_at.is_(None)
            ).values(revocada_at=func.now()))
        self._sesion.commit()
        return resultado.rowcount == 1

    def revocar(self, token: str) -> None:
        revocar_sesion(token, self._sesion)
