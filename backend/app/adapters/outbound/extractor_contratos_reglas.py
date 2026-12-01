"""Extractor determinista para los contratos del kit documental."""

from datetime import date
from decimal import Decimal
import re

from app.application.asistente import ContratoExtraido, Evidencia


_MESES = {
    "enero": 1, "febrero": 2, "marzo": 3, "abril": 4,
    "mayo": 5, "junio": 6, "julio": 7, "agosto": 8,
    "septiembre": 9, "octubre": 10, "noviembre": 11, "diciembre": 12,
}
_SECCION = re.compile(r"Cláusula\s+(?P<numero>[1-7])\.[^\n]*", re.IGNORECASE)


class ExtractorContratosReglas:
    """Extrae campos conocidos sin enviar el contenido contractual a un LLM."""

    def extraer(self, paginas: list[Evidencia]) -> ContratoExtraido:
        if not paginas:
            raise ValueError("El documento no tiene texto extraíble")

        texto = "\n".join(pagina.fragmento for pagina in paginas)
        proveedor, evidencia_proveedor = self._proveedor(paginas, texto)
        cif, evidencia_cif = self._campo(paginas, r"\bCIF\s+([A-Z]\d{8})\b")
        objeto, evidencia_objeto = self._seccion(paginas, texto, 1, 2)
        importe, evidencia_importe = self._importe(paginas, texto)
        fecha_inicio, fecha_fin, evidencia_fechas = self._vigencia(paginas, texto)
        renovacion, evidencia_renovacion = self._renovacion(paginas, texto)
        penalizaciones, evidencia_penalizaciones = self._seccion(paginas, texto, 5, 6)

        referencias = {
            nombre: evidencia
            for nombre, evidencia in {
                "proveedor": evidencia_proveedor,
                "cif": evidencia_cif,
                "objeto": evidencia_objeto,
                "importe_anual_sin_iva": evidencia_importe,
                "fecha_inicio": evidencia_fechas,
                "fecha_fin": evidencia_fechas,
                "renovacion_automatica": evidencia_renovacion,
                "penalizaciones": evidencia_penalizaciones,
            }.items()
            if evidencia is not None
        }
        return ContratoExtraido(
            proveedor=proveedor,
            cif=cif,
            objeto=objeto,
            importe_anual_sin_iva=importe,
            fecha_inicio=fecha_inicio,
            fecha_fin=fecha_fin,
            renovacion_automatica=renovacion,
            penalizaciones=penalizaciones,
            referencias=referencias,
        )

    @staticmethod
    def _proveedor(paginas: list[Evidencia], texto: str) -> tuple[str | None, Evidencia | None]:
        coincidencia = re.search(r"De otra parte,\s*(.+?),\s*con\s+CIF\s+[A-Z]\d{8}", texto, re.IGNORECASE | re.DOTALL)
        if coincidencia is None:
            return None, None
        valor = _limpiar(coincidencia.group(1))
        return valor, _evidencia_para_fragmento(paginas, coincidencia.group(0))

    @staticmethod
    def _campo(paginas: list[Evidencia], patron: str) -> tuple[str | None, Evidencia | None]:
        for pagina in paginas:
            coincidencia = re.search(patron, pagina.fragmento, re.IGNORECASE)
            if coincidencia is not None:
                return coincidencia.group(1).strip(), Evidencia(
                    pagina.documento_id, pagina.pagina, coincidencia.group(0), pagina.sha256,
                )
        return None, None

    @staticmethod
    def _seccion(paginas: list[Evidencia], texto: str, inicio: int, siguiente: int) -> tuple[str | None, Evidencia | None]:
        secciones = list(_SECCION.finditer(texto))
        comienzo = next((coincidencia for coincidencia in secciones if int(coincidencia.group("numero")) == inicio), None)
        if comienzo is None:
            return None, None
        fin = next((coincidencia.start() for coincidencia in secciones
                    if coincidencia.start() > comienzo.start() and int(coincidencia.group("numero")) == siguiente), len(texto))
        contenido = _limpiar(texto[comienzo.end():fin])
        if not contenido:
            return None, None
        fragmento = texto[comienzo.start():fin].strip()
        return contenido, _evidencia_para_fragmento(paginas, fragmento)

    @staticmethod
    def _importe(paginas: list[Evidencia], texto: str) -> tuple[Decimal | None, Evidencia | None]:
        patrones = (
            r"(?:precio|importe anual(?: estimado)?)[^\n.]*?\(([\d.]+(?:,\d+)?)\s*€\)",
            r"(?:cuota|abonará)[^\n.]*?([\d.]+(?:,\d+)?)\s*€\)?\s*(?:mensuales|al mes)",
        )
        for patron in patrones:
            coincidencia = re.search(patron, texto, re.IGNORECASE)
            if coincidencia is None:
                continue
            cantidad = _importe_decimal(coincidencia.group(1))
            if cantidad is None:
                return None, None
            mensual = bool(re.search(r"mensuales|al mes", coincidencia.group(0), re.IGNORECASE))
            return (cantidad * 12 if mensual else cantidad), _evidencia_para_fragmento(paginas, coincidencia.group(0))
        return None, None

    @staticmethod
    def _vigencia(paginas: list[Evidencia], texto: str) -> tuple[date | None, date | None, Evidencia | None]:
        patron = (r"entra en vigor el (\d{1,2}) de ([a-záéíóú]+) de (\d{4})"
                  r" y finaliza el (\d{1,2}) de ([a-záéíóú]+) de (\d{4})")
        coincidencia = re.search(patron, texto, re.IGNORECASE)
        if coincidencia is None:
            return None, None, None
        inicio = _fecha(coincidencia.group(1), coincidencia.group(2), coincidencia.group(3))
        fin = _fecha(coincidencia.group(4), coincidencia.group(5), coincidencia.group(6))
        return inicio, fin, _evidencia_para_fragmento(paginas, coincidencia.group(0))

    @staticmethod
    def _renovacion(paginas: list[Evidencia], texto: str) -> tuple[bool | None, Evidencia | None]:
        contenido, evidencia = ExtractorContratosReglas._seccion(paginas, texto, 4, 5)
        if contenido is None:
            return None, None
        if re.search(r"sin prórroga tácita|sin renovación|finalizará .* sin prórroga", contenido, re.IGNORECASE):
            return False, evidencia
        if re.search(r"automáticamente|prorrogará|renovará|renovará tácitamente", contenido, re.IGNORECASE):
            return True, evidencia
        return False, evidencia


def _limpiar(valor: str) -> str:
    return re.sub(r"\s+", " ", valor).strip()


def _importe_decimal(valor: str) -> Decimal | None:
    try:
        return Decimal(valor.replace(".", "").replace(",", "."))
    except Exception:
        return None


def _fecha(dia: str, mes: str, año: str) -> date | None:
    numero_mes = _MESES.get(mes.lower())
    if numero_mes is None:
        return None
    try:
        return date(int(año), numero_mes, int(dia))
    except ValueError:
        return None


def _evidencia_para_fragmento(paginas: list[Evidencia], fragmento: str) -> Evidencia | None:
    for pagina in paginas:
        if fragmento in pagina.fragmento:
            return Evidencia(pagina.documento_id, pagina.pagina, fragmento, pagina.sha256)
    return None
