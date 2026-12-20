-- Reabrir o confirmar un cambio de una campaña cerrada en la misma transacción.
-- La confirmación sola, ya commiteada, no autoriza un pedido posterior.

create or replace function public.reabrir_campana(p_campaign_id uuid, p_note text)
returns void
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  dueno uuid;
begin
  if auth.uid() is null then
    raise exception 'MC_SESION: hace falta una sesión para reabrir la campaña.'
      using errcode = 'insufficient_privilege';
  end if;
  if p_note is null or char_length(btrim(p_note)) = 0 then
    raise exception 'MC_NOTA: para reabrir la campaña hace falta una nota.'
      using errcode = 'check_violation';
  end if;
  select user_id into dueno
  from public.campaigns
  where id = p_campaign_id
    and deleted_at is null;
  if dueno is null or dueno <> auth.uid() then
    raise exception 'MC_CAMPANIA: la campaña no existe.'
      using errcode = 'foreign_key_violation';
  end if;
  insert into public.closed_campaign_confirmations (campaign_id, user_id, action, note)
  values (p_campaign_id, auth.uid(), 'modify', btrim(p_note));
  update public.campaigns
     set status = 'active'
   where id = p_campaign_id
     and user_id = auth.uid();
end;
$$;

revoke all on function public.reabrir_campana(uuid, text) from public;
grant execute on function public.reabrir_campana(uuid, text) to authenticated;

comment on function public.reabrir_campana(uuid, text) is
  'Reabre una campaña cerrada del productor. Inserta la confirmación y cambia el estado en la misma transacción.';
