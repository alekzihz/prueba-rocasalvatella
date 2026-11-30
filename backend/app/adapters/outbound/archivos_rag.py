"""Almacenamiento local de documentos identificados por su hash."""

from hashlib import sha256
from pathlib import Path
import os
import tempfile


class AlmacenLocalRAG:
    def __init__(self, directorio: Path) -> None:
        self._directorio = directorio.resolve()

    def guardar(self, contenido: bytes, tipo: str, huella: str) -> str:
        if tipo not in {"contrato", "politica"} or sha256(contenido).hexdigest() != huella:
            raise ValueError("Tipo o hash no válido")
        carpeta = self._directorio / ("contratos" if tipo == "contrato" else "politica")
        carpeta.mkdir(parents=True, exist_ok=True, mode=0o700)
        if carpeta.is_symlink() or carpeta.resolve().parent != self._directorio:
            raise ValueError("Directorio de almacenamiento no válido")
        destino = carpeta / f"{huella}.pdf"
        temporal = None
        try:
            with tempfile.NamedTemporaryFile(dir=carpeta, prefix=".carga-", delete=False) as archivo:
                temporal = Path(archivo.name)
                archivo.write(contenido)
            try:
                os.link(temporal, destino, follow_symlinks=False)
            except FileExistsError:
                if destino.is_symlink() or not destino.is_file() or sha256(destino.read_bytes()).hexdigest() != huella:
                    raise ValueError("El archivo existente no coincide con su hash")
        finally:
            if temporal is not None:
                temporal.unlink(missing_ok=True)
        return f"{carpeta.name}/{huella}.pdf"
