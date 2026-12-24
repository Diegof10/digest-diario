# Seguridad por usuario — Mi Campaña (TAREA 004)

**Fecha:** 16/12/2026.
**Rama:** `feature/mi-campana-rls`, desde `main` en `ba705c1`.
**Migración:** `supabase/migrations/20261216214303_mi_campana_rls.sql`.

Cada productor autenticado solo ve y cambia sus datos. Las políticas están en PostgreSQL. Un filtro en el navegador no alcanza.

Este documento describe las políticas. Las pantallas de Mi Campaña ya existen y usan la sesión del productor. El cliente de Supabase está instalado.

## Políticas posteriores a la TAREA 004

Estas migraciones están aplicadas y no cambian las propuestas de la sección 6.

- `20261217120000_mi_campana_acceso.sql`: `profiles.plan` no lo puede actualizar `authenticated`. El insert del perfil exige `plan = demo`. `solicitudes_acceso` tiene RLS. `anon` y `authenticated` solo pueden insertar, y solo con `estado = pendiente`. No hay política de lectura.
- `20261218120000_estructura_costos.sql`: RLS en `campaign_cost_lines`, `campaign_freight_settings` y `campaign_freight_brackets`. Cada política exige `user_id = auth.uid()`. `anon` no tiene permiso.
- `20261220190000_reabrir_campana.sql`: `reabrir_campana` es `security invoker`. Solo `authenticated` puede ejecutarla, y solo sobre una campaña propia.
- `20261224190000_mcp_api_tokens.sql`: claves MCP con hash SHA-256, RLS forzado y funciones `SECURITY DEFINER` que resuelven el dueño por hash activo. Pendiente de aplicar en Supabase.

En el proyecto `mi-campana`, el 21/12/2026, las 17 tablas públicas tenían RLS activo.

Las propuestas de la sección 6 siguen pendientes de decisión de Diego. No se aplicaron.

## 1. Cómo se identifica al productor

`auth.uid()` es el id de la sesión. En Supabase sale del JWT. En la prueba local, el script arma la misma función leyendo `request.jwt.claim.sub`.

El rol `authenticated` puede leer, insertar, modificar y borrar las tablas de Mi Campaña. `anon` no tiene permisos sobre ellas. Row Level Security está activo en las trece tablas. Las políticas son para `authenticated`.

La service role y un superusuario saltean RLS, igual que en Supabase. El servidor de las pantallas futuras tiene que conectarse con el JWT del productor. No tiene que usar la service role para leer campañas, lotes ni costos, y no tiene que aceptar un `user_id` mandado por el navegador.

## 2. Políticas

En todas, el id de sesión se lee una vez por sentencia: `(select auth.uid())`.

Cuando una fila apunta a una campaña, un establecimiento o un lote, la política exige que ese padre también sea del mismo productor. No alcanza con escribir el `user_id` propio si el padre es de otro.

| Tabla | Leer | Insertar | Modificar | Borrar |
|---|---|---|---|---|
| `profiles` | su propio `id` | su propio `id` | su propio `id`, sin poder cambiarlo | su propio `id` |
| `campaigns` | `user_id` propio | `user_id` propio | `user_id` propio, sin reasignarla | `user_id` propio |
| `farms` | `user_id` propio | `user_id` propio | `user_id` propio | `user_id` propio |
| `fields` | suyo y el establecimiento es suyo | igual | igual, el lote no puede pasar a otro | igual |
| `crops` | compartidos (`user_id` nulo) y los propios | solo con su `user_id` | solo los propios, sin cederlos | solo los propios |
| `campaign_farms` | suyo, y la campaña y el padrón son suyos | igual | igual | igual |
| `campaign_fields` | suyo, y coinciden campaña, uso del establecimiento y lote del padrón | igual | igual | igual |
| `crop_plans` | campaña suya, lote de esa campaña suyo, cultivo compartido o propio | igual | igual | campaña y lote suyos |
| `exchange_rates` | campaña suya | campaña suya | campaña suya | campaña suya |
| `costs` | campaña suya; si hay plan, establecimiento o lote, son de esa campaña y suyos | igual | igual | campaña suya |
| `cost_allocations` | el costo y la campaña son suyos | igual, y el destino también | igual | campaña suya |
| `scenarios` | campaña y plan suyos | igual | igual | campaña suya |
| `closed_campaign_confirmations` | suyas y de su campaña | solo el dueño, sobre su campaña | no | no |

Soja, maíz y trigo se leen. No se pueden crear, renombrar ni borrar como si fueran propios. Un cultivo con `user_id` de otro productor no se ve.

## 3. Qué tiene que hacer el backend cuando exista la pantalla

Hoy no hay ruta de Mi Campaña. Cuando se agregue:

1. La sesión la resuelve Supabase Auth. El `user_id` es `auth.uid()`, no un campo del formulario.
2. Las consultas van con el rol `authenticated` y el JWT de esa sesión.
3. La service role no se usa para leer ni escribir datos de un productor.
4. Si PostgreSQL rechaza la fila, la API muestra un error y no completa datos a mano.
5. Para tocar una campaña cerrada, el mismo pedido inserta `closed_campaign_confirmations` y hace el cambio. El dueño no puede modificar ni borrar esa fila. `consumed_at` lo escribe la base.

No hace falta un módulo nuevo en `src/` hasta instalar el cliente. Un helper vacío parecería una verificación y no lo sería.

## 4. Pruebas

Base local descartable, PostgreSQL 16.16, roles `anon` y `authenticated`, `auth.uid()` como en Supabase. El script borra la base al salir.

```bash
./scripts/validar-rls-mi-campana.sh
```

Terminó con código 0 y la fila `rls_ok`.

Productor A y productor B, cada uno con campaña, establecimiento, lote, plan y costo. B además tiene el cultivo propio Sorgo B.

| Intento | Resultado |
|---|---|
| `anon` lee campañas | Rechazado. `42501`, sin permiso sobre la tabla. |
| `anon` lee costos | Rechazado. `42501`. |
| A lista campañas, padrón, lotes y costos | Ve solo los suyos. |
| A busca el costo «Semilla B» | 0 filas. |
| A lee Soja | La ve. Es catálogo compartido. |
| A lee Sorgo B | 0 filas. |
| A cambia el nombre del establecimiento, del lote, de la campaña o del costo de B | 0 filas. Los datos de B siguen iguales. |
| A borra el costo de B | 0 filas. |
| A renombra Soja o borra Trigo | 0 filas. El catálogo no cambia. |
| A inserta un costo en la campaña de B | Rechazado. `23503`, «la campaña no existe». La política y el disparador no le muestran esa campaña. |
| A crea un lote colgado del establecimiento de B | Rechazado. `42501`, viola la política de `fields`. |
| A usa el lote del padrón de B en su campaña | Rechazado. `42501`, viola la política de `campaign_fields`. |
| A crea un plan en el lote de B | Rechazado. `23503`, «la campaña no existe». |
| A inserta una confirmación de la campaña de B | Rechazado. `23503`, «la campaña no existe». |
| A crea un cultivo a nombre de B | Rechazado. `42501`. |
| A crea un cultivo compartido, sin dueño | Rechazado. `42501`. |
| A lee su costo, crea «Sorgo A» y guarda la ubicación de su establecimiento | Permitido. |
| B lee costos y cultivos | Ve su costo y no ve Sorgo A. |

La validación del esquema de la TAREA 003, sin esta migración de RLS, también terminó en `validacion_ok`.

Sobre la aplicación, Node.js 22.24.0:

| Comando | Código | Resultado |
|---|---|---|
| `npm run build` | 0 | Next.js 16.3.4. Sin ruta `/mi-campana`. |
| `npm run lint` | 0 | 0 errores y 2 advertencias que ya estaban: `_score` y `MESES`. |
| `npm test` | 0 | 44 pruebas, 0 fallas. |

## 5. Confirmaciones: historial (16/12/2026)

Diego decidió que `closed_campaign_confirmations` es auditoría. El dueño la lee y la inserta. No la modifica ni la borra.

La migración `20261216215000_mi_campana_confirmaciones_auditoria.sql` está encima de la de RLS, que ya estaba publicada en el pull request y no se reescribió. No se aplicó en una base remota.

- Se quitaron las políticas `confirmations_update` y `confirmations_delete`.
- A `authenticated` se le revocaron `update` y `delete` sobre esa tabla. En la prueba, el dueño recibe `42501`.
- `consumed_at` lo escribe `mi_campana.marcar_confirmacion_usada`. Es `SECURITY DEFINER`, con `search_path` fijo en `pg_catalog, public`. Solo corre si la fila es de la transacción actual y `auth.uid()` es el dueño. `EXECUTE` está revocado a `PUBLIC` y concedido a `authenticated`, porque el disparador de la campaña la llama con la sesión del productor. Esa función no le da al rol permiso de `update` sobre la tabla: escribe como dueña de la función y solo esa columna, y solo si todavía está vacía.
- Un disparador `BEFORE UPDATE` ya rechazaba cualquier cambio que no fuera pasar `consumed_at` de vacío a lleno (`MC_INMUTABLE`). Un `BEFORE DELETE` nuevo rechaza siempre el borrado, también para el dueño de la tabla. En la prueba eso es `23514`.
- No hay clave foránea de las confirmaciones hacia `campaigns`. Borrar una campaña no las arrastra. Las filas quedan, con el `campaign_id` que tenían. Borrar el perfil tampoco las borra: `user_id` es `ON DELETE RESTRICT`.

La prueba nueva cierra la campaña de A, inserta la confirmación, baja la superficie a 99 ha en la misma transacción y comprueba que `consumed_at` quedó lleno. Después A no puede cambiar la nota ni borrar la fila, y el dueño de la tabla tampoco.

## 6. Propuestas que no apliqué

1. **Forzar RLS al dueño de la tabla.** `FORCE ROW LEVEL SECURITY` no cambia el comportamiento de un superusuario ni de la service role, que en Supabase saltean RLS igual. No lo activé.
2. **Crear el perfil con un disparador al registrarse.** Un trigger `SECURITY DEFINER` sobre `auth.users` evitaría que el cliente inserte `profiles`. Es alta de Auth, no esta tarea. Hoy el dueño puede insertar su propio perfil y nadie puede insertar el de otro.
3. **Ocultar todavía más los ids ajenos.** Algunos rechazos dicen «la campaña no existe» porque el disparador, bajo RLS, no la ve. Otros son `42501`. Cambiar las claves foráneas para que nunca devuelvan `23503` sacaría integridad. No lo hice.
