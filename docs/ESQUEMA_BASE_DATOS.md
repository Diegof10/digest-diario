# Esquema de base de datos — Mi Campaña (TAREA 003)

**Proyecto:** Resumen Agrario, repositorio `Diegof10/digest-diario`.
**Fecha:** 16/12/2026.
**Base:** `main` en `9def061`.
**Rama:** `feature/mi-campana-esquema`.

Esta tarea deja el esquema PostgreSQL en una migración versionada. No crea el proyecto de Supabase, no ejecuta SQL en una base remota y no activa Row Level Security. Las páginas, los componentes, las APIs y los crons no cambian.

Los márgenes no se guardan. El motor económico los va a calcular así:

- Margen bruto = ingresos − costos directos.
- Resultado operativo = ingresos − costos directos − alquiler − costos indirectos.

## 1. Dónde está

| Archivo | Rol |
|---|---|
| `supabase/migrations/20261216201123_mi_campana_esquema_inicial.sql` | Esquema inicial, ya con las decisiones del 16/12/2026. |
| `supabase/tests/esquema_restricciones.sql` | Pruebas de las restricciones. No es una migración. |
| `scripts/validar-esquema-mi-campana.sh` | Crea una base local, aplica la migración, corre las pruebas y borra la base. |

La migración inicial nunca se aplicó en una base remota. Por eso las decisiones se escribieron en el mismo archivo, y no en una segunda migración que primero creara el modelo viejo y después lo deshiciera. El archivo sigue el formato `YYYYMMDDHHMMSS_descripcion.sql`. En esta máquina no está la CLI `supabase`.

## 2. Diagrama

```mermaid
erDiagram
  profiles ||--o{ farms : "padrón"
  profiles ||--o{ fields : "padrón"
  profiles ||--o{ crops : "cultivo propio"
  profiles ||--o{ campaigns : "user_id"
  farms ||--o{ fields : "farm_id"
  campaigns ||--o{ campaign_farms : "versión del año"
  farms ||--o{ campaign_farms : "farm_id"
  campaign_farms ||--o{ campaign_fields : "uso del lote"
  fields ||--o{ campaign_fields : "field_id"
  campaign_fields ||--o| crop_plans : "un cultivo"
  crops ||--o{ crop_plans : "crop_id"
  campaigns ||--o{ costs : "campaign_id"
  crop_plans ||--o{ costs : "crop_plan_id"
  costs ||--o{ cost_allocations : "porción"
  campaigns ||--o{ exchange_rates : "campaign_id"
  campaigns ||--o{ closed_campaign_confirmations : "auditoría"
```

`auth.users` ya existe en Supabase. `profiles.id` lo referencia. Esta migración no crea `auth.users`.

## 3. Padrón y versión de cada campaña

El padrón es del productor. No tiene `campaign_id`.

| Tabla | Qué guarda |
|---|---|
| `farms` | Establecimiento: `user_id`, nombre y ubicación. |
| `fields` | Lote del establecimiento: `user_id` y nombre. |

Cada campaña toma esos lotes y guarda su propia versión de lo que cambia por año:

| Tabla | Qué guarda |
|---|---|
| `campaign_farms` | El establecimiento en esa campaña: nombre, ubicación y `total_hectares` de ese año. |
| `campaign_fields` | El lote en esa campaña: nombre, `hectares`, tenencia (`own` o `rented`) y el contrato de alquiler. `field_id` apunta al lote del padrón. |

Así se pueden comparar campañas distintas sobre los mismos lotes. Editar el padrón no reescribe una campaña ya armada: el nombre, la superficie, la tenencia y el alquiler de la campaña son columnas de `campaign_farms` y `campaign_fields`. Una campaña cerrada tampoco cambia, porque el disparador de campañas cerradas no está en el padrón.

Las claves impiden usar el establecimiento o el lote de otro productor. Borrar de verdad un lote del padrón que ya fue usado por una campaña está prohibido. El borrado lógico del padrón no borra la copia de la campaña.

`campaign_fields` guarda el contrato de alquiler:

| Campo | Qué es |
|---|---|
| `rent_unit` | `per_ha`, `per_qq_ha` o `total`. |
| `rent_amount` y `rent_currency` | Dinero, solo si la unidad es `per_ha` o `total`. |
| `rent_crop_id` | Grano de referencia, si es en qq/ha. |
| `rent_qq_per_ha` | Cantidad pactada. |
| `rent_price_reference` | `quote_on_date`, `fixed_at_settlement` o `estimated`. |
| `rent_price_date` | Fecha de la cotización, cuando corresponde. |
| `rent_price_currency` y `rent_price_used` | Precio que se usó. La base no lo calcula. |
| `rent_price_source` | Nota de la fuente cargada a mano. |

Un lote `own` no puede tener datos de alquiler. En qq/ha, `rent_amount` queda vacío: no hay conversión automática. En borrador el contrato puede estar incompleto. Al activar o cerrar la campaña, el lote alquilado tiene que tener la unidad y, si es en quintales, grano, cantidad y referencia.

## 4. Resto de las tablas

### profiles y campaigns

`profiles.id` es `auth.users.id`. `preferred_currency` y `campaigns.base_currency` solo aceptan `ARS` o `USD`.

Estados de la campaña: `draft`, `active`, `closed`.

`reference_fx_source` queda fijo en `BCRA A3500 · tipo de cambio de referencia`. El número de cada fecha está en `exchange_rates` (`rate` = pesos por un dólar) y esa fila no se edita.

### crops

El catálogo compartido tiene `user_id` vacío: Soja, Maíz y Trigo, con ids fijos y unidad `qq`.

Un cultivo propio tiene `user_id`. No se repite el nombre dentro del mismo productor, ni se puede llamar igual que soja, maíz o trigo. Otro productor no puede usarlo en un plan. La TAREA 004 va a filtrar las filas con `user_id` para que no se vean entre productores. Las filas compartidas quedan legibles para todos.

### crop_plans

Un lote de una campaña admite como máximo un plan no eliminado. El índice único es `crop_plans_un_cultivo_por_lote`. Si hacen falta dos cultivos, se crea otro lote. La superficie del cultivo es `campaign_fields.hectares`. El borrador puede omitir rinde y precio. `ready` los exige, junto con la moneda y la superficie del lote.

### costs y cost_allocations

El costo original guarda importe, moneda, unidad (`per_ha` o `total`), `budgeted` o `actual`, y la clase `direct`, `rent` o `indirect`. La categoría `alquiler` solo puede ser `rent`.

Si el indirecto no trae método, queda `per_hectare`. Los otros métodos son `direct`, `per_production` y `manual_percent`. Sin `hectares_imputed`, un costo que no es de asignación directa no se reparte. No se usa la superficie de toda la campaña.

`cost_allocations` guarda cuánto se asignó a cada destino. La suma no puede superar el costo original. No hace falta que llegue al 100 %.

Lo que no se asignó es **otros**. No se inserta una fila. Se calcula con `mi_campana.costo_otros(cost_id)`:

- Costo `total`: otros = `amount` − suma de `allocated_amount`.
- Costo `per_ha` con superficie imputada: otros = `amount` × `hectares_imputed` − suma de `allocated_amount`.
- Si el método es porcentaje manual, también hay un resto de porcentaje: 100 − suma de `allocation_percent`.

La pantalla, cuando exista, muestra esa cifra como «Otros». La base no la reparte sola.

La conversión a la otra moneda solo se guarda si también están el tipo de cambio, la fecha y la fuente A3500. Nada la completa solo.

### scenarios

Simulación de rinde y precio sobre un plan. No toca el plan ni los costos. `scenario_costs` no existe todavía.

## 5. Campañas cerradas

Modificar o borrar una campaña cerrada, o sus datos, exige una fila en `closed_campaign_confirmations`:

| Campo | Qué es |
|---|---|
| `campaign_id` | Qué campaña. |
| `user_id` | Quién confirma. Tiene que ser el dueño. |
| `action` | `modify`, `soft_delete` o `hard_delete`. |
| `created_at` | Cuándo. |
| `created_xid` | La transacción que la creó. |
| `consumed_at` | Cuándo se usó por primera vez. |
| `note` | Texto opcional. |

El cambio solo pasa si esa fila existe en la misma transacción y la acción coincide. Una confirmación ya commiteada no autoriza un pedido posterior. El ajuste `mi_campana.confirm_closed_campaign` se eliminó.

Si la sesión trae `request.jwt.claim.sub`, tiene que ser el mismo `user_id`. Sin JWT, la fila igual tiene que nombrar al dueño. La TAREA 004 tiene que impedir que otro usuario inserte esa fila: hoy no hay RLS ni pantalla. La aplicación futura tiene que grabar la confirmación y el cambio en un solo pedido.

Cerrar la campaña no pide confirmación. Reabrirla, editarla o borrarla, sí. El borrado lógico marca también los usos, planes, costos, asignaciones, tipos de cambio y escenarios. Las filas siguen en la base. El padrón no se borra con la campaña.

## 6. Camino de dueño para RLS

La TAREA 004 activa las políticas en `supabase/migrations/20261216214303_mi_campana_rls.sql`. El detalle está en `docs/SEGURIDAD_RLS.md`.

Camino de cada tabla:

| Tabla | Cómo saber el dueño |
|---|---|
| `profiles` | `id = auth.uid()` |
| `farms`, `fields` | `user_id` |
| `crops` | `user_id` nulo, o igual a `auth.uid()` |
| `campaigns` | `user_id` |
| `campaign_farms`, `campaign_fields` | `user_id` |
| `crop_plans`, `costs`, `cost_allocations`, `exchange_rates`, `scenarios` | `campaign_id` de una campaña del usuario |
| `closed_campaign_confirmations` | `user_id` |

Si al aplicar la migración inicial ya existen `anon` y `authenticated`, se les revoca el acceso. La TAREA 004 se lo devuelve solo a `authenticated`, con RLS. `service_role` no se toca.

## 7. Dónde el esquema se aparta del manual

1. El manual colgaba establecimientos y lotes de la campaña. Diego pidió un padrón con `user_id` y la versión anual en la campaña.
2. `costs.crop_plan_id` puede ser nulo. El reparto vive en `cost_allocations`.
3. `cost_class` separa directos, alquiler e indirectos.
4. El contrato en qq/ha no calcula un importe.
5. `reference_fx_source` fija A3500. `exchange_rates.rate` es pesos por dólar.
6. Un lote de una campaña tiene un solo cultivo activo.
7. Hay cultivos propios, además del catálogo compartido.
8. Las monedas quedan limitadas a ARS y USD.
9. El resto sin asignar se calcula como otros y no se inserta.
10. La campaña cerrada se toca solo con una confirmación explícita.
11. Los márgenes no son columnas. RLS está en la migración de la TAREA 004.

## 8. Decisiones de Diego (16/12/2026)

Estas eran las preguntas abiertas. Quedaron decididas el 16/12/2026.

1. **Padrón independiente.** Aprobado. `farms` y `fields` son del productor. Cada campaña guarda superficie, tenencia y contrato en `campaign_farms` y `campaign_fields`, referenciando el lote del padrón. Una campaña cerrada no cambia si después se edita el padrón.
2. **Un cultivo por lote.** Un lote de una campaña admite un solo plan no eliminado. Para otro cultivo se crea otro lote.
3. **Cultivos propios.** El productor puede cargar los suyos, por ejemplo sorgo. Soja, maíz y trigo siguen compartidos. El propio tiene `user_id` y no se repite el nombre para ese dueño.
4. **Monedas.** Alcanza con ARS y USD. Los `check` de perfiles, campañas, planes, costos, alquileres y escenarios ya lo imponen.
5. **Reparto.** La suma asignada no tiene que llegar al 100 %. Lo que falta es otros, calculado con `mi_campana.costo_otros`, sin repartirlo automáticamente. La suma no puede superar el original.
6. **Campaña cerrada.** Hace falta una confirmación explícita: quién, cuándo, qué campaña y qué acción. Vive en `closed_campaign_confirmations` y solo vale en la transacción que la crea. No hay interfaz. La TAREA 004 tiene que proteger quién puede insertarla.

## 9. Validación

No se creó un proyecto de Supabase y no se ejecutó SQL contra una base remota.

PostgreSQL 16.16 local, base descartable, el 16/12/2026:

```bash
./scripts/validar-esquema-mi-campana.sh
```

Terminó con código 0. La prueba imprimió `esquema_ok` y el script `validacion_ok`. La base se borró al final.

Cubrió, entre otras cosas: padrón de otro productor, copia que no sigue un renombre del padrón, un segundo cultivo en el mismo lote, cultivo propio duplicado y de otro productor, qq/ha sin conversión, superficie del establecimiento, otros de 5.000 sobre 15.000, campaña cerrada sin confirmación, confirmación de otro usuario, confirmación que no se reutiliza después, borrado lógico y RLS apagado.

Sobre la aplicación, con Node.js 22.24.0:

| Comando | Código | Resultado |
|---|---|---|
| `npm run build` | 0 | Next.js 16.3.4. Sin ruta `/mi-campana`. |
| `npm run lint` | 0 | 0 errores y 2 advertencias que ya estaban: `_score` en `scripts/fetch-noticias-x.mjs` y `MESES` en `src/lib/matba.ts`. |
| `npm test` | 0 | 17 suites, 44 pruebas, 44 pasaron, 0 fallaron. |

Esas advertencias no se corrigieron.

## 10. Qué queda para la aplicación

No hay pantalla de confirmación. El pedido que modifique una campaña cerrada tiene que insertar `closed_campaign_confirmations` y hacer el cambio en la misma transacción. La TAREA 004 tiene que limitar esa inserción al dueño. Hasta entonces el esquema rechaza el cambio si la fila no existe, pero no impide que un rol con acceso directo a la base la cree.
