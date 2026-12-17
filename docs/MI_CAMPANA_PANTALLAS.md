# Pantallas de Mi Campaña

Rutas protegidas con la sesión de Supabase (correo y clave, cookies). El primer ingreso crea `profiles` con el id de `auth.getUser()`, no con un id del formulario. El alta de usuarios está en `docs/ALTA_USUARIOS.md`.

- `/mi-campana` bienvenida o acceso a la lista.
- `/mi-campana/nueva` crea la campaña y abre `/mi-campana/[id]`.
- `/mi-campana/campanas` lista las campañas del productor.
- `/mi-campana/[id]/establecimientos` da de alta el padrón y la copia de la campaña.

La tenencia del esquema es propio (`own`) o alquilado (`rented`). No hay valor «otro». El alquiler en qq/ha guarda grano, cantidad, referencia, fecha, moneda y precio, y deja el importe en dinero vacío.

Las pruebas automáticas están en `src/lib/mi-campana/validar.test.ts` y `src/lib/mi-campana/acceso.test.ts`. No llaman a la red.
