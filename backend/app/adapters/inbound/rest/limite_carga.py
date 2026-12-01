"""Limita el cuerpo antes de que el parser multipart escriba archivos temporales."""

from starlette.responses import JSONResponse

from app.adapters.outbound.validar_pdf import MAX_BYTES


class LimiteCarga:
    def __init__(self, app) -> None:
        self.app = app

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http" or scope["method"] != "POST" or scope["path"] != "/api/v1/documentos/upload":
            await self.app(scope, receive, send)
            return
        limite = MAX_BYTES + 64 * 1024  # cabeceras y campos del formulario multipart
        mensajes = []
        total = 0
        while True:
            mensaje = await receive()
            if mensaje["type"] == "http.disconnect":
                return
            total += len(mensaje.get("body", b""))
            if total > limite:
                await JSONResponse({"detail": "Carga demasiado grande"}, status_code=413)(scope, receive, send)
                return
            mensajes.append(mensaje)
            if not mensaje.get("more_body", False):
                break

        async def reproducir():
            return mensajes.pop(0) if mensajes else await receive()

        await self.app(scope, reproducir, send)
