# Despliegue

## Dónde corre

- Producción: https://resumen-agrario.vercel.app
- Proyecto Vercel: `resumen-agrario`, equipo `ferraridhf-2693`
- Proyecto Supabase: `mi-campana`, región `sa-east-1`
- Cada pull request genera un preview de Vercel. En esta cuenta el preview pide inicio de sesión de Vercel.

Los cron de `vercel.json` solo corren en el deployment de producción.

## Variables

Nombres, sin valores:

- `CRON_SECRET`
- `DIGEST_DEFAULT_KM` (opcional)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (servidor; Mi Campaña no la usa para leer datos del productor)
- `GROK_API_KEY` (reservada; el código actual no la lee)
- `GEMINI_API_KEY` (servidor; chat del Asistente Agrario)
- `GEMINI_MODEL` (opcional; por defecto `gemini-3.5-flash-lite`)
- `BLOB_READ_WRITE_TOKEN` y `BLOB_STORE_ID`
- `X_BEARER_TOKEN` (script de noticias)

No poner la service role en una variable `NEXT_PUBLIC_`.

## Checklist de salida a prueba

- `npm test`, `npm run lint` y `npm run build` en verde.
- `/` y `/curva` responden en producción.
- `/mi-campana` sin sesión redirige a `/mi-campana/ingresar`.
- El login pide correo y clave. Solicitar acceso muestra el formulario. El alta de cuentas la hace Diego, según `docs/ALTA_USUARIOS.md`.
- Las tablas de Mi Campaña tienen RLS.
- El preview del cambio queda en estado Ready antes de mergear.

La verificación del 21/12/2026 está en `docs/TESTING.md`.
