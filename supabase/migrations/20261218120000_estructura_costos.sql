-- Estructura de costos por cultivo, editable, y la tabla de flete corto.
-- La app la lee y la escribe con el JWT del productor.

create table public.campaign_cost_lines (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null,
  user_id uuid not null,
  crop_key text not null,
  group_kind text not null,
  classification text not null,
  name text not null,
  mode text not null,
  input_unit text not null,
  dose_per_ha numeric(14, 4),
  unit_cost_usd numeric(20, 6),
  percent_rate numeric(8, 4),
  sort_order integer not null default 0,
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint campaign_cost_lines_campaign_user_fk
    foreign key (campaign_id, user_id) references public.campaigns (id, user_id) on delete cascade,
  constraint campaign_cost_lines_name_ck check (char_length(btrim(name)) > 0),
  constraint campaign_cost_lines_crop_ck check (crop_key in ('maiz', 'soja', 'trigo')),
  constraint campaign_cost_lines_group_ck check (group_kind in ('direct', 'commercial')),
  constraint campaign_cost_lines_class_ck check (
    classification in ('semilla', 'agroquimicos', 'coadyuvantes', 'fertilizantes', 'labores', 'seguro', 'flete', 'gastos')
  ),
  constraint campaign_cost_lines_mode_ck check (
    (mode = 'quantity' and dose_per_ha > 0 and unit_cost_usd >= 0 and percent_rate is null)
    or (mode in ('income_percent', 'insured_percent') and percent_rate > 0 and percent_rate <= 100)
    or (mode = 'freight' and dose_per_ha is null and unit_cost_usd is null and percent_rate is null)
  )
);

comment on table public.campaign_cost_lines is
  'Ítem editable de la estructura de un cultivo. El alquiler del lote no vive acá.';

create index campaign_cost_lines_campaign_idx on public.campaign_cost_lines (campaign_id, crop_key);

create table public.campaign_freight_settings (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null,
  user_id uuid not null,
  crop_key text not null,
  short_km numeric(8, 2) not null default 15,
  long_ars_tn numeric(20, 6) not null default 29925,
  fx_override numeric(20, 6),
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint campaign_freight_settings_campaign_user_fk
    foreign key (campaign_id, user_id) references public.campaigns (id, user_id) on delete cascade,
  constraint campaign_freight_settings_crop_ck check (crop_key in ('maiz', 'soja', 'trigo')),
  constraint campaign_freight_settings_km_ck check (short_km >= 0),
  constraint campaign_freight_settings_long_ck check (long_ars_tn >= 0),
  constraint campaign_freight_settings_fx_ck check (fx_override is null or fx_override > 0)
);

create unique index campaign_freight_settings_crop_uq
  on public.campaign_freight_settings (campaign_id, crop_key)
  where deleted_at is null;

create table public.campaign_freight_brackets (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null,
  user_id uuid not null,
  km_from numeric(8, 2) not null,
  km_to numeric(8, 2),
  rate_ars_tn numeric(20, 6) not null,
  sort_order integer not null,
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint campaign_freight_brackets_campaign_user_fk
    foreign key (campaign_id, user_id) references public.campaigns (id, user_id) on delete cascade,
  constraint campaign_freight_brackets_rate_ck check (rate_ars_tn >= 0),
  constraint campaign_freight_brackets_km_ck check (km_from >= 0 and (km_to is null or km_to >= km_from))
);

create unique index campaign_freight_brackets_from_uq
  on public.campaign_freight_brackets (campaign_id, km_from)
  where deleted_at is null;

create trigger campaign_cost_lines_touch
  before update on public.campaign_cost_lines
  for each row execute function mi_campana.touch_updated_at();
create trigger campaign_cost_lines_closed
  before insert or update or delete on public.campaign_cost_lines
  for each row execute function mi_campana.reject_if_closed();

create trigger campaign_freight_settings_touch
  before update on public.campaign_freight_settings
  for each row execute function mi_campana.touch_updated_at();
create trigger campaign_freight_settings_closed
  before insert or update or delete on public.campaign_freight_settings
  for each row execute function mi_campana.reject_if_closed();

create trigger campaign_freight_brackets_touch
  before update on public.campaign_freight_brackets
  for each row execute function mi_campana.touch_updated_at();
create trigger campaign_freight_brackets_closed
  before insert or update or delete on public.campaign_freight_brackets
  for each row execute function mi_campana.reject_if_closed();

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

  update public.campaign_farms set deleted_at = new.deleted_at where campaign_id = new.id and deleted_at is null;
  update public.campaign_fields set deleted_at = new.deleted_at where campaign_id = new.id and deleted_at is null;
  update public.crop_plans set deleted_at = new.deleted_at where campaign_id = new.id and deleted_at is null;
  update public.costs set deleted_at = new.deleted_at where campaign_id = new.id and deleted_at is null;
  update public.cost_allocations set deleted_at = new.deleted_at where campaign_id = new.id and deleted_at is null;
  update public.exchange_rates set deleted_at = new.deleted_at where campaign_id = new.id and deleted_at is null;
  update public.scenarios set deleted_at = new.deleted_at where campaign_id = new.id and deleted_at is null;
  update public.campaign_cost_lines set deleted_at = new.deleted_at where campaign_id = new.id and deleted_at is null;
  update public.campaign_freight_settings set deleted_at = new.deleted_at where campaign_id = new.id and deleted_at is null;
  update public.campaign_freight_brackets set deleted_at = new.deleted_at where campaign_id = new.id and deleted_at is null;

  perform set_config('mi_campana.internal_soft_delete', 'off', true);
  return new;
end;
$$;

alter table public.campaign_cost_lines enable row level security;
alter table public.campaign_freight_settings enable row level security;
alter table public.campaign_freight_brackets enable row level security;

create policy campaign_cost_lines_select on public.campaign_cost_lines
  for select to authenticated using (user_id = (select auth.uid()));
create policy campaign_cost_lines_insert on public.campaign_cost_lines
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy campaign_cost_lines_update on public.campaign_cost_lines
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy campaign_cost_lines_delete on public.campaign_cost_lines
  for delete to authenticated using (user_id = (select auth.uid()));

create policy campaign_freight_settings_select on public.campaign_freight_settings
  for select to authenticated using (user_id = (select auth.uid()));
create policy campaign_freight_settings_insert on public.campaign_freight_settings
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy campaign_freight_settings_update on public.campaign_freight_settings
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy campaign_freight_settings_delete on public.campaign_freight_settings
  for delete to authenticated using (user_id = (select auth.uid()));

create policy campaign_freight_brackets_select on public.campaign_freight_brackets
  for select to authenticated using (user_id = (select auth.uid()));
create policy campaign_freight_brackets_insert on public.campaign_freight_brackets
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy campaign_freight_brackets_update on public.campaign_freight_brackets
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy campaign_freight_brackets_delete on public.campaign_freight_brackets
  for delete to authenticated using (user_id = (select auth.uid()));

revoke all on table public.campaign_cost_lines, public.campaign_freight_settings, public.campaign_freight_brackets
  from public, anon, authenticated;
grant select, insert, update, delete on table
  public.campaign_cost_lines, public.campaign_freight_settings, public.campaign_freight_brackets
  to authenticated;
