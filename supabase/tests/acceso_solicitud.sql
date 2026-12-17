-- Solicitudes y plan. Corre después de las migraciones, con auth.uid() simulado.

insert into public.solicitudes_acceso (email, nombre, telefono, mensaje)
values ('  Ana@Campo.com ', '  Ana  ', '', 'Hola');

do $$
declare fila record;
begin
  select email, nombre, telefono, estado into fila
  from public.solicitudes_acceso
  where email = 'ana@campo.com';
  if fila.email is distinct from 'ana@campo.com'
     or fila.nombre is distinct from 'Ana'
     or fila.telefono is not null
     or fila.estado is distinct from 'pendiente' then
    raise exception 'normalizar_solicitud';
  end if;

  begin
    insert into public.solicitudes_acceso (email) values ('no-es-mail');
    raise exception 'email_invalido_paso';
  exception
    when check_violation then null;
  end;
end $$;

begin;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
insert into public.solicitudes_acceso (email) values ('anon@campo.com');
do $$
begin
  begin
    insert into public.solicitudes_acceso (email, estado) values ('otro@campo.com', 'atendida');
    raise exception 'anon_marco_atendida';
  exception
    when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.solicitudes_acceso;
    raise exception 'anon_pudo_leer';
  exception
    when insufficient_privilege then null;
  end;
end $$;
commit;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', true);
do $$
begin
  begin
    update public.profiles
       set plan = 'pago'
     where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
    raise exception 'el_productor_cambio_el_plan';
  exception
    when insufficient_privilege then null;
  end;
end $$;
commit;

update public.profiles
   set plan = 'pago'
 where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';

do $$
begin
  if (select plan from public.profiles where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1')
     is distinct from 'pago' then
    raise exception 'dashboard_no_cambio_plan';
  end if;
end $$;
