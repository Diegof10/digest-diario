-- Costos y fletes por lote. Las filas viejas por cultivo quedan como respaldo
-- (campaign_field_id nulo) y se copian a cada lote que ya tenía ese cultivo.

alter table public.campaign_cost_lines
  add column if not exists campaign_field_id uuid null
    references public.campaign_fields (id) on delete cascade;

alter table public.campaign_freight_settings
  add column if not exists campaign_field_id uuid null
    references public.campaign_fields (id) on delete cascade;

comment on column public.campaign_cost_lines.campaign_field_id is
  'Lote dueño de la línea. Nulo: plantilla vieja por cultivo, solo de respaldo.';
comment on column public.campaign_freight_settings.campaign_field_id is
  'Lote dueño del flete. Nulo: ajuste viejo por cultivo, solo de respaldo.';

create index if not exists campaign_cost_lines_lote_idx
  on public.campaign_cost_lines (campaign_id, campaign_field_id)
  where deleted_at is null;

create index if not exists campaign_freight_settings_lote_idx
  on public.campaign_freight_settings (campaign_id, campaign_field_id)
  where deleted_at is null;

-- Copia cada línea de cultivo a los lotes de esa campaña que ya tienen ese cultivo.
insert into public.campaign_cost_lines (
  campaign_id, user_id, crop_key, campaign_field_id, group_kind, classification, name, mode,
  input_unit, dose_per_ha, unit_cost_usd, percent_rate, sort_order
)
select
  linea.campaign_id,
  linea.user_id,
  linea.crop_key,
  lote.id,
  linea.group_kind,
  linea.classification,
  linea.name,
  linea.mode,
  linea.input_unit,
  linea.dose_per_ha,
  linea.unit_cost_usd,
  linea.percent_rate,
  linea.sort_order
from public.campaign_cost_lines linea
join public.crop_plans plan
  on plan.campaign_id = linea.campaign_id
 and plan.deleted_at is null
join public.campaign_fields lote
  on lote.id = plan.campaign_field_id
 and lote.deleted_at is null
join public.crops cultivo
  on cultivo.id = plan.crop_id
where linea.campaign_field_id is null
  and linea.deleted_at is null
  and (
    (linea.crop_key = 'soja' and lower(cultivo.name) like '%soja%')
    or (linea.crop_key = 'trigo' and lower(cultivo.name) like '%trigo%')
    or (
      linea.crop_key = 'maiz'
      and (
        lower(cultivo.name) like '%maiz%'
        or lower(cultivo.name) like '%maíz%'
      )
    )
  )
  and not exists (
    select 1
    from public.campaign_cost_lines propia
    where propia.campaign_id = linea.campaign_id
      and propia.campaign_field_id = lote.id
      and propia.deleted_at is null
  );

insert into public.campaign_freight_settings (
  campaign_id, user_id, crop_key, campaign_field_id, short_km, long_ars_tn, fx_override, short_ars_tn
)
select
  ajuste.campaign_id,
  ajuste.user_id,
  ajuste.crop_key,
  lote.id,
  ajuste.short_km,
  ajuste.long_ars_tn,
  ajuste.fx_override,
  ajuste.short_ars_tn
from public.campaign_freight_settings ajuste
join public.crop_plans plan
  on plan.campaign_id = ajuste.campaign_id
 and plan.deleted_at is null
join public.campaign_fields lote
  on lote.id = plan.campaign_field_id
 and lote.deleted_at is null
join public.crops cultivo
  on cultivo.id = plan.crop_id
where ajuste.campaign_field_id is null
  and ajuste.deleted_at is null
  and (
    (ajuste.crop_key = 'soja' and lower(cultivo.name) like '%soja%')
    or (ajuste.crop_key = 'trigo' and lower(cultivo.name) like '%trigo%')
    or (
      ajuste.crop_key = 'maiz'
      and (
        lower(cultivo.name) like '%maiz%'
        or lower(cultivo.name) like '%maíz%'
      )
    )
  )
  and not exists (
    select 1
    from public.campaign_freight_settings propio
    where propio.campaign_id = ajuste.campaign_id
      and propio.campaign_field_id = lote.id
      and propio.deleted_at is null
  );

drop index if exists public.campaign_freight_settings_crop_uq;

create unique index campaign_freight_settings_crop_uq
  on public.campaign_freight_settings (campaign_id, crop_key)
  where deleted_at is null and campaign_field_id is null;

create unique index campaign_freight_settings_lote_uq
  on public.campaign_freight_settings (campaign_id, campaign_field_id)
  where deleted_at is null and campaign_field_id is not null;
