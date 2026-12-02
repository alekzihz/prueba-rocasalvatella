"""Recuperación combinada de identificadores en evidencia documental."""

import unittest

from app.adapters.outbound.postgres_rag import PostgresRAG, _identificadores


def fila(texto, distancia, documento=1):
    return {"id": documento, "nombre": "contrato.pdf", "tipo": "contrato",
            "sha256": "a" * 64, "pagina": 1, "texto": texto, "distancia": distancia}


class Filas:
    def __init__(self, valores):
        self.valores = valores

    def mappings(self):
        return self

    def all(self):
        return self.valores


class Sesion:
    def __init__(self, respuestas):
        self.respuestas = iter(respuestas)

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def execute(self, consulta, parametros):
        return Filas(next(self.respuestas))


class TestIdentificadores(unittest.TestCase):
    def test_prefijos_y_codigos_admiten_espacios_y_guiones(self):
        self.assertEqual(_identificadores("CIF b45, proveedor p 1001, centro cc-ops, empleado E-01"),
                         ["B45", "P1001", "CCOPS", "E01"])

    def test_coincidencia_textual_prioriza_cif_aunque_vector_sea_menos_similar(self):
        semantica = fila("Otro proveedor de transporte", 0.1, 2)
        cif = fila("Transportes Ribera del Tajo, S.L., CIF B45219876", 0.8)
        repo = PostgresRAG(lambda: Sesion([[semantica], [cif]]), modelo="m", version_pipeline="v1", dimension=384)
        resultados = repo.buscar(vector=(1.0,) * 384, consulta="CIF de Transportes Ribera B45",
                                 rol="comprador", limite=1)
        self.assertEqual(resultados[0].texto, cif["texto"])
        self.assertEqual((resultados[0].documento_id, resultados[0].pagina, resultados[0].sha256),
                         (1, 1, "a" * 64))

    def test_coincidencia_en_texto_reservado_no_se_devuelve_al_solicitante(self):
        reservado = fila("Importe B45219876 EUR", 0.1)
        publico = fila("Objeto: transporte", 0.2, 2)
        repo = PostgresRAG(lambda: Sesion([[publico], [reservado]]), modelo="m", version_pipeline="v1", dimension=384)
        resultados = repo.buscar(vector=(1.0,) * 384, consulta="B45", rol="solicitante", limite=5)
        self.assertEqual([r.texto for r in resultados], ["Objeto: transporte"])


if __name__ == "__main__":
    unittest.main()
