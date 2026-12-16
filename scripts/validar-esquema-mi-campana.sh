#!/usr/bin/env bash
# Aplica el esquema de Mi Campaña en una base local descartable y corre las pruebas.
# No se conecta a Supabase ni a producción.
set -euo pipefail

raiz="$(cd "$(dirname "$0")/.." && pwd)"
base="mi_campana_esquema_test"
psql=(sudo -u postgres psql -v ON_ERROR_STOP=1)

"${psql[@]}" -d postgres -c "drop database if exists ${base};"
"${psql[@]}" -d postgres -c "create database ${base} encoding 'UTF8' template template0;"
"${psql[@]}" -d "${base}" -c "create schema if not exists auth; create table auth.users (id uuid primary key);"
"${psql[@]}" -d "${base}" -f "${raiz}/supabase/migrations/20261216201123_mi_campana_esquema_inicial.sql"
"${psql[@]}" -d "${base}" -f "${raiz}/supabase/tests/esquema_restricciones.sql"
"${psql[@]}" -d postgres -c "drop database if exists ${base};"
echo "validacion_ok"
