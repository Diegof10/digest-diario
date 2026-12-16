-- Mi Campaña: esquema inicial (TAREA 003).
--
-- No activa Row Level Security ni crea políticas: eso es la TAREA 004.
-- No otorga permisos a anon ni a authenticated. Si esos roles ya existen,
-- les revoca el acceso que Supabase pueda haber dado por privilegios
-- predeterminados, para que las tablas no queden abiertas antes de las
-- políticas. service_role no se toca.
--
-- La migración supone el esquema auth de Supabase (auth.users). No lo crea.
-- La validación local arma un sustituto mínimo antes de aplicar este archivo.
--
-- Los márgenes no se guardan. Los calcula el motor económico (TAREA 005)
-- con los importes, la moneda original y el tipo de cambio guardado acá.

create schema if not exists mi_campana;

comment on schema mi_campana is
  'Funciones internas de Mi Campaña. No forma parte de la API pública. La TAREA 004 define RLS.';

-- Identificador aprobado por Diego el 16/12/2026. Es el mismo texto que
-- FUENTE_A3500 en src/lib/bcra.ts. El esquema no busca la cotización.
create or replace function mi_campana.fuente_a3500()
returns text
language sql
immutable
set search_path = pg_catalog
as $$
  select 'BCRA A3500 · tipo de cambio de referencia'::text;
$$;

create or replace function mi_campana.moneda_ok(p_moneda text)
returns boolean
language sql
immutable
set search_path = pg_catalog
as $$
  select p_moneda in ('ARS', 'USD');
$$;

-- Estados y unidades. Los tokens siguen el inglés del manual
-- (draft, per_ha, budgeted) para no inventar otro vocabulario.
create type public.campaign_status as enum ('draft', 'active', 'closed');
create type public.crop_plan_status as enum ('draft', 'ready');
create type public.tenure_type as enum ('own', 'rented');
create type public.rent_unit as enum ('per_ha', 'per_qq_ha', 'total');
create type public.rent_price_reference as enum (
  'quote_on_date',
  'fixed_at_settlement',
  'estimated'
);
create type public.cost_unit_type as enum ('per_ha', 'total');
create type public.cost_timing as enum ('budgeted', 'actual');
create type public.cost_class as enum ('direct', 'rent', 'indirect');
create type public.allocation_method as enum (
  'direct',
  'per_hectare',
  'per_production',
  'manual_percent'
);
create type public.cost_category as enum (
  'semillas',
  'fertilizantes',
  'agroquimicos',
  'labores',
  'siembra',
  'pulverizacion',
  'cosecha',
  'flete',
  'comercializacion',
  'alquiler',
  'seguros',
  'administracion',
  'otros'
);

comment on type public.campaign_status is
  'draft = borrador, active = en curso, closed = cerrada.';
comment on type public.crop_plan_status is
  'draft = asignación incompleta, ready = lista para calcular.';
comment on type public.rent_price_reference is
  'quote_on_date = cotización de una fecha; fixed_at_settlement = valor fijado en la liquidación; estimated = precio estimado editable.';
comment on type public.cost_class is
  'direct = costo directo, rent = alquiler, indirect = costo indirecto.';
comment on type public.allocation_method is
  'direct = asignación directa; per_hectare = por hectáreas (criterio por defecto de los indirectos); per_production = por producción; manual_percent = porcentaje manual.';
comment on type public.cost_timing is
  'budgeted = presupuestado, actual = real. El tipo del manual se llama cost_type; el tipo SQL se llama cost_timing para no chocar con la columna.';

create or replace function mi_campana.touch_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

create or replace function mi_campana.borrado_interno()
returns boolean
language sql
stable
set search_path = pg_catalog
as $$
  select coalesce(
    current_setting('mi_campana.internal_soft_delete', true),
    ''::text
  ) = 'on';
$$;

create or replace function mi_campana.cambio_confirmado()
returns boolean
language sql
stable
set search_path = pg_catalog
as $$
  select coalesce(
    pg_catalog.current_setting('mi_campana.confirm_closed_campaign', true),
    ''::text
  ) = 'on';
$$;

create or replace function mi_campana.reject_if_closed()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  campania_id uuid;
  estado public.campaign_status;
  eliminada timestamptz;
  confirmado boolean;
begin
  if coalesce(
    pg_catalog.current_setting('mi_campana.internal_soft_delete', true),
    ''::text
  ) = 'on' then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  confirmado := mi_campana.cambio_confirmado();

  if tg_table_name = 'campaigns' then
    if tg_op = 'DELETE' then
      if old.status = 'closed' and not confirmado then
        raise exception 'MC_CERRADA: la campaña está cerrada y hace falta confirmación para borrarla.'
          using errcode = 'check_violation';
      end if;
      return old;
    end if;
    if tg_op = 'UPDATE' and old.status = 'closed' and not confirmado then
      raise exception 'MC_CERRADA: la campaña está cerrada y hace falta confirmación para modificarla.'
        using errcode = 'check_violation';
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    campania_id := old.campaign_id;
  else
    campania_id := new.campaign_id;
  end if;

  select status, deleted_at
    into estado, eliminada
  from public.campaigns
  where id = campania_id;

  if not found then
    raise exception 'MC_CAMPANIA: la campaña no existe.'
      using errcode = 'foreign_key_violation';
  end if;

  if eliminada is not null and not confirmado then
    raise exception 'MC_ELIMINADA: la campaña está eliminada y hace falta confirmación para modificar sus datos.'
      using errcode = 'check_violation';
  end if;

  if estado = 'closed' and not confirmado then
    raise exception 'MC_CERRADA: la campaña está cerrada y hace falta confirmación para modificar sus datos.'
      using errcode = 'check_violation';
  end if;

  if tg_op = 'UPDATE'
     and old.campaign_id is distinct from new.campaign_id then
    select status, deleted_at
      into estado, eliminada
    from public.campaigns
    where id = old.campaign_id;
    if estado = 'closed' and not confirmado then
      raise exception 'MC_CERRADA: la campaña está cerrada y hace falta confirmación para modificar sus datos.'
        using errcode = 'check_violation';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create or replace function mi_campana.soft_delete_children()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if tg_op <> 'UPDATE'
     or old.deleted_at is not null
     or new.deleted_at is null then
    return new;
  end if;

  perform set_config('mi_campana.internal_soft_delete', 'on', true);

  update public.farms
     set deleted_at = new.deleted_at
   where campaign_id = new.id
     and deleted_at is null;
  update public.fields
     set deleted_at = new.deleted_at
   where campaign_id = new.id
     and deleted_at is null;
  update public.crop_plans
     set deleted_at = new.deleted_at
   where campaign_id = new.id
     and deleted_at is null;
  update public.costs
     set deleted_at = new.deleted_at
   where campaign_id = new.id
     and deleted_at is null;
  update public.cost_allocations
     set deleted_at = new.deleted_at
   where campaign_id = new.id
     and deleted_at is null;
  update public.exchange_rates
     set deleted_at = new.deleted_at
   where campaign_id = new.id
     and deleted_at is null;
  update public.scenarios
     set deleted_at = new.deleted_at
   where campaign_id = new.id
     and deleted_at is null;

  perform set_config('mi_campana.internal_soft_delete', 'off', true);
  return new;
end;
$$;

create or replace function mi_campana.validar_alquiler(
  p_tenure public.tenure_type,
  p_rent_unit public.rent_unit,
  p_rent_amount numeric,
  p_rent_currency text,
  p_rent_crop_id uuid,
  p_rent_qq_per_ha numeric,
  p_rent_price_reference public.rent_price_reference,
  p_rent_price_date date,
  p_rent_price_currency text,
  p_rent_price_used numeric,
  p_rent_price_source text,
  p_estricto boolean
)
returns void
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if p_tenure = 'own' then
    if p_rent_unit is not null
       or p_rent_amount is not null
       or p_rent_currency is not null
       or p_rent_crop_id is not null
       or p_rent_qq_per_ha is not null
       or p_rent_price_reference is not null
       or p_rent_price_date is not null
       or p_rent_price_currency is not null
       or p_rent_price_used is not null
       or p_rent_price_source is not null then
      raise exception 'MC_PROPIO: un campo propio no registra alquiler efectivo.'
        using errcode = 'check_violation';
    end if;
    return;
  end if;

  if p_rent_amount is not null and p_rent_amount <= 0 then
    raise exception 'MC_ALQUILER: el importe del alquiler debe ser mayor que cero.'
      using errcode = 'check_violation';
  end if;
  if p_rent_qq_per_ha is not null and p_rent_qq_per_ha <= 0 then
    raise exception 'MC_ALQUILER: la cantidad pactada debe ser mayor que cero.'
      using errcode = 'check_violation';
  end if;
  if p_rent_price_used is not null and p_rent_price_used <= 0 then
    raise exception 'MC_ALQUILER: el precio utilizado debe ser mayor que cero.'
      using errcode = 'check_violation';
  end if;
  if p_rent_currency is not null and not mi_campana.moneda_ok(p_rent_currency) then
    raise exception 'MC_ALQUILER: la moneda del alquiler debe ser ARS o USD.'
      using errcode = 'check_violation';
  end if;
  if p_rent_price_currency is not null and not mi_campana.moneda_ok(p_rent_price_currency) then
    raise exception 'MC_ALQUILER: la moneda del precio debe ser ARS o USD.'
      using errcode = 'check_violation';
  end if;

  if p_rent_unit is null then
    if p_estricto then
      raise exception 'MC_ALQUILER: falta la unidad del alquiler.'
        using errcode = 'check_violation';
    end if;
    return;
  end if;

  if p_rent_unit in ('per_ha', 'total') then
    if p_rent_crop_id is not null
       or p_rent_qq_per_ha is not null
       or p_rent_price_reference is not null
       or p_rent_price_date is not null
       or p_rent_price_currency is not null
       or p_rent_price_used is not null
       or p_rent_price_source is not null then
      raise exception 'MC_ALQUILER: un alquiler en dinero no usa el contrato en quintales.'
        using errcode = 'check_violation';
    end if;
    if p_estricto and (p_rent_amount is null or p_rent_currency is null) then
      raise exception 'MC_ALQUILER: faltan el importe y la moneda.'
        using errcode = 'check_violation';
    end if;
    return;
  end if;

  -- per_qq_ha: el dinero no se calcula solo. rent_amount queda vacío.
  if p_rent_amount is not null or p_rent_currency is not null then
    raise exception 'MC_ALQUILER: el alquiler en qq/ha no se convierte solo a dinero.'
      using errcode = 'check_violation';
  end if;

  if p_estricto and (
    p_rent_qq_per_ha is null
    or p_rent_crop_id is null
    or p_rent_price_reference is null
  ) then
    raise exception 'MC_ALQUILER: el contrato en qq/ha necesita grano, cantidad pactada y referencia de precio.'
      using errcode = 'check_violation';
  end if;

  if p_rent_price_reference = 'quote_on_date' and p_estricto and p_rent_price_date is null then
    raise exception 'MC_ALQUILER: la cotización de una fecha necesita esa fecha.'
      using errcode = 'check_violation';
  end if;

  if p_rent_price_reference in ('quote_on_date', 'estimated')
     and p_estricto
     and (p_rent_price_used is null or p_rent_price_currency is null) then
    raise exception 'MC_ALQUILER: falta el precio utilizado y su moneda.'
      using errcode = 'check_violation';
  end if;

  if p_rent_price_used is not null and p_rent_price_currency is null then
    raise exception 'MC_ALQUILER: el precio utilizado necesita moneda.'
      using errcode = 'check_violation';
  end if;
end;
$$;

create or replace function mi_campana.validar_lote()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  estado public.campaign_status;
begin
  if mi_campana.borrado_interno() then
    return new;
  end if;

  select status
    into estado
  from public.campaigns
  where id = new.campaign_id;

  perform mi_campana.validar_alquiler(
    new.tenure_type,
    new.rent_unit,
    new.rent_amount,
    new.rent_currency,
    new.rent_crop_id,
    new.rent_qq_per_ha,
    new.rent_price_reference,
    new.rent_price_date,
    new.rent_price_currency,
    new.rent_price_used,
    new.rent_price_source,
    estado is distinct from 'draft'
  );

  return new;
end;
$$;

create or replace function mi_campana.assert_farm_surface(p_farm_id uuid)
returns void
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  superficie numeric;
  usadas numeric;
begin
  perform 1 from public.farms where id = p_farm_id for update;

  select total_hectares into superficie
  from public.farms
  where id = p_farm_id;

  if superficie is null then
    return;
  end if;

  select coalesce(pg_catalog.sum(hectares), 0)
    into usadas
  from public.fields
  where farm_id = p_farm_id
    and deleted_at is null
    and hectares is not null;

  if usadas > superficie then
    raise exception 'MC_ESTABLECIMIENTO: la suma de los lotes supera la superficie total del establecimiento.'
      using errcode = 'check_violation';
  end if;
end;
$$;

create or replace function mi_campana.exigir_alquiler_al_activar()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  lote record;
begin
  if tg_op <> 'UPDATE'
     or old.status is distinct from 'draft'
     or new.status = 'draft' then
    return new;
  end if;

  for lote in
    select *
    from public.fields
    where campaign_id = new.id
      and deleted_at is null
      and tenure_type = 'rented'
  loop
    perform mi_campana.validar_alquiler(
      lote.tenure_type,
      lote.rent_unit,
      lote.rent_amount,
      lote.rent_currency,
      lote.rent_crop_id,
      lote.rent_qq_per_ha,
      lote.rent_price_reference,
      lote.rent_price_date,
      lote.rent_price_currency,
      lote.rent_price_used,
      lote.rent_price_source,
      true
    );
  end loop;
  return new;
end;
$$;

create or replace function mi_campana.ajustar_metodo_costo()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.allocation_method is null then
    if new.cost_class = 'indirect' then
      new.allocation_method := 'per_hectare';
    else
      new.allocation_method := 'direct';
    end if;
  end if;
  return new;
end;
$$;

create or replace function mi_campana.validar_costo()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  tenencia public.tenure_type;
  plan_campo uuid;
  campo_establecimiento uuid;
  campania_tasa uuid;
begin
  if mi_campana.borrado_interno() then
    return new;
  end if;

  if new.crop_plan_id is not null and new.field_id is not null then
    select field_id into plan_campo
    from public.crop_plans
    where id = new.crop_plan_id;
    if plan_campo is distinct from new.field_id then
      raise exception 'MC_DESTINO: el lote no coincide con el plan de cultivo.'
        using errcode = 'check_violation';
    end if;
  end if;

  if new.field_id is not null and new.farm_id is not null then
    select farm_id into campo_establecimiento
    from public.fields
    where id = new.field_id;
    if campo_establecimiento is distinct from new.farm_id then
      raise exception 'MC_DESTINO: el establecimiento no coincide con el lote.'
        using errcode = 'check_violation';
    end if;
  end if;

  if new.cost_class = 'rent' then
    tenencia := null;
    if new.field_id is not null then
      select tenure_type into tenencia from public.fields where id = new.field_id;
    elsif new.crop_plan_id is not null then
      select f.tenure_type into tenencia
      from public.crop_plans p
      join public.fields f on f.id = p.field_id
      where p.id = new.crop_plan_id;
    end if;
    if tenencia = 'own' then
      raise exception 'MC_PROPIO: un campo propio no lleva alquiler efectivo.'
        using errcode = 'check_violation';
    end if;
  end if;

  if new.exchange_rate_id is not null then
    select campaign_id into campania_tasa
    from public.exchange_rates
    where id = new.exchange_rate_id
      and deleted_at is null;
    if campania_tasa is null or campania_tasa <> new.campaign_id then
      raise exception 'MC_CAMBIO: el tipo de cambio no pertenece a esta campaña.'
        using errcode = 'check_violation';
    end if;
  end if;

  return new;
end;
$$;

create or replace function mi_campana.validar_asignacion()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  c record;
  superficie_destino numeric;
  superficie_establecimiento numeric;
  plan_campo uuid;
  campo_establecimiento uuid;
begin
  if mi_campana.borrado_interno() then
    return new;
  end if;

  select * into c from public.costs where id = new.cost_id;
  if not found then
    raise exception 'MC_DESTINO: el costo no existe.'
      using errcode = 'foreign_key_violation';
  end if;

  if new.campaign_id <> c.campaign_id then
    raise exception 'MC_DESTINO: la asignación no pertenece a la campaña del costo.'
      using errcode = 'check_violation';
  end if;

  if new.crop_plan_id is null and new.field_id is null and new.farm_id is null then
    raise exception 'MC_DESTINO: la asignación necesita un plan, un lote o un establecimiento.'
      using errcode = 'check_violation';
  end if;

  if new.crop_plan_id is not null and new.field_id is not null then
    select field_id into plan_campo
    from public.crop_plans
    where id = new.crop_plan_id;
    if plan_campo is distinct from new.field_id then
      raise exception 'MC_DESTINO: el lote no coincide con el plan de cultivo.'
        using errcode = 'check_violation';
    end if;
  end if;

  if new.field_id is not null and new.farm_id is not null then
    select farm_id into campo_establecimiento
    from public.fields
    where id = new.field_id;
    if campo_establecimiento is distinct from new.farm_id then
      raise exception 'MC_DESTINO: el establecimiento no coincide con el lote.'
        using errcode = 'check_violation';
    end if;
  end if;

  if new.allocated_hectares is null then
    raise exception 'MC_SUPERFICIE: cada asignación guarda las hectáreas de su destino. No se toma la superficie de toda la campaña.'
      using errcode = 'check_violation';
  end if;

  if new.crop_plan_id is not null then
    select hectares into superficie_destino
    from public.crop_plans
    where id = new.crop_plan_id
      and deleted_at is null;
    if superficie_destino is null then
      raise exception 'MC_SUPERFICIE: el plan de cultivo no tiene una superficie determinada.'
        using errcode = 'check_violation';
    end if;
    if new.allocated_hectares > superficie_destino then
      raise exception 'MC_HECTAREAS: las hectáreas asignadas superan la superficie del plan.'
        using errcode = 'check_violation';
    end if;
  elsif new.field_id is not null then
    select hectares into superficie_destino
    from public.fields
    where id = new.field_id
      and deleted_at is null;
    if superficie_destino is null then
      raise exception 'MC_SUPERFICIE: el lote no tiene una superficie determinada.'
        using errcode = 'check_violation';
    end if;
    if new.allocated_hectares > superficie_destino then
      raise exception 'MC_HECTAREAS: las hectáreas asignadas superan la superficie del lote.'
        using errcode = 'check_violation';
    end if;
  end if;

  if c.allocation_method <> 'direct' and c.hectares_imputed is null then
    raise exception 'MC_SUPERFICIE: no se distribuye el costo sin una superficie imputada. No se usa la superficie de toda la campaña.'
      using errcode = 'check_violation';
  end if;

  if c.allocation_method = 'per_hectare' and new.allocated_hectares is null then
    raise exception 'MC_SUPERFICIE: la distribución por hectáreas necesita las hectáreas de este destino.'
      using errcode = 'check_violation';
  end if;

  if c.allocation_method = 'per_production'
     and (new.basis_production_qq is null or new.allocated_hectares is null) then
    raise exception 'MC_SUPERFICIE: la distribución por producción necesita los quintales y las hectáreas usados.'
      using errcode = 'check_violation';
  end if;

  if c.allocation_method = 'manual_percent' and new.allocation_percent is null then
    raise exception 'MC_PORCENTAJE: falta el porcentaje de este destino.'
      using errcode = 'check_violation';
  end if;

  if new.farm_id is not null and new.allocated_hectares is not null then
    select total_hectares into superficie_establecimiento
    from public.farms
    where id = new.farm_id;
    if superficie_establecimiento is not null
       and new.allocated_hectares > superficie_establecimiento then
      raise exception 'MC_ESTABLECIMIENTO: las hectáreas asignadas superan la superficie del establecimiento.'
        using errcode = 'check_violation';
    end if;
  end if;

  return new;
end;
$$;

create or replace function mi_campana.check_distribution(p_cost_id uuid)
returns void
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  c record;
  cantidad integer;
  suma_importe numeric;
  suma_ha numeric;
  suma_pct numeric;
begin
  select *
    into c
  from public.costs
  where id = p_cost_id
  for update;

  if not found then
    return;
  end if;

  select
    count(*) filter (where deleted_at is null),
    coalesce(pg_catalog.sum(allocated_amount) filter (where deleted_at is null), 0),
    coalesce(pg_catalog.sum(allocated_hectares) filter (where deleted_at is null), 0),
    coalesce(pg_catalog.sum(allocation_percent) filter (where deleted_at is null), 0)
    into cantidad, suma_importe, suma_ha, suma_pct
  from public.cost_allocations
  where cost_id = p_cost_id;

  if cantidad = 0 then
    return;
  end if;

  if c.allocation_method = 'direct' and cantidad > 1 then
    raise exception 'MC_DESTINO: la asignación directa tiene un solo destino.'
      using errcode = 'check_violation';
  end if;

  if c.allocation_method <> 'direct' and c.hectares_imputed is null then
    raise exception 'MC_SUPERFICIE: no se distribuye el costo sin una superficie imputada. No se usa la superficie de toda la campaña.'
      using errcode = 'check_violation';
  end if;

  if c.unit_type = 'total' and suma_importe > c.amount then
    raise exception 'MC_MONTO: la suma asignada supera el costo original.'
      using errcode = 'check_violation';
  end if;

  if c.unit_type = 'per_ha' and c.allocation_method = 'direct' then
    if suma_ha <= 0 then
      raise exception 'MC_SUPERFICIE: la asignación directa por hectárea necesita la superficie del destino.'
        using errcode = 'check_violation';
    end if;
    if suma_importe > c.amount * suma_ha then
      raise exception 'MC_MONTO: el importe asignado supera la tarifa por la superficie del destino.'
        using errcode = 'check_violation';
    end if;
  end if;

  if c.unit_type = 'per_ha' and c.allocation_method <> 'direct' then
    if suma_ha > c.hectares_imputed then
      raise exception 'MC_SUPERFICIE: las hectáreas asignadas superan la superficie imputada.'
        using errcode = 'check_violation';
    end if;
    if suma_importe > c.amount * c.hectares_imputed then
      raise exception 'MC_MONTO: el importe asignado supera la tarifa por la superficie imputada.'
        using errcode = 'check_violation';
    end if;
  end if;

  if c.allocation_method in ('per_hectare', 'per_production')
     and suma_ha > c.hectares_imputed then
    raise exception 'MC_SUPERFICIE: las hectáreas asignadas superan la superficie imputada.'
      using errcode = 'check_violation';
  end if;

  if c.allocation_method = 'manual_percent' and suma_pct > 100 then
    raise exception 'MC_PORCENTAJE: la suma de porcentajes supera 100.'
      using errcode = 'check_violation';
  end if;
end;
$$;

create or replace function mi_campana.assert_distribution()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if tg_table_name = 'costs' then
    perform mi_campana.check_distribution(new.id);
    return new;
  end if;

  if tg_op = 'UPDATE' and old.cost_id is distinct from new.cost_id then
    perform mi_campana.check_distribution(old.cost_id);
  end if;
  if tg_op = 'DELETE' then
    perform mi_campana.check_distribution(old.cost_id);
    return old;
  end if;
  perform mi_campana.check_distribution(new.cost_id);
  return new;
end;
$$;

create or replace function mi_campana.assert_hectare_fit(p_field_id uuid)
returns void
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  superficie numeric;
  usadas numeric;
begin
  if p_field_id is null then
    return;
  end if;

  perform 1 from public.fields where id = p_field_id for update;

  select hectares into superficie from public.fields where id = p_field_id;

  select coalesce(pg_catalog.sum(hectares), 0)
    into usadas
  from public.crop_plans
  where field_id = p_field_id
    and deleted_at is null
    and hectares is not null;

  if superficie is null and usadas > 0 then
    raise exception 'MC_HECTAREAS: el lote no tiene superficie definida y ya hay hectáreas asignadas.'
      using errcode = 'check_violation';
  end if;

  if superficie is not null and usadas > superficie then
    raise exception 'MC_HECTAREAS: las hectáreas asignadas superan la superficie del lote.'
      using errcode = 'check_violation';
  end if;
end;
$$;

create or replace function mi_campana.assert_farm_surface_row()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'DELETE' then
    return old;
  end if;
  perform mi_campana.assert_farm_surface(new.id);
  return new;
end;
$$;

create or replace function mi_campana.assert_hectare_fit_field()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'DELETE' then
    return old;
  end if;
  perform mi_campana.assert_hectare_fit(new.id);
  perform mi_campana.assert_farm_surface(new.farm_id);
  if tg_op = 'UPDATE' and old.farm_id is distinct from new.farm_id then
    perform mi_campana.assert_farm_surface(old.farm_id);
  end if;
  return new;
end;
$$;

create or replace function mi_campana.assert_hectare_fit_plan()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'DELETE' then
    perform mi_campana.assert_hectare_fit(old.field_id);
    return old;
  end if;

  perform mi_campana.assert_hectare_fit(new.field_id);
  if tg_op = 'UPDATE' and old.field_id is distinct from new.field_id then
    perform mi_campana.assert_hectare_fit(old.field_id);
  end if;
  return new;
end;
$$;

create or replace function mi_campana.rechazar_edicion_tipo_cambio()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if new.campaign_id is distinct from old.campaign_id
     or new.currency is distinct from old.currency
     or new.quote_currency is distinct from old.quote_currency
     or new.rate is distinct from old.rate
     or new.effective_date is distinct from old.effective_date
     or new.source is distinct from old.source then
    raise exception 'MC_INMUTABLE: el tipo de cambio guardado no se modifica. Una cotización nueva es otra fila.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete restrict,
  full_name text,
  country text,
  preferred_currency text not null default 'USD',
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint profiles_currency_ck check (mi_campana.moneda_ok(preferred_currency)),
  constraint profiles_country_ck check (country is null or char_length(btrim(country)) > 0),
  constraint profiles_name_ck check (full_name is null or char_length(btrim(full_name)) > 0)
);

comment on table public.profiles is
  'Productor. id es el usuario de Supabase Auth. Sin deleted_at: el ciclo de la cuenta lo maneja Auth. Las campañas impiden borrar el perfil mientras existan.';
comment on column public.profiles.id is
  'Igual a auth.users.id. La TAREA 004 va a comparar este id con auth.uid().';

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  name text not null,
  start_date date,
  end_date date,
  base_currency text not null default 'USD',
  status public.campaign_status not null default 'draft',
  reference_fx_source text not null default mi_campana.fuente_a3500(),
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint campaigns_name_ck check (char_length(btrim(name)) > 0),
  constraint campaigns_currency_ck check (mi_campana.moneda_ok(base_currency)),
  constraint campaigns_dates_ck check (
    start_date is null or end_date is null or end_date >= start_date
  ),
  constraint campaigns_fx_source_ck check (reference_fx_source = mi_campana.fuente_a3500())
);

comment on table public.campaigns is
  'Campaña del productor. user_id es la raíz de propiedad para la TAREA 004. El resultado económico no se guarda acá.';
comment on column public.campaigns.reference_fx_source is
  'Serie de referencia aprobada: BCRA A3500. El número de cada fecha vive en exchange_rates y no se reescribe cuando la serie se mueve.';
comment on column public.campaigns.deleted_at is
  'Borrado lógico. Al completarlo se marcan también los hijos. Una campaña cerrada además exige mi_campana.confirm_closed_campaign = on.';

create table public.farms (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  name text not null,
  location text,
  total_hectares numeric(14, 4),
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint farms_name_ck check (char_length(btrim(name)) > 0),
  constraint farms_hectares_ck check (total_hectares is null or total_hectares > 0),
  constraint farms_id_campaign_uq unique (id, campaign_id)
);

comment on table public.farms is
  'Establecimiento de una campaña. total_hectares es la superficie total que pedía la pantalla y el manual no traía.';
comment on column public.farms.total_hectares is
  'Superficie total declarada. Si está vacía, no se usa como base para repartir costos. La suma de los lotes no puede superarla.';

create table public.crops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  unit text not null default 'qq',
  active boolean not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint crops_name_ck check (char_length(btrim(name)) > 0),
  constraint crops_unit_ck check (char_length(btrim(unit)) > 0)
);

comment on table public.crops is
  'Catálogo compartido, sin user_id. La TAREA 004 puede dejarlo legible para usuarios autenticados. No guarda datos de un productor.';
comment on column public.crops.unit is
  'Unidad del rinde. El motor expresa el rinde en quintales (qq) y la producción en toneladas como qq/10.';

create unique index crops_name_active_uq
  on public.crops (lower(name))
  where deleted_at is null;

create table public.fields (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null,
  campaign_id uuid not null,
  name text not null,
  hectares numeric(14, 4),
  tenure_type public.tenure_type not null,
  rent_amount numeric(20, 6),
  rent_currency text,
  rent_unit public.rent_unit,
  rent_crop_id uuid references public.crops (id) on delete restrict,
  rent_qq_per_ha numeric(14, 4),
  rent_price_reference public.rent_price_reference,
  rent_price_date date,
  rent_price_currency text,
  rent_price_used numeric(20, 6),
  rent_price_source text,
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint fields_name_ck check (char_length(btrim(name)) > 0),
  constraint fields_hectares_ck check (hectares is null or hectares > 0),
  constraint fields_farm_campaign_fk
    foreign key (farm_id, campaign_id)
    references public.farms (id, campaign_id)
    on delete cascade,
  constraint fields_id_campaign_uq unique (id, campaign_id),
  constraint fields_id_farm_campaign_uq unique (id, farm_id, campaign_id)
);

comment on table public.fields is
  'Lote. campaign_id tiene que ser el del establecimiento: la clave foránea compuesta lo exige. El alquiler en qq/ha guarda el contrato y no calcula un importe.';
comment on column public.fields.campaign_id is
  'Debe coincidir con farms.campaign_id. Así un lote no se cuelga de otra campaña.';
comment on column public.fields.rent_qq_per_ha is
  'Cantidad pactada, en quintales por hectárea. No se multiplica sola por una cotización.';
comment on column public.fields.rent_price_used is
  'Precio que el usuario guardó para valorizar el contrato. Vacío si la liquidación todavía no lo fijó.';
comment on column public.fields.rent_amount is
  'Importe en dinero solo cuando rent_unit es per_ha o total. En per_qq_ha queda vacío a propósito.';

create index fields_farm_id_idx on public.fields (farm_id);
create index fields_campaign_id_idx on public.fields (campaign_id);
create index fields_rent_crop_id_idx on public.fields (rent_crop_id);

create table public.crop_plans (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null,
  field_id uuid not null,
  crop_id uuid not null references public.crops (id) on delete restrict,
  status public.crop_plan_status not null default 'draft',
  hectares numeric(14, 4),
  expected_yield numeric(14, 4),
  expected_price numeric(20, 6),
  price_currency text,
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint crop_plans_field_campaign_fk
    foreign key (field_id, campaign_id)
    references public.fields (id, campaign_id)
    on delete cascade,
  constraint crop_plans_id_campaign_uq unique (id, campaign_id),
  constraint crop_plans_hectares_ck check (hectares is null or hectares > 0),
  constraint crop_plans_yield_ck check (expected_yield is null or expected_yield > 0),
  constraint crop_plans_price_ck check (expected_price is null or expected_price > 0),
  constraint crop_plans_currency_ck check (
    price_currency is null or mi_campana.moneda_ok(price_currency)
  ),
  constraint crop_plans_ready_ck check (
    status = 'draft'
    or (
      hectares is not null
      and expected_yield is not null
      and expected_price is not null
      and price_currency is not null
    )
  )
);

comment on table public.crop_plans is
  'Asignación de un cultivo a un lote dentro de una campaña. El borrador puede omitir rinde, precio y hectáreas. Las hectáreas no borradas no pueden superar la superficie del lote.';
comment on column public.crop_plans.expected_yield is
  'Rinde esperado en quintales por hectárea. No se redondea en la base.';
comment on column public.crop_plans.expected_price is
  'Precio esperado por tonelada, en price_currency. No se convierte solo.';

create index crop_plans_campaign_id_idx on public.crop_plans (campaign_id);
create index crop_plans_field_active_idx
  on public.crop_plans (field_id)
  where deleted_at is null;
create index crop_plans_crop_id_idx on public.crop_plans (crop_id);

create table public.exchange_rates (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  currency text not null default 'USD',
  quote_currency text not null default 'ARS',
  rate numeric(20, 6) not null,
  effective_date date not null,
  source text not null default mi_campana.fuente_a3500(),
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  constraint exchange_rates_pair_ck check (
    currency = 'USD' and quote_currency = 'ARS'
  ),
  constraint exchange_rates_rate_ck check (rate > 0),
  constraint exchange_rates_source_ck check (source = mi_campana.fuente_a3500())
);

comment on table public.exchange_rates is
  'Cotización guardada de la campaña. rate es pesos por dólar (ARS por 1 USD), la misma relación que usa la curva. La fila no se edita: otra fecha es otra fila.';
comment on column public.exchange_rates.rate is
  'Pesos por un dólar. No es un promedio ni una cotización genérica aplicada sola a los costos.';

create unique index exchange_rates_day_uq
  on public.exchange_rates (campaign_id, effective_date)
  where deleted_at is null;
create index exchange_rates_campaign_id_idx on public.exchange_rates (campaign_id);

create table public.costs (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null,
  crop_plan_id uuid,
  farm_id uuid,
  field_id uuid,
  category public.cost_category not null,
  description text not null,
  amount numeric(20, 6) not null,
  currency text not null,
  unit_type public.cost_unit_type not null,
  cost_type public.cost_timing not null,
  cost_class public.cost_class not null,
  allocation_method public.allocation_method,
  hectares_imputed numeric(14, 4),
  exchange_rate numeric(20, 6),
  exchange_rate_id uuid references public.exchange_rates (id) on delete restrict,
  rate_effective_date date,
  rate_source text,
  converted_amount numeric(20, 6),
  converted_currency text,
  cost_date date,
  notes text,
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint costs_campaign_fk
    foreign key (campaign_id) references public.campaigns (id) on delete cascade,
  constraint costs_plan_campaign_fk
    foreign key (crop_plan_id, campaign_id)
    references public.crop_plans (id, campaign_id)
    on delete cascade,
  constraint costs_farm_campaign_fk
    foreign key (farm_id, campaign_id)
    references public.farms (id, campaign_id)
    on delete cascade,
  constraint costs_field_campaign_fk
    foreign key (field_id, campaign_id)
    references public.fields (id, campaign_id)
    on delete cascade,
  constraint costs_id_campaign_uq unique (id, campaign_id),
  constraint costs_description_ck check (char_length(btrim(description)) > 0),
  constraint costs_amount_ck check (amount > 0),
  constraint costs_currency_ck check (mi_campana.moneda_ok(currency)),
  constraint costs_hectares_ck check (hectares_imputed is null or hectares_imputed > 0),
  constraint costs_rate_ck check (exchange_rate is null or exchange_rate > 0),
  constraint costs_class_method_ck check (
    (cost_class = 'direct' and allocation_method = 'direct')
    or (cost_class = 'rent' and allocation_method = 'direct')
    or (
      cost_class = 'indirect'
      and allocation_method in ('direct', 'per_hectare', 'per_production', 'manual_percent')
    )
  ),
  constraint costs_rent_category_ck check ((category = 'alquiler') = (cost_class = 'rent')),
  constraint costs_conversion_ck check (
    (
      exchange_rate is null
      and converted_amount is null
      and converted_currency is null
      and rate_effective_date is null
      and rate_source is null
    )
    or (
      exchange_rate > 0
      and converted_amount is not null
      and converted_amount >= 0
      and mi_campana.moneda_ok(converted_currency)
      and converted_currency <> currency
      and rate_effective_date is not null
      and rate_source = mi_campana.fuente_a3500()
    )
  )
);

comment on table public.costs is
  'Costo original. amount y currency no se reescriben al repartir. Presupuestado y real son filas distintas (cost_type). El margen no se guarda.';
comment on column public.costs.crop_plan_id is
  'Opcional. El manual lo exigía siempre. Un costo de establecimiento o de varios destinos vive acá y el reparto va a cost_allocations.';
comment on column public.costs.amount is
  'Importe original, en currency. Si unit_type es per_ha, es la tarifa por hectárea. Si es total, es el importe total.';
comment on column public.costs.hectares_imputed is
  'Superficie que el usuario definió como base. Nunca se completa con la suma de la campaña.';
comment on column public.costs.allocation_method is
  'Si el costo es indirecto y el método viene vacío, el disparador pone per_hectare. Directos y alquiler quedan en direct.';
comment on column public.costs.exchange_rate is
  'Tipo de cambio usado en esta fila, pesos por dólar. Si está vacío, no hubo conversión. Nada lo completa solo.';
comment on column public.costs.converted_amount is
  'Importe ya convertido, solo si exchange_rate, la fecha y la fuente también están guardados.';

create index costs_campaign_class_type_idx
  on public.costs (campaign_id, cost_class, cost_type)
  where deleted_at is null;
create index costs_crop_plan_id_idx on public.costs (crop_plan_id);
create index costs_farm_id_idx on public.costs (farm_id);
create index costs_field_id_idx on public.costs (field_id);
create index costs_exchange_rate_id_idx on public.costs (exchange_rate_id);

create table public.cost_allocations (
  id uuid primary key default gen_random_uuid(),
  cost_id uuid not null,
  campaign_id uuid not null,
  crop_plan_id uuid,
  farm_id uuid,
  field_id uuid,
  allocated_amount numeric(20, 6) not null,
  allocated_hectares numeric(14, 4),
  allocation_percent numeric(8, 4),
  basis_production_qq numeric(14, 4),
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint cost_allocations_cost_campaign_fk
    foreign key (cost_id, campaign_id)
    references public.costs (id, campaign_id)
    on delete cascade,
  constraint cost_allocations_plan_campaign_fk
    foreign key (crop_plan_id, campaign_id)
    references public.crop_plans (id, campaign_id)
    on delete cascade,
  constraint cost_allocations_farm_campaign_fk
    foreign key (farm_id, campaign_id)
    references public.farms (id, campaign_id)
    on delete cascade,
  constraint cost_allocations_field_campaign_fk
    foreign key (field_id, campaign_id)
    references public.fields (id, campaign_id)
    on delete cascade,
  constraint cost_allocations_amount_ck check (allocated_amount > 0),
  constraint cost_allocations_hectares_ck check (
    allocated_hectares is null or allocated_hectares > 0
  ),
  constraint cost_allocations_percent_ck check (
    allocation_percent is null or (allocation_percent > 0 and allocation_percent <= 100)
  ),
  constraint cost_allocations_production_ck check (
    basis_production_qq is null or basis_production_qq > 0
  )
);

comment on table public.cost_allocations is
  'Cuánto del costo original se asignó a cada destino. No reemplaza al costo. La suma no puede superar el original y no inventa la superficie de la campaña.';
comment on column public.cost_allocations.allocated_amount is
  'Porción del costo, en la moneda original. Para una tarifa por hectárea es el importe de este destino, no otra tarifa.';
comment on column public.cost_allocations.basis_production_qq is
  'Quintales usados como base cuando el criterio es por producción. Se guardan los que se usaron, no se recalculan.';

create index cost_allocations_cost_id_idx on public.cost_allocations (cost_id);
create index cost_allocations_campaign_id_idx on public.cost_allocations (campaign_id);
create index cost_allocations_crop_plan_id_idx on public.cost_allocations (crop_plan_id);
create index cost_allocations_farm_id_idx on public.cost_allocations (farm_id);
create index cost_allocations_field_id_idx on public.cost_allocations (field_id);

create table public.scenarios (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null,
  crop_plan_id uuid not null,
  name text not null,
  expected_yield numeric(14, 4),
  expected_price numeric(20, 6),
  price_currency text,
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint scenarios_plan_campaign_fk
    foreign key (crop_plan_id, campaign_id)
    references public.crop_plans (id, campaign_id)
    on delete cascade,
  constraint scenarios_name_ck check (char_length(btrim(name)) > 0),
  constraint scenarios_yield_ck check (expected_yield is null or expected_yield > 0),
  constraint scenarios_price_ck check (expected_price is null or expected_price > 0),
  constraint scenarios_currency_ck check (
    price_currency is null or mi_campana.moneda_ok(price_currency)
  )
);

comment on table public.scenarios is
  'Simulación de rinde y precio sobre un plan. No modifica el plan ni los costos. scenario_costs queda para una etapa posterior, como dice el documento maestro.';
comment on column public.scenarios.campaign_id is
  'Copia controlada por la clave foránea. Sirve para que la TAREA 004 filtre por campaña sin recorrer toda la cadena.';

create index scenarios_campaign_id_idx on public.scenarios (campaign_id);
create index scenarios_crop_plan_id_idx on public.scenarios (crop_plan_id);
create index campaigns_user_id_idx on public.campaigns (user_id);
create index farms_campaign_id_idx on public.farms (campaign_id);

create trigger profiles_touch
  before update on public.profiles
  for each row execute function mi_campana.touch_updated_at();

create trigger campaigns_touch
  before update on public.campaigns
  for each row execute function mi_campana.touch_updated_at();
create trigger campaigns_closed
  before update or delete on public.campaigns
  for each row execute function mi_campana.reject_if_closed();
create trigger campaigns_activar_alquiler
  before update on public.campaigns
  for each row execute function mi_campana.exigir_alquiler_al_activar();
create trigger campaigns_soft_delete
  after update on public.campaigns
  for each row execute function mi_campana.soft_delete_children();

create trigger farms_touch
  before update on public.farms
  for each row execute function mi_campana.touch_updated_at();
create trigger farms_closed
  before insert or update or delete on public.farms
  for each row execute function mi_campana.reject_if_closed();
create trigger farms_surface
  after update on public.farms
  for each row execute function mi_campana.assert_farm_surface_row();

create trigger fields_touch
  before update on public.fields
  for each row execute function mi_campana.touch_updated_at();
create trigger fields_closed
  before insert or update or delete on public.fields
  for each row execute function mi_campana.reject_if_closed();
create trigger fields_validar
  before insert or update on public.fields
  for each row execute function mi_campana.validar_lote();
create trigger fields_hectares
  after insert or update on public.fields
  for each row execute function mi_campana.assert_hectare_fit_field();

create trigger crops_touch
  before update on public.crops
  for each row execute function mi_campana.touch_updated_at();

create trigger crop_plans_touch
  before update on public.crop_plans
  for each row execute function mi_campana.touch_updated_at();
create trigger crop_plans_closed
  before insert or update or delete on public.crop_plans
  for each row execute function mi_campana.reject_if_closed();
create trigger crop_plans_hectares
  after insert or update or delete on public.crop_plans
  for each row execute function mi_campana.assert_hectare_fit_plan();

create trigger exchange_rates_closed
  before insert or update or delete on public.exchange_rates
  for each row execute function mi_campana.reject_if_closed();
create trigger exchange_rates_immutable
  before update on public.exchange_rates
  for each row execute function mi_campana.rechazar_edicion_tipo_cambio();

create trigger costs_method
  before insert or update on public.costs
  for each row execute function mi_campana.ajustar_metodo_costo();
create trigger costs_touch
  before update on public.costs
  for each row execute function mi_campana.touch_updated_at();
create trigger costs_closed
  before insert or update or delete on public.costs
  for each row execute function mi_campana.reject_if_closed();
create trigger costs_validar
  before insert or update on public.costs
  for each row execute function mi_campana.validar_costo();
create trigger costs_distribution
  after update on public.costs
  for each row execute function mi_campana.assert_distribution();

create trigger cost_allocations_touch
  before update on public.cost_allocations
  for each row execute function mi_campana.touch_updated_at();
create trigger cost_allocations_closed
  before insert or update or delete on public.cost_allocations
  for each row execute function mi_campana.reject_if_closed();
create trigger cost_allocations_validar
  before insert or update on public.cost_allocations
  for each row execute function mi_campana.validar_asignacion();
create trigger cost_allocations_distribution
  after insert or update or delete on public.cost_allocations
  for each row execute function mi_campana.assert_distribution();

create trigger scenarios_touch
  before update on public.scenarios
  for each row execute function mi_campana.touch_updated_at();
create trigger scenarios_closed
  before insert or update or delete on public.scenarios
  for each row execute function mi_campana.reject_if_closed();

-- Cultivos iniciales. Ids fijos para que cualquier entorno tenga los mismos tres.
insert into public.crops (id, name, unit, active)
values
  ('11111111-1111-4111-8111-111111111111', 'Soja', 'qq', true),
  ('22222222-2222-4222-8222-222222222222', 'Maíz', 'qq', true),
  ('33333333-3333-4333-8333-333333333333', 'Trigo', 'qq', true);

-- Preparación para la TAREA 004, sin políticas.
do $preparar$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on table
      public.profiles,
      public.campaigns,
      public.farms,
      public.fields,
      public.crops,
      public.crop_plans,
      public.costs,
      public.cost_allocations,
      public.exchange_rates,
      public.scenarios
    from anon, authenticated;
  end if;
end
$preparar$;

comment on function mi_campana.cambio_confirmado() is
  'Verdadero solo si la transacción puso mi_campana.confirm_closed_campaign = on. Es la confirmación para tocar una campaña cerrada. No reemplaza a RLS.';
