# Pruebas

## Cómo correrlas

```bash
npm test
npm run lint
npm run build
```

`npm test` usa `node:test` con `tsx`. Los archivos están listados en el script `test` de `package.json`.

## Qué cubren

- Resumen Agrario: auditoría de fuentes, clima, curva, digest.
- Motor económico: casos A a E, margen y resultado.
- Mi Campaña: validación, acceso, presentación, resultados, estructura, costos por rubro, modelos de indirectos, simulador, resumen, recorrido funcional y seguridad defensiva.

`src/lib/mi-campana/seguridad.test.ts` comprueba UUID, redirección del panel, que la service role no aparece en `src` y que las acciones no leen `user_id` del formulario.

La prueba de aislamiento entre dos productores está en `scripts/validar-rls-mi-campana.sh`. Esa corrida histórica está en `docs/SEGURIDAD_RLS.md`. El 21/12/2026 no se volvió a ejecutar: hay `psql` y no hay un servidor PostgreSQL local.

## Resultado del 21/12/2026

Corrida sobre `main` en `ac28d76`, antes de este cambio de documentación. Node de esta máquina.

| Comando | Código | Resultado |
|---|---|---|
| `npm test` | 0 | 42 suites, 105 pruebas, 105 pasaron, 0 fallaron. |
| `npm run lint` | 0 | 0 errores. 2 advertencias previas: `_score` en `scripts/fetch-noticias-x.mjs` y `MESES` en `src/lib/matba.ts`. |
| `npm run build` | 0 | Next.js 16.3.4. Compiló y generó las rutas, incluidas las de `/mi-campana`. |

## Checklist de la tarea 020

Observado el 21/12/2026.

1. Pruebas, lint y build: los tres terminaron bien, con los números de arriba.
2. Autenticación: en local y en https://resumen-agrario.vercel.app, `/mi-campana`, `/mi-campana/campanas` y `/mi-campana/nueva` sin sesión respondieron 307 hacia `/mi-campana/ingresar`. La pantalla de ingreso muestra Correo, Clave y Entrar. La pestaña Solicitar acceso muestra Correo, Nombre y Enviar pedido. No se envió un pedido, para no insertar una fila en Supabase.
3. RLS: las migraciones dejan RLS activo. En el proyecto `mi-campana` las 17 tablas públicas tenían RLS activo. Las pruebas de `seguridad.test.ts` pasaron dentro de `npm test`.
4. Producción, escritorio 1280 px y celular 390 px:
   - `/` cargó con HTTP 200, sin errores de consola y sin desborde horizontal.
   - `/curva` cargó con HTTP 200, sin errores de consola y sin desborde horizontal.
   - `/mi-campana` sin sesión terminó en el login, con HTTP 200, sin errores de consola y sin desborde horizontal.
   - No se abrieron las pantallas con sesión: este entorno no tiene la clave del productor.
5. No apareció un bug de consola, de layout móvil ni de ruta rota en ese chequeo. No hubo que corregir código.

El preview del PR #27 quedó Ready: https://resumen-agrario-git-cursor-docs-verifica-2b096f-ferraridhf-2693.vercel.app. Desde esta máquina esa URL responde 302 hacia el inicio de sesión de Vercel, así que no se recorrieron sus pantallas. La verificación visual se hizo en producción.
