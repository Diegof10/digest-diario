# Esquema de base de datos — Mi Campaña (TAREA 003)

**Proyecto:** Resumen Agrario, repositorio `Diegof10/digest-diario`.
**Fecha:** 16/12/2026.
**Base:** `main` en `9def061` (merge del PR #10).
**Rama:** `feature/mi-campana-esquema`.

Esta tarea deja el esquema PostgreSQL en migraciones versionadas. No crea el proyecto de Supabase, no ejecuta SQL en una base remota y no activa Row Level Security. Las páginas, los componentes, las APIs y los crons no cambian.

Los márgenes no se guardan. Margen bruto y resultado operativo los va a calcular el motor económico con estos datos:

- Margen bruto = ingresos − costos directos.
- Resultado operativo = ingresos − costos directos − alquiler − costos indirectos.

## 1. Dónde está

| Archivo | Rol |
|---|---|
| `supabase/migrations/20261216201123_mi_campana_esquema_inicial.sql` | Esquema inicial. |
| `supabase/tests/esquema_restricciones.sql` | Pruebas de las restricciones. No es una migración. |
| `scripts/validar-esquema-mi-campana.sh` | Crea una base local, aplica la migración, corre las pruebas y borra la base. |

El nombre del archivo sigue el formato `YYYYMMDDHHMMSS_descripcion.sql` de las migraciones de Supabase. En esta máquina no está la CLI `supabase`, así que el archivo se escribió a mano con esa convención. No hay `supabase/config.toml` ni proyecto remoto.

## 2. Diagrama

```mermaid
erDiagram
  auth_users ||--|| profiles : "id"
  profiles ||--o{ campaigns : "user_id"
  campaigns ||--o{ farms : "campaign_id"
  campaigns ||--o{ exchange_rates : "campaign_id"
  farms ||--o{ fields : "farm_id + campaign_id"
  crops ||--o{ fields : "rent_crop_id"
  fields ||--o{ crop_plans : "field_id + campaign_id"
  crops ||--o{ crop_plans : "crop_id"
  crop_plans ||--o{ costs : "crop_plan_id"
  crop_plans ||--o{ scenarios : "crop_plan_id + campaign_id"
  campaigns ||--o{ costs : "campaign_id"
  costs ||--o{ cost_allocations : "cost_id + campaign_id"
  exchange_rates ||--o{ costs : "exchange_rate_id"
```

`cost_allocations` también puede apuntar a un plan, un lote o un establecimiento de la misma campaña. `auth.users` ya existe en Supabase. Esta migración no lo crea.

## 3. Tablas

Los identificadores son `uuid`. En Supabase, `profiles.id` tiene que coincidir con `auth.users.id`. El resto usa `gen_random_uuid()` (UUID al azar, disponible desde PostgreSQL 13). No se agregó la extensión de UUIDv7.

Importes, rindes, hectáreas y tipos de cambio son `numeric`, no `float`. La base no redondea para mostrar.

El borrado lógico es `deleted_at`. Está en campañas, establecimientos, lotes, planes, costos, asignaciones, tipos de cambio, escenarios y cultivos. El perfil no lo tiene: la cuenta la maneja Auth. Borrar un perfil que todavía tiene campañas está prohibido (`ON DELETE RESTRICT`).

### profiles

Datos del productor. `id` referencia `auth.users(id)`. `full_name` y `country` pueden quedar vacíos. `preferred_currency` es `ARS` o `USD`, por defecto `USD`.

### campaigns

`user_id`, `name`, `start_date`, `end_date`, `base_currency`, `status`, `created_at`, `updated_at`.

Estados: `draft`, `active`, `closed`.

`reference_fx_source` queda fijo en `BCRA A3500 · tipo de cambio de referencia`. Es la decisión de Diego del 16/12/2026 y el mismo texto que `FUENTE_A3500` en `src/lib/bcra.ts`. El número de cada fecha no vive en la campaña: vive en `exchange_rates`, para que un cambio de la serie no reescriba lo ya guardado.

`user_id` es la raíz de propiedad. La TAREA 004 puede filtrar cada tabla privada por la campaña de ese usuario.

### farms

`campaign_id`, `name`, `location`, `created_at`, `updated_at`.

`total_hectares` es la superficie total del establecimiento. El manual no la traía y la pantalla 3 del documento maestro sí. Si está vacía, no se usa como base para repartir costos. Si tiene valor, la suma de los lotes no puede superarla.

### fields

`farm_id`, `name`, `hectares`, `tenure_type` (`own` o `rented`), `rent_amount`, `rent_currency`, `rent_unit` (`per_ha`, `per_qq_ha`, `total`).

`campaign_id` se guarda también en el lote. La clave foránea `(farm_id, campaign_id)` exige que ese par exista en el establecimiento. Un lote no puede quedar en otra campaña.

Alquiler en qq/ha, además de lo que pedía el manual:

| Campo | Qué guarda |
|---|---|
| `rent_crop_id` | Grano de referencia. |
| `rent_qq_per_ha` | Cantidad pactada, en qq/ha. |
| `rent_price_reference` | `quote_on_date`, `fixed_at_settlement` o `estimated`. |
| `rent_price_date` | Fecha de la cotización, cuando la referencia es una fecha. |
| `rent_price_currency` | Moneda del precio utilizado. |
| `rent_price_used` | Precio que se usó. No lo calcula la base. |
| `rent_price_source` | Nota de la fuente que cargó el usuario. |

En `per_qq_ha`, `rent_amount` queda vacío. No hay una columna generada que multiplique quintales por una cotización. Un campo `own` no puede tener ningún dato de alquiler.

En una campaña `draft` el contrato puede estar incompleto. Al pasar a `active` o `closed`, un lote alquilado tiene que tener la unidad y, si es en quintales, grano, cantidad y referencia. La cotización de una fecha y el precio estimado exigen precio y moneda. El valor fijado en la liquidación puede seguir sin precio hasta que exista.

### crops

Catálogo compartido, sin `user_id`. Unidad `qq` (el rinde del motor está en quintales por hectárea). Semilla:

| Id | Nombre |
|---|---|
| `11111111-1111-4111-8111-111111111111` | Soja |
| `22222222-2222-4222-8222-222222222222` | Maíz |
| `33333333-3333-4333-8333-333333333333` | Trigo |

### crop_plans

Asignación de un cultivo a un lote en una campaña. La clave `(field_id, campaign_id)` apunta al lote de esa misma campaña.

`status`: `draft` o `ready`. El borrador puede omitir hectáreas, rinde y precio. `ready` exige los tres y la moneda del precio. Eso cubre el pedido de guardar información incompleta, que el manual no tenía en esta tabla.

Las hectáreas de los planes no eliminados no pueden sumar más que la superficie del lote. Dos cultivos pueden compartir el lote si esa suma entra. El disparador bloquea el lote con `FOR UPDATE` para que dos cargas simultáneas no se pisen.

### costs

El costo original. `amount` y `currency` no se reescriben al repartir.

| Campo del manual | En esta tabla |
|---|---|
| `crop_plan_id` | Opcional. Sigue existiendo. |
| `category` | Enum: semillas, fertilizantes, agroquímicos, labores, siembra, pulverización, cosecha, flete, comercialización, alquiler, seguros, administración, otros. Sin acentos, porque es un identificador. |
| `description`, `amount`, `currency` | Igual. Moneda `ARS` o `USD`. |
| `unit_type` | `per_ha` o `total`. |
| `cost_type` | `budgeted` o `actual`. Son filas distintas, no dos columnas de la misma fila. |
| `exchange_rate`, `converted_amount`, `cost_date`, `notes` | Igual, más la fecha y la fuente del tipo de cambio. |

Columnas que el manual no traía y esta tarea agrega:

- `campaign_id`, `farm_id` y `field_id`, para imputar a una campaña, un establecimiento o un lote, no solo a un plan.
- `cost_class`: `direct`, `rent` o `indirect`. La categoría `alquiler` solo puede ser `rent`, y al revés.
- `allocation_method`: `direct`, `per_hectare`, `per_production` o `manual_percent`. Si el costo es indirecto y el método viene vacío, queda `per_hectare`. Directos y alquiler quedan en `direct`.
- `hectares_imputed`: superficie que el usuario definió como base. Nadie la completa con el total de la campaña.
- `exchange_rate_id`, `rate_effective_date`, `rate_source`, `converted_currency`.

Si hay importe convertido, también tienen que estar el tipo de cambio, la fecha, la fuente A3500 y una moneda distinta de la original. Si no hay tipo de cambio, el importe convertido queda vacío. La base no busca una cotización ni convierte sola.

Un costo de clase `rent` no puede apuntar a un lote propio.

### cost_allocations

No está en el manual. Hace falta para guardar el costo original y, aparte, cuánto se asignó a cada destino.

Cada fila tiene `allocated_amount` (porción, en la moneda original), `allocated_hectares` y, según el método, `allocation_percent` o `basis_production_qq`. Esos quintales son los que se usaron en el reparto. No se recalculan si después cambia el rinde del plan.

Reglas:

- Toda asignación guarda las hectáreas de su destino.
- Una asignación directa tiene un solo destino, y ese destino ya tiene superficie.
- Cualquier otro método exige `hectares_imputed` en el costo. Sin esa base, el reparto se rechaza. No se usa la superficie de toda la campaña.
- En un costo `total`, la suma asignada no puede pasar `amount`.
- En un costo `per_ha`, la suma no puede pasar la tarifa por la superficie explícita.
- En porcentaje manual, la suma de porcentajes no puede pasar 100.
- Las hectáreas asignadas no pueden pasar la superficie del plan, del lote o, si el establecimiento la tiene, la de ese establecimiento.

Un costo puede existir sin asignaciones. Todavía no está imputado. No se reparte solo.

### exchange_rates

`campaign_id`, `rate`, `effective_date`, `source`, `created_at`.

`rate` es pesos por un dólar (ARS por 1 USD), la misma relación que la curva. `currency` queda en `USD` y `quote_currency` en `ARS`. `source` solo admite el texto de A3500.

La fila no se edita. Otra fecha es otra fila. Así un costo que la referencia no cambia de número. Se puede marcar `deleted_at`; no se puede cambiar `rate`.

### scenarios

`crop_plan_id`, `name`, `expected_yield`, `expected_price`, `price_currency`, más `campaign_id` para filtrar después por dueño. Rinde y precio pueden quedar vacíos. No toca el plan ni los costos. `scenario_costs` no se crea: el documento maestro lo deja para después.

## 4. Campañas cerradas y borrado lógico

Una campaña `closed` no acepta cambios ni borrados en ella ni en sus hijos, salvo que la misma transacción haga:

```sql
select set_config('mi_campana.confirm_closed_campaign', 'on', true);
```

Cerrar una campaña (`active` → `closed`) no pide esa confirmación. Reabrirla o borrarla, sí.

Poner `deleted_at` en la campaña marca también establecimientos, lotes, planes, costos, asignaciones, tipos de cambio y escenarios. Las filas siguen en la base.

Esa confirmación no reemplaza a RLS. Un superusuario puede saltearla. La TAREA 004 tiene que limitar quién escribe.

## 5. Preparación para RLS, sin activarla

RLS queda apagado en las diez tablas. No hay políticas.

Cada tabla privada tiene `campaign_id` o, en el caso de la campaña, `user_id`. Las claves compuestas impiden mezclar un lote, un plan o un costo con la campaña de otro. `crops` es catálogo común.

Si al aplicar la migración ya existen los roles `anon` y `authenticated`, se les revoca el acceso a estas tablas. `service_role` no se toca. No se hace `GRANT` nuevo. Hasta la TAREA 004 no conviene exponer estas tablas por la Data API.

Las funciones están en el esquema `mi_campana`, fuera de `public`, para que PostgREST no las publique con la configuración habitual.

## 6. Dónde el esquema se aparta del manual

1. **`costs.crop_plan_id` puede ser nulo.** El manual lo ponía siempre. Un costo de establecimiento, o uno que se reparte entre varios destinos, no nace pegado a un solo plan. El plan sigue siendo un destino válido.
2. **Tabla `cost_allocations`.** El manual no la nombra. Sin ella no se puede conservar el costo original y lo asignado a cada destino.
3. **`cost_class` y `allocation_method`.** El manual separa presupuestado y real, no directos, alquiler e indirectos. Esa separación sale de la decisión de Diego y de las fórmulas del documento maestro.
4. **Contrato de alquiler en el lote.** El manual tenía importe, moneda y unidad. Los quintales, el grano, la referencia, la fecha y el precio utilizado salen de la decisión del 16/12/2026.
5. **`farms.total_hectares` y `crop_plans.status`.** Estaban en la auditoría como diferencias con las pantallas. El estado `draft` de la campaña ya estaba en el manual.
6. **`campaigns.reference_fx_source`.** El manual no fijaba la serie. Diego eligió A3500. El número queda en `exchange_rates`, no en un campo que se pise.
7. **`quote_currency` en `exchange_rates`.** El manual tenía un solo campo `currency`. Se explicitó el par USD/ARS para que `rate` signifique pesos por dólar.
8. **RLS apagado.** El manual de la TAREA 004 lo pide. Esta tarea solo deja el camino de propiedad.
9. **Borrar un perfil con campañas está bloqueado.** Así no se pierde la historia si se borra el usuario de Auth. Es más estricto que un `ON DELETE CASCADE`.
10. **Monedas `ARS` y `USD`.** El documento maestro trabaja con esas dos. Otra moneda necesita otra migración.
11. **Los márgenes no son columnas.** Evita guardar un resultado que después no coincida con las fórmulas.

## 7. Validación

No se creó un proyecto de Supabase y no se ejecutó SQL contra una base remota.

Base local descartable, PostgreSQL 16.16 (Ubuntu), el 16/12/2026. El SQL no usa sintaxis exclusiva de la versión 16: `gen_random_uuid()` está desde la 13 y `EXECUTE FUNCTION` desde la 14. Antes de la migración, el script crea un `auth.users` mínimo. Ese sustituto no forma parte de la migración, porque en Supabase `auth.users` ya existe.

```bash
./scripts/validar-esquema-mi-campana.sh
```

Terminó con código 0. La última fila de las pruebas fue `esquema_ok` y el script imprimió `validacion_ok`. La base de prueba se borró al final.

Las pruebas cubren, entre otras cosas: lote de otra campaña, campo propio con alquiler, qq/ha sin conversión automática, superficie del establecimiento, planes que superan el lote, borrador sin precio, plan listo sin precio, costo indirecto por hectáreas por defecto, reparto sin superficie imputada, suma que supera el original, presupuestado y real, conversión sin tipo de cambio, tipo de cambio inmutable, porcentaje mayor que 100, campaña que no se activa con un alquiler incompleto, campaña cerrada sin confirmación, borrado lógico que no destruye filas, los tres cultivos, índices de las claves foráneas y RLS apagado.

Sobre el código de la aplicación, después de estos archivos, con Node.js 22.24.0:

| Comando | Código | Resultado |
|---|---|---|
| `npm run build` | 0 | Next.js 16.3.4. Las rutas siguen siendo `/`, `/curva` y las APIs actuales. No aparece `/mi-campana`. |
| `npm run lint` | 0 | 0 errores y 2 advertencias que ya estaban: `_score` en `scripts/fetch-noticias-x.mjs` y `MESES` en `src/lib/matba.ts`. |
| `npm test` | 0 | 17 suites, 44 pruebas, 44 pasaron, 0 fallaron. |

Esas advertencias no se corrigieron. No son de esta tarea.

## 8. Preguntas abiertas

1. ¿Dos cultivos pueden compartir un lote si la suma de hectáreas entra, o un lote admite una sola asignación? El esquema permite la suma. El documento maestro prohíbe superponer y, a la vez, pide no pasar la superficie disponible.
2. ¿El productor va a cargar cultivos propios, además de soja, maíz y trigo? Hoy el catálogo es común y no tiene dueño.
3. ¿Alcanza con `ARS` y `USD`?
4. ¿El resto sin asignar de un costo total puede quedar sin destino, o la suma tiene que cerrar en el 100 % antes de dar el plan por listo? Hoy la suma no puede pasar el original y sí puede quedar por debajo.
5. ¿Conviene, en la TAREA 004, reemplazar `mi_campana.confirm_closed_campaign` por una acción explícita de la aplicación con otro registro? Hoy la confirmación es un ajuste de la transacción.
