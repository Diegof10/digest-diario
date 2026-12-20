-- Dos productores. A no puede ver ni cambiar lo de B.
-- Los datos se cargan como superusuario. Los intentos, como authenticated o anon.

insert into auth.users (id) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1');

insert into public.profiles (id, full_name, country, preferred_currency) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Productor A', 'AR', 'USD'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'Productor B', 'AR', 'USD');

insert into public.campaigns (id, user_id, name) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Campaña A'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'Campaña B');

insert into public.farms (id, user_id, name) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Establecimiento A'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'Establecimiento B');

insert into public.fields (id, farm_id, user_id, name) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Lote A'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'Lote B');

insert into public.campaign_farms (id, campaign_id, user_id, farm_id, name, total_hectares) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3', 'Establecimiento A', 100),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb5', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3', 'Establecimiento B', 80);

insert into public.campaign_fields (
  id, campaign_id, user_id, campaign_farm_id, farm_id, field_id, name, hectares, tenure_type
) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4', 'Lote A', 100, 'own'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb6', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb5', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4', 'Lote B', 80, 'own');

insert into public.crop_plans (id, campaign_id, campaign_field_id, crop_id, status, expected_yield, expected_price, price_currency) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa7', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6', '11111111-1111-4111-8111-111111111111', 'ready', 40, 300, 'USD'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb7', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb6', '22222222-2222-4222-8222-222222222222', 'ready', 80, 180, 'USD');

insert into public.costs (id, campaign_id, crop_plan_id, campaign_field_id, category, description, amount, currency, unit_type, cost_type, cost_class) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa8', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa7', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6', 'semillas', 'Semilla A', 100, 'USD', 'per_ha', 'budgeted', 'direct'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb8', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb7', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb6', 'semillas', 'Semilla B', 90, 'USD', 'per_ha', 'budgeted', 'direct');

insert into public.crops (id, user_id, name) values
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb9', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'Sorgo B');

insert into public.scenarios (id, campaign_id, crop_plan_id, name, expected_yield, expected_price, price_currency) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa10', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa7', 'Escenario A', 36, 280, 'USD'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb10', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb7', 'Escenario B', 70, 160, 'USD');

create or replace function pg_temp.rechaza(p_sql text, p_paso text)
returns void
language plpgsql
as $$
begin
  execute p_sql;
  raise exception 'NO SE RECHAZÓ: %', p_paso;
exception
  when insufficient_privilege or foreign_key_violation or check_violation then
    if sqlerrm like 'NO SE RECHAZÓ%' then
      raise;
    end if;
    raise notice 'rechazado [%] % %', p_paso, sqlstate, sqlerrm;
end;
$$;

-- anon no tiene permiso sobre las tablas privadas.
begin;
set local role anon;
select pg_temp.rechaza(
  'select count(*) from public.campaigns',
  'anon lee campañas'
);
select pg_temp.rechaza(
  'select count(*) from public.costs',
  'anon lee costos'
);
rollback;

-- A ve lo suyo y el catálogo, no lo de B.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', true);
do $$
begin
  if (select count(*) from public.campaigns) <> 1 then
    raise exception 'A no ve solo su campaña';
  end if;
  if (select name from public.campaigns) <> 'Campaña A' then
    raise exception 'A ve una campaña que no es la suya';
  end if;
  if (select count(*) from public.farms) <> 1
     or (select count(*) from public.fields) <> 1
     or (select count(*) from public.campaign_fields) <> 1
     or (select count(*) from public.costs) <> 1 then
    raise exception 'A ve padrón, lotes o costos de más';
  end if;
  if (select count(*) from public.costs where description = 'Semilla B') <> 0 then
    raise exception 'A consulta el costo de B';
  end if;
  if (select count(*) from public.crops where name = 'Soja') <> 1 then
    raise exception 'A no lee el cultivo compartido';
  end if;
  if (select count(*) from public.crops where name = 'Sorgo B') <> 0 then
    raise exception 'A lee el cultivo propio de B';
  end if;
  if (select count(*) from public.scenarios) <> 1
     or (select name from public.scenarios) <> 'Escenario A' then
    raise exception 'A no ve solo su escenario';
  end if;
end $$;
commit;

-- A no modifica ni borra lo de B. El intento no cambia filas.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', true);
do $$
declare
  n integer;
begin
  update public.farms set name = 'Tomado' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'A modificó el establecimiento de B'; end if;

  update public.fields set name = 'Tomado' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'A modificó el lote de B'; end if;

  update public.campaigns set name = 'Tomada' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'A modificó la campaña de B'; end if;

  update public.costs set amount = 1 where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb8';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'A modificó el costo de B'; end if;

  update public.scenarios set name = 'Tomado' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb10';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'A modificó el escenario de B'; end if;

  delete from public.costs where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb8';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'A borró el costo de B'; end if;

  update public.crops set name = 'Soja hack' where name = 'Soja';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'A modificó un cultivo compartido'; end if;

  delete from public.crops where name = 'Trigo';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'A borró un cultivo compartido'; end if;

  raise notice 'rechazado [A no modifica filas de B ni el catálogo] 0 filas';
end $$;
commit;

-- Operar con ids de B tiene que fallar.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', true);
select pg_temp.rechaza(
  $sql$
    insert into public.costs (
      campaign_id, category, description, amount, currency, unit_type, cost_type, cost_class
    ) values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
      'otros', 'Costo en campaña ajena', 10, 'USD', 'total', 'budgeted', 'direct'
    )
  $sql$,
  'A inserta costo en campaña de B'
);
select pg_temp.rechaza(
  $sql$
    insert into public.fields (farm_id, user_id, name) values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'Lote colgado del campo de B'
    )
  $sql$,
  'A cuelga un lote del establecimiento de B'
);
select pg_temp.rechaza(
  $sql$
    insert into public.campaign_fields (
      campaign_id, user_id, campaign_farm_id, farm_id, field_id, name, hectares, tenure_type
    ) values (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4',
      'Lote ajeno', 10, 'own'
    )
  $sql$,
  'A usa el lote del padrón de B'
);
select pg_temp.rechaza(
  $sql$
    insert into public.crop_plans (campaign_id, campaign_field_id, crop_id) values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb6',
      '11111111-1111-4111-8111-111111111111'
    )
  $sql$,
  'A crea un plan en el lote de B'
);
select pg_temp.rechaza(
  $sql$
    insert into public.scenarios (campaign_id, crop_plan_id, name, expected_yield, expected_price, price_currency) values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb7',
      'Escenario ajeno',
      30,
      200,
      'USD'
    )
  $sql$,
  'A guarda un escenario en la campaña de B'
);
select pg_temp.rechaza(
  $sql$
    insert into public.closed_campaign_confirmations (campaign_id, user_id, action) values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'modify'
    )
  $sql$,
  'A confirma una campaña de B'
);
select pg_temp.rechaza(
  $sql$
    insert into public.crops (user_id, name) values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
      'Cultivo a nombre de B'
    )
  $sql$,
  'A crea un cultivo de B'
);
select pg_temp.rechaza(
  'insert into public.crops (name) values (''Cultivo compartido falso'')',
  'A crea un cultivo compartido'
);
commit;

-- A sí puede leer su costo, crear un cultivo propio y cambiar su establecimiento.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', true);
do $$
begin
  if (select amount from public.costs where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa8') <> 100 then
    raise exception 'A no lee su costo';
  end if;
end $$;
insert into public.crops (user_id, name) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Sorgo A');
update public.farms
   set location = 'Pergamino'
 where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3';
commit;

-- B no ve el sorgo de A. El de A sigue en Pergamino y el de B no fue tomado.
do $$
begin
  if (select location from public.farms where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3') <> 'Pergamino' then
    raise exception 'A no pudo guardar su establecimiento';
  end if;
  if (select name from public.farms where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3') <> 'Establecimiento B' then
    raise exception 'El establecimiento de B cambió';
  end if;
  if (select amount from public.costs where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb8') <> 90 then
    raise exception 'El costo de B cambió';
  end if;
  if (select name from public.crops where id = '11111111-1111-4111-8111-111111111111') <> 'Soja' then
    raise exception 'El cultivo compartido cambió';
  end if;
end $$;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', true);
do $$
begin
  if (select count(*) from public.crops where name = 'Sorgo A') <> 0 then
    raise exception 'B lee el cultivo propio de A';
  end if;
  if (select count(*) from public.costs) <> 1
     or (select description from public.costs) <> 'Semilla B' then
    raise exception 'B no ve solo su costo';
  end if;
  raise notice 'rechazado [B no lee costos ni cultivos de A] 0 filas';
end $$;
commit;

-- La confirmación es historial. El dueño la usa y no puede editarla ni borrarla.
update public.campaigns
   set status = 'closed'
 where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', true);
insert into public.closed_campaign_confirmations (campaign_id, user_id, action, note)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'modify',
  'Ajuste de superficie'
);
update public.campaign_fields
   set hectares = 99
 where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6';
do $$
begin
  if (
    select consumed_at is not null
    from public.closed_campaign_confirmations
    where campaign_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2'
  ) is not true then
    raise exception 'La confirmación no quedó marcada como usada';
  end if;
  if (select hectares from public.campaign_fields where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6') <> 99 then
    raise exception 'La campaña cerrada no aceptó el cambio confirmado';
  end if;
end $$;
select pg_temp.rechaza(
  $sql$
    update public.closed_campaign_confirmations
       set note = 'cambio del dueño'
     where campaign_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2'
  $sql$,
  'A modifica su confirmación'
);
select pg_temp.rechaza(
  $sql$
    delete from public.closed_campaign_confirmations
     where campaign_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2'
  $sql$,
  'A borra su confirmación'
);
commit;

-- Aunque el rol tenga privilegio de dueño de la tabla, la fila no se edita ni se borra.
select pg_temp.rechaza(
  $sql$
    update public.closed_campaign_confirmations
       set note = 'cambio interno'
     where campaign_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2'
  $sql$,
  'dueño de la tabla modifica la confirmación'
);
select pg_temp.rechaza(
  $sql$
    delete from public.closed_campaign_confirmations
     where campaign_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2'
  $sql$,
  'dueño de la tabla borra la confirmación'
);

do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conrelid = 'public.closed_campaign_confirmations'::regclass
      and contype = 'f'
      and confrelid = 'public.campaigns'::regclass
  ) then
    raise exception 'La confirmación no debería borrarse en cascada con la campaña';
  end if;
  if (select count(*) from public.closed_campaign_confirmations) <> 1 then
    raise exception 'Se perdió la confirmación de auditoría';
  end if;
end $$;

select 'rls_ok' as resultado;
