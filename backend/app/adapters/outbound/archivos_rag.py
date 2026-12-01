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
        carpetas = {
            "contrato": self._directorio / "contratos",
            "politica": self._directorio / "politicas",
        }
        for carpeta in carpetas.values():
            self._asegurar_carpeta(carpeta)
            if carpeta.resolve().parent != self._directorio:
                raise ValueError("Directorio de almacenamiento no válido")

        for carpeta in carpetas.values():
            destino = carpeta / f"{huella}.pdf"
            if destino.is_symlink() or destino.exists():
                self._validar_archivo(destino, huella)
                return f"{carpeta.name}/{huella}.pdf"

        carpeta = carpetas[tipo]
        destino = carpeta / f"{huella}.pdf"
        temporal = None
        try:
            with tempfile.NamedTemporaryFile(dir=carpeta, prefix=".carga-", delete=False) as archivo:
                temporal = Path(archivo.name)
                archivo.write(contenido)
            try:
                os.link(temporal, destino, follow_symlinks=False)
            except FileExistsError:
                self._validar_archivo(destino, huella)
        finally:
            if temporal is not None:
                temporal.unlink(missing_ok=True)
        return f"{carpeta.name}/{huella}.pdf"

    @staticmethod
    def _validar_archivo(archivo: Path, huella: str) -> None:
        if archivo.is_symlink() or not archivo.is_file() or sha256(archivo.read_bytes()).hexdigest() != huella:
            raise ValueError("El archivo existente no coincide con su hash")

    def existe(self, ruta: str, huella: str) -> bool:
        relativo = Path(ruta)
        if (relativo.is_absolute() or len(relativo.parts) != 2
                or relativo.parts[0] not in {"contratos", "politicas"}
                or relativo.name != f"{huella}.pdf"):
            raise ValueError("Ruta de documento no válida")
        archivo = self._directorio / relativo
        if archivo.is_symlink() or archivo.parent.is_symlink() or archivo.resolve().parent.parent != self._directorio:
            return False
        if not archivo.is_file():
            return False
        try:
            self._validar_archivo(archivo, huella)
        except (OSError, ValueError):
            return False
        return True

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
        registrado = self._directorio / relativo
        if registrado.is_symlink() or registrado.parent.is_symlink() or registrado.resolve().parent.parent != self._directorio:
            raise ValueError("Ruta de documento no válida")
        if registrado.is_file():
            self._validar_archivo(registrado, huella)
        elif registrado.exists():
            raise FileNotFoundError("Documento no encontrado")

        eliminados = 0
        for nombre_carpeta in ("contratos", "politicas"):
            candidato = self._directorio / nombre_carpeta / f"{huella}.pdf"
            if not candidato.exists() and not candidato.is_symlink():
                continue
            self._validar_archivo(candidato, huella)
            candidato.unlink()
            eliminados += 1
