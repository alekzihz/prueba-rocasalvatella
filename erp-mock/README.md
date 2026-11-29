# ERP simulado de Brezo

API REST que imita el ERP corporativo de Brezo Logística para el módulo de compras. Tu aplicación debe integrarse con ella como lo haría con el ERP real del cliente.

## Arranque

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app:app --port 8100
```

Documentación interactiva en http://localhost:8100/docs

## Comportamiento que debes tener en cuenta

- Autenticación con una clave de sistema en la cabecera `X-API-Key`. Por defecto `dev-key-cambiar`; se cambia con la variable de entorno `ERP_API_KEY`. Es una clave de integración: el ERP no sabe qué usuario final hay detrás de cada llamada.
- El ERP solo valida la integridad de los datos (que existan la sociedad, el proveedor, el empleado y el centro de coste). No aplica la política de compras.
- Como el ERP real, a veces es lento y a veces responde `503` con cabecera `Retry-After`. Se controla con `ERP_FAIL_RATE` (por defecto 0.05) y `ERP_MAX_LATENCY_MS` (por defecto 400).
- Los datos viven en memoria y se cargan al arrancar desde los ficheros JSON de `data/`. Al reiniciar se pierden las solicitudes creadas.
- Puedes desplegarlo junto a tu aplicación o tratarlo como un servicio externo. Explica tu decisión en el README.

## Recursos

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/sociedades` | Sociedades del grupo |
| GET | `/centros-coste?sociedad_id=` | Centros de coste |
| GET | `/empleados?sociedad_id=` y `/empleados/{id}` | Empleados |
| GET | `/proveedores?sociedad_id=&q=` y `/proveedores/{id}` | Proveedores, con indicador `homologado` |
| GET | `/solicitudes?sociedad_id=&proveedor_id=&solicitante_id=&estado=&desde=` | Solicitudes de compra |
| GET | `/solicitudes/{id}` | Detalle de una solicitud |
| POST | `/solicitudes` | Crea una solicitud de compra |
| PATCH | `/solicitudes/{id}` | Cambia el estado o registra una aprobación |

Estados de una solicitud: `registrada`, `pendiente_aprobacion`, `aprobada`, `rechazada`.
