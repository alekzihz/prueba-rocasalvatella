"""Validación de PDF con tamaño acotado y parser en un proceso separado."""

import subprocess
import sys
import json

from rag.rag.loaders import PageText


MAX_BYTES = 10 * 1024 * 1024
MAX_PAGINAS = 100

_VALIDADOR = r'''
from io import BytesIO
import sys
try:
    import resource
    resource.setrlimit(resource.RLIMIT_AS, (512 * 1024 * 1024, 512 * 1024 * 1024))
    resource.setrlimit(resource.RLIMIT_CPU, (8, 8))
except (ImportError, ValueError, OSError):
    pass
from pypdf import PdfReader
try:
    reader = PdfReader(BytesIO(sys.stdin.buffer.read()), strict=True)
    if reader.is_encrypted or not 1 <= len(reader.pages) <= int(sys.argv[1]):
        sys.exit(1)
except Exception:
    sys.exit(1)
'''

_EXTRACTOR = r'''
from io import BytesIO
import json
import sys
try:
    import resource
    resource.setrlimit(resource.RLIMIT_AS, (512 * 1024 * 1024, 512 * 1024 * 1024))
    resource.setrlimit(resource.RLIMIT_CPU, (8, 8))
except (ImportError, ValueError, OSError):
    pass
from pypdf import PdfReader
try:
    reader = PdfReader(BytesIO(sys.stdin.buffer.read()), strict=True)
    if reader.is_encrypted or not 1 <= len(reader.pages) <= int(sys.argv[1]):
        sys.exit(1)
    paginas = []
    total = 0
    for numero, pagina in enumerate(reader.pages, start=1):
        texto = (pagina.extract_text() or '').strip()
        total += len(texto)
        if total > 5_000_000:
            sys.exit(1)
        if texto:
            paginas.append({'page': numero, 'text': texto})
    sys.stdout.write(json.dumps(paginas, ensure_ascii=True))
except Exception:
    sys.exit(1)
'''


class ValidarPDF:
    def validar(self, contenido: bytes) -> None:
        if (not isinstance(contenido, bytes) or len(contenido) > MAX_BYTES
                or not contenido.startswith(b"%PDF-")):
            raise ValueError("El archivo debe ser un PDF de hasta 10 MiB")
        try:
            resultado = subprocess.run([sys.executable, "-c", _VALIDADOR, str(MAX_PAGINAS)],
                                       input=contenido, stdout=subprocess.DEVNULL,
                                       stderr=subprocess.DEVNULL, timeout=10, check=False)
        except subprocess.TimeoutExpired as exc:
            raise ValueError("El análisis del PDF ha agotado el tiempo permitido") from exc
        if resultado.returncode:
            raise ValueError("El PDF es inválido, está cifrado o excede el límite de páginas")


def extraer_pdf_aislado(contenido: bytes) -> list[PageText]:
    if not isinstance(contenido, bytes) or len(contenido) > MAX_BYTES or not contenido.startswith(b"%PDF-"):
        raise ValueError("El archivo no es un PDF válido")
    try:
        resultado = subprocess.run([sys.executable, "-c", _EXTRACTOR, str(MAX_PAGINAS)],
                                   input=contenido, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                   timeout=10, check=False)
        if resultado.returncode:
            raise ValueError("No se pudo extraer el contenido del PDF")
        datos = json.loads(resultado.stdout)
        return [PageText(text=p["text"], page=p["page"]) for p in datos]
    except (subprocess.TimeoutExpired, ValueError, KeyError, TypeError) as exc:
        raise ValueError("No se pudo extraer el contenido del PDF") from exc
