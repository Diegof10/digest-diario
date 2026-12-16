-- Pruebas de las restricciones de Mi Campaña, incluidas las decisiones del 16/12/2026.
-- Si una expectativa no se cumple, el script termina con error.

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

insert into auth.users (id) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa10');

insert into public.profiles (id, full_name, country, preferred_currency)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Productor prueba', 'AR', 'USD'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa10', 'Otro productor', 'AR', 'ARS');

-- Monedas: solo ARS y USD.
select pg_temp.debe_fallar(
  $sql$
    update public.profiles
       set preferred_currency = 'EUR'
     where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  $sql$,
  '23514'
);

insert into public.campaigns (id, user_id, name, status, base_currency)
values (
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'Campaña 2026/27',
  'draft',
  'USD'
);

insert into public.farms (id, user_id, name, location)
values (
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'La Esperanza',
  'Marcos Juárez'
);

insert into public.fields (id, farm_id, user_id, name)
values
  (
    'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
    'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'Lote 1'
  ),
  (
    'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
    'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'Lote 2'
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03',
    'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'Lote 3'
  );

insert into public.farms (id, user_id, name)
values (
  'cccccccc-cccc-4ccc-8ccc-cccccccccc99',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa10',
  'Campo ajeno'
);

select pg_temp.debe_fallar(
  $sql$
    insert into public.campaign_farms (
      campaign_id, user_id, farm_id, name, total_hectares
    ) values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      'cccccccc-cccc-4ccc-8ccc-cccccccccc99',
      'Campo ajeno',
      10
    )
  $sql$,
  '23503'
);

insert into public.campaign_farms (
  id, campaign_id, user_id, farm_id, name, location, total_hectares
) values (
  'cccccccc-cccc-4ccc-8ccc-cccccccccc01',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'La Esperanza',
  'Marcos Juárez',
  150
);

insert into public.campaign_fields (
  id, campaign_id, user_id, campaign_farm_id, farm_id, field_id,
  name, hectares, tenure_type
) values (
  'dddddddd-dddd-4ddd-8ddd-dddddddddd01',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'cccccccc-cccc-4ccc-8ccc-cccccccccc01',
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  'Lote 1',
  100,
  'own'
);

-- Campo propio de esta campaña: no se guarda alquiler.
select pg_temp.debe_fallar(
  $sql$
    update public.campaign_fields
       set rent_amount = 300, rent_currency = 'USD', rent_unit = 'per_ha'
     where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddd01'
  $sql$,
  'MC_PROPIO'
);

insert into public.campaign_fields (
  id, campaign_id, user_id, campaign_farm_id, farm_id, field_id,
  name, hectares, tenure_type, rent_unit, rent_crop_id, rent_qq_per_ha,
  rent_price_reference, rent_price_date, rent_price_currency, rent_price_used,
  rent_price_source
) values (
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'cccccccc-cccc-4ccc-8ccc-cccccccccc01',
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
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

do $$
declare
  importe numeric;
begin
  select rent_amount into importe
  from public.campaign_fields
  where id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01';
  if importe is not null then
    raise exception 'El alquiler en qq/ha guardó un importe en dinero.';
  end if;
end $$;

select pg_temp.debe_fallar(
  $sql$
    update public.campaign_fields
       set rent_amount = 5120, rent_currency = 'USD'
     where id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01'
  $sql$,
  'MC_ALQUILER'
);

-- 100 + 50 = 150. Un lote más no entra.
select pg_temp.debe_fallar(
  $sql$
    insert into public.campaign_fields (
      campaign_id, user_id, campaign_farm_id, farm_id, field_id,
      name, hectares, tenure_type
    ) values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      'cccccccc-cccc-4ccc-8ccc-cccccccccc01',
      'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03',
      'Lote 3',
      1,
      'own'
    )
  $sql$,
  'MC_ESTABLECIMIENTO'
);

insert into public.crop_plans (
  id, campaign_id, campaign_field_id, crop_id, status,
  expected_yield, expected_price, price_currency
) values (
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'dddddddd-dddd-4ddd-8ddd-dddddddddd01',
  '11111111-1111-4111-8111-111111111111',
  'ready',
  40,
  320,
  'USD'
);

select pg_temp.debe_fallar(
  $sql$
    insert into public.crop_plans (
      campaign_id, campaign_field_id, crop_id, status
    ) values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      'dddddddd-dddd-4ddd-8ddd-dddddddddd01',
      '22222222-2222-4222-8222-222222222222',
      'draft'
    )
  $sql$,
  '23505'
);

-- Otro lote, otro cultivo.
insert into public.crop_plans (
  id, campaign_id, campaign_field_id, crop_id, status
) values (
  '44444444-4444-4444-8444-444444444444',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01',
  '22222222-2222-4222-8222-222222222222',
  'draft'
);

-- Un plan listo sin precio no pasa.
select pg_temp.debe_fallar(
  $sql$
    update public.crop_plans
       set status = 'ready', expected_yield = 30
     where id = '44444444-4444-4444-8444-444444444444'
  $sql$,
  '23514'
);

-- Cultivo propio.
insert into public.crops (id, user_id, name, unit)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa20',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'Sorgo',
  'qq'
);

select pg_temp.debe_fallar(
  $sql$
    insert into public.crops (user_id, name, unit)
    values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'sorgo', 'qq')
  $sql$,
  '23505'
);

select pg_temp.debe_fallar(
  $sql$
    insert into public.crops (user_id, name, unit)
    values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Soja', 'qq')
  $sql$,
  'MC_CULTIVO'
);

insert into public.campaigns (id, user_id, name)
values (
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb10',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa10',
  'Campaña ajena'
);

insert into public.campaign_farms (
  id, campaign_id, user_id, farm_id, name
) values (
  'cccccccc-cccc-4ccc-8ccc-cccccccccc98',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb10',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa10',
  'cccccccc-cccc-4ccc-8ccc-cccccccccc99',
  'Campo ajeno'
);

insert into public.fields (id, farm_id, user_id, name)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa30',
  'cccccccc-cccc-4ccc-8ccc-cccccccccc99',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa10',
  'Lote ajeno'
);

insert into public.campaign_fields (
  id, campaign_id, user_id, campaign_farm_id, farm_id, field_id,
  name, hectares, tenure_type
) values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa31',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb10',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa10',
  'cccccccc-cccc-4ccc-8ccc-cccccccccc98',
  'cccccccc-cccc-4ccc-8ccc-cccccccccc99',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa30',
  'Lote ajeno',
  20,
  'own'
);

select pg_temp.debe_fallar(
  $sql$
    insert into public.crop_plans (campaign_id, campaign_field_id, crop_id, status)
    values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb10',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa31',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa20',
      'draft'
    )
  $sql$,
  'MC_CULTIVO'
);

-- El catálogo compartido sí lo puede usar el otro productor.
insert into public.crop_plans (campaign_id, campaign_field_id, crop_id, status)
values (
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb10',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa31',
  '33333333-3333-4333-8333-333333333333',
  'draft'
);

-- Costo indirecto: por hectáreas si no se dice el método.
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
  otros numeric;
begin
  select amount_original, amount_assigned, amount_otros
    into original, asignado, otros
  from mi_campana.costo_otros('55555555-5555-4555-8555-555555555555');
  if original <> 15000 or asignado <> 10000 or otros <> 5000 then
    raise exception 'Otros no cuadra: original %, asignado %, otros %', original, asignado, otros;
  end if;
end $$;

insert into public.costs (
  id, campaign_id, crop_plan_id, campaign_field_id, category, description,
  amount, currency, unit_type, cost_type, cost_class
) values (
  '77777777-7777-4777-8777-777777777777',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  'dddddddd-dddd-4ddd-8ddd-dddddddddd01',
  'semillas',
  'Semilla de soja, presupuesto',
  120,
  'USD',
  'per_ha',
  'budgeted',
  'direct'
);

insert into public.costs (
  id, campaign_id, crop_plan_id, campaign_field_id, category, description,
  amount, currency, unit_type, cost_type, cost_class, cost_date
) values (
  '88888888-8888-4888-8888-888888888888',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  'dddddddd-dddd-4ddd-8ddd-dddddddddd01',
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
    insert into public.costs (
      campaign_id, campaign_field_id, category, description, amount, currency,
      unit_type, cost_type, cost_class
    ) values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      'dddddddd-dddd-4ddd-8ddd-dddddddddd01',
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

-- Editar el padrón no cambia la copia de la campaña.
update public.farms
   set name = 'La Esperanza renombrada'
 where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

do $$
declare
  nombre text;
begin
  select name into nombre
  from public.campaign_farms
  where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccc01';
  if nombre <> 'La Esperanza' then
    raise exception 'La campaña heredó el nombre nuevo del padrón: %', nombre;
  end if;
end $$;

-- Sin tope, se puede guardar un alquiler incompleto en borrador.
update public.campaign_farms
   set total_hectares = null
 where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccc01';

insert into public.campaign_fields (
  id, campaign_id, user_id, campaign_farm_id, farm_id, field_id,
  name, hectares, tenure_type, rent_unit
) values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa32',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'cccccccc-cccc-4ccc-8ccc-cccccccccc01',
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03',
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

update public.campaign_fields
   set rent_crop_id = '33333333-3333-4333-8333-333333333333',
       rent_qq_per_ha = 18,
       rent_price_reference = 'fixed_at_settlement'
 where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa32';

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

-- La confirmación de otro productor no sirve.
select pg_temp.debe_fallar(
  $sql$
    insert into public.closed_campaign_confirmations (campaign_id, user_id, action)
    values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa10',
      'modify'
    )
  $sql$,
  'MC_CONFIRMACION'
);

begin;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa10', true);
select pg_temp.debe_fallar(
  $sql$
    insert into public.closed_campaign_confirmations (campaign_id, user_id, action)
    values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      'modify'
    )
  $sql$,
  'MC_CONFIRMACION'
);
rollback;

begin;
insert into public.closed_campaign_confirmations (campaign_id, user_id, action, note)
values (
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'modify',
  'Corrijo la superficie del lote 1'
);
update public.campaign_fields
   set hectares = 99
 where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddd01';
commit;

-- Esa confirmación no autoriza un pedido posterior.
select pg_temp.debe_fallar(
  $sql$
    update public.campaign_fields
       set hectares = 98
     where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddd01'
  $sql$,
  'MC_CERRADA'
);

-- El padrón se puede renombrar con la campaña cerrada, y la copia no cambia.
update public.fields
   set name = 'Lote 1 bis'
 where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

do $$
declare
  nombre text;
  superficie numeric;
begin
  select name, hectares into nombre, superficie
  from public.campaign_fields
  where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddd01';
  if nombre <> 'Lote 1' or superficie <> 99 then
    raise exception 'La campaña cerrada cambió con el padrón: % %', nombre, superficie;
  end if;
end $$;

-- Borrar el lote del padrón no borra la historia.
select pg_temp.debe_fallar(
  $sql$
    delete from public.fields
     where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
  $sql$,
  '23503'
);

begin;
insert into public.closed_campaign_confirmations (campaign_id, user_id, action)
values (
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'soft_delete'
);
update public.campaigns
   set deleted_at = now()
 where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
commit;

do $$
declare
  queda int;
  marcados int;
begin
  select count(*) into queda
  from public.campaigns
  where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  select count(*) into marcados
  from public.campaign_fields
  where campaign_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    and deleted_at is null;
  if queda <> 1 or marcados <> 0 then
    raise exception 'El borrado lógico no conservó la campaña o dejó usos activos: % %', queda, marcados;
  end if;
  if not exists (
    select 1 from public.closed_campaign_confirmations
    where campaign_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
      and action = 'soft_delete'
      and consumed_at is not null
  ) then
    raise exception 'La confirmación no quedó registrada como usada.';
  end if;
end $$;

do $$
begin
  if (select count(*) from public.crops where user_id is null and name in ('Soja', 'Maíz', 'Trigo') and active) <> 3 then
    raise exception 'Faltan los cultivos iniciales.';
  end if;
end $$;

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

do $$
begin
  if exists (
    select 1
    from pg_class
    where relnamespace = 'public'::regnamespace
      and relkind = 'r'
      and relrowsecurity
  ) then
    raise exception 'RLS quedó activo y esta tarea no debía activarlo.';
  end if;
end $$;

select 'esquema_ok' as resultado;
