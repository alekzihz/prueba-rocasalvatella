# Instrucciones locales del ERP simulado

Se aplican también las [instrucciones globales](../AGENTS.md), que prevalecen ante cualquier conflicto. El ERP es un sistema externo y sus datos y comportamiento originales deben preservarse.

## Instrucciones específicas del ERP

- Respetar los límites innegociables del `AGENTS.md` global.
- Utilizar `start.sh` para levantar el servidor local.
- Cargar la configuración mediante variables de entorno.
- Utilizar `.http` para realizar pruebas manuales de la API.
- No incorporar credenciales reales en archivos versionados.
- No introducir dependencias adicionales.
- Preservar el comportamiento y los contratos de la API original.

Antes de modificar los archivos permitidos por la excepción global, consulta las especificaciones relevantes del backend y de seguridad en `docs/sdd/` y el ADR-0003.

La sincronización de instrucciones para la rama `erp` está propuesta en `docs/sdd/08-sincronizacion.spec.md`; su script aún no existe. Se ejecutará desde la raíz y seguirá las instrucciones globales, sin recuperar código ni datos del ERP.
