# Backend de Brezo Logística

Backend en Python con FastAPI, PostgreSQL y pgvector, organizado con arquitectura hexagonal.

## Funcionalidades implementadas

- **Identidad:** inicio de sesión con correo y contraseña, sesiones de 45 minutos, consulta de usuario y cierre de sesión. El primer acceso exige cambiar la contraseña y volver a iniciar sesión.
- **Usuarios de demo:** importación de las cuatro cuentas del ERP y creación de una cuenta local responsable, sin duplicar usuarios ni restablecer contraseñas existentes.
- **Documentos:** subida, listado, consulta, descarga, extracción contractual, indexación y eliminación de PDF de contratos y políticas por el responsable, con validación, almacenamiento local y detección de duplicados por hash.
- **RAG:** extracción y fragmentación de PDF, generación de embeddings mediante un adaptador configurable, indexación en PostgreSQL/pgvector y recuperación filtrada por permisos con referencias al documento y la página.
- **Asistente:** consulta autenticada en `POST /api/v1/asistente/preguntar`, historial por usuario en `GET /api/v1/asistente/historial`, recuperación autorizada, respuestas con Anthropic y registro de preguntas y respuestas con el usuario. Cada llamada enviada al proveedor registra tokens observados en `uso_llm`; `GET /api/v1/dashboard/uso-llm` devuelve el resumen propio y, para `responsable`, el total y el desglose por usuario. La extracción contractual usa reglas locales deterministas para estos contratos y devuelve y guarda proveedor, CIF, objeto, importe, fechas, renovación, penalizaciones y evidencias.
- **Política de compras:** cálculo de aprobaciones por importe y homologación del proveedor.
- **Solicitudes ERP:** listado, detalle, creación y decisiones de solicitudes de compra mediante el ERP, con acumulación de 30 días, aprobaciones deterministas, `Idempotency-Key` y reconciliación de mutaciones ambiguas.
- **MCP:** transporte integrado y bloqueado hasta disponer de autenticación para sus herramientas.
- **Auditoría API:** emite una línea JSON por petición HTTP al log del proceso, con actor autenticado cuando exista, ruta, estado, duración y correlación; no registra cuerpos ni credenciales. Las métricas LLM se persisten separadamente en PostgreSQL.

## Estructura del proyecto

```text
backend/
├── app/
│   ├── adapters/
│   │   ├── inbound/rest/    # rutas HTTP
│   │   └── outbound/        # PostgreSQL, archivos, ERP y embeddings
│   ├── application/         # casos de uso y puertos
│   ├── domain/              # reglas de compras
│   ├── security/            # autenticación, sesiones y modelos de identidad
│   ├── main.py              # aplicación FastAPI
│   └── importar_cuentas_demo.py
├── brezo_mcp/               # servidor MCP
├── rag/                     # biblioteca RAG y prototipo original
├── migrations/              # scripts SQL
├── tests/                   # pruebas del backend
├── data_usuarios/           # usuarios de demo
├── data/                    # se crea al subir PDF: contratos/ y politicas/
├── requirements.txt         # dependencias directas
├── requirements.lock        # dependencias fijadas
├── auth.http                # solicitudes manuales de autenticación
├── documentos.http          # solicitudes manuales del ciclo documental
├── solicitudes.http         # solicitudes manuales del ciclo de compras ERP
└── TASKS.md                 # tareas de implementación
```

## Ejecutar

La conexión a PostgreSQL, las opciones de RAG y las credenciales de Anthropic se configuran en `.env`; consulta [.env.example](.env.example). Si no se define `RAG_DATA_DIR`, los PDF se guardan en `backend/data/`. El modelo de Anthropic se indica en `ANTHROPIC_MODEL` y la clave en `ANTHROPIC_API_KEY`.

```bash
uv run --no-project uvicorn app.main:app --host 127.0.0.1 --port 8000 --env-file .env --no-access-log
```

### Monitorizar peticiones API y consumo LLM

Las peticiones aparecen como eventos JSON en los logs del proceso. Cada respuesta incluye `X-Correlation-ID` para relacionarla con su evento. Por ejemplo:

```json
{
  "evento": "peticion_http",
  "ocurrido_en": "2026-12-01T18:00:00+00:00",
  "actor_id": "E-01",
  "metodo": "GET",
  "ruta": "/auth/me",
  "estado_http": 200,
  "resultado": "exito",
  "duracion_ms": 4,
  "correlacion_id": "e3dbca42-0bf4-4aeb-962e-f6faab50c30e"
}
```

No se registran cuerpos, cabeceras, parámetros de consulta, direcciones IP ni credenciales. El comando de arranque desactiva los access logs estándar de Uvicorn para evitar registrar URLs con parámetros de consulta. Si se requiere conservar los logs 30 días, configura ese plazo en el colector del entorno; el backend no aplica retención local.

En una base nueva, `infraestructura-local/compose.yaml` monta todas las
migraciones en orden y crea `uso_llm` después de `conversaciones`. En una base
existente, aplica las migraciones pendientes de forma controlada antes de usar
el dashboard. El dashboard no recibe prompts ni respuestas y marca como no
disponibles los tokens o costes que Anthropic no informe.

### Prueba manual del ciclo documental

Con el backend y PostgreSQL disponibles, abrir [`documentos.http`](documentos.http)
en un cliente HTTP compatible. El flujo inicia sesión como responsable, lista,
carga una política, repite el mismo contenido con otro nombre y tipo —debe
recibir `422` sin crear otro fichero—, carga C-01, extrae sus datos y consulta
la extracción guardada, consulta, descarga y elimina el documento. La última
solicitud comprueba el `404` posterior; la eliminación también retira la copia
física controlada del servidor.

Para probar la consulta documental, abrir [`asistente.http`](asistente.http).
Primero hay que iniciar sesión, elegir un documento indexado y ejecutar la
pregunta. Una consulta con evidencia requiere `ANTHROPIC_API_KEY` y
`ANTHROPIC_MODEL`; si faltan, la respuesta esperada es `503` y no un error del
formato de la petición.

### Prueba manual de solicitudes ERP

Con `erp-mock` y el backend disponibles, abrir [`solicitudes.http`](solicitudes.http).
Las altas y decisiones requieren una sesión autenticada y una cabecera
`Idempotency-Key` nueva por operación. La cuenta local `E-05` puede consultar,
pero no crear solicitudes hasta disponer de una vinculación en el ERP.
