# Arquitectura

Estado del código en `main` al 21/12/2026.

## Aplicación

Next.js 16 con App Router, en `src/app`. React 19. TypeScript estricto. Tailwind CSS v4.

Hay dos superficies:

- Resumen Agrario: páginas públicas `/` y `/curva`, más rutas `src/app/api`.
- Mi Campaña: `src/app/mi-campana`. El grupo `(panel)` exige sesión. `/mi-campana/ingresar` es pública.

`src/proxy.ts` refresca la sesión de Supabase en `/mi-campana/:path*` y `/auth/:path*`. El layout del panel llama a `asegurarPerfil` y, si no hay usuario, redirige a `/mi-campana/ingresar`.

## Datos y sesión

Mi Campaña usa Supabase Auth y Postgres. El servidor crea el cliente con `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`, y la sesión del productor. Las consultas llevan el JWT. Row Level Security filtra por `auth.uid()`.

Las escrituras de pantalla son Server Actions en `src/lib/mi-campana/acciones.ts` y `src/lib/mi-campana/acciones-estructura.ts`. El `user_id` sale de la sesión, no del formulario.

Resumen Agrario sigue usando Vercel Blob y cron. No guarda campañas.

## Motor económico

Funciones puras, sin red:

- `src/lib/economics`: ingreso, margen, resultado, equilibrio, escenarios.
- `src/lib/mi-campana`: estructura por cultivo, flete, resultados de campaña, resumen y simulador.

Los márgenes no se guardan en la base. Se calculan al leer.

## Diseño

Mi Campaña usa `src/app/mi-campana/campana.css`. Arranca en modo oscuro. El botón de tema cambia a claro y guarda la elección. Resumen Agrario conserva su propio tema en `src/app/globals.css`.

## Qué no está

No hay carpeta `mcp-server`. No hay rutas REST de Mi Campaña bajo `/api`. Las tareas 016, 017 y 018 quedan para la etapa siguiente.
