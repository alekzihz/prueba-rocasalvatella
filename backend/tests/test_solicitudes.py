"""Pruebas de reglas, aplicación y gateway de solicitudes ERP."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
import unittest

import httpx

from app.adapters.outbound.erp_procurement import ErpProcurementHttp
from app.application.solicitudes import (
    ActorSolicitud,
    ErpMutacionAmbigua,
    FiltroSolicitudes,
    NuevaSolicitud,
    ServicioSolicitudes,
    SolicitudVista,
)
from app.domain.solicitudes import SolicitudExistente, evaluar_solicitud, inicio_ventana, validar_decision


AHORA = datetime(2026, 12, 1, 18, 0, tzinfo=timezone.utc)


class RepositorioERP:
    def __init__(self) -> None:
        self.sociedades = {"BL": {"id": "BL"}}
        self.centros = {"CC-OPS": {"id": "CC-OPS", "sociedad_id": "BL"}}
        self.proveedores = {"P-1": {"id": "P-1", "sociedad_id": "BL", "homologado": True}}
        self.empleados = {"E-01": {"id": "E-01", "sociedad_id": "BL"}, "E-03": {"id": "E-03", "sociedad_id": "BL"}}
        self.solicitudes: list[dict] = []
        self.creaciones = 0
        self.actualizaciones = 0

    def obtener_empleado(self, empleado_id): return self.empleados[empleado_id]
    def obtener_sociedad(self, sociedad_id): return self.sociedades[sociedad_id]
    def obtener_centro_coste(self, centro_coste): return self.centros[centro_coste]
    def obtener_proveedor(self, proveedor_id): return self.proveedores[proveedor_id]
    def listar_solicitudes(self, filtros):
        return [s for s in self.solicitudes
                if (not filtros.sociedad_id or s["sociedad_id"] == filtros.sociedad_id)
                and (not filtros.proveedor_id or s["proveedor_id"] == filtros.proveedor_id)
                and (not filtros.solicitante_id or s["solicitante_id"] == filtros.solicitante_id)
                and (not filtros.estado or s["estado"] == filtros.estado)]
    def obtener_solicitud(self, solicitud_id):
        return next(s for s in self.solicitudes if s["id"] == solicitud_id)
    def crear_solicitud(self, datos):
        self.creaciones += 1
        resultado = dict(datos, id=f"S-{self.creaciones:04d}", creada_en=AHORA.isoformat(), aprobaciones=[], historial=[])
        self.solicitudes.append(resultado)
        return resultado
    def actualizar_solicitud(self, solicitud_id, datos):
        self.actualizaciones += 1
        solicitud = self.obtener_solicitud(solicitud_id)
        solicitud["aprobaciones"].append(dict(datos["aprobacion"], fecha=AHORA.isoformat()))
        solicitud["historial"].append({"fecha": AHORA.isoformat(), "de": solicitud["estado"], "a": datos["estado"], "comentario": datos.get("comentario")})
        solicitud["estado"] = datos["estado"]
        return solicitud


class Idempotencia:
    def __init__(self): self.resultados = {}
    def obtener(self, clave, huella):
        entrada = self.resultados.get(clave)
        if entrada and entrada[0] != huella: raise ValueError("conflicto")
        return entrada[1] if entrada else None
    def guardar(self, clave, huella, resultado): self.resultados[clave] = huella, resultado


class TestReglasSolicitudes(unittest.TestCase):
    def test_acumula_registradas_y_excluye_rechazadas_fuera_de_ventana(self):
        existentes = [
            SolicitudExistente("BL", "P-1", Decimal("6000"), "puntual", "registrada", AHORA - timedelta(days=29)),
            SolicitudExistente("BL", "P-1", Decimal("3000"), "puntual", "aprobada", AHORA - timedelta(days=1)),
            SolicitudExistente("BL", "P-1", Decimal("9000"), "puntual", "rechazada", AHORA - timedelta(days=1)),
            SolicitudExistente("BL", "P-1", Decimal("9000"), "puntual", "aprobada", AHORA - timedelta(days=30)),
            SolicitudExistente("BL", "P-2", Decimal("9000"), "puntual", "aprobada", AHORA - timedelta(days=1)),
        ]
        resultado = evaluar_solicitud(
            sociedad_id="BL", proveedor_id="P-1", importe_sin_iva=Decimal("4000"), tipo="puntual",
            proveedor_homologado=True, existentes=existentes, ahora=AHORA,
        )
        self.assertEqual(resultado.importe_acumulado, Decimal("13000"))
        self.assertTrue(resultado.aprobaciones.comprador)
        self.assertFalse(resultado.aprobaciones.legal)
        self.assertEqual(resultado.estado_inicial, "pendiente_aprobacion")
        self.assertEqual(inicio_ventana(AHORA).isoformat(), "2026-11-02T00:00:00+01:00")

    def test_comprador_debe_actuar_antes_que_legal(self):
        with self.assertRaises(PermissionError):
            validar_decision(estado="pendiente_aprobacion", aprobaciones=type("A", (), {"comprador": True, "legal": True})(),
                             roles_aprobados=set(), rol_actor="legal", decision="aprobar")
        self.assertEqual(validar_decision(estado="pendiente_aprobacion", aprobaciones=type("A", (), {"comprador": True, "legal": True})(),
                                          roles_aprobados=set(), rol_actor="comprador", decision="aprobar"), "pendiente_aprobacion")
        self.assertEqual(validar_decision(estado="pendiente_aprobacion", aprobaciones=type("A", (), {"comprador": True, "legal": True})(),
                                          roles_aprobados={"comprador"}, rol_actor="legal", decision="aprobar"), "aprobada")

    def test_solo_comprador_y_legal_pueden_aprobar_su_tipo(self):
        aprobaciones = type("A", (), {"comprador": True, "legal": True})()
        with self.assertRaises(PermissionError):
            validar_decision(estado="pendiente_aprobacion", aprobaciones=aprobaciones,
                             roles_aprobados=set(), rol_actor="solicitante", decision="aprobar")
        with self.assertRaises(PermissionError):
            validar_decision(estado="pendiente_aprobacion", aprobaciones=type("A", (), {"comprador": False, "legal": True})(),
                             roles_aprobados=set(), rol_actor="comprador", decision="aprobar")
        with self.assertRaises(PermissionError):
            validar_decision(estado="pendiente_aprobacion", aprobaciones=type("A", (), {"comprador": True, "legal": False})(),
                             roles_aprobados={"comprador"}, rol_actor="legal", decision="aprobar")


class TestServicioSolicitudes(unittest.TestCase):
    def setUp(self):
        self.erp = RepositorioERP()
        self.idempotencia = Idempotencia()
        self.servicio = ServicioSolicitudes(self.erp, self.idempotencia)
        self.actor = ActorSolicitud("E-01", "uno@example.invalid", "solicitante")
        self.nueva = NuevaSolicitud("BL", "P-1", "Material de almacén", Decimal("12000"), "CC-OPS", "puntual")

    def test_crea_con_estado_determinado_y_repite_sin_duplicar(self):
        primera = self.servicio.crear(self.actor, self.nueva, "clave-001")
        segunda = self.servicio.crear(self.actor, self.nueva, "clave-001")
        self.assertEqual(primera.estado, "pendiente_aprobacion")
        self.assertEqual(primera.id, segunda.id)
        self.assertEqual(self.erp.creaciones, 1)

    def test_decision_comprador_y_legal(self):
        creada = self.servicio.crear(self.actor, NuevaSolicitud("BL", "P-1", "Servicio logístico", Decimal("60000"), "CC-OPS", "puntual"), "clave-002")
        comprador = ActorSolicitud("E-03", "comprador@example.invalid", "comprador")
        primera = self.servicio.decidir(comprador, creada.id, "aprobar", None, "clave-003")
        self.assertEqual(primera.estado, "pendiente_aprobacion")
        legal = ActorSolicitud("E-03", "legal@example.invalid", "legal")
        segunda = self.servicio.decidir(legal, creada.id, "aprobar", None, "clave-004")
        self.assertEqual(segunda.estado, "aprobada")


class TestGatewayERP(unittest.TestCase):
    def test_envia_api_key_y_reintenta_lecturas_503(self):
        llamadas = []
        respuestas = [httpx.Response(503, headers={"Retry-After": "0"}), httpx.Response(200, json=[{"id": "BL"}])]
        def responder(request):
            llamadas.append(request)
            respuesta = respuestas.pop(0)
            respuesta.request = request
            return respuesta
        cliente = httpx.Client(transport=httpx.MockTransport(responder))
        gateway = ErpProcurementHttp("http://erp.test", "clave", client=cliente, esperar=lambda _: None)
        self.assertEqual(gateway.obtener_sociedad("BL")["id"], "BL")
        self.assertEqual(len(llamadas), 2)
        self.assertEqual(llamadas[0].headers["X-API-Key"], "clave")

    def test_no_reintenta_post_503_y_marca_mutacion_ambigua(self):
        llamadas = []
        def responder(request):
            llamadas.append(request)
            respuesta = httpx.Response(503, request=request)
            return respuesta
        gateway = ErpProcurementHttp("http://erp.test", "clave", client=httpx.Client(transport=httpx.MockTransport(responder)))
        with self.assertRaises(ErpMutacionAmbigua):
            gateway.crear_solicitud({"sociedad_id": "BL"})
        self.assertEqual(len(llamadas), 1)
