-- Ventas de granos por cultivo de la campaña.
-- El stock inicial es la producción estimada. Cada venta descuenta el saldo.
-- No se aplica sola: Diego la corre cuando aprueba el PR.

create table public.campaign_sales (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete restrict,
  crop_id uuid not null references public.crops (id) on delete restrict,
  sale_date date not null default current_date,
  modality text not null,
  quantity_tn numeric(12, 4) not null,
  currency text not null default 'USD',
  unit_price numeric(12, 2),
  fixed_at date,
  counterparty text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint campaign_sales_campaign_user_fk
    foreign key (campaign_id, user_id) references public.campaigns (id, user_id) on delete cascade,
  constraint campaign_sales_modality_ck check (modality in ('disponible', 'forward', 'a_fijar', 'canje')),
  constraint campaign_sales_quantity_ck check (quantity_tn > 0),
  constraint campaign_sales_currency_ck check (currency in ('USD', 'ARS')),
  constraint campaign_sales_price_ck check (unit_price is null or unit_price >= 0),
  constraint campaign_sales_price_required_ck check (modality = 'a_fijar' or unit_price is not null)
);

comment on table public.campaign_sales is
  'Venta de grano de un cultivo de la campaña. quantity_tn siempre en toneladas.';

create index campaign_sales_campaign_crop_idx
  on public.campaign_sales (campaign_id, crop_id)
  where deleted_at is null;

create index campaign_sales_user_idx
  on public.campaign_sales (user_id)
  where deleted_at is null;

create index campaign_sales_crop_idx
  on public.campaign_sales (crop_id);

create trigger campaign_sales_touch
  before update on public.campaign_sales
  for each row execute function mi_campana.touch_updated_at();

create trigger campaign_sales_closed
  before insert or update or delete on public.campaign_sales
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
  update public.campaign_sales set deleted_at = new.deleted_at where campaign_id = new.id and deleted_at is null;

  perform set_config('mi_campana.internal_soft_delete', 'off', true);
  return new;
end;
$$;

alter table public.campaign_sales enable row level security;
alter table public.campaign_sales force row level security;

create policy campaign_sales_select on public.campaign_sales
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_sales.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

create policy campaign_sales_insert on public.campaign_sales
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_sales.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

create policy campaign_sales_update on public.campaign_sales
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_sales.campaign_id
        and c.user_id = (select auth.uid())
    )
  )
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_sales.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

create policy campaign_sales_delete on public.campaign_sales
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_sales.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

revoke all on table public.campaign_sales from public, anon, authenticated;
grant select, insert, update, delete on table public.campaign_sales to authenticated;
