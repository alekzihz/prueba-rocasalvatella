# ADR-0009: Identidad local vinculada al ERP para la demo

**Estado:** propuesto · **Fecha:** 2026-11-30

## Contexto

La demo necesita autenticar usuarios del kit y aplicar autorización desde un actor confiable. El ERP es un sistema externo con fallos transitorios; consultar su disponibilidad en cada login acoplaría la autenticación a ese servicio.

## Decisión propuesta

Mantener cuentas locales en PostgreSQL con contraseña protegida mediante hash y `empleado_id` del ERP. Validar el empleado por API ERP al crear cada cuenta, pero autenticar contra el almacén local. Security construye el actor y Application aplica los autorizadores comunes. La propuesta y sus criterios están en [backend](../sdd/02-backend.spec.md), [seguridad](../sdd/06-security.spec.md) y [aceptación](../sdd/acceptance.md).

Para la demo, emitir bearer tokens opacos con duración de 45 minutos. Persistir solo su hash en la tabla de sesiones y revocarlos en logout.

La decisión posterior del responsable establece cuatro cuentas demo importadas de `usuarios.json` y una quinta cuenta administrativa local `E-05`, contraseña inicial común almacenada como hash con sal y cambio obligatorio en el primer acceso antes de permitir operaciones ordinarias. No se imponen requisitos adicionales de longitud o complejidad. Véanse [AUTH-01](../sdd/02-backend.spec.md) y el [registro de cambios](../sdd/registro-cambios.md).

## Consecuencias y pendientes

El login sigue disponible ante caída del ERP si PostgreSQL funciona; los datos locales de identidad pueden quedar desactualizados. Quedan por definir la fuente y actualización de sociedad, el restablecimiento posterior y la protección contra intentos repetidos. El backend usa SQLAlchemy y psycopg y tiene hash de contraseñas; las migraciones y el primer acceso quedan por completar y validar. Este ADR no extrapola la solución a producción; véanse DEC-01/09/10 en [plan](../sdd/plan.md).
