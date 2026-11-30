# Brezo Workspace — frontend

Primera iteración del frontend para la ingesta de contratos PDF.

Las dependencias del frontend se declaran siempre con versiones exactas, sin
rangos `^` o `~`. `package-lock.json` debe mantenerse sincronizado con
`package.json`.

## Arranque

```bash
npm install
npm run dev
```

Validaciones disponibles:

```bash
npm test
npm run build
```

## Configuración de API

La URL de la API se puede configurar con variables Vite:

```bash
VITE_API_BASE_URL=http://localhost:8000
VITE_CONTRACT_UPLOAD_ENDPOINT=/api/v1/contratos/upload
```

El endpoint de contratos está propuesto en el SDD, pero el router backend aún
no está implementado. La pantalla muestra el error real de conexión o de HTTP
y no usa datos de prueba.

El límite de tamaño del cliente es opcional y solo se aplica si el backend lo
define explícitamente:

```bash
VITE_MAX_UPLOAD_SIZE_MB=20
```

La subida usa progreso real del navegador. Mientras el servidor procesa el
contrato se muestra un estado indeterminado, sin inventar porcentajes.
