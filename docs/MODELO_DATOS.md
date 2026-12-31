# Modelo de datos

Tablas de `public` en el proyecto Supabase `mi-campana`, según las migraciones del repositorio hasta `20261223120000_costos_fletes_por_lote.sql`. Los márgenes no son columnas.

En el remoto, las migraciones aplicadas tienen estos nombres, en este orden: `mi_campana_esquema_inicial`, `mi_campana_rls`, `mi_campana_confirmaciones_auditoria`, `mi_campana_acceso`, `estructura_costos`, `reabrir_campana`, `flete_corto_manual`. Los timestamps del remoto no coinciden con los nombres de archivo locales. El contenido aplicado corresponde a esas migraciones.

## Migraciones del repositorio

| Archivo | Qué agrega |
|---|---|
| `20261216201123_mi_campana_esquema_inicial.sql` | Tablas base |
| `20261216214303_mi_campana_rls.sql` | RLS y políticas |
| `20261216215000_mi_campana_confirmaciones_auditoria.sql` | Confirmaciones de solo lectura e inserción |
| `20261217120000_mi_campana_acceso.sql` | `profiles.plan` y `solicitudes_acceso` |
| `20261218120000_estructura_costos.sql` | Líneas de costo y flete |
| `20261220190000_reabrir_campana.sql` | Función `reabrir_campana` |
| `20261220200000_flete_corto_manual.sql` | `campaign_freight_settings.short_ars_tn` |
| `20261223120000_costos_fletes_por_lote.sql` | `campaign_field_id` en líneas de costo y flete, con copia a cada lote |
| `20261223180000_comercializacion_ventas.sql` | Ventas de granos |
| `20261224190000_mcp_api_tokens.sql` | Claves MCP |
| `20261231180000_finanzas_campana.sql` | Fecha de cobro, calendario de pagos, mes de cobro del stock y créditos |
| `20261231190000_ventanas_cultivo_caja.sql` | Mes de siembra y cosecha por cultivo de la campaña |

## Tablas y columnas

### profiles

`id`, `full_name`, `country`, `preferred_currency`, `plan`, `created_at`, `updated_at`.

`plan` es `demo` o `pago`. El productor no lo cambia.

### campaigns

`id`, `user_id`, `name`, `start_date`, `end_date`, `base_currency`, `status`, `reference_fx_source`, `deleted_at`, `created_at`, `updated_at`.

`status`: `draft`, `active`, `closed`. `base_currency`: `ARS` o `USD`.

### crops

`id`, `user_id`, `name`, `unit`, `active`, `deleted_at`, `created_at`, `updated_at`.

`user_id` vacío es el catálogo compartido.

### farms y fields

Padrón del productor.

- `farms`: `id`, `user_id`, `name`, `location`, `deleted_at`, `created_at`, `updated_at`
- `fields`: `id`, `farm_id`, `user_id`, `name`, `deleted_at`, `created_at`, `updated_at`

### campaign_farms y campaign_fields

Copia de la campaña.

- `campaign_farms`: `id`, `campaign_id`, `user_id`, `farm_id`, `name`, `location`, `total_hectares`, `deleted_at`, `created_at`, `updated_at`
- `campaign_fields`: `id`, `campaign_id`, `user_id`, `campaign_farm_id`, `farm_id`, `field_id`, `name`, `hectares`, `tenure_type`, `rent_amount`, `rent_currency`, `rent_unit`, `rent_crop_id`, `rent_qq_per_ha`, `rent_price_reference`, `rent_price_date`, `rent_price_currency`, `rent_price_used`, `rent_price_source`, `deleted_at`, `created_at`, `updated_at`

`tenure_type`: `own` o `rented`. `rent_unit`: `per_ha`, `per_qq_ha` o `total`.

### crop_plans

`id`, `campaign_id`, `campaign_field_id`, `crop_id`, `status`, `expected_yield`, `expected_price`, `price_currency`, `deleted_at`, `created_at`, `updated_at`.

Un lote de una campaña admite un solo plan no eliminado.

### exchange_rates

`id`, `campaign_id`, `currency`, `quote_currency`, `rate`, `effective_date`, `source`, `deleted_at`, `created_at`.

`rate` es pesos por dólar. La fila no se edita.

### costs y cost_allocations

- `costs`: `id`, `campaign_id`, `crop_plan_id`, `campaign_farm_id`, `campaign_field_id`, `category`, `description`, `amount`, `currency`, `unit_type`, `cost_type`, `cost_class`, `allocation_method`, `hectares_imputed`, `exchange_rate`, `exchange_rate_id`, `rate_effective_date`, `rate_source`, `converted_amount`, `converted_currency`, `cost_date`, `notes`, `deleted_at`, `created_at`, `updated_at`
- `cost_allocations`: `id`, `cost_id`, `campaign_id`, `crop_plan_id`, `campaign_farm_id`, `campaign_field_id`, `allocated_amount`, `allocated_hectares`, `allocation_percent`, `basis_production_qq`, `deleted_at`, `created_at`, `updated_at`

`cost_class`: `direct`, `rent` o `indirect`. Si la campaña tiene líneas en `campaign_cost_lines`, los directos de la pantalla salen de esas líneas.

### campaign_cost_lines

`id`, `campaign_id`, `user_id`, `crop_key`, `campaign_field_id`, `group_kind`, `classification`, `name`, `mode`, `input_unit`, `dose_per_ha`, `unit_cost_usd`, `percent_rate`, `sort_order`, `deleted_at`, `created_at`, `updated_at`.

`campaign_field_id` apunta al lote. Si queda nulo, la fila es la plantilla vieja por cultivo y solo se usa de respaldo.

`crop_key`: `maiz`, `soja`, `trigo`. `group_kind`: `direct` o `commercial`. `mode`: `quantity`, `income_percent`, `insured_percent` o `freight`.

### campaign_freight_settings y campaign_freight_brackets

- `campaign_freight_settings`: `id`, `campaign_id`, `user_id`, `crop_key`, `campaign_field_id`, `short_km`, `long_ars_tn`, `fx_override`, `short_ars_tn`, `deleted_at`, `created_at`, `updated_at`
- `campaign_freight_brackets`: `id`, `campaign_id`, `user_id`, `km_from`, `km_to`, `rate_ars_tn`, `sort_order`, `deleted_at`, `created_at`, `updated_at`

`short_ars_tn` nulo usa la tarifa del tramo.

### scenarios

`id`, `campaign_id`, `crop_plan_id`, `name`, `expected_yield`, `expected_price`, `price_currency`, `deleted_at`, `created_at`, `updated_at`.

### closed_campaign_confirmations

`id`, `campaign_id`, `user_id`, `action`, `created_xid`, `note`, `created_at`, `consumed_at`.

### solicitudes_acceso

`id`, `email`, `nombre`, `telefono`, `mensaje`, `estado`, `created_at`.

La app solo inserta. No lee esta tabla.
