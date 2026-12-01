"""Autorización de la cuenta responsable, basada en identidad autenticada."""

from app.application.documentos import ActorDocumento


class ResponsableCompras:
    def __init__(self, email: str = "responsable@brezo.com") -> None:
        self._email = email.strip().casefold()

    def autorizar(self, actor: ActorDocumento) -> None:
        if not actor.empleado_id or actor.rol != "responsable" or actor.email.strip().casefold() != self._email:
            raise PermissionError("No autorizado para administrar documentos")
