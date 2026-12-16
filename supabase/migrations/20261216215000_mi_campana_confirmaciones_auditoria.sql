-- Confirmaciones de campaña cerrada: historial de auditoría.
-- Decisión de Diego, 16/12/2026.
--
-- El productor puede leer e insertar la suya. No puede modificarla ni borrarla.
-- consumed_at lo escribe solo mi_campana.marcar_confirmacion_usada,
-- que corre como dueña de la función y no le presta el permiso de update.

drop policy if exists confirmations_update on public.closed_campaign_confirmations;
drop policy if exists confirmations_delete on public.closed_campaign_confirmations;

revoke update, delete on table public.closed_campaign_confirmations from authenticated;

create or replace function mi_campana.marcar_confirmacion_usada(p_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  dueno uuid;
  misma_tx boolean;
begin
  select user_id, created_xid = pg_current_xact_id()
    into dueno, misma_tx
  from public.closed_campaign_confirmations
  where id = p_id;

  if dueno is null or not coalesce(misma_tx, false) then
    raise exception 'MC_CERRADA: la confirmación no pertenece a esta transacción.'
      using errcode = 'check_violation';
  end if;

  if auth.uid() is distinct from dueno then
    raise exception 'MC_CONFIRMACION: la sesión no es la del productor que confirmó.'
      using errcode = 'check_violation';
  end if;

  update public.closed_campaign_confirmations
     set consumed_at = pg_catalog.now()
   where id = p_id
     and consumed_at is null;
end;
$$;

comment on function mi_campana.marcar_confirmacion_usada(uuid) is
  'Marca consumed_at. SECURITY DEFINER, search_path fijo. Solo si la fila es de esta transacción y auth.uid() es el dueño. No abre update al rol authenticated.';

revoke all on function mi_campana.marcar_confirmacion_usada(uuid) from public;
grant execute on function mi_campana.marcar_confirmacion_usada(uuid) to authenticated;

create or replace function mi_campana.exigir_confirmacion(
  p_campaign_id uuid,
  p_action public.closed_campaign_action,
  p_cerrada boolean
)
returns void
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  conf_id uuid;
  dueno uuid;
begin
  select user_id into dueno
  from public.campaigns
  where id = p_campaign_id;

  select id
    into conf_id
  from public.closed_campaign_confirmations
  where campaign_id = p_campaign_id
    and user_id = dueno
    and action = p_action
    and created_xid = pg_current_xact_id()
  limit 1;

  if conf_id is null then
    if p_cerrada then
      raise exception 'MC_CERRADA: la campaña está cerrada y hace falta una confirmación explícita para esta acción.'
        using errcode = 'check_violation';
    end if;
    raise exception 'MC_ELIMINADA: la campaña está eliminada y hace falta una confirmación explícita para esta acción.'
      using errcode = 'check_violation';
  end if;

  perform mi_campana.marcar_confirmacion_usada(conf_id);
end;
$$;

create or replace function mi_campana.rechazar_borrado_confirmacion()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception 'MC_INMUTABLE: la confirmación es historial y no se borra.'
    using errcode = 'check_violation';
end;
$$;

create trigger confirmations_no_delete
  before delete on public.closed_campaign_confirmations
  for each row execute function mi_campana.rechazar_borrado_confirmacion();

comment on table public.closed_campaign_confirmations is
  'Historial de auditoría. El dueño la lee y la inserta. No la modifica ni la borra. consumed_at lo escribe la función interna. No hay clave foránea hacia campaigns: borrar la campaña no borra estas filas.';

revoke all on function mi_campana.rechazar_borrado_confirmacion() from public;
grant execute on function mi_campana.rechazar_borrado_confirmacion() to authenticated;
