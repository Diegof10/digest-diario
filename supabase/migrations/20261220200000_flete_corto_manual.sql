-- Costo manual del flete corto. Si queda vacío, se usa la tarifa del tramo según los kilómetros.

alter table public.campaign_freight_settings
  add column if not exists short_ars_tn numeric(20, 6);

alter table public.campaign_freight_settings
  drop constraint if exists campaign_freight_settings_short_rate_ck;

alter table public.campaign_freight_settings
  add constraint campaign_freight_settings_short_rate_ck
  check (short_ars_tn is null or short_ars_tn >= 0);

comment on column public.campaign_freight_settings.short_ars_tn is
  'Costo manual del flete corto en ARS/tn. Nulo usa la tarifa del tramo de kilómetros.';
