"""Autorización documental basada en la identidad autenticada."""

from app.application.documentos import ActorDocumento
from app.domain.permisos import puede_consultar


class ResponsableCompras:
    def __init__(self, email: str = "responsable@brezo.com") -> None:
        self._email = email.strip().casefold()

    def autorizar(self, actor: ActorDocumento, operacion: str = "gestion") -> None:
        if operacion == "consulta":
            if actor.empleado_id and puede_consultar(actor.rol):
                return
            raise PermissionError("No autorizado para consultar documentos")
        if operacion != "gestion":
            raise ValueError("Operación documental no válida")
        if not actor.empleado_id or actor.rol != "responsable" or actor.email.strip().casefold() != self._email:
            raise PermissionError("No autorizado para administrar documentos")
