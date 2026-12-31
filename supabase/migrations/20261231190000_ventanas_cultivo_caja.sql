-- Ventana de siembra y cosecha por cultivo de la campaña.
-- El lote hereda la ventana del cultivo de su plan.
-- No se aplica sola: Diego la corre cuando aprueba el PR.

create table public.campaign_crop_windows (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete restrict,
  crop_id uuid not null references public.crops (id) on delete restrict,
  variant text not null,
  planting_month smallint not null,
  harvest_month smallint not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint campaign_crop_windows_campaign_user_fk
    foreign key (campaign_id, user_id) references public.campaigns (id, user_id) on delete cascade,
  constraint campaign_crop_windows_variant_ck check (
    variant in ('soja_1', 'soja_2', 'maiz_temprano', 'maiz_tardio', 'girasol', 'sorgo', 'trigo', 'cebada', 'otro')
  ),
  constraint campaign_crop_windows_planting_ck check (planting_month between 1 and 12),
  constraint campaign_crop_windows_harvest_ck check (harvest_month between 1 and 12)
);

comment on table public.campaign_crop_windows is
  'Mes de siembra y de cosecha de un cultivo en la campaña. Los lotes heredan la ventana del cultivo.';

create unique index campaign_crop_windows_campaign_crop_uidx
  on public.campaign_crop_windows (campaign_id, crop_id)
  where deleted_at is null;

create index campaign_crop_windows_user_idx
  on public.campaign_crop_windows (user_id)
  where deleted_at is null;

create index campaign_crop_windows_crop_idx
  on public.campaign_crop_windows (crop_id);

create trigger campaign_crop_windows_touch
  before update on public.campaign_crop_windows
  for each row execute function mi_campana.touch_updated_at();

create trigger campaign_crop_windows_closed
  before insert or update or delete on public.campaign_crop_windows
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
  update public.campaign_payment_calendars set deleted_at = new.deleted_at where campaign_id = new.id and deleted_at is null;
  update public.campaign_financings set deleted_at = new.deleted_at where campaign_id = new.id and deleted_at is null;
  update public.campaign_crop_windows set deleted_at = new.deleted_at where campaign_id = new.id and deleted_at is null;
  delete from public.campaign_cash_settings where campaign_id = new.id;

  perform set_config('mi_campana.internal_soft_delete', 'off', true);
  return new;
end;
$$;

alter table public.campaign_crop_windows enable row level security;
alter table public.campaign_crop_windows force row level security;

create policy campaign_crop_windows_select on public.campaign_crop_windows
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_crop_windows.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

create policy campaign_crop_windows_insert on public.campaign_crop_windows
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_crop_windows.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

create policy campaign_crop_windows_update on public.campaign_crop_windows
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_crop_windows.campaign_id
        and c.user_id = (select auth.uid())
    )
  )
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_crop_windows.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

create policy campaign_crop_windows_delete on public.campaign_crop_windows
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_crop_windows.campaign_id
        and c.user_id = (select auth.uid())
    )
  );

revoke all on table public.campaign_crop_windows from public, anon, authenticated;
grant select, insert, update, delete on table public.campaign_crop_windows to authenticated;

create or replace function public.mcp_snapshot_campana(p_token_hash text, p_campaign_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  dueno uuid;
  campana public.campaigns%rowtype;
begin
  dueno := public.mcp_usuario_token(p_token_hash);
  if dueno is null or p_campaign_id is null then
    return null;
  end if;
  select *
    into campana
  from public.campaigns c
  where c.id = p_campaign_id
    and c.user_id = dueno
    and c.deleted_at is null;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'campana', jsonb_build_object(
      'id', campana.id,
      'name', campana.name,
      'start_date', campana.start_date,
      'end_date', campana.end_date,
      'base_currency', campana.base_currency,
      'status', campana.status
    ),
    'campos', coalesce((
      select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name) order by f.name)
      from public.campaign_farms f
      where f.campaign_id = campana.id
        and f.deleted_at is null
    ), '[]'::jsonb),
    'lotes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id,
        'name', l.name,
        'hectares', l.hectares,
        'tenure_type', l.tenure_type,
        'campaign_farm_id', l.campaign_farm_id,
        'rent_unit', l.rent_unit,
        'rent_amount', l.rent_amount,
        'rent_currency', l.rent_currency,
        'rent_qq_per_ha', l.rent_qq_per_ha,
        'rent_price_used', l.rent_price_used,
        'rent_price_currency', l.rent_price_currency,
        'rent_price_date', l.rent_price_date,
        'rent_crop_id', l.rent_crop_id
      ) order by l.name)
      from public.campaign_fields l
      where l.campaign_id = campana.id
        and l.user_id = dueno
        and l.deleted_at is null
    ), '[]'::jsonb),
    'cultivos', coalesce((
      select jsonb_agg(jsonb_build_object('id', cr.id, 'name', cr.name) order by cr.name)
      from public.crops cr
      where cr.active = true
        and cr.deleted_at is null
    ), '[]'::jsonb),
    'planes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'campaign_field_id', p.campaign_field_id,
        'crop_id', p.crop_id,
        'expected_yield', p.expected_yield,
        'expected_price', p.expected_price,
        'price_currency', p.price_currency
      ))
      from public.crop_plans p
      where p.campaign_id = campana.id
        and p.deleted_at is null
    ), '[]'::jsonb),
    'costos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', k.id,
        'cost_class', k.cost_class,
        'currency', k.currency,
        'exchange_rate', k.exchange_rate,
        'rate_effective_date', k.rate_effective_date,
        'description', k.description,
        'amount', k.amount,
        'unit_type', k.unit_type,
        'campaign_field_id', k.campaign_field_id
      ))
      from public.costs k
      where k.campaign_id = campana.id
        and k.deleted_at is null
    ), '[]'::jsonb),
    'asignaciones', coalesce((
      select jsonb_agg(jsonb_build_object(
        'cost_id', a.cost_id,
        'campaign_field_id', a.campaign_field_id,
        'allocated_amount', a.allocated_amount
      ))
      from public.cost_allocations a
      where a.campaign_id = campana.id
        and a.deleted_at is null
    ), '[]'::jsonb),
    'tasas', coalesce((
      select jsonb_agg(jsonb_build_object('rate', t.rate, 'effective_date', t.effective_date) order by t.effective_date desc)
      from public.exchange_rates t
      where t.campaign_id = campana.id
        and t.deleted_at is null
    ), '[]'::jsonb),
    'lineasCosto', coalesce((
      select jsonb_agg(jsonb_build_object(
        'crop_key', n.crop_key,
        'campaign_field_id', n.campaign_field_id,
        'group_kind', n.group_kind,
        'classification', n.classification,
        'name', n.name,
        'mode', n.mode,
        'input_unit', n.input_unit,
        'dose_per_ha', n.dose_per_ha,
        'unit_cost_usd', n.unit_cost_usd,
        'percent_rate', n.percent_rate,
        'sort_order', n.sort_order
      ) order by n.sort_order)
      from public.campaign_cost_lines n
      where n.campaign_id = campana.id
        and n.user_id = dueno
        and n.deleted_at is null
    ), '[]'::jsonb),
    'ajustesFlete', coalesce((
      select jsonb_agg(jsonb_build_object(
        'crop_key', s.crop_key,
        'campaign_field_id', s.campaign_field_id,
        'short_km', s.short_km,
        'long_ars_tn', s.long_ars_tn,
        'fx_override', s.fx_override,
        'short_ars_tn', s.short_ars_tn
      ))
      from public.campaign_freight_settings s
      where s.campaign_id = campana.id
        and s.user_id = dueno
        and s.deleted_at is null
    ), '[]'::jsonb),
    'tramosFlete', coalesce((
      select jsonb_agg(jsonb_build_object(
        'km_from', b.km_from,
        'km_to', b.km_to,
        'rate_ars_tn', b.rate_ars_tn
      ) order by b.km_from)
      from public.campaign_freight_brackets b
      where b.campaign_id = campana.id
        and b.user_id = dueno
        and b.deleted_at is null
    ), '[]'::jsonb),
    'ventas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', v.id,
        'crop_id', v.crop_id,
        'sale_date', v.sale_date,
        'collection_date', v.collection_date,
        'modality', v.modality,
        'quantity_tn', v.quantity_tn,
        'currency', v.currency,
        'unit_price', v.unit_price,
        'fixed_at', v.fixed_at,
        'counterparty', v.counterparty,
        'notes', v.notes
      ) order by v.sale_date desc)
      from public.campaign_sales v
      where v.campaign_id = campana.id
        and v.user_id = dueno
        and v.deleted_at is null
    ), '[]'::jsonb),
    'calendarios', coalesce((
      select jsonb_agg(jsonb_build_object('rubro', c.rubro, 'months', c.months))
      from public.campaign_payment_calendars c
      where c.campaign_id = campana.id
        and c.user_id = dueno
        and c.deleted_at is null
    ), '[]'::jsonb),
    'caja', (
      select jsonb_build_object('stock_collection_month', s.stock_collection_month)
      from public.campaign_cash_settings s
      where s.campaign_id = campana.id
        and s.user_id = dueno
    ),
    'financiamientos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', f.id,
        'kind', f.kind,
        'name', f.name,
        'amount', f.amount,
        'currency', f.currency,
        'tna', f.tna,
        'disbursement_date', f.disbursement_date,
        'maturity_date', f.maturity_date,
        'payment_system', f.payment_system,
        'notes', f.notes
      ) order by f.disbursement_date)
      from public.campaign_financings f
      where f.campaign_id = campana.id
        and f.user_id = dueno
        and f.deleted_at is null
    ), '[]'::jsonb),
    'ventanas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'crop_id', w.crop_id,
        'variant', w.variant,
        'planting_month', w.planting_month,
        'harvest_month', w.harvest_month
      ))
      from public.campaign_crop_windows w
      where w.campaign_id = campana.id
        and w.user_id = dueno
        and w.deleted_at is null
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.mcp_snapshot_campana(text, uuid) from public;
grant execute on function public.mcp_snapshot_campana(text, uuid) to anon, authenticated;


revoke all on function public.mcp_snapshot_campana(text, uuid) from public;
grant execute on function public.mcp_snapshot_campana(text, uuid) to anon, authenticated;
