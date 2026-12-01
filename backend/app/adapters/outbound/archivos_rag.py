"""Almacenamiento local de documentos identificados por su hash."""

from hashlib import sha256
from pathlib import Path
import os
import tempfile


class AlmacenLocalRAG:
    def __init__(self, directorio: Path) -> None:
        self._directorio = directorio.resolve()

    def preparar(self) -> None:
        """Crea el almacenamiento y sus carpetas con permisos privados."""
        self._asegurar_carpeta(self._directorio)
        self._asegurar_carpeta(self._directorio / "contratos")
        self._asegurar_carpeta(self._directorio / "politicas")

    @staticmethod
    def _asegurar_carpeta(carpeta: Path) -> None:
        carpeta.mkdir(parents=True, exist_ok=True, mode=0o700)
        if carpeta.is_symlink() or not carpeta.is_dir():
            raise ValueError("Directorio de almacenamiento no válido")
        carpeta.chmod(0o700)

    def guardar(self, contenido: bytes, tipo: str, huella: str) -> str:
        if tipo not in {"contrato", "politica"} or sha256(contenido).hexdigest() != huella:
            raise ValueError("Tipo o hash no válido")
        carpeta = self._directorio / ("contratos" if tipo == "contrato" else "politicas")
        self._asegurar_carpeta(carpeta)
        if carpeta.resolve().parent != self._directorio:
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

    def leer(self, ruta: str, huella: str) -> bytes:
        relativo = Path(ruta)
        if (relativo.is_absolute() or len(relativo.parts) != 2
                or relativo.parts[0] not in {"contratos", "politicas"}
                or relativo.name != f"{huella}.pdf"):
            raise ValueError("Ruta de documento no válida")
        archivo = self._directorio / relativo
        if archivo.is_symlink() or archivo.parent.is_symlink() or archivo.resolve().parent.parent != self._directorio:
            raise ValueError("Ruta de documento no válida")
        contenido = archivo.read_bytes()
        if sha256(contenido).hexdigest() != huella:
            raise ValueError("El documento no coincide con su huella")
        return contenido

    def eliminar(self, ruta: str, huella: str) -> None:
        relativo = Path(ruta)
        if (relativo.is_absolute() or len(relativo.parts) != 2
                or relativo.parts[0] not in {"contratos", "politicas"}
                or relativo.name != f"{huella}.pdf"):
            raise ValueError("Ruta de documento no válida")
        archivo = self._directorio / relativo
        if archivo.is_symlink() or archivo.parent.is_symlink() or archivo.resolve().parent.parent != self._directorio:
            raise ValueError("Ruta de documento no válida")
        if not archivo.is_file():
            raise FileNotFoundError("Documento no encontrado")
        if sha256(archivo.read_bytes()).hexdigest() != huella:
            raise ValueError("El documento no coincide con su huella")
        archivo.unlink()
