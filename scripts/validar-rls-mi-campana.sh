#!/usr/bin/env bash
# Prueba RLS de Mi Campaña en una base local descartable.
# Simula los roles anon y authenticated y auth.uid() de Supabase.
# No se conecta a una base remota. Borra la base al salir.
set -euo pipefail

raiz="$(cd "$(dirname "$0")/.." && pwd)"
base="mi_campana_rls_test"
psql=(sudo -u postgres psql -v ON_ERROR_STOP=1)

limpiar() {
  "${psql[@]}" -d postgres -c "drop database if exists ${base};" >/dev/null
}
trap limpiar EXIT

"${psql[@]}" -d postgres -c "drop database if exists ${base};"
"${psql[@]}" -d postgres -c "create database ${base} encoding 'UTF8' template template0;"
"${psql[@]}" -d "${base}" <<'SQL'
create schema if not exists auth;
create table auth.users (id uuid primary key);

create or replace function auth.uid()
returns uuid
language sql
stable
set search_path = pg_catalog
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

do $roles$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
end
$roles$;

grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant anon, authenticated to postgres;
SQL

for migracion in "${raiz}"/supabase/migrations/*.sql; do
  "${psql[@]}" -d "${base}" -f "${migracion}"
done
"${psql[@]}" -d "${base}" -f "${raiz}/supabase/tests/rls_dos_usuarios.sql"
"${psql[@]}" -d "${base}" -f "${raiz}/supabase/tests/acceso_solicitud.sql"
"${psql[@]}" -d "${base}" -f "${raiz}/supabase/tests/funcional_campana.sql"
echo "validacion_rls_ok"
