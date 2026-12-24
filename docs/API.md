# API y acciones

Mi Campaña lee en el servidor y escribe con Server Actions. El servidor MCP de solo lectura está en `/api/mcp` y se autentica con una clave personal. El detalle está en `docs/MCP.md`.

## Rutas de página

| Ruta | Acceso |
|---|---|
| `/` | Pública. Resumen Agrario. |
| `/curva` | Pública. Curva de precios y pase. |
| `/mi-campana/ingresar` | Pública. Login y solicitud de acceso. |
| `/mi-campana` | Sesión. |
| `/mi-campana/campanas` | Sesión. |
| `/mi-campana/nueva` | Sesión. |
| `/mi-campana/[id]` | Sesión. Resumen de la campaña. |
| `/mi-campana/[id]/establecimientos` | Sesión. |
| `/mi-campana/[id]/cultivos` | Sesión. |
| `/mi-campana/[id]/costos` | Sesión. |
| `/mi-campana/[id]/resultados` | Sesión. |
| `/mi-campana/[id]/simulador` | Sesión. |
| `/mi-campana/[id]/comercializacion` | Sesión. |
| `/mi-campana/asistente` | Sesión. Claves del servidor MCP. |
| `/api/mcp` | Clave personal `Authorization: Bearer`. Solo lectura y simulaciones. |
| `/auth/callback` | Intercambia el código o el token y redirige a `/mi-campana`. |

Sin sesión, `/mi-campana`, `/mi-campana/campanas` y `/mi-campana/nueva` responden 307 hacia `/mi-campana/ingresar`.

## Server Actions

`src/lib/mi-campana/acciones.ts`:

- `ingresar`
- `solicitarAcceso`
- `cerrarSesion`
- `crearCampana`
- `editarCampana`
- `cerrarCampana`
- `reabrirCampana`
- `guardarEscenario`
- `crearEstablecimiento`
- `crearLote`
- `editarLote`
- `guardarCultivo`
- `guardarCosto`
- `editarCosto`

`guardarCosto` rechaza un alta con clase `direct`. Los directos se cargan en la estructura por rubro.

`src/lib/mi-campana/acciones-estructura.ts`:

- `cargarEjemplo`
- `guardarLinea`
- `borrarLinea`
- `guardarFlete`

## APIs de Resumen Agrario

Siguen en `src/app/api`: `health`, `digest`, `catac`, `mercado`, `fiscal`, `resumen-matutino`, `granos`, `curva`, `insumos` y `cron/digest`, `cron/noticias`, `cron/clima`, `cron/fiscal`, `cron/curva`.

Los cron exigen `Authorization: Bearer` con `CRON_SECRET` cuando esa variable está definida.
