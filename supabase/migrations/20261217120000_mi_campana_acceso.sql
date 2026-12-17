-- Acceso de Mi Campaña.
-- El productor entra con correo y clave. No hay registro abierto.
-- Las solicitudes las ve Diego desde el dashboard (service role / superusuario).
-- La app solo puede insertarlas. El plan del perfil lo cambia el dashboard.

alter table public.profiles
  add column plan text not null default 'demo';

alter table public.profiles
  add constraint profiles_plan_ck check (plan in ('demo', 'pago'));

comment on column public.profiles.plan is
  'demo o pago. El productor no lo cambia: lo edita Diego desde el dashboard.';

create or replace function mi_campana.proteger_plan()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is not null and new.plan is distinct from old.plan then
    raise exception 'MC_PLAN: el plan solo lo cambia el administrador.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

comment on function mi_campana.proteger_plan() is
  'Si hay un JWT de productor, el plan queda como estaba.';

create trigger profiles_proteger_plan
  before update on public.profiles
  for each row execute function mi_campana.proteger_plan();

create policy profiles_insert_plan on public.profiles
  as restrictive
  for insert to authenticated
  with check (plan = 'demo');

revoke update (plan) on table public.profiles from authenticated, anon;

create table public.solicitudes_acceso (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  nombre text,
  telefono text,
  mensaje text,
  estado text not null default 'pendiente',
  created_at timestamptz not null default pg_catalog.now(),
  constraint solicitudes_email_ck check (
    email = lower(btrim(email))
    and char_length(email) between 6 and 160
    and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  ),
  constraint solicitudes_nombre_ck check (
    nombre is null or char_length(nombre) between 1 and 120
  ),
  constraint solicitudes_telefono_ck check (
    telefono is null or char_length(telefono) between 1 and 40
  ),
  constraint solicitudes_mensaje_ck check (
    mensaje is null or char_length(mensaje) between 1 and 1000
  ),
  constraint solicitudes_estado_ck check (estado in ('pendiente', 'atendida'))
);

comment on table public.solicitudes_acceso is
  'Pedido de quien no tiene cuenta. La app solo inserta. Diego las lee en el Table Editor.';

create index solicitudes_acceso_created_at_idx
  on public.solicitudes_acceso (created_at desc);

create or replace function mi_campana.normalizar_solicitud()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  new.email := lower(btrim(new.email));
  new.nombre := nullif(btrim(new.nombre), '');
  new.telefono := nullif(btrim(new.telefono), '');
  new.mensaje := nullif(btrim(new.mensaje), '');
  if new.estado is null then
    new.estado := 'pendiente';
  end if;
  return new;
end;
$$;

create trigger solicitudes_normalizar
  before insert on public.solicitudes_acceso
  for each row execute function mi_campana.normalizar_solicitud();

alter table public.solicitudes_acceso enable row level security;

create policy solicitudes_insert on public.solicitudes_acceso
  for insert to anon, authenticated
  with check (
    estado = 'pendiente'
    and char_length(email) between 6 and 160
    and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
    and (nombre is null or char_length(nombre) <= 120)
    and (telefono is null or char_length(telefono) <= 40)
    and (mensaje is null or char_length(mensaje) <= 1000)
  );

revoke all on table public.solicitudes_acceso from public, anon, authenticated;
grant insert on table public.solicitudes_acceso to anon, authenticated;

revoke all on function mi_campana.proteger_plan() from public;
revoke all on function mi_campana.normalizar_solicitud() from public;
grant execute on function mi_campana.proteger_plan() to authenticated;
grant execute on function mi_campana.normalizar_solicitud() to anon, authenticated;
