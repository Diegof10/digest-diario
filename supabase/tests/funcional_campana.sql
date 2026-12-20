-- Recorrido del dueño en la base local: alta, edición, padrón, cultivo, costo, escenario y cierre.
-- No toca una base remota.

insert into auth.users (id) values ('cccccccc-cccc-4ccc-8ccc-ccccccccccc1')
on conflict do nothing;

insert into public.profiles (id, full_name, country, preferred_currency)
values ('cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'Productor C', 'AR', 'USD')
on conflict do nothing;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', true);

insert into public.campaigns (id, user_id, name, start_date, end_date, base_currency)
values (
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
  'Campaña C',
  '2026-05-01',
  '2027-04-30',
  'USD'
);

update public.campaigns
   set name = 'Campaña C editada'
 where id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2';

insert into public.farms (id, user_id, name, location)
values ('cccccccc-cccc-4ccc-8ccc-ccccccccccc3', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'Campo C', 'Pergamino');

insert into public.fields (id, farm_id, user_id, name)
values ('cccccccc-cccc-4ccc-8ccc-ccccccccccc4', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'Lote C');

insert into public.campaign_farms (id, campaign_id, user_id, farm_id, name, total_hectares)
values (
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc5',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc3',
  'Campo C',
  120
);

insert into public.campaign_fields (
  id, campaign_id, user_id, campaign_farm_id, farm_id, field_id, name, hectares, tenure_type
) values (
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc6',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc5',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc3',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc4',
  'Lote C',
  100,
  'own'
);

insert into public.crop_plans (id, campaign_id, campaign_field_id, crop_id, status, expected_yield, expected_price, price_currency)
values (
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc7',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc6',
  '11111111-1111-4111-8111-111111111111',
  'ready',
  40,
  350,
  'USD'
);

insert into public.costs (
  id, campaign_id, crop_plan_id, campaign_field_id, category, description, amount, currency, unit_type, cost_type, cost_class, allocation_method
) values (
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc8',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc7',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc6',
  'semillas',
  'Semilla C',
  400,
  'USD',
  'per_ha',
  'budgeted',
  'direct',
  'direct'
);

insert into public.cost_allocations (
  cost_id, campaign_id, campaign_field_id, campaign_farm_id, allocated_amount, allocated_hectares
) values (
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc8',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc6',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc5',
  40000,
  100
);

update public.costs
   set description = 'Semilla C corregida', amount = 420
 where id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc8';

update public.cost_allocations
   set allocated_amount = 42000
 where cost_id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc8';

insert into public.scenarios (campaign_id, crop_plan_id, name, expected_yield, expected_price, price_currency)
values (
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc7',
  'Pesimista C',
  36,
  315,
  'USD'
);

do $$
begin
  if (select name from public.campaigns where id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2') <> 'Campaña C editada' then
    raise exception 'La campaña no quedó editada';
  end if;
  if (select expected_yield from public.crop_plans where id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc7') <> 40 then
    raise exception 'El escenario modificó el rinde original';
  end if;
  if (select expected_price from public.crop_plans where id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc7') <> 350 then
    raise exception 'El escenario modificó el precio original';
  end if;
  if (select amount from public.costs where id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc8') <> 420 then
    raise exception 'El costo no quedó modificado';
  end if;
  if (select count(*) from public.scenarios where campaign_id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2') <> 1 then
    raise exception 'No se guardó el escenario';
  end if;
end $$;

update public.campaigns
   set status = 'closed'
 where id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2';

do $$
begin
  if (select status from public.campaigns where id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2') <> 'closed' then
    raise exception 'La campaña no quedó cerrada';
  end if;
end $$;

commit;

do $$
begin
  perform public.reabrir_campana('cccccccc-cccc-4ccc-8ccc-ccccccccccc2', 'Reabrir para seguir');
  raise exception 'reabrir sin sesión tenía que fallar';
exception
  when insufficient_privilege then
    raise notice 'rechazado [reabrir sin sesión] %', sqlstate;
end $$;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', true);
select public.reabrir_campana('cccccccc-cccc-4ccc-8ccc-ccccccccccc2', 'Sigue la carga');
do $$
begin
  if (select status from public.campaigns where id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2') <> 'active' then
    raise exception 'La campaña no se reabrió';
  end if;
end $$;
commit;

select 'funcional_ok' as resultado;
