"""Persistencia y agregación de consumo de LLM en PostgreSQL."""

from datetime import datetime
from decimal import Decimal

from sqlalchemy import text

from app.application.uso_llm import (
    ConsumoPorUsuario,
    RepositorioUsoLLM,
    ResumenConsumo,
    UsoLLM,
)


class UsoLLMPostgres(RepositorioUsoLLM):
    def __init__(self, sesiones) -> None:
        self._sesiones = sesiones

    def registrar(self, empleado_id: str, uso: UsoLLM) -> None:
        if not empleado_id:
            raise ValueError("El actor del uso LLM es obligatorio")
        with self._sesiones.begin() as sesion:
            sesion.execute(text("""
                INSERT INTO uso_llm (
                    empleado_id, operacion, proveedor, modelo, tokens_entrada,
                    tokens_salida, tokens_totales, latencia_ms, coste_estimado,
                    moneda, estado, codigo_error, correlacion_id, creado_en
                ) VALUES (
                    :empleado_id, :operacion, :proveedor, :modelo, :tokens_entrada,
                    :tokens_salida, :tokens_totales, :latencia_ms, :coste_estimado,
                    :moneda, :estado, :codigo_error, :correlacion_id, :creado_en
                )
            """), {
                "empleado_id": empleado_id,
                "operacion": uso.operacion,
                "proveedor": uso.proveedor,
                "modelo": uso.modelo,
                "tokens_entrada": uso.tokens_entrada,
                "tokens_salida": uso.tokens_salida,
                "tokens_totales": uso.tokens_totales,
                "latencia_ms": uso.latencia_ms,
                "coste_estimado": uso.coste_estimado,
                "moneda": uso.moneda,
                "estado": uso.estado,
                "codigo_error": uso.codigo_error,
                "correlacion_id": uso.correlacion_id,
                "creado_en": uso.creado_en,
            })

    def resumen_propio(
        self, empleado_id: str, desde: datetime | None, hasta: datetime | None
    ) -> ResumenConsumo:
        with self._sesiones() as sesion:
            fila = sesion.execute(
                text(_SQL_RESUMEN),
                _parametros_intervalo(empleado_id=empleado_id, desde=desde, hasta=hasta),
            ).mappings().one()
        return _resumen(fila)

    def resumen_global(
        self, desde: datetime | None, hasta: datetime | None
    ) -> tuple[ResumenConsumo, list[ConsumoPorUsuario]]:
        with self._sesiones() as sesion:
            parametros = _parametros_intervalo(desde=desde, hasta=hasta)
            total = sesion.execute(
                text(_SQL_RESUMEN_GLOBAL), parametros
            ).mappings().one()
            filas = sesion.execute(
                text(_SQL_POR_USUARIO), parametros
            ).mappings().all()
        return _resumen(total), [
            ConsumoPorUsuario(
                empleado_id=str(fila["empleado_id"]),
                email=str(fila["email"]),
                rol=str(fila["rol"]),
                resumen=_resumen(fila),
            )
            for fila in filas
        ]


_FILTRO_FECHAS = """
    (CAST(:desde AS TIMESTAMPTZ) IS NULL OR uso.creado_en >= CAST(:desde AS TIMESTAMPTZ))
    AND (CAST(:hasta AS TIMESTAMPTZ) IS NULL OR uso.creado_en <= CAST(:hasta AS TIMESTAMPTZ))
"""

_COLUMNAS_RESUMEN = """
    COUNT(uso.id) AS llamadas,
    COUNT(uso.tokens_totales) AS llamadas_con_tokens,
    SUM(uso.tokens_entrada) AS tokens_entrada,
    SUM(uso.tokens_salida) AS tokens_salida,
    SUM(uso.tokens_totales) AS tokens_totales,
    AVG(uso.latencia_ms) AS latencia_media_ms,
    COUNT(uso.id) FILTER (WHERE uso.estado <> 'completado') AS errores,
    SUM(uso.coste_estimado) AS coste_estimado
"""

_SQL_RESUMEN = f"""
    SELECT {_COLUMNAS_RESUMEN}
    FROM uso_llm AS uso
    WHERE uso.empleado_id = :empleado_id
      AND {_FILTRO_FECHAS}
"""

_SQL_RESUMEN_GLOBAL = f"""
    SELECT {_COLUMNAS_RESUMEN}
    FROM uso_llm AS uso
    WHERE {_FILTRO_FECHAS}
"""

_SQL_POR_USUARIO = f"""
    SELECT
        usuarios.empleado_id,
        usuarios.email,
        usuarios.rol,
        {_COLUMNAS_RESUMEN}
    FROM usuarios
    LEFT JOIN uso_llm AS uso
      ON uso.empleado_id = usuarios.empleado_id
     AND {_FILTRO_FECHAS}
    GROUP BY usuarios.empleado_id, usuarios.email, usuarios.rol
    ORDER BY usuarios.email, usuarios.empleado_id
"""


def _parametros_intervalo(
    *, empleado_id: str | None = None,
    desde: datetime | None,
    hasta: datetime | None,
) -> dict[str, object]:
    return {"empleado_id": empleado_id, "desde": desde, "hasta": hasta}


def _resumen(fila) -> ResumenConsumo:
    return ResumenConsumo(
        llamadas=int(fila["llamadas"] or 0),
        llamadas_con_tokens=int(fila["llamadas_con_tokens"] or 0),
        tokens_entrada=_entero_o_nulo(fila["tokens_entrada"]),
        tokens_salida=_entero_o_nulo(fila["tokens_salida"]),
        tokens_totales=_entero_o_nulo(fila["tokens_totales"]),
        latencia_media_ms=_flotante_o_nulo(fila["latencia_media_ms"]),
        errores=int(fila["errores"] or 0),
        coste_estimado=_decimal_o_nulo(fila["coste_estimado"]),
    )


def _entero_o_nulo(valor) -> int | None:
    return None if valor is None else int(valor)


def _flotante_o_nulo(valor) -> float | None:
    return None if valor is None else float(valor)


def _decimal_o_nulo(valor) -> Decimal | None:
    return None if valor is None else Decimal(str(valor))
