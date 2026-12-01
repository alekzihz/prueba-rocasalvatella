"""Pruebas unitarias del registro de consumo y su alcance por actor."""

import json
import unittest
from datetime import datetime, timezone
from decimal import Decimal

from app.adapters.outbound.anthropic_llm import ClienteAnthropic, RespuestasAnthropic
from app.application.asistente import ActorAsistente, Evidencia, ServicioAsistente
from app.application.rag import Resultado
from app.application.uso_llm import (
    ActorUsoLLM,
    ResumenConsumo,
    ServicioUsoLLM,
    UsoLLM,
)


class TransporteConUso:
    def __call__(self, solicitud, timeout):
        return json.dumps({
            "stop_reason": "end_turn",
            "usage": {"input_tokens": 12, "output_tokens": 7},
            "content": [{"type": "text", "text": json.dumps({
                "respuesta": "Respuesta válida",
                "citas": [{
                    "documento_id": 3,
                    "pagina": 1,
                    "fragmento": "Evidencia",
                    "sha256": "a" * 64,
                }],
            })}],
        }).encode()


class RecuperadorConEvidencia:
    def buscar(self, actor, *, consulta, limite):
        return [Resultado(3, "contrato.pdf", "a" * 64, 1, "Evidencia", 0.1)]


class ConversacionesFalsas:
    def guardar(self, empleado_id, email, pregunta, respuesta, citas):
        return 1


class RegistroUsoFalso:
    def __init__(self):
        self.registros = []

    def registrar(self, empleado_id, uso):
        self.registros.append((empleado_id, uso))


class RepositorioResumenFalso:
    def __init__(self):
        self.propio = ResumenConsumo(1, 1, 10, 5, 15, 20.0, 0, Decimal("0.01"))
        self.global_ = ResumenConsumo(2, 2, 20, 10, 30, 18.0, 0, Decimal("0.02"))
        self.llamadas_globales = 0

    def resumen_propio(self, empleado_id, desde, hasta):
        self.actor_consultado = empleado_id
        return self.propio

    def resumen_global(self, desde, hasta):
        self.llamadas_globales += 1
        return self.global_, []


class TestUsoLLM(unittest.TestCase):
    def test_cliente_anthropic_expone_tokens_observados(self):
        cliente = ClienteAnthropic("clave", "modelo", transporte=TransporteConUso())
        respuesta = RespuestasAnthropic(cliente).responder(
            "¿Qué indica?", [Evidencia(3, 1, "Evidencia", "a" * 64)]
        )

        self.assertIn("Respuesta válida", respuesta)
        self.assertEqual(cliente.ultimo_uso.tokens_entrada, 12)
        self.assertEqual(cliente.ultimo_uso.tokens_salida, 7)
        self.assertEqual(cliente.ultimo_uso.tokens_totales, 19)
        self.assertEqual(cliente.ultimo_uso.estado, "completado")

    def test_servicio_registra_actor_y_no_registra_abstencion(self):
        generador = RespuestasAnthropic(ClienteAnthropic("clave", "modelo", transporte=TransporteConUso()))
        registro = RegistroUsoFalso()
        servicio = ServicioAsistente(
            RecuperadorConEvidencia(), generador, ConversacionesFalsas(), registro
        )
        actor = ActorAsistente("E-02", "dos@example.invalid", "comprador")

        servicio.preguntar(actor, "¿Qué indica?")

        self.assertEqual(len(registro.registros), 1)
        self.assertEqual(registro.registros[0][0], "E-02")
        self.assertEqual(registro.registros[0][1].tokens_totales, 19)

    def test_responsable_ve_global_y_otro_actor_no(self):
        repositorio = RepositorioResumenFalso()
        servicio = ServicioUsoLLM(repositorio)

        propio = servicio.resumen(ActorUsoLLM("E-01", "uno@example.invalid", "comprador"))
        responsable = servicio.resumen(ActorUsoLLM("E-05", "responsable@example.invalid", "responsable"))

        self.assertIsNone(propio.global_)
        self.assertIsNone(propio.por_usuario)
        self.assertIsNotNone(responsable.global_)
        self.assertEqual(repositorio.llamadas_globales, 1)

    def test_intervalo_sin_zona_o_invertido_se_rechaza(self):
        servicio = ServicioUsoLLM(RepositorioResumenFalso())
        actor = ActorUsoLLM("E-01", "uno@example.invalid", "comprador")
        naive = datetime(2026, 12, 1)
        with self.assertRaises(ValueError):
            servicio.resumen(actor, naive, None)
        with self.assertRaises(ValueError):
            servicio.resumen(
                actor,
                datetime(2026, 12, 2, tzinfo=timezone.utc),
                datetime(2026, 12, 1, tzinfo=timezone.utc),
            )


if __name__ == "__main__":
    unittest.main()
