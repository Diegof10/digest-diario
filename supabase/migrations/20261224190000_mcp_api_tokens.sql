-- Claves personales del servidor MCP de Mi Campaña.
-- El token plano no se guarda: solo el prefijo visible y el hash SHA-256.
-- No se aplica sola: Diego la corre cuando aprueba el PR.
--
-- /api/mcp usa NEXT_PUBLIC_SUPABASE_ANON_KEY. No hace falta la service role.
-- Las funciones SECURITY DEFINER resuelven el dueño por token_hash activo
-- y no aceptan user_id desde afuera.

create table public.mcp_api_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text not null,
  token_prefix text not null,
  token_hash text not null unique,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint mcp_api_tokens_label_ck check (char_length(btrim(label)) between 1 and 80),
  constraint mcp_api_tokens_prefix_ck check (char_length(token_prefix) between 8 and 16),
  constraint mcp_api_tokens_hash_ck check (token_hash ~ '^[0-9a-f]{64}$')
);

comment on table public.mcp_api_tokens is
  'Clave personal del servidor MCP. token_hash es SHA-256 hex. El token plano se muestra una sola vez.';

create index mcp_api_tokens_user_idx
  on public.mcp_api_tokens (user_id, created_at desc);

create index mcp_api_tokens_hash_activo_idx
  on public.mcp_api_tokens (token_hash)
  where revoked_at is null;

alter table public.mcp_api_tokens enable row level security;
alter table public.mcp_api_tokens force row level security;

create policy mcp_api_tokens_select on public.mcp_api_tokens
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy mcp_api_tokens_insert on public.mcp_api_tokens
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy mcp_api_tokens_update on public.mcp_api_tokens
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on table public.mcp_api_tokens from public, anon, authenticated;
grant select, insert, update on table public.mcp_api_tokens to authenticated;

-- Resuelve el dueño de un hash activo y marca el último uso.
-- No se otorga EXECUTE a anon ni authenticated: solo la llaman las funciones públicas.
create or replace function public.mcp_usuario_token(p_token_hash text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  dueno uuid;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    return null;
  end if;
  update public.mcp_api_tokens
     set last_used_at = now()
   where token_hash = p_token_hash
     and revoked_at is null
  returning user_id into dueno;
  return dueno;
end;
$$;

revoke all on function public.mcp_usuario_token(text) from public, anon, authenticated;

create or replace function public.mcp_verificar_token(p_token_hash text)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  return public.mcp_usuario_token(p_token_hash) is not null;
end;
$$;

create or replace function public.mcp_listar_campanas(p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  dueno uuid;
  salida jsonb;
begin
  dueno := public.mcp_usuario_token(p_token_hash);
  if dueno is null then
    return null;
  end if;
  select coalesce(jsonb_agg(fila order by fila ->> 'creada' desc), '[]'::jsonb)
    into salida
  from (
    select jsonb_build_object(
      'id', c.id,
      'nombre', c.name,
      'estado', c.status,
      'inicio', c.start_date,
      'fin', c.end_date,
      'moneda', c.base_currency,
      'creada', c.created_at,
      'superficie', coalesce((
        select sum(f.hectares)
        from public.campaign_fields f
        where f.campaign_id = c.id
          and f.user_id = dueno
          and f.deleted_at is null
      ), 0),
      'cultivos', coalesce((
        select jsonb_agg(distinct cr.name)
        from public.crop_plans p
        join public.crops cr on cr.id = p.crop_id
        where p.campaign_id = c.id
          and p.deleted_at is null
      ), '[]'::jsonb)
    ) as fila
    from public.campaigns c
    where c.user_id = dueno
      and c.deleted_at is null
  ) listado;
  return salida;
end;
$$;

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
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.mcp_verificar_token(text) from public;
revoke all on function public.mcp_listar_campanas(text) from public;
revoke all on function public.mcp_snapshot_campana(text, uuid) from public;
grant execute on function public.mcp_verificar_token(text) to anon, authenticated;
grant execute on function public.mcp_listar_campanas(text) to anon, authenticated;
grant execute on function public.mcp_snapshot_campana(text, uuid) to anon, authenticated;

comment on function public.mcp_verificar_token(text) is
  'Devuelve true si el hash SHA-256 corresponde a una clave MCP activa. No acepta user_id.';
comment on function public.mcp_listar_campanas(text) is
  'Lista las campañas del dueño de la clave MCP. El dueño sale del hash, no del pedido.';
comment on function public.mcp_snapshot_campana(text, uuid) is
  'Devuelve el snapshot de una campaña solo si pertenece al dueño de la clave MCP.';
