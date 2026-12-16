# Entorno de desarrollo — Mi Campaña (TAREA 002)

**Proyecto:** Resumen Agrario, repositorio `Diegof10/digest-diario`.
**Fecha:** 16/12/2026 (hora de Córdoba, UTC−3).
**Alcance:** preparar la rama, el respaldo, la línea de base de compilación y las variables de ejemplo. No se modificaron páginas, componentes, APIs ni crons. No se instaló shadcn/ui, Recharts ni Supabase. No se creó el proyecto de Supabase. No se cambió la configuración de Vercel y no se publicó a producción.

## 1. Rama y respaldo

`main` se actualizó con `git fetch origin main` antes de ramificar. El remoto y el árbol local coincidían.

| Nombre | Commit | Qué es |
|---|---|---|
| `main` | `7314ebd674f4594ebe88e50152047d0380dbd9cc` | Base. Mensaje: «Resumen agrario 16/12/2026: Resumen matutino con datos propios…». Fecha del commit: 2026-12-16 06:48:15 −0300. |
| `respaldo/mi-campana-estado-inicial` | el mismo `7314ebd674f4594ebe88e50152047d0380dbd9cc` | Respaldo del estado inicial. No tiene commits propios. |
| `feature/mi-campana` | parte del mismo `7314ebd` | Rama de trabajo de esta tarea. El pull request apunta a `main`. |

No se borró ni se reescribió ninguna rama existente. El respaldo se publicó en el remoto para que no quede solo en esta máquina. No es la rama de producción.

## 2. Línea de base, antes de cambiar archivos

Corrida sobre `main` limpio, commit `7314ebd`, el 16/12/2026, terminada antes de las 16:41 (Córdoba). Máquina: Linux, Node.js `v22.24.0`, npm `10.9.9`. Directorio: el clon de `digest-diario`.

| Comando | Código de salida | Resultado |
|---|---|---|
| `npm ci` | 0 | Instaló 399 paquetes y auditó 400, en unos 55 segundos. Aviso: `eslint@9.39.5` está marcado como versión sin soporte. Informe de `npm audit`: 18 vulnerabilidades (8 moderadas, 8 altas, 2 críticas). No se ejecutó `npm audit fix`. |
| `npm run build` | 0 | Next.js 16.3.4 (Turbopack). Compiló, pasó TypeScript y generó las páginas. Rutas: `/`, `/curva` y las APIs ya existentes (`catac`, `cron/*`, `curva`, `digest`, `fiscal`, `granos`, `health`, `insumos`, `mercado`, `resumen-matutino`). No aparece `/mi-campana`. |
| `npm run lint` | 0 | ESLint terminó con 0 errores y 2 advertencias que ya estaban. |
| `npm test` | 0 | `node:test` vía `tsx`: 17 suites, 44 pruebas, 44 pasaron, 0 fallaron. Duración de esa corrida: 924 ms. |

Advertencias de lint, sin tocar:

- `scripts/fetch-noticias-x.mjs:309:48` — `_score` está definido y no se usa.
- `src/lib/matba.ts:27:7` — `MESES` se asigna y solo se usa como tipo.

No se corrigieron. El comando sale con código 0 y cambiar esos archivos queda fuera de esta tarea.

## 3. Verificación después de los cambios de esta tarea

Segunda corrida, 16:41 (Córdoba), con `.env.example` y `docs/AUDITORIA_PROYECTO.md` ya editados y sin cambios de código de la aplicación.

| Comando | Código de salida | Resultado |
|---|---|---|
| `npm run build` | 0 | Misma lista de rutas. Compilación correcta. |
| `npm run lint` | 0 | Las mismas 2 advertencias, 0 errores. |
| `npm test` | 0 | 17 suites, 44 pruebas, 44 pasaron, 0 fallaron. Duración: 733 ms. |

La corrida de cierre, con este archivo ya escrito, está en la sección 9.

## 4. Entorno local

Next.js 16 se usó con Node.js 22.24.0. La documentación de Next.js 16 pide Node.js 20.9 o superior.

```bash
git fetch origin
git checkout feature/mi-campana
npm ci
cp .env.example .env.local
npm run dev
```

`npm run dev` sirve la aplicación en `http://localhost:3000`. La home es `http://localhost:3000/` y la curva es `http://localhost:3000/curva`. Para repetir la línea de base:

```bash
npm run build
npm run lint
npm test
```

`.env.local` es el lugar de las claves de esta máquina. No se sube a GitHub. En esta preparación se copió `.env.example` a `.env.local`: el `CRON_SECRET` local queda en el marcador `cambia-esto` del ejemplo, y las variables nuevas quedan vacías. Ese marcador no es la clave de producción.

Comprobación local del 16/12/2026, 16:43 (Córdoba): `npm run dev` cargó `.env.local` y respondió HTTP 200 en `http://127.0.0.1:3000/` y en `/curva`. `/mi-campana` respondió HTTP 404, igual que en producción.

Hoy el código de Resumen Agrario no lee las variables de Supabase ni `GROK_API_KEY`. Con ellas vacías, `/` y `/curva` siguen levantando. Esas claves se completan cuando exista el proyecto de Supabase y cuando una tarea posterior las use. No hace falta un valor real para compilar esta tarea.

Los crons de Vercel no se disparan en local. El README documenta una llamada manual a `/api/cron/digest` con `Authorization: Bearer` y el `CRON_SECRET` del entorno.

## 5. Vercel (solo lectura)

No se modificó `vercel.json`, no se creó ni se editó un proyecto, no se tocaron variables en el panel y no se lanzó un deploy. La CLI de Vercel no está instalada en esta máquina y el repositorio no trae `.vercel/` (`.gitignore` ignora esa carpeta).

Lo que sí se pudo comprobar, sin escribir:

- GitHub registra un deployment de **Production** del commit `7314ebd674f4594ebe88e50152047d0380dbd9cc`, creado el 16/12/2026 a las 09:48:35 UTC (06:48 en Córdoba) por `vercel[bot]`. El estado combinado del commit es `success`, contexto `Vercel`, descripción «Deployment has completed». El enlace del estado apunta al equipo `ferraridhf-2693` y al proyecto `resumen-agrario`.
- `https://resumen-agrario.vercel.app/` respondió HTTP 200 el 16/12/2026 a las 16:40 (Córdoba), con `server: Vercel`.
- `https://alerta-sisa.vercel.app/` respondió HTTP 200 en el mismo momento. El README trata ese dominio como el mismo deploy.
- `https://resumen-agrario.vercel.app/api/health` respondió HTTP 200. El JSON público trae `app: "resumen-agrario"`, `ok: true`, `vercel: true`, `cronSecretPresent: true`, Blob `configured: true` y `storeIdPresent: true`, `rwTokenPresent: false`, y la lista de 9 crons de `vercel.json`. No se copian otros campos ni valores de secretos.
- `https://resumen-agrario.vercel.app/mi-campana` respondió HTTP 404. La ruta todavía no existe.
- La API de Vercel usada desde esta sesión respondió **403** al listar proyectos del equipo `ferraridhf-2693` (`team_Ts9P3B8EQZsCeIsrOQTwkdCb`): la conexión no tiene autorización de ese equipo. No se reintentó con otro equipo y no se cambió ninguna configuración para sortearlo.

El Preview de `feature/mi-campana` se anota en la sección 9, después de publicar la rama. Abrir el pull request puede hacer que Vercel genere un Preview por su integración con GitHub. Eso no es un deploy a producción. Los crons, según el README, solo corren en el deployment de producción.

## 6. Supabase

No hay proyecto de Supabase para Resumen Agrario. Diego lo confirmó el 16/12/2026: hay que crearlo. **No se creó en esta tarea.**

| Revisión | Hallazgo |
|---|---|
| Repositorio | No hay carpeta `supabase/`, ni migraciones, ni dependencia `@supabase/*` en `package.json`. |
| Variables previas | `.env.example` no tenía variables de Supabase. Esta tarea solo agrega los nombres, vacíos. |
| Cuenta consultada | La API de Supabase listó una organización, «Diegof10's Org» (id `vqrmzjdrczihkitihyja`), y **cero proyectos**. |

Qué falta, para una tarea posterior y con aprobación:

1. Crear el proyecto de Supabase (organización, región y plan los define Diego al crearlo).
2. Activar Auth y definir el esquema con migraciones versionadas en el repositorio.
3. Activar Row Level Security en las tablas privadas.
4. Cargar, fuera de git, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY`. La service role queda solo en el servidor. No va en el navegador, no va en un componente cliente y no va en este archivo.
5. Recién entonces conectar la aplicación. Esta tarea no instala el cliente.

## 7. Variables de entorno

`.env.example` conserva las dos entradas que ya tenía y suma cuatro nombres vacíos. No hay valores reales.

| Nombre | Dónde vive | Exposición |
|---|---|---|
| `CRON_SECRET` | Ya estaba. Ejemplo: `cambia-esto`. | Solo servidor. Protege los crons. |
| `DIGEST_DEFAULT_KM` | Ya estaba, comentada (`180`). | Opcional, para el flete del cron. |
| `NEXT_PUBLIC_SUPABASE_URL` | Nueva, vacía. | Pública: Next la incluye en el navegador. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Nueva, vacía. | Pública: es la clave anónima, no la service role. |
| `SUPABASE_SERVICE_ROLE_KEY` | Nueva, vacía. | Solo servidor. No ponerla en una variable `NEXT_PUBLIC_` ni en código cliente. |
| `GROK_API_KEY` | Nueva, vacía. | Solo servidor. Tener el nombre no afirma que la API de Grok sea compatible con otro proveedor. Hay que verificar la documentación vigente antes de usarla. |

Otras variables que el código ya lee y que no se documentan con valores: `BLOB_READ_WRITE_TOKEN`, `BLOB_STORE_ID`, `VERCEL`, `VERCEL_OIDC_TOKEN` y `X_BEARER_TOKEN` (esta última solo en `scripts/fetch-noticias-x.mjs`). Siguen fuera de `.env.example`, como estaban.

### `.gitignore`

`.env.local` ya estaba ignorado. La regla es la línea `.env*.local` de `.gitignore`. Comprobación:

```text
git check-ignore -v .env.local
.gitignore:31:.env*.local    .env.local
```

No hizo falta agregar otra línea. También siguen ignorados `.env` y la carpeta `.vercel`.

## 8. Qué no se hizo

- No se editaron `src/app/page.tsx`, `src/app/curva/page.tsx`, `SiteHeader.tsx`, las APIs ni los crons.
- No se instaló shadcn/ui, Recharts ni `@supabase/*`. `package.json` y `package-lock.json` no cambian.
- No se creó el proyecto de Supabase ni se aplicó SQL.
- No se mergeó el pull request y no se desplegó a producción.
- No se corrigieron las 2 advertencias de lint ni las 18 vulnerabilidades informadas por `npm audit`.

Las decisiones de producto aprobadas el 16/12/2026 (tema, tipo de cambio A3500, costos, alquiler y el permiso para tocar `SiteHeader.tsx` más adelante) están al final de `docs/AUDITORIA_PROYECTO.md`.

## 9. Cierre

Con este archivo ya guardado se volvió a ejecutar `npm run build`, `npm run lint` y `npm test` sobre `feature/mi-campana`. La corrida de cierre fue el 16/12/2026, de 16:42:51 a 16:43:01 (Córdoba). El build informó `Environments: .env.local` y terminó igual.

| Comando | Código de salida | Resultado |
|---|---|---|
| `npm run build` | 0 | Compilación correcta. La lista de rutas sigue siendo la de la sección 2, sin `/mi-campana`. |
| `npm run lint` | 0 | 0 errores y las 2 advertencias previas de la sección 2. |
| `npm test` | 0 | 17 suites, 44 pruebas, 44 pasaron, 0 fallaron. |

Esa corrida es la de cierre de la TAREA 002. No cambió código de la aplicación entre la sección 3 y esta.

El Preview apareció al publicar la rama. Es un deployment de **Preview**, no de producción, del commit `0fbe89be37af5fd879bd5aca33fda8a041de7c6d`.

| Dato | Valor |
|---|---|
| Estado en GitHub | `success`. Contexto `Vercel`. Descripción: «Deployment has completed». 16/12/2026, 16:45 (Córdoba). |
| Proyecto | `resumen-agrario`, equipo `ferraridhf-2693`. |
| URL | https://resumen-agrario-git-feature-mi-campana-ferraridhf-2693.vercel.app |
| Lectura desde esta máquina | `/`, `/curva` y `/mi-campana` respondieron HTTP 302 hacia el inicio de sesión de Vercel. El deployment está protegido. No se desactivó esa protección. |
| Producción | Sigue el deployment de `7314ebd` de la sección 5. Esta tarea no lo reemplazó. |
