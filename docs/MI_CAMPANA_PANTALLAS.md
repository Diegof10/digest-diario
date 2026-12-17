# Pantallas de Mi Campaña

Rutas protegidas con la sesión de Supabase (link mágico, cookies). El primer ingreso crea `profiles` con el id de `auth.getUser()`, no con un id del formulario.

- `/mi-campana` bienvenida o acceso a la lista.
- `/mi-campana/nueva` crea la campaña y abre `/mi-campana/[id]`.
- `/mi-campana/campanas` lista las campañas del productor.
- `/mi-campana/[id]/establecimientos` da de alta el padrón y la copia de la campaña.

La tenencia del esquema es propio (`own`) o alquilado (`rented`). No hay valor «otro». El alquiler en qq/ha guarda grano, cantidad, referencia, fecha, moneda y precio, y deja el importe en dinero vacío.

Para probar el enlace mágico, Supabase Auth tiene que permitir la redirección a `{origen}/auth/callback` (local, Preview y `https://resumen-agrario.vercel.app`). Esa lista no se modificó desde este cambio.

Las pruebas automáticas de validación están en `src/lib/mi-campana/validar.test.ts` y no llaman a la red.
