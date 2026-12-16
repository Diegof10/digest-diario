-- TAREA 004. Row Level Security de Mi Campaña.
--
-- No crea políticas para anon. El rol authenticated recibe lectura,
-- alta, cambio y baja, y las políticas limitan las filas al productor
-- de la sesión (auth.uid()).
--
-- La service role y el superusuario siguen salteando RLS, como en
-- Supabase. Las pantallas tienen que usar el JWT del productor, nunca
-- la service role, para leer o escribir estos datos.
--
-- auth.uid() ya existe en Supabase. Esta migración no lo redefine.

alter table public.profiles enable row level security;
alter table public.campaigns enable row level security;
alter table public.crops enable row level security;
alter table public.farms enable row level security;
alter table public.fields enable row level security;
alter table public.campaign_farms enable row level security;
alter table public.campaign_fields enable row level security;
alter table public.crop_plans enable row level security;
alter table public.exchange_rates enable row level security;
alter table public.costs enable row level security;
alter table public.cost_allocations enable row level security;
alter table public.scenarios enable row level security;
alter table public.closed_campaign_confirmations enable row level security;

-- Perfil. El id es el usuario de Auth.
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_insert on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()));

create policy profiles_update on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy profiles_delete on public.profiles
  for delete to authenticated
  using (id = (select auth.uid()));

-- Campañas propias.
create policy campaigns_select on public.campaigns
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy campaigns_insert on public.campaigns
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy campaigns_update on public.campaigns
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy campaigns_delete on public.campaigns
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Padrón de establecimientos.
create policy farms_select on public.farms
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy farms_insert on public.farms
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy farms_update on public.farms
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy farms_delete on public.farms
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Lotes del padrón. El establecimiento tiene que ser del mismo productor.
create policy fields_select on public.fields
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.farms f
      where f.id = fields.farm_id
        and f.user_id = (select auth.uid())
    )
  );

create policy fields_insert on public.fields
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.farms f
      where f.id = fields.farm_id
        and f.user_id = (select auth.uid())
    )
  );

create policy fields_update on public.fields
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.farms f
      where f.id = fields.farm_id
        and f.user_id = (select auth.uid())
    )
  )
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.farms f
      where f.id = fields.farm_id
        and f.user_id = (select auth.uid())
    )
  );

create policy fields_delete on public.fields
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.farms f
      where f.id = fields.farm_id
        and f.user_id = (select auth.uid())
    )
  );

-- Catálogo compartido (user_id nulo) solo se lee.
-- El productor crea, cambia y borra únicamente sus cultivos.
create policy crops_select on public.crops
  for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));

create policy crops_insert on public.crops
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy crops_update on public.crops
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy crops_delete on public.crops
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Establecimiento dentro de una campaña. Campaña y padrón del mismo dueño.
create policy campaign_farms_select on public.campaign_farms
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_farms.campaign_id
        and c.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.farms f
      where f.id = campaign_farms.farm_id
        and f.user_id = (select auth.uid())
    )
  );

create policy campaign_farms_insert on public.campaign_farms
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_farms.campaign_id
        and c.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.farms f
      where f.id = campaign_farms.farm_id
        and f.user_id = (select auth.uid())
    )
  );

create policy campaign_farms_update on public.campaign_farms
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_farms.campaign_id
        and c.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.farms f
      where f.id = campaign_farms.farm_id
        and f.user_id = (select auth.uid())
    )
  )
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_farms.campaign_id
        and c.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.farms f
      where f.id = campaign_farms.farm_id
        and f.user_id = (select auth.uid())
    )
  );

create policy campaign_farms_delete on public.campaign_farms
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_farms.campaign_id
        and c.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.farms f
      where f.id = campaign_farms.farm_id
        and f.user_id = (select auth.uid())
    )
  );

-- Lote dentro de una campaña. El padrón, el establecimiento de la campaña
-- y la campaña tienen que ser del mismo productor.
create policy campaign_fields_select on public.campaign_fields
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_fields.campaign_id
        and c.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.campaign_farms cf
      where cf.id = campaign_fields.campaign_farm_id
        and cf.campaign_id = campaign_fields.campaign_id
        and cf.farm_id = campaign_fields.farm_id
        and cf.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.fields l
      where l.id = campaign_fields.field_id
        and l.farm_id = campaign_fields.farm_id
        and l.user_id = (select auth.uid())
    )
  );

create policy campaign_fields_insert on public.campaign_fields
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_fields.campaign_id
        and c.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.campaign_farms cf
      where cf.id = campaign_fields.campaign_farm_id
        and cf.campaign_id = campaign_fields.campaign_id
        and cf.farm_id = campaign_fields.farm_id
        and cf.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.fields l
      where l.id = campaign_fields.field_id
        and l.farm_id = campaign_fields.farm_id
        and l.user_id = (select auth.uid())
    )
  );

create policy campaign_fields_update on public.campaign_fields
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_fields.campaign_id
        and c.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.campaign_farms cf
      where cf.id = campaign_fields.campaign_farm_id
        and cf.campaign_id = campaign_fields.campaign_id
        and cf.farm_id = campaign_fields.farm_id
        and cf.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.fields l
      where l.id = campaign_fields.field_id
        and l.farm_id = campaign_fields.farm_id
        and l.user_id = (select auth.uid())
    )
  )
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_fields.campaign_id
        and c.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.campaign_farms cf
      where cf.id = campaign_fields.campaign_farm_id
        and cf.campaign_id = campaign_fields.campaign_id
        and cf.farm_id = campaign_fields.farm_id
        and cf.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.fields l
      where l.id = campaign_fields.field_id
        and l.farm_id = campaign_fields.farm_id
        and l.user_id = (select auth.uid())
    )
  );

create policy campaign_fields_delete on public.campaign_fields
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_fields.campaign_id
        and c.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.campaign_farms cf
      where cf.id = campaign_fields.campaign_farm_id
        and cf.campaign_id = campaign_fields.campaign_id
        and cf.farm_id = campaign_fields.farm_id
        and cf.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.fields l
      where l.id = campaign_fields.field_id
        and l.farm_id = campaign_fields.farm_id
        and l.user_id = (select auth.uid())
    )
  );

-- Un plan solo si la campaña, el lote de esa campaña y el cultivo son del productor.
-- El cultivo compartido (user_id nulo) también sirve.
create policy crop_plans_select on public.crop_plans
  for select to authenticated
  using (
    exists (
      select 1 from public.campaigns c
      where c.id = crop_plans.campaign_id
        and c.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.campaign_fields l
      where l.id = crop_plans.campaign_field_id
        and l.campaign_id = crop_plans.campaign_id
        and l.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.crops cr
      where cr.id = crop_plans.crop_id
        and (cr.user_id is null or cr.user_id = (select auth.uid()))
    )
  );

create policy crop_plans_insert on public.crop_plans
  for insert to authenticated
  with check (
    exists (
      select 1 from public.campaigns c
      where c.id = crop_plans.campaign_id
        and c.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.campaign_fields l
      where l.id = crop_plans.campaign_field_id
        and l.campaign_id = crop_plans.campaign_id
        and l.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.crops cr
      where cr.id = crop_plans.crop_id
        and (cr.user_id is null or cr.user_id = (select auth.uid()))
    )
  );

create policy crop_plans_update on public.crop_plans
  for update to authenticated
  using (
    exists (
      select 1 from public.campaigns c
      where c.id = crop_plans.campaign_id
        and c.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.campaign_fields l
      where l.id = crop_plans.campaign_field_id
        and l.campaign_id = crop_plans.campaign_id
        and l.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.crops cr
      where cr.id = crop_plans.crop_id
        and (cr.user_id is null or cr.user_id = (select auth.uid()))
    )
  )
  with check (
    exists (
      select 1 from public.campaigns c
      where c.id = crop_plans.campaign_id
        and c.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.campaign_fields l
      where l.id = crop_plans.campaign_field_id
        and l.campaign_id = crop_plans.campaign_id
        and l.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.crops cr
      where cr.id = crop_plans.crop_id
        and (cr.user_id is null or cr.user_id = (select auth.uid()))
    )
  );

create policy crop_plans_delete on public.crop_plans
  for delete to authenticated
  using (
    exists (
      select 1 from public.campaigns c
      where c.id = crop_plans.campaign_id
        and c.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.campaign_fields l
      where l.id = crop_plans.campaign_field_id
        and l.campaign_id = crop_plans.campaign_id
        and l.user_id = (select auth.uid())
    )
  );

create policy exchange_rates_select on public.exchange_rates
  for select to authenticated
  using (
    exists (
      select 1 from public.campaigns c
      where c.id = exchange_rates.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

create policy exchange_rates_insert on public.exchange_rates
  for insert to authenticated
  with check (
    exists (
      select 1 from public.campaigns c
      where c.id = exchange_rates.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

create policy exchange_rates_update on public.exchange_rates
  for update to authenticated
  using (
    exists (
      select 1 from public.campaigns c
      where c.id = exchange_rates.campaign_id
        and c.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.campaigns c
      where c.id = exchange_rates.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

create policy exchange_rates_delete on public.exchange_rates
  for delete to authenticated
  using (
    exists (
      select 1 from public.campaigns c
      where c.id = exchange_rates.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

-- Costos. La campaña es propia y, si hay plan, establecimiento o lote,
-- también son de esa campaña y de ese productor.
create policy costs_select on public.costs
  for select to authenticated
  using (
    exists (
      select 1 from public.campaigns c
      where c.id = costs.campaign_id
        and c.user_id = (select auth.uid())
    )
    and (
      crop_plan_id is null
      or exists (
        select 1 from public.crop_plans p
        where p.id = costs.crop_plan_id
          and p.campaign_id = costs.campaign_id
      )
    )
    and (
      campaign_farm_id is null
      or exists (
        select 1 from public.campaign_farms cf
        where cf.id = costs.campaign_farm_id
          and cf.campaign_id = costs.campaign_id
          and cf.user_id = (select auth.uid())
      )
    )
    and (
      campaign_field_id is null
      or exists (
        select 1 from public.campaign_fields l
        where l.id = costs.campaign_field_id
          and l.campaign_id = costs.campaign_id
          and l.user_id = (select auth.uid())
      )
    )
  );

create policy costs_insert on public.costs
  for insert to authenticated
  with check (
    exists (
      select 1 from public.campaigns c
      where c.id = costs.campaign_id
        and c.user_id = (select auth.uid())
    )
    and (
      crop_plan_id is null
      or exists (
        select 1 from public.crop_plans p
        where p.id = costs.crop_plan_id
          and p.campaign_id = costs.campaign_id
      )
    )
    and (
      campaign_farm_id is null
      or exists (
        select 1 from public.campaign_farms cf
        where cf.id = costs.campaign_farm_id
          and cf.campaign_id = costs.campaign_id
          and cf.user_id = (select auth.uid())
      )
    )
    and (
      campaign_field_id is null
      or exists (
        select 1 from public.campaign_fields l
        where l.id = costs.campaign_field_id
          and l.campaign_id = costs.campaign_id
          and l.user_id = (select auth.uid())
      )
    )
  );

create policy costs_update on public.costs
  for update to authenticated
  using (
    exists (
      select 1 from public.campaigns c
      where c.id = costs.campaign_id
        and c.user_id = (select auth.uid())
    )
    and (
      crop_plan_id is null
      or exists (
        select 1 from public.crop_plans p
        where p.id = costs.crop_plan_id
          and p.campaign_id = costs.campaign_id
      )
    )
    and (
      campaign_farm_id is null
      or exists (
        select 1 from public.campaign_farms cf
        where cf.id = costs.campaign_farm_id
          and cf.campaign_id = costs.campaign_id
          and cf.user_id = (select auth.uid())
      )
    )
    and (
      campaign_field_id is null
      or exists (
        select 1 from public.campaign_fields l
        where l.id = costs.campaign_field_id
          and l.campaign_id = costs.campaign_id
          and l.user_id = (select auth.uid())
      )
    )
  )
  with check (
    exists (
      select 1 from public.campaigns c
      where c.id = costs.campaign_id
        and c.user_id = (select auth.uid())
    )
    and (
      crop_plan_id is null
      or exists (
        select 1 from public.crop_plans p
        where p.id = costs.crop_plan_id
          and p.campaign_id = costs.campaign_id
      )
    )
    and (
      campaign_farm_id is null
      or exists (
        select 1 from public.campaign_farms cf
        where cf.id = costs.campaign_farm_id
          and cf.campaign_id = costs.campaign_id
          and cf.user_id = (select auth.uid())
      )
    )
    and (
      campaign_field_id is null
      or exists (
        select 1 from public.campaign_fields l
        where l.id = costs.campaign_field_id
          and l.campaign_id = costs.campaign_id
          and l.user_id = (select auth.uid())
      )
    )
  );

create policy costs_delete on public.costs
  for delete to authenticated
  using (
    exists (
      select 1 from public.campaigns c
      where c.id = costs.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

create policy cost_allocations_select on public.cost_allocations
  for select to authenticated
  using (
    exists (
      select 1 from public.costs k
      where k.id = cost_allocations.cost_id
        and k.campaign_id = cost_allocations.campaign_id
    )
    and exists (
      select 1 from public.campaigns c
      where c.id = cost_allocations.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

create policy cost_allocations_insert on public.cost_allocations
  for insert to authenticated
  with check (
    exists (
      select 1 from public.costs k
      where k.id = cost_allocations.cost_id
        and k.campaign_id = cost_allocations.campaign_id
    )
    and exists (
      select 1 from public.campaigns c
      where c.id = cost_allocations.campaign_id
        and c.user_id = (select auth.uid())
    )
    and (
      crop_plan_id is null
      or exists (
        select 1 from public.crop_plans p
        where p.id = cost_allocations.crop_plan_id
          and p.campaign_id = cost_allocations.campaign_id
      )
    )
    and (
      campaign_field_id is null
      or exists (
        select 1 from public.campaign_fields l
        where l.id = cost_allocations.campaign_field_id
          and l.campaign_id = cost_allocations.campaign_id
          and l.user_id = (select auth.uid())
      )
    )
  );

create policy cost_allocations_update on public.cost_allocations
  for update to authenticated
  using (
    exists (
      select 1 from public.costs k
      where k.id = cost_allocations.cost_id
        and k.campaign_id = cost_allocations.campaign_id
    )
    and exists (
      select 1 from public.campaigns c
      where c.id = cost_allocations.campaign_id
        and c.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.costs k
      where k.id = cost_allocations.cost_id
        and k.campaign_id = cost_allocations.campaign_id
    )
    and exists (
      select 1 from public.campaigns c
      where c.id = cost_allocations.campaign_id
        and c.user_id = (select auth.uid())
    )
    and (
      crop_plan_id is null
      or exists (
        select 1 from public.crop_plans p
        where p.id = cost_allocations.crop_plan_id
          and p.campaign_id = cost_allocations.campaign_id
      )
    )
  );

create policy cost_allocations_delete on public.cost_allocations
  for delete to authenticated
  using (
    exists (
      select 1 from public.campaigns c
      where c.id = cost_allocations.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

create policy scenarios_select on public.scenarios
  for select to authenticated
  using (
    exists (
      select 1 from public.campaigns c
      where c.id = scenarios.campaign_id
        and c.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.crop_plans p
      where p.id = scenarios.crop_plan_id
        and p.campaign_id = scenarios.campaign_id
    )
  );

create policy scenarios_insert on public.scenarios
  for insert to authenticated
  with check (
    exists (
      select 1 from public.campaigns c
      where c.id = scenarios.campaign_id
        and c.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.crop_plans p
      where p.id = scenarios.crop_plan_id
        and p.campaign_id = scenarios.campaign_id
    )
  );

create policy scenarios_update on public.scenarios
  for update to authenticated
  using (
    exists (
      select 1 from public.campaigns c
      where c.id = scenarios.campaign_id
        and c.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.crop_plans p
      where p.id = scenarios.crop_plan_id
        and p.campaign_id = scenarios.campaign_id
    )
  )
  with check (
    exists (
      select 1 from public.campaigns c
      where c.id = scenarios.campaign_id
        and c.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.crop_plans p
      where p.id = scenarios.crop_plan_id
        and p.campaign_id = scenarios.campaign_id
    )
  );

create policy scenarios_delete on public.scenarios
  for delete to authenticated
  using (
    exists (
      select 1 from public.campaigns c
      where c.id = scenarios.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

-- Solo el dueño registra, ve o consume la confirmación de su campaña cerrada.
create policy confirmations_select on public.closed_campaign_confirmations
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = closed_campaign_confirmations.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

create policy confirmations_insert on public.closed_campaign_confirmations
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = closed_campaign_confirmations.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

create policy confirmations_update on public.closed_campaign_confirmations
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = closed_campaign_confirmations.campaign_id
        and c.user_id = (select auth.uid())
    )
  )
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = closed_campaign_confirmations.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

create policy confirmations_delete on public.closed_campaign_confirmations
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = closed_campaign_confirmations.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

grant select, insert, update, delete on table
  public.profiles,
  public.campaigns,
  public.crops,
  public.farms,
  public.fields,
  public.campaign_farms,
  public.campaign_fields,
  public.crop_plans,
  public.exchange_rates,
  public.costs,
  public.cost_allocations,
  public.scenarios,
  public.closed_campaign_confirmations
to authenticated;

revoke all on table
  public.profiles,
  public.campaigns,
  public.crops,
  public.farms,
  public.fields,
  public.campaign_farms,
  public.campaign_fields,
  public.crop_plans,
  public.exchange_rates,
  public.costs,
  public.cost_allocations,
  public.scenarios,
  public.closed_campaign_confirmations
from anon;

-- Los disparadores corren como el productor y necesitan ejecutar
-- las funciones del esquema interno. anon no las ejecuta.
revoke all on schema mi_campana from public;
grant usage on schema mi_campana to authenticated;
grant execute on all functions in schema mi_campana to authenticated;

comment on policy campaigns_select on public.campaigns is
  'Cada productor lee solo sus campañas.';
comment on policy costs_select on public.costs is
  'Los costos se leen solo si la campaña y los destinos son del productor.';
comment on policy crops_select on public.crops is
  'El catálogo compartido se lee. Los cultivos propios, solo los del productor.';
comment on policy confirmations_insert on public.closed_campaign_confirmations is
  'Solo el dueño inserta la confirmación de su campaña cerrada.';
