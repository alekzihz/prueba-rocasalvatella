"""Idempotencia local de corta duración para mutaciones ERP."""

from threading import Lock

from app.application.solicitudes import IdempotenciaConflictiva, SolicitudVista


class IdempotenciaMemoria:
    def __init__(self) -> None:
        self._lock = Lock()
        self._resultados: dict[str, tuple[str, SolicitudVista]] = {}

    def obtener(self, clave: str, huella: str) -> SolicitudVista | None:
        with self._lock:
            entrada = self._resultados.get(clave)
            if entrada is None:
                return None
            if entrada[0] != huella:
                raise IdempotenciaConflictiva("La clave de idempotencia ya se usó con otra operación")
            return entrada[1]

    def guardar(self, clave: str, huella: str, resultado: SolicitudVista) -> None:
        with self._lock:
            entrada = self._resultados.get(clave)
            if entrada is not None and entrada[0] != huella:
                raise IdempotenciaConflictiva("La clave de idempotencia ya se usó con otra operación")
            self._resultados[clave] = (huella, resultado)
