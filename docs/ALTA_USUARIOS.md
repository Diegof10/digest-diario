# Alta de usuarios de Mi Campaña

Resumen Agrario sigue público. Mi Campaña no registra gente sola ni manda correos. Diego crea cada cuenta y le pasa la clave.

El primer ingreso crea la fila de `profiles` con el id del usuario de Auth y `plan = demo`. Si la fila ya existe (por ejemplo, creada desde el dashboard con ese mismo id), no se pisa el plan.

## 1. Cerrar el registro abierto

En el proyecto `mi-campana` (Supabase):

1. Authentication > Sign In / Providers.
2. Desactivar **Allow new users to sign up**.
3. Dejar **Email** habilitado, con contraseña. No hace falta el enlace mágico.

## 2. Ver pedidos de acceso

Table Editor > `solicitudes_acceso`.

La app solo puede insertar. Desde ahí se lee el correo, el nombre, el teléfono, el mensaje y el estado (`pendiente` o `atendida`).

## 3. Crear la cuenta

1. Authentication > Users > Add user > Create new user.
2. Completar email y clave.
3. Marcar **Auto Confirm User**.
4. Pasarle esa clave a la persona. Entra en `/mi-campana/ingresar`.

## 4. Pasar el plan a pago

Después del primer ingreso, en Table Editor > `profiles`, buscar la fila cuyo `id` es el del usuario de Authentication y poner `plan` en `pago`.

También se puede crear esa fila a mano, antes del primer ingreso, con el mismo `id` y `plan = pago`. El ingreso no la vuelve a `demo`.

El productor no puede cambiar `plan` desde la app.
