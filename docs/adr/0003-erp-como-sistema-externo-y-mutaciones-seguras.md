# ADR-0003: ERP externo como fuente de verdad y mutaciones seguras

**Estado:** propuesto · **Fecha:** 2026-11-28

## Contexto

El ERP suministrado debe permanecer intacto. Usa `X-API-Key`, tiene latencia y respuestas 503 transitorias, guarda solicitudes en memoria y no aplica política ni transiciones de aprobación. Un POST puede tener resultado ambiguo ante una interrupción y no expone una clave de idempotencia.

## Decisión propuesta

Acceder mediante el puerto `ErpProcurementGateway` y un adaptador HTTP configurado desde entorno. No replicar sus maestros ni solicitudes completas. Aplicar autorización/política antes de toda mutación, persistir una clave de idempotencia y correlación local, y no reintentar a ciegas POST/PATCH cuando el resultado sea ambiguo. Reintentar únicamente lecturas/operaciones demostrablemente seguras, con límite y respeto de `Retry-After`.

## Consecuencias

Los casos de uso son testeables con un fake; los fallos del ERP tienen traducción explícita. La reconciliación exacta tras reinicio o timeout necesita DEC-04/decisión de producto porque el ERP no ofrece un identificador idempotente ni persistencia estable.
