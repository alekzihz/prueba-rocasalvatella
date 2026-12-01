"""Persistencia de extracción contractual pendiente de revisión humana."""

from dataclasses import asdict
import json

from sqlalchemy import text

from app.application.asistente import ContratoExtraido, Evidencia
from app.application.consultas import ContratoVista


class ContratosPostgres:
    def __init__(self, sesiones) -> None:
        self._sesiones = sesiones

    def guardar(self, documento_id: int, contrato: ContratoExtraido) -> None:
        datos = asdict(contrato)
        referencias = json.dumps(datos.pop("referencias"))
        datos.update(documento_id=documento_id, referencias=referencias)
        with self._sesiones.begin() as sesion:
            existe = sesion.execute(text("SELECT id FROM documentos WHERE id = :id AND tipo = 'contrato' FOR UPDATE"),
                                    {"id": documento_id}).scalar_one_or_none()
            if existe is None:
                raise ValueError("Contrato no encontrado")
            sesion.execute(text("""
                INSERT INTO contratos_extraidos
                  (documento_id, proveedor, cif, objeto, importe_anual_sin_iva, fecha_inicio, fecha_fin,
                   renovacion_automatica, penalizaciones, referencias_fuente, estado_revision)
                VALUES (:documento_id, :proveedor, :cif, :objeto, :importe_anual_sin_iva, :fecha_inicio,
                        :fecha_fin, :renovacion_automatica, :penalizaciones, CAST(:referencias AS jsonb), :estado_revision)
                ON CONFLICT (documento_id) DO UPDATE SET
                  proveedor = EXCLUDED.proveedor, cif = EXCLUDED.cif, objeto = EXCLUDED.objeto,
                  importe_anual_sin_iva = EXCLUDED.importe_anual_sin_iva, fecha_inicio = EXCLUDED.fecha_inicio,
                  fecha_fin = EXCLUDED.fecha_fin, renovacion_automatica = EXCLUDED.renovacion_automatica,
                  penalizaciones = EXCLUDED.penalizaciones, referencias_fuente = EXCLUDED.referencias_fuente,
                  estado_revision = EXCLUDED.estado_revision
            """), datos)

    def obtener(self, documento_id: int) -> ContratoExtraido | None:
        with self._sesiones() as sesion:
            fila = sesion.execute(text("""
                SELECT proveedor, cif, objeto, importe_anual_sin_iva, fecha_inicio, fecha_fin,
                       renovacion_automatica, penalizaciones, referencias_fuente, estado_revision
                FROM contratos_extraidos WHERE documento_id = :documento_id
            """), {"documento_id": documento_id}).mappings().one_or_none()
        if fila is None:
            return None
        referencias = {
            nombre: Evidencia(int(valor["documento_id"]), int(valor["pagina"]),
                              str(valor["fragmento"]), str(valor["sha256"]))
            for nombre, valor in (fila["referencias_fuente"] or {}).items()
        }
        return ContratoExtraido(
            proveedor=fila["proveedor"], cif=fila["cif"], objeto=fila["objeto"],
            importe_anual_sin_iva=fila["importe_anual_sin_iva"], fecha_inicio=fila["fecha_inicio"],
            fecha_fin=fila["fecha_fin"], renovacion_automatica=fila["renovacion_automatica"],
            penalizaciones=fila["penalizaciones"], referencias=referencias,
            estado_revision=fila["estado_revision"] or "pendiente",
        )

    def listar_resumen(self, *, q: str | None = None) -> list[ContratoVista]:
        patron = f"%{q.casefold()}%" if q else None
        with self._sesiones() as sesion:
            filas = sesion.execute(text("""
                SELECT d.id, d.nombre, c.proveedor, c.objeto, c.fecha_inicio, c.fecha_fin
                FROM documentos d
                JOIN contratos_extraidos c ON c.documento_id = d.id
                WHERE d.tipo = 'contrato' AND d.estado = 'indexado'
                  AND (:patron IS NULL
                       OR lower(coalesce(c.proveedor, '')) LIKE :patron
                       OR lower(coalesce(c.objeto, '')) LIKE :patron
                       OR lower(d.nombre) LIKE :patron)
                ORDER BY d.creado_at DESC, d.id DESC
            """), {"patron": patron}).mappings().all()
        return [ContratoVista(
            id=int(fila["id"]), nombre=str(fila["nombre"]),
            proveedor=fila["proveedor"], objeto=fila["objeto"],
            fecha_inicio=fila["fecha_inicio"], fecha_fin=fila["fecha_fin"],
        ) for fila in filas]
