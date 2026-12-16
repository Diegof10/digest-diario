-- Pruebas de las restricciones de Mi Campaña.
-- Se corre sobre una base vacía donde ya se aplicó la migración
-- y existe auth.users. Si una expectativa no se cumple, el script termina con error.

create or replace function pg_temp.debe_fallar(p_sql text, p_codigo text)
returns void
language plpgsql
as $$
begin
  execute p_sql;
  raise exception 'NO_FALLO %', p_sql;
exception
  when others then
    if sqlerrm like 'NO_FALLO%' then
      raise exception 'Se esperaba % y la sentencia pasó: %', p_codigo, p_sql;
    end if;
    if position(p_codigo in sqlerrm) = 0 and sqlstate <> p_codigo then
      raise exception 'Se esperaba % y llegó % (%): %', p_codigo, sqlstate, sqlerrm, p_sql;
    end if;
end;
$$;

insert into auth.users (id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

insert into public.profiles (id, full_name, country, preferred_currency)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Productor prueba', 'AR', 'USD');

insert into public.campaigns (id, user_id, name, status, base_currency)
values (
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'Campaña 2026/27',
  'draft',
  'USD'
);

insert into public.farms (id, campaign_id, name, location, total_hectares)
values (
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'La Esperanza',
  'Marcos Juárez',
  150
);

-- Un lote no puede colgarse de una campaña distinta a la de su establecimiento.
select pg_temp.debe_fallar(
  $sql$
    insert into public.fields (farm_id, campaign_id, name, hectares, tenure_type)
    values (
      'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      '99999999-9999-4999-8999-999999999999',
      'Lote ajeno',
      10,
      'own'
    )
  $sql$,
  '23503'
);

insert into public.fields (id, farm_id, campaign_id, name, hectares, tenure_type)
values (
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'Lote 1',
  100,
  'own'
);

-- Campo propio: no se guarda alquiler efectivo.
select pg_temp.debe_fallar(
  $sql$
    update public.fields
       set rent_amount = 300, rent_currency = 'USD', rent_unit = 'per_ha'
     where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
  $sql$,
  'MC_PROPIO'
);

insert into public.fields (
  id, farm_id, campaign_id, name, hectares, tenure_type,
  rent_unit, rent_crop_id, rent_qq_per_ha, rent_price_reference,
  rent_price_date, rent_price_currency, rent_price_used, rent_price_source
) values (
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'Lote 2',
  50,
  'rented',
  'per_qq_ha',
  '11111111-1111-4111-8111-111111111111',
  16,
  'quote_on_date',
  date '2026-12-15',
  'USD',
  320,
  'Pizarra Rosario, cargada a mano'
);

-- El contrato en quintales no se convierte solo a dinero.
do $$
declare
  importe numeric;
begin
  select rent_amount into importe
  from public.fields
  where id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
  if importe is not null then
    raise exception 'El alquiler en qq/ha guardó un importe en dinero.';
  end if;
end $$;

select pg_temp.debe_fallar(
  $sql$
    update public.fields
       set rent_amount = 5120, rent_currency = 'USD'
     where id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'
  $sql$,
  'MC_ALQUILER'
);

-- La suma de los lotes no puede pasar la superficie del establecimiento.
select pg_temp.debe_fallar(
  $sql$
    insert into public.fields (farm_id, campaign_id, name, hectares, tenure_type)
    values (
      'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      'Lote de más',
      1,
      'own'
    )
  $sql$,
  'MC_ESTABLECIMIENTO'
);

-- Un plan no puede usar el id de un establecimiento como si fuera la campaña.
select pg_temp.debe_fallar(
  $sql$
    insert into public.crop_plans (campaign_id, field_id, crop_id, status, hectares)
    values (
      'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      '11111111-1111-4111-8111-111111111111',
      'draft',
      60
    )
  $sql$,
  '23503'
);

insert into public.crop_plans (
  id, campaign_id, field_id, crop_id, status, hectares, expected_yield, expected_price, price_currency
) values (
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  '11111111-1111-4111-8111-111111111111',
  'ready',
  60,
  40,
  320,
  'USD'
);

select pg_temp.debe_fallar(
  $sql$
    insert into public.crop_plans (
      campaign_id, field_id, crop_id, status, hectares
    ) values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      '22222222-2222-4222-8222-222222222222',
      'ready',
      10
    )
  $sql$,
  '23514'
);

insert into public.crop_plans (
  id, campaign_id, field_id, crop_id, status, hectares
) values (
  '44444444-4444-4444-8444-444444444444',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  '22222222-2222-4222-8222-222222222222',
  'draft',
  40
);

-- 60 + 40 entran en las 100 ha. 60 + 40 + 10 no.
select pg_temp.debe_fallar(
  $sql$
    insert into public.crop_plans (
      campaign_id, field_id, crop_id, status, hectares
    ) values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      '33333333-3333-4333-8333-333333333333',
      'draft',
      10
    )
  $sql$,
  'MC_HECTAREAS'
);

-- Achicar el lote por debajo de lo asignado también falla.
select pg_temp.debe_fallar(
  $sql$
    update public.fields
       set hectares = 90
     where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
  $sql$,
  'MC_HECTAREAS'
);

-- Costo indirecto: el método por defecto es por hectáreas.
insert into public.costs (
  id, campaign_id, category, description, amount, currency,
  unit_type, cost_type, cost_class, hectares_imputed
) values (
  '55555555-5555-4555-8555-555555555555',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'administracion',
  'Administración del establecimiento',
  15000,
  'USD',
  'total',
  'budgeted',
  'indirect',
  150
);

do $$
declare
  metodo public.allocation_method;
begin
  select allocation_method into metodo
  from public.costs
  where id = '55555555-5555-4555-8555-555555555555';
  if metodo <> 'per_hectare' then
    raise exception 'El indirecto no quedó por hectáreas. Quedó %', metodo;
  end if;
end $$;

-- Sin superficie imputada no se reparte, ni sobre toda la campaña.
insert into public.costs (
  id, campaign_id, category, description, amount, currency,
  unit_type, cost_type, cost_class
) values (
  '66666666-6666-4666-8666-666666666666',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'fertilizantes',
  'Fertilizante sin superficie',
  8000,
  'USD',
  'total',
  'budgeted',
  'indirect'
);

select pg_temp.debe_fallar(
  $sql$
    insert into public.cost_allocations (
      cost_id, campaign_id, crop_plan_id, allocated_amount, allocated_hectares
    ) values (
      '66666666-6666-4666-8666-666666666666',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      'ffffffff-ffff-4fff-8fff-ffffffffffff',
      8000,
      60
    )
  $sql$,
  'MC_SUPERFICIE'
);

-- Con la base explícita, se guarda el original y lo asignado. La suma no puede pasarlo.
insert into public.cost_allocations (
  cost_id, campaign_id, crop_plan_id, allocated_amount, allocated_hectares
) values (
  '55555555-5555-4555-8555-555555555555',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  6000,
  60
);

select pg_temp.debe_fallar(
  $sql$
    insert into public.cost_allocations (
      cost_id, campaign_id, crop_plan_id, allocated_amount, allocated_hectares
    ) values (
      '55555555-5555-4555-8555-555555555555',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      '44444444-4444-4444-8444-444444444444',
      10000,
      40
    )
  $sql$,
  'MC_MONTO'
);

insert into public.cost_allocations (
  cost_id, campaign_id, crop_plan_id, allocated_amount, allocated_hectares
) values (
  '55555555-5555-4555-8555-555555555555',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  '44444444-4444-4444-8444-444444444444',
  4000,
  40
);

do $$
declare
  original numeric;
  asignado numeric;
begin
  select amount into original
  from public.costs
  where id = '55555555-5555-4555-8555-555555555555';
  select sum(allocated_amount) into asignado
  from public.cost_allocations
  where cost_id = '55555555-5555-4555-8555-555555555555'
    and deleted_at is null;
  if original <> 15000 or asignado <> 10000 then
    raise exception 'No se conservó el costo original (%) o la asignación (%)', original, asignado;
  end if;
end $$;

-- Presupuestado y real conviven. El directo no acepta otro método.
insert into public.costs (
  id, campaign_id, crop_plan_id, field_id, category, description,
  amount, currency, unit_type, cost_type, cost_class
) values (
  '77777777-7777-4777-8777-777777777777',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  'semillas',
  'Semilla de soja, presupuesto',
  120,
  'USD',
  'per_ha',
  'budgeted',
  'direct'
);

insert into public.costs (
  id, campaign_id, crop_plan_id, field_id, category, description,
  amount, currency, unit_type, cost_type, cost_class, cost_date
) values (
  '88888888-8888-4888-8888-888888888888',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  'semillas',
  'Semilla de soja, real',
  128,
  'USD',
  'per_ha',
  'actual',
  'direct',
  date '2026-11-02'
);

select pg_temp.debe_fallar(
  $sql$
    update public.costs
       set allocation_method = 'per_hectare'
     where id = '77777777-7777-4777-8777-777777777777'
  $sql$,
  '23514'
);

-- Alquiler efectivo sobre campo propio, no.
select pg_temp.debe_fallar(
  $sql$
    insert into public.costs (
      campaign_id, field_id, category, description, amount, currency,
      unit_type, cost_type, cost_class
    ) values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      'alquiler',
      'Alquiler que no corresponde',
      100,
      'USD',
      'per_ha',
      'budgeted',
      'rent'
    )
  $sql$,
  'MC_PROPIO'
);

-- Conversión solo si el tipo de cambio queda guardado. Nada lo completa solo.
select pg_temp.debe_fallar(
  $sql$
    insert into public.costs (
      campaign_id, category, description, amount, currency, unit_type,
      cost_type, cost_class, converted_amount, converted_currency
    ) values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      'labores',
      'Labor en pesos sin tipo de cambio',
      100000,
      'ARS',
      'total',
      'budgeted',
      'direct',
      70,
      'USD'
    )
  $sql$,
  '23514'
);

insert into public.exchange_rates (id, campaign_id, rate, effective_date)
values (
  '99999999-9999-4999-8999-999999999991',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  1450.5,
  date '2026-12-15'
);

insert into public.costs (
  id, campaign_id, category, description, amount, currency, unit_type,
  cost_type, cost_class, exchange_rate, exchange_rate_id, rate_effective_date,
  rate_source, converted_amount, converted_currency
) values (
  '99999999-9999-4999-8999-999999999992',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'labores',
  'Labor pagada en pesos',
  145050,
  'ARS',
  'total',
  'actual',
  'direct',
  1450.5,
  '99999999-9999-4999-8999-999999999991',
  date '2026-12-15',
  'BCRA A3500 · tipo de cambio de referencia',
  100,
  'USD'
);

select pg_temp.debe_fallar(
  $sql$
    update public.exchange_rates
       set rate = 1500
     where id = '99999999-9999-4999-8999-999999999991'
  $sql$,
  'MC_INMUTABLE'
);

-- Porcentaje manual: no puede pasar 100.
insert into public.costs (
  id, campaign_id, category, description, amount, currency, unit_type,
  cost_type, cost_class, allocation_method, hectares_imputed
) values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'seguros',
  'Seguro, porcentaje manual',
  1000,
  'USD',
  'total',
  'budgeted',
  'indirect',
  'manual_percent',
  100
);

insert into public.cost_allocations (
  cost_id, campaign_id, crop_plan_id, allocated_amount, allocated_hectares, allocation_percent
) values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  600,
  60,
  60
);

select pg_temp.debe_fallar(
  $sql$
    insert into public.cost_allocations (
      cost_id, campaign_id, crop_plan_id, allocated_amount, allocated_hectares, allocation_percent
    ) values (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      '44444444-4444-4444-8444-444444444444',
      300,
      40,
      50
    )
  $sql$,
  'MC_PORCENTAJE'
);

-- Sin tope declarado, un lote alquilado incompleto se puede guardar en borrador.
update public.farms
   set total_hectares = null
 where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

insert into public.fields (
  id, farm_id, campaign_id, name, hectares, tenure_type, rent_unit
) values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03',
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'Lote incompleto',
  1,
  'rented',
  'per_qq_ha'
);

select pg_temp.debe_fallar(
  $sql$
    update public.campaigns
       set status = 'active'
     where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  $sql$,
  'MC_ALQUILER'
);

update public.fields
   set rent_crop_id = '33333333-3333-4333-8333-333333333333',
       rent_qq_per_ha = 18,
       rent_price_reference = 'fixed_at_settlement'
 where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03';

update public.campaigns
   set status = 'active'
 where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

update public.campaigns
   set status = 'closed'
 where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

select pg_temp.debe_fallar(
  $sql$
    insert into public.costs (
      campaign_id, category, description, amount, currency, unit_type,
      cost_type, cost_class
    ) values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      'otros',
      'Costo tardío',
      10,
      'USD',
      'total',
      'actual',
      'direct'
    )
  $sql$,
  'MC_CERRADA'
);

select pg_temp.debe_fallar(
  $sql$
    delete from public.campaigns
     where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  $sql$,
  'MC_CERRADA'
);

-- La confirmación es local a la transacción, igual que un pedido del servidor.
begin;
select set_config('mi_campana.confirm_closed_campaign', 'on', true);
update public.campaigns
   set deleted_at = now()
 where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
commit;

do $$
declare
  queda_campania int;
  quedan_lotes int;
  quedan_costos int;
begin
  select count(*) into queda_campania from public.campaigns where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  select count(*) into quedan_lotes from public.fields where campaign_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  select count(*) into quedan_costos from public.costs where campaign_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  if queda_campania <> 1 or quedan_lotes < 2 or quedan_costos < 2 then
    raise exception 'El borrado lógico eliminó filas: campaña %, lotes %, costos %', queda_campania, quedan_lotes, quedan_costos;
  end if;
  if exists (
    select 1 from public.campaigns
    where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' and deleted_at is null
  ) then
    raise exception 'La campaña no quedó marcada como eliminada.';
  end if;
  if exists (
    select 1 from public.costs
    where campaign_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' and deleted_at is null
  ) then
    raise exception 'El borrado lógico no alcanzó a los costos.';
  end if;
end $$;

-- Los tres cultivos iniciales están.
do $$
begin
  if (select count(*) from public.crops where name in ('Soja', 'Maíz', 'Trigo') and unit = 'qq' and active) <> 3 then
    raise exception 'Faltan los cultivos iniciales.';
  end if;
end $$;

-- Toda clave foránea tiene un índice que la cubre.
do $$
declare
  faltan text;
begin
  select string_agg(conrelid::regclass || '.' || a.attname, ', ')
    into faltan
  from pg_constraint c
  join pg_attribute a
    on a.attrelid = c.conrelid
   and a.attnum = any (c.conkey)
  where c.contype = 'f'
    and c.connamespace = 'public'::regnamespace
    and not exists (
      select 1
      from pg_index i
      where i.indrelid = c.conrelid
        and a.attnum = any (i.indkey)
    );
  if faltan is not null then
    raise exception 'Claves foráneas sin índice: %', faltan;
  end if;
end $$;

-- RLS queda apagado a propósito. La TAREA 004 lo enciende.
do $$
begin
  if exists (
    select 1
    from pg_class
    where relnamespace = 'public'::regnamespace
      and relkind = 'r'
      and relname in (
        'profiles', 'campaigns', 'farms', 'fields', 'crops', 'crop_plans',
        'costs', 'cost_allocations', 'exchange_rates', 'scenarios'
      )
      and relrowsecurity
  ) then
    raise exception 'RLS quedó activo y esta tarea no debía activarlo.';
  end if;
end $$;

select 'esquema_ok' as resultado;
