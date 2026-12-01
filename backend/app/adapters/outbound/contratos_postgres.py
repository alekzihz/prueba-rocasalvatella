"""Persistencia de extracción contractual pendiente de revisión humana."""

from dataclasses import asdict
import json

from sqlalchemy import text

from app.application.asistente import ContratoExtraido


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
                        :fecha_fin, :renovacion_automatica, :penalizaciones, CAST(:referencias AS jsonb), 'pendiente')
                ON CONFLICT (documento_id) DO UPDATE SET
                  proveedor = EXCLUDED.proveedor, cif = EXCLUDED.cif, objeto = EXCLUDED.objeto,
                  importe_anual_sin_iva = EXCLUDED.importe_anual_sin_iva, fecha_inicio = EXCLUDED.fecha_inicio,
                  fecha_fin = EXCLUDED.fecha_fin, renovacion_automatica = EXCLUDED.renovacion_automatica,
                  penalizaciones = EXCLUDED.penalizaciones, referencias_fuente = EXCLUDED.referencias_fuente,
                  estado_revision = 'pendiente'
            """), datos)
