# Backend de Brezo Logística

Este documento describe el backend en desarrollo en la rama `feat/backend-identidad-rag`. Su código todavía no está integrado en `main`. Usa Python, FastAPI, PostgreSQL y pgvector, con arquitectura hexagonal.

## Funcionalidades implementadas

- **Identidad:** inicio de sesión con correo y contraseña, sesiones de 45 minutos, consulta de usuario y cierre de sesión. El primer acceso exige cambiar la contraseña y volver a iniciar sesión.
- **Usuarios de demo:** importación de las cuatro cuentas del ERP y creación de una cuenta local responsable, sin duplicar usuarios ni restablecer contraseñas existentes.
- **Documentos:** subida de PDF de contratos y políticas por el responsable, con validación, almacenamiento local y detección de duplicados por hash.
- **RAG:** extracción y fragmentación de PDF, generación de embeddings mediante un adaptador configurable, indexación en PostgreSQL/pgvector y recuperación filtrada por permisos con referencias al documento y la página.
- **Asistente:** consulta autenticada en `POST /api/v1/asistente/preguntar`, recuperación autorizada, respuestas con Anthropic y registro de preguntas y respuestas con el usuario. La extracción contractual con Anthropic está preparada, sin ruta conectada.
- **Política de compras:** cálculo de aprobaciones por importe y homologación del proveedor.
- **MCP:** transporte integrado y bloqueado hasta disponer de autenticación para sus herramientas.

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
└── TASKS.md                 # tareas de implementación
```

## Ejecutar

La conexión a PostgreSQL, las opciones de RAG y las credenciales de Anthropic se configuran en `.env`; consulta `.env.example` en la rama de desarrollo. Si no se define `RAG_DATA_DIR`, los PDF se guardan en `backend/data/`. El modelo de Anthropic se indica en `ANTHROPIC_MODEL` y la clave en `ANTHROPIC_API_KEY`.

```bash
uv run --no-project uvicorn app.main:app --host 127.0.0.1 --port 8000 --env-file .env
```
