# Resumen Agrario y Mi Campaña

Aplicación de DHF Advisory. Tiene dos partes:

- **Resumen Agrario**: tablero público de mercado, curva de precios, costos, fiscal y resumen matutino. Rutas `/` y `/curva`.
- **Mi Campaña**: campañas, lotes, costos y resultados del productor. Rutas `/mi-campana`. Pide correo y clave. No hay registro abierto.

Repositorio: `Diegof10/digest-diario`. Producción: https://resumen-agrario.vercel.app

El detalle de Resumen Agrario (fuentes, cron y APIs públicas) sigue en las secciones de abajo. Mi Campaña está documentada en `docs/`.

## Cómo correr en local

Hace falta Node.js 20.9 o superior.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

- Resumen: http://localhost:3000
- Curva: http://localhost:3000/curva
- Mi Campaña: http://localhost:3000/mi-campana

`.env.local` no se sube a GitHub.

## Variables de entorno

Nombres, sin valores:

| Nombre | Uso |
|---|---|
| `CRON_SECRET` | Bearer de los cron. Solo servidor. |
| `DIGEST_DEFAULT_KM` | Opcional. Kilómetros del flete del cron. |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase. Pública. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave anónima. Pública. No es la service role. |
| `SUPABASE_SERVICE_ROLE_KEY` | Solo servidor. La app de Mi Campaña no la usa para leer datos del productor. |
| `GROK_API_KEY` | Nombre reservado. El código actual no la lee. |
| `GEMINI_API_KEY` | Solo servidor. Chat del Asistente Agrario. |
| `GEMINI_MODEL` | Opcional. Por defecto `gemini-3.5-flash-lite`. |
| `BLOB_READ_WRITE_TOKEN`, `BLOB_STORE_ID` | Blob de Resumen Agrario. |
| `X_BEARER_TOKEN` | Solo el script de noticias. |

## Scripts

```bash
npm test
npm run lint
npm run build
```

`npm test` corre las pruebas de `node:test` listadas en `package.json`.

## Documentación

- `docs/ARQUITECTURA.md`
- `docs/MODELO_DATOS.md`
- `docs/REGLAS_ECONOMICAS.md`
- `docs/SEGURIDAD_RLS.md`
- `docs/API.md`
- `docs/MCP.md`
- `docs/TESTING.md`
- `docs/DEPLOYMENT.md`
- `docs/MOTOR_CALCULOS.md`
- `docs/MI_CAMPANA_PANTALLAS.md`
- `docs/ALTA_USUARIOS.md`

## Qué muestra la home

1. Fecha (America/Argentina/Cordoba)
2. Tablero Mercado
3. Costos, incluido flete CATAC
4. Fiscal
5. Lectura
6. Resumen matutino
7. Pie: *Elaborado por DHF Advisory. Análisis de gestión. No es orden de venta ni dictamen impositivo.*

## APIs públicas de Resumen Agrario

| Ruta | Rol |
|------|-----|
| `GET /api/health` | Salud |
| `GET /api/digest?km=` | Snapshot del resumen |
| `GET /api/catac?km=` | Tarifa CATAC |
| `GET /api/mercado` | Mercado |
| `GET /api/fiscal` | Snapshot fiscal |
| `GET /api/resumen-matutino` | Resumen matutino |
| `GET /api/granos` | Feed de granos |
| `GET /api/curva` | Curva de precios y pase |
| `GET /api/insumos` | Insumos |
| `GET /api/cron/*` | Cron, con Bearer `CRON_SECRET` |

La curva está en `/curva`. `GET /api/curva` devuelve el mismo armado.

## Cron

`vercel.json` define los cron. Los de Vercel solo corren en producción.

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/digest
```
