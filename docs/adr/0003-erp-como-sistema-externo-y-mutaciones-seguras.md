# ADR-0003: ERP externo como fuente de verdad y mutaciones seguras

**Estado:** propuesto · **Fecha:** 2026-11-28

## Contexto

El ERP suministrado debe permanecer intacto. Usa `X-API-Key`, tiene latencia y respuestas 503 transitorias, guarda solicitudes en memoria y no aplica política ni transiciones de aprobación. Un POST puede tener resultado ambiguo ante una interrupción y no expone una clave de idempotencia.

## Decisión propuesta

Acceder mediante el puerto `ErpProcurementGateway` y un adaptador HTTP configurado desde entorno. No replicar sus maestros ni solicitudes como una segunda fuente de verdad. Aplicar autorización/política antes de toda mutación y conservar localmente solo la correlación y el estado necesario para reconciliar una operación. No reintentar a ciegas POST/PATCH cuando el resultado sea ambiguo: consultar ERP, recuperar la solicitud si se identifica inequívocamente, valorar un nuevo POST solo tras confirmar que no se creó y enviar a revisión manual los casos indeterminados. Reintentar únicamente lecturas/operaciones demostrablemente seguras, con límite y respeto de `Retry-After`.

## Consecuencias

Los casos de uso son testeables con un fake; los fallos del ERP tienen traducción explícita. El mock no ofrece identificador idempotente, consulta por correlación ni persistencia estable. Ante un reinicio, las solicitudes se reconstruyen desde sus datos iniciales y las creadas durante la ejecución se pierden; se documenta como limitación del mock, sin sustituirlo por una copia local de solicitudes. La reconciliación de timeouts sigue el procedimiento de DEC-11 y puede requerir revisión manual.
