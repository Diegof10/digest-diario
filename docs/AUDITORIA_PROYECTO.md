# Auditoría del proyecto

## Estado al 21/12/2026

Este bloque actualiza el diagnóstico del 16/12/2026, que sigue abajo como registro histórico. Lo de abajo describe el repositorio de ese día. Ya no describe el estado actual.

Hoy el repositorio tiene Resumen Agrario y Mi Campaña.

- Next.js 16.3.4, App Router, React 19.2.8.
- Resumen Agrario sigue público: `/`, `/curva` y las APIs de `src/app/api`.
- Mi Campaña vive en `/mi-campana`. Sin sesión, el panel redirige a `/mi-campana/ingresar`.
- Hay cliente de Supabase (`@supabase/ssr`, `@supabase/supabase-js`), `src/proxy.ts` y migraciones en `supabase/migrations/`, hasta `20261220200000_flete_corto_manual.sql`.
- El motor económico está en `src/lib/economics` y `src/lib/mi-campana`.
- El diseño de Mi Campaña arranca oscuro y tiene botón de modo claro.
- No hay módulo MCP ni endpoints REST propios de Mi Campaña. Eso queda para la etapa siguiente.
- shadcn/ui y Recharts no están instalados. La interfaz usa componentes propios.

El detalle actual está en `docs/ARQUITECTURA.md`, `docs/MODELO_DATOS.md`, `docs/API.md` y `docs/TESTING.md`.

---

# TAREA 001: Auditoría inicial de Resumen Agrario para integrar Mi Campaña

**Proyecto:** Resumen Agrario, repositorio `Diegof10/digest-diario` (GitHub, público), rama `main`, commit `7314ebd` del 16/12/2026 06:48 (hora de Córdoba).
**Fecha del informe:** 16/12/2026 (hora de Córdoba).
**Estado:** diagnóstico para aprobación. No se modificó ningún archivo del repositorio, no se crearon ramas ni PRs y no se desplegó nada.
**Entregable equivalente al pedido en el Documento 2:** `docs/AUDITORIA_PROYECTO.md`. Se entrega fuera del repositorio, en `/workspace/mi-campana/`, porque la TAREA 001 prohíbe modificar archivos.

---

## 0. Alcance y método

- Se leyeron completos el Documento 1 (Maestro de Producto, Arquitectura, Agentes IA y MCP) y el Documento 2 (Manual de Implementación Técnica).
- El repositorio se revisó solo con lecturas remotas de la API de GitHub (`gh api`): árbol completo de `main` y contenido de los archivos. **No se clonó el repositorio.** Los archivos se bajaron a una carpeta temporal del box (`/tmp/mic/snap`) solo para leerlos. No se lanzó ningún agente en la nube.
- Se consultó en vivo, con pedidos GET públicos, `https://resumen-agrario.vercel.app/`, `/curva`, `/mi-campana` y `/api/health`.
- **No se ejecutaron** `npm install`, `npm run build`, `npm run lint` ni `npm test`, porque implican instalar o generar archivos. El estado de compilación y de las pruebas queda **a confirmar** en la TAREA 002.
- Solo se mencionan **nombres** de variables de entorno, nunca valores.
- Los documentos no nombran un repositorio. Nombran la aplicación `https://resumen-agrario.vercel.app/`. Se confirmó que corresponde a `Diegof10/digest-diario`: `/api/health` devuelve `"app": "resumen-agrario"`, y `gh repo view Diegof10/alerta-sisa` resuelve al mismo repositorio `digest-diario` (el README, línea 5, dice que `Diegof10/alerta-sisa` es "el mismo remote"). `https://alerta-sisa.vercel.app/` devuelve el mismo contenido que `https://resumen-agrario.vercel.app/`.

---

## 1. Arquitectura actual

### 1.1. Tipo de aplicación
Aplicación **Next.js con App Router** (`src/app/`), renderizada en el servidor. Es un **tablero público de información de mercado**, sin usuarios ni datos privados. La persistencia es **Vercel Blob** (archivos JSON), no una base de datos relacional. Los datos se actualizan con **Vercel Cron** y con **commits diarios automáticos a `main`** (por ejemplo "Resumen agrario 16/12/2026: Resumen matutino con datos propios..."; 51 de los últimos 100 commits de `main` tienen ese formato).

### 1.2. Estructura de carpetas (árbol real de `main`)
```
digest-diario/
├── .env.example              # solo CRON_SECRET y DIGEST_DEFAULT_KM (comentado)
├── .gitignore
├── README.md
├── eslint.config.mjs
├── next.config.ts            # sin opciones
├── package.json / package-lock.json
├── postcss.config.mjs        # @tailwindcss/postcss
├── tsconfig.json             # strict, alias @/* -> src/*
├── vercel.json               # 9 crons
├── public/                   # SVG por defecto de Next
├── scripts/                  # noticias X/RSS, sync resumen matutino, pruebas manuales
├── src/
│   ├── app/
│   │   ├── layout.tsx        # <html lang="es-AR">
│   │   ├── page.tsx          # home "/" (Resumen)
│   │   ├── curva/page.tsx    # "/curva"
│   │   ├── globals.css       # variables de color y temas A/B
│   │   └── api/
│   │       ├── catac/ curva/ digest/ fiscal/ granos/ health/ insumos/ mercado/ resumen-matutino/
│   │       └── cron/ clima/ curva/ digest/ fiscal/ noticias/
│   ├── components/
│   │   ├── SiteHeader.tsx  SiteFooter.tsx  CurvaPase.tsx  MarketBoard.tsx
│   │   ├── CostsBlock.tsx  FiscalBlock.tsx  MorningBrief.tsx  ClimaVivo.tsx
│   │   ├── HaciendaBlock.tsx  CropIcons.tsx
│   │   └── ui/  GrainIcon.tsx  LecturaCards.tsx  NoticiasUi.tsx  Ticker.tsx  TradingBoard.tsx  WeatherIcon.tsx
│   ├── data/                 # snapshots JSON/TXT empaquetados (CATAC, fiscal, noticias, resumen matutino)
│   └── lib/                  # lógica de datos, fuentes, cálculos y 4 archivos de pruebas
```
No existen las carpetas `docs/`, `supabase/`, `mcp-server/`, `src/lib/economics/` ni `components.json`. Tampoco hay `middleware.ts`/`proxy.ts` ni workflows de GitHub Actions (0 workflows).

### 1.3. Rutas y funcionalidades existentes
| Ruta | Archivo | Qué hace |
|---|---|---|
| `/` | `src/app/page.tsx` | Resumen agropecuario: clima, tablero de mercado, costos (CATAC e insumos), fiscal, resumen matutino. Acepta `?km=` y `?tema=`. |
| `/curva` | `src/app/curva/page.tsx` | Curva de precios y pase para maíz, soja y trigo. Dinámica (`force-dynamic`, líneas 15 a 17). |
| `/mi-campana` | no existe | Devuelve **404** en producción (verificado). |
| `GET /api/digest` | `src/app/api/digest/route.ts` | Último resumen guardado en Blob, o lo rearma con `?fresh=1`. |
| `GET /api/curva` | `src/app/api/curva/route.ts` | Mismo armado que `/curva`. |
| `GET /api/granos` | `src/app/api/granos/route.ts` | Feed de granos. Lo consume también `dhf-margenes` (README, línea 36). Envía `Access-Control-Allow-Origin: *` (línea 170). |
| `GET /api/mercado`, `/api/insumos`, `/api/fiscal`, `/api/catac`, `/api/resumen-matutino` | `src/app/api/*/route.ts` | Lecturas públicas de cada bloque. |
| `GET /api/health` | `src/app/api/health/route.ts` | Salud, crons, alertas y estado de Blob (solo indica si cada variable está presente, líneas 46 a 47 y 73 a 74). |
| `GET /api/cron/{digest,noticias,clima,fiscal,curva}` | `src/app/api/cron/*/route.ts` | Crons protegidos con `CRON_SECRET`. |

Todas las rutas existentes respondieron 200 en producción, salvo `/mi-campana` (404).

### 1.4. Navegación
`src/components/SiteHeader.tsx` arma dos pestañas: "Resumen" (`/`) y "Curva de precios y pase" (`/curva`) (líneas 72 a 75). El tipo de la vista activa es cerrado: `vista: "resumen" | "curva"` (línea 22) y `tab(id: "resumen" | "curva", ...)` (línea 26). Agregar "Mi Campaña" al menú, como pide la TAREA 006 del Documento 2, **obliga a modificar `SiteHeader.tsx`**, que es un componente compartido por las dos páginas actuales (`src/app/page.tsx` línea 40 y `src/app/curva/page.tsx` línea 33). Las pestañas conservan `?km=` y `?tema=b` en los enlaces (`hrefDe`, líneas 5 a 11).

### 1.5. Diseño visual
- Tailwind CSS v4 sin archivo de configuración propio (configuración por CSS).
- Paleta en `src/app/globals.css`: `--cream #f4f1ea`, `--navy #0b1f3a`, `--forest #1f4a32`, `--soja #1f6b3a`, `--maiz #e67e22`, `--trigo #c9a227` (líneas 3 a 9).
- Temas por `?tema=` (`src/lib/tema.ts`): **por defecto "a", toda la página oscura tipo terminal** (comentario de las líneas 2 a 3: "Diego eligió A (25/9)"); `?tema=b` es la versión clara. El tema se aplica con selectores `[data-tema="a"]` que pisan colores de Tailwind (por ejemplo `[data-tema="a"] .bg-white { background: #111827; }`, `globals.css` líneas 193 a 195).
- Responsive: la curva usa contenedores con `overflow-x-auto` y avisos "Deslizá..." para celular (`CurvaPase.tsx` líneas 364 a 365 y 405 a 407).

### 1.6. Gráficos
**No hay librería de gráficos.** El único gráfico es un SVG dibujado a mano en `src/components/CurvaPase.tsx` (líneas 161 a 182, `<polyline>`).

### 1.7. Configuración de Vercel
`vercel.json` define 9 crons (horarios en UTC):
| Expresión | Ruta | Hora Córdoba (UTC-3) |
|---|---|---|
| `0 10 * * *` | `/api/cron/digest` | 07:00 todos los días |
| `15 14 * * 1-5` | `/api/cron/digest` | 11:15 lunes a viernes |
| `30 21 * * 1-5` | `/api/cron/digest` | 18:30 lunes a viernes |
| `38 9 * * *` | `/api/cron/noticias` | 06:38 todos los días |
| `43 20 * * 1-5` | `/api/cron/noticias` | 17:43 lunes a viernes |
| `50 9 * * *` | `/api/cron/clima` | 06:50 todos los días |
| `0 11 * * 1-5` | `/api/cron/fiscal` | 08:00 lunes a viernes |
| `30 14 * * 1-5` | `/api/cron/curva` | 11:30 lunes a viernes |
| `45 22 * * 1-5` | `/api/cron/curva` | 19:45 lunes a viernes |

`/api/health` en producción devuelve exactamente esa lista, `vercel: true`, `cronSecretPresent: true`, Blob `configured: true` con `storeIdPresent: true` y `rwTokenPresent: false`, y sin alertas. No hay archivo `.vercel/` en el repositorio.

---

## 2. Tecnologías y dependencias

### 2.1. Versiones reales (`package.json` y `package-lock.json`)
| Paquete | Declarado | Instalado según lock |
|---|---|---|
| next | 16.3.4 | 16.3.4 |
| react / react-dom | 19.2.8 | 19.2.8 |
| @vercel/blob | ^2.8.0 | 2.8.0 |
| tailwindcss | ^4 | 4.3.3 |
| @tailwindcss/postcss | ^4 | 4.3.3 |
| typescript | ^5 | 5.9.3 |
| eslint / eslint-config-next | ^9 / 16.3.4 | 9.39.5 / (no verificado) |
| tsx | ^4.23.15 | 4.23.15 |

Lenguaje: **TypeScript** con `"strict": true` (`tsconfig.json` línea 7). Pruebas: `node:test` ejecutado con `tsx` (`package.json` línea 10), en `src/lib/auditoria.test.ts`, `clima-vivo.test.ts`, `curva.test.ts` y `digest.test.ts`.

### 2.2. Lo que no está instalado
No hay dependencias directas de **Supabase** (`@supabase/*`), **shadcn/ui** (ni Radix), **Recharts**, validación de formularios (react-hook-form) ni exportación a PDF/Excel. `zod` aparece en el lock solo como dependencia transitiva de otras librerías, no como dependencia directa.

### 2.3. Variables de entorno (solo nombres)
Usadas en el código: `CRON_SECRET`, `BLOB_READ_WRITE_TOKEN`, `BLOB_STORE_ID`, `VERCEL`, `VERCEL_OIDC_TOKEN`, `X_BEARER_TOKEN` (esta última solo en `scripts/fetch-noticias-x.mjs`, líneas 42 a 43). `.env.example` documenta `CRON_SECRET` y `DIGEST_DEFAULT_KM`. **No hay variables de Supabase.** No se leyó ningún valor.

---

## 3. Estado de las conexiones de datos, base de datos, autenticación y RLS

| Aspecto | Estado encontrado | Evidencia |
|---|---|---|
| Base de datos relacional | **No existe.** | No hay dependencias, migraciones ni clientes de base de datos en el árbol ni en `package.json`. |
| Persistencia actual | Vercel Blob con JSON públicos del tablero (`digest/latest.json`, `curva/latest.json`, series). | `src/lib/digest-blob.ts`, `src/lib/curva-blob.ts` (línea 6), `src/lib/serie-blob.ts`. |
| Supabase | **No conectado.** | Sin `@supabase/*`; `.env.example` sin variables de Supabase. |
| Autenticación de usuarios | **No existe.** No hay login, sesiones ni registro. | Sin librerías de auth ni middleware. |
| RLS | **No aplica hoy**, porque no hay base de datos. Habrá que crearlo desde cero. | |
| Protección existente | Solo los crons, con `Authorization: Bearer CRON_SECRET`. | `src/app/api/cron/*/route.ts` |

La persistencia en Blob es adecuada para snapshots públicos, **no** para datos privados por productor: no tiene usuarios, permisos por fila ni transacciones.

---

## 4. Fuentes de datos de precios (útiles para Mi Campaña y el futuro MCP `get_market_prices`)

| Dato | Fuente | Archivo |
|---|---|---|
| Pizarra Rosario | Cámara Arbitral de Cereales (CAC) | `src/lib/plazas.ts`, `src/lib/curva.ts`; README líneas 107 a 117 |
| Pizarra AFA | AFA | `src/lib/plazas.ts` |
| Dólar mayorista A3500 | BCRA, API de Estadísticas Cambiarias | `src/lib/bcra.ts` líneas 9 a 11 |
| FOB y FAS | MAGyP y Bolsa de Comercio de Rosario | `src/lib/fob-fas.ts`, `src/lib/curva-calc.ts` |
| Futuros | A3 Matba Rofex, ajustes oficiales | `src/lib/matba.ts` líneas 20 a 22 |
| Chicago | USDA (informes PDF) y feed base | `src/lib/curva.ts`, `src/lib/cbot.ts` |
| Feed base | `lark-lake-solar-craft.grok.me/api/granos` | `src/app/api/granos/route.ts` línea 21 |
| Insumos | urea, MAP, DAP, glifosato, gasoil | `src/lib/insumos.ts` líneas 373 a 411 |
| Flete | CATAC | `src/lib/catac.ts` |

Cada precio viaja con valor, fecha, fuente y URL: `DatoPrecio` en `src/lib/curva-tipos.ts` líneas 20 a 28. Los insumos usan etiquetas HECHO / ÚLTIMO_GUARDADO / VACÍO / SUPUESTO y frescura (`src/lib/types.ts` líneas 3 y 220 a 235). Esto cumple el principio del Documento 1: "Las cotizaciones deben guardar fuente, fecha y hora de actualización".

**Tipo de cambio:** la página convierte pesos a dólares con el **mayorista A3500** (`usdPorTonelada(ars, mayorista)`, `src/lib/curva-calc.ts` líneas 55 a 58). La preferencia registrada de Diego es usar el **dólar MEP** para convertir precios en pesos a USD. Los documentos hablan de "tipo de cambio" sin decir cuál.

---

## 5. Componentes y módulos reutilizables para Mi Campaña

| Elemento | Archivo | Uso posible | Cuidado |
|---|---|---|---|
| Encabezado y pestañas | `src/components/SiteHeader.tsx` | Agregar la pestaña "Mi Campaña". | Hay que ampliar el tipo `vista` (líneas 22 y 26). Es un cambio sobre un componente compartido y necesita aprobación. |
| Pie | `src/components/SiteFooter.tsx` | Reutilizar tal cual. | |
| Layout raíz | `src/app/layout.tsx` | `lang="es-AR"` ya está (línea 14). | |
| Tema y colores | `src/lib/tema.ts`, `src/app/globals.css` | Mantener la identidad visual. | El tema oscuro por defecto pisa clases como `bg-white`; los componentes nuevos de shadcn pueden verse mal si no se prueban en ambos temas. |
| Íconos de cultivos | `src/components/CropIcons.tsx` (soja, maíz, trigo; `CROP_META` líneas 94 a 98), `src/components/ui/GrainIcon.tsx` (incluye girasol y sorgo, línea 6) | Íconos en dashboard y formularios. | |
| Patrón de cálculo separado de la vista | `src/lib/curva-calc.ts` + `src/components/CurvaPase.tsx` | Modelo para el motor económico en `src/lib/economics/`. | |
| Pruebas con `node:test` | `src/lib/curva.test.ts` y otros | Base para las pruebas de fórmulas (TAREA 013). | Hay que sumar los nuevos archivos al script `test` de `package.json` (línea 10), que lista los archivos uno por uno. |
| Números en formato argentino | `numAr` (`src/lib/curva-calc.ts` líneas 37 a 46) | Leer importes escritos con coma decimal. | |
| Fechas y días hábiles | `src/lib/habiles.ts`, `diasEntre` (`curva-calc.ts` línea 90) | Fechas de campaña y de conversión. | |
| Tipo de cambio BCRA | `src/lib/bcra.ts` | Sugerir el tipo de cambio de referencia con fuente y fecha. | Definir si se usa A3500 o MEP. |
| Precios de mercado | `src/lib/curva.ts`, `src/lib/matba.ts`, `src/lib/plazas.ts` | Sugerir precio esperado por cultivo, siempre con fuente y fecha. | Nunca completar un precio sin fuente. |
| Controles de la curva | `CurvaPase.tsx`: input de acopio (líneas 328 a 335) y select de mes base (líneas 382 a 396) | Referencia de estilo para inputs y selects. | |

---

## 6. Comparación contra el stack y los principios de los documentos

| Pedido en los documentos | Encontrado | Diferencia |
|---|---|---|
| Next.js | Next.js 16.3.4, App Router | Coincide |
| TypeScript | TypeScript 5.9.3, strict | Coincide |
| Tailwind CSS | Tailwind 4.3.3 | Coincide |
| shadcn/ui | No instalado; componentes propios en `src/components/ui/` | **Falta.** Hay que agregarlo. |
| Supabase PostgreSQL | No existe; persistencia en Vercel Blob | **Falta.** |
| Supabase Auth | No existe autenticación | **Falta.** El MVP exige registro e inicio de sesión (Doc 1, sección 13). |
| Row Level Security | No aplica hoy | **Falta.** |
| Recharts | No hay librería; SVG manual en `CurvaPase.tsx` | **Falta.** |
| Vercel | Sí, con 9 crons | Coincide |
| Exportación PDF y Excel | No existe | Falta (Fase 7) |
| MCP | No existe | Falta (Fase 6) |
| Cálculos determinísticos separados de la IA y de la interfaz | Ya hay un precedente: `curva-calc.ts` separado de `CurvaPase.tsx` | Coincide como patrón |
| Cotizaciones con fuente, fecha y hora | `DatoPrecio` guarda valor, fecha, fuente y URL | Coincide |
| Responsive | La curva y la home usan diseño adaptable y scroll horizontal | Coincide en lo existente |
| Español latinoamericano | `lang="es-AR"`, textos en español argentino | Coincide |
| No trabajar sobre producción; rama independiente | `main` recibe commits diarios de datos y despliega a producción | Hay que trabajar en `feature/mi-campana` y usar Preview |

---

## 7. Posibles conflictos de arquitectura e incompatibilidades

1. **Menú compartido.** Agregar "Mi Campaña" requiere tocar `SiteHeader.tsx` (tipos de las líneas 22 y 26), usado por `/` y `/curva`. El Documento 2 prohíbe modificar las páginas actuales sin autorización.
2. **Tema visual.** El Documento 2 (TAREA 006) sugiere una paleta clara (verde oscuro, verde suave, blanco, gris claro). La aplicación usa por defecto el tema oscuro "a" (`src/lib/tema.ts` líneas 2 a 3), y ese tema pisa clases de Tailwind (`globals.css` líneas 160 a 202). Hay que decidir si Mi Campaña sigue el tema actual o usa un diseño claro propio.
3. **Sin base de datos ni usuarios.** Todo lo privado de Mi Campaña (campañas, lotes, costos) necesita Supabase, Auth y RLS desde cero. Blob no sirve para datos por usuario.
4. **Librería de cálculos con módulo de Node.** `src/lib/curva-calc.ts` importa `inflateSync` de `node:zlib` (línea 6) y a la vez lo importa el componente cliente `CurvaPase.tsx` (líneas 4 a 10). El motor económico nuevo debe quedar en módulos puros, sin imports de Node, para poder usarse también en componentes cliente (simulador).
5. **Redondeo anticipado.** `usdPorTonelada` y `paseEntre` redondean a 2 decimales dentro del cálculo (`curva-calc.ts` líneas 57, 249 y 254). El Documento 2 (TAREA 005) pide no redondear antes de la presentación. No hay que reutilizar esas funciones para Mi Campaña.
6. **Ramas viejas.** Hay 12 ramas además de `main`; varias tienen commits que no están en `main` (por ejemplo `mapa-avance`, 4 adelante y 162 atrás). Conviene partir `feature/mi-campana` desde `main` actualizado.
7. **Commits diarios a `main`.** La rama de desarrollo va a quedar atrás seguido; habrá que actualizarla antes de cada PR.
8. **README desactualizado.** La línea 5 nombra `Diegof10/alerta-sisa`, y el README no documenta todas las rutas actuales. No afecta el funcionamiento.
9. **Nombre de entregable.** El Documento 2 pide `docs/AUDITORIA_PROYECTO.md` dentro del repositorio, pero la TAREA 001 prohíbe modificar archivos. Por eso este informe se entrega fuera del repositorio.

---

## 8. Riesgos

### 8.1. Seguridad
- **Crons abiertos si falta el secreto.** Los cinco crons solo validan si `CRON_SECRET` está definido: `if (secret)` en `cron/curva/route.ts` línea 15 y `cron/digest/route.ts` línea 20; `if (secret && ...)` en `cron/noticias/route.ts` línea 10, `cron/clima/route.ts` línea 14 y `cron/fiscal/route.ts` línea 14. En producción hoy está presente (`cronSecretPresent: true`), pero en un Preview sin esa variable quedarían abiertos.
- **Datos privados en un repositorio público.** `Diegof10/digest-diario` es público. Las migraciones, políticas y ejemplos de Mi Campaña no deben incluir datos reales de productores ni claves.
- **Claves de Supabase.** La `SUPABASE_SERVICE_ROLE_KEY` nunca debe llegar al navegador (Documento 2, TAREA 002). Hoy no hay ninguna clave de ese tipo en el proyecto.
- **`/api/health` público** expone el estado operativo (crons, alertas, si hay Blob). No expone valores de secretos.
- **`/api/granos` con CORS abierto** (`Access-Control-Allow-Origin: *`, línea 170). Es aceptable para datos públicos, pero los endpoints nuevos de Mi Campaña no deben copiar ese patrón.

### 8.2. Datos
- Sin base de datos, no hay hoy integridad referencial, transacciones ni respaldo de datos de productores.
- Las cotizaciones sugeridas deben conservar fuente y fecha; si una fuente falla, la app hoy deja el dato vacío o usa "último valor guardado". Mi Campaña debe seguir ese criterio y nunca inventar precios.
- Si se guardan tipos de cambio, hay que guardar también la fuente y la fecha de la cotización usada.

### 8.3. Cálculos económicos
- **Tipo de cambio:** la app usa A3500; Diego prefiere MEP. Hay que definir cuál se usa en Mi Campaña.
- **Casos de prueba ambiguos:** en el Caso A (Doc 1, sección 11) el costo es "USD 580/ha" sin aclarar si incluye alquiler o costos indirectos. El resultado se llama "Margen por hectárea: USD 750", pero el ejemplo MCP 3 (Doc 1, sección 8) llama "operating_result_usd_ha" a 636 con precio 320. Hay que definir si los 580 son costos directos, operativos o totales.
- **Alquiler en quintales:** el Doc 1 (sección 5) permite alquiler en qq/ha, pero no define con qué precio se valoriza (pizarra, FAS, precio esperado) ni a qué fecha.
- **Costos a nivel establecimiento o campaña:** `costs` cuelga de `crop_plan_id` (Doc 2, TAREA 003), pero el Doc 1 (Pantalla 5) permite imputar un costo a un lote o establecimiento. Falta definir cómo se distribuyen los costos indirectos.
- **Superficie del establecimiento:** la Pantalla 3 del Doc 1 pide "Superficie total" del establecimiento, pero la tabla `farms` del Doc 2 no tiene ese campo.
- **Tipo de cambio de la campaña:** la Pantalla 2 del Doc 1 incluye "Tipo de cambio de referencia", pero el formulario de la TAREA 007 y la tabla `campaigns` del Doc 2 no lo tienen.
- **Borradores:** el Doc 1 pide guardar información incompleta como borrador; el modelo de `crop_plans` no tiene un campo de estado de borrador.

---

## 9. Propuesta de integración (sin ejecutar)

1. **Rama:** `feature/mi-campana` desde `main` (TAREA 002), con Preview de Vercel separado de producción.
2. **Ruta:** `/mi-campana` y sus subrutas, como propone la TAREA 006. No cambian las rutas `/` y `/curva`.
3. **Menú:** agregar la pestaña en `SiteHeader.tsx` ampliando el tipo `vista`, con aprobación previa y prueba de regresión de `/` y `/curva`.
4. **Datos:** proyecto Supabase nuevo (o uno existente que indique Diego), con migraciones versionadas en `supabase/migrations/`, Auth y RLS en todas las tablas privadas. Acceso desde el servidor con la sesión del usuario; nunca la service role en el navegador.
5. **Motor económico:** `src/lib/economics/` con funciones puras, sin imports de Node, y pruebas con `node:test` sumadas al script `test`.
6. **Interfaz:** decidir shadcn/ui y Recharts según aprobación, y probarlos en los temas A y B.
7. **Aislamiento:** Mi Campaña no debe depender de Blob ni de los crons actuales, salvo para leer precios sugeridos con fuente y fecha.

---

## 10. Plan de trabajo ordenado (orden obligatorio del Documento 2, sección 15)

| Etapa | Tarea | Aprobación |
|---|---|---|
| 1 | Auditoría del proyecto (este informe) | Sí, pendiente |
| 2 | Preparar entorno y rama `feature/mi-campana`; verificar build, lint y pruebas actuales | Sí |
| 3 | Modelo de datos y RLS (TAREAS 003 y 004) | Sí |
| 4 | Motor económico (TAREA 005) con los casos A a E | Sí |
| 5 | Pantallas y formularios (TAREAS 006 a 010) | Sí |
| 6 | Dashboard y resultados | Sí |
| 7 | Simulador | Sí |
| 8 | Testing integral, incluida seguridad entre usuarios | Sí |
| 9 | MCP | Sí |
| 10 | Despliegue Preview | Sí |
| 11 | Producción | Sí |

El Documento 1 (sección 15) indica que, aprobado el diagnóstico, se empieza por la base de datos y la pantalla de creación de campañas. Eso coincide con las etapas 2 y 3.

---

## 11. Recomendaciones

1. Aprobar o corregir este diagnóstico antes de crear la rama.
2. En la TAREA 002, ejecutar `npm run build`, `npm run lint` y `npm test` sobre `main` para dejar una línea de base.
3. Resolver las preguntas abiertas de la sección 12 antes del modelo de datos, porque cambian tablas y fórmulas.
4. Mantener el motor económico en módulos puros y con pruebas desde el primer día.
5. No tocar `/`, `/curva`, sus APIs ni los crons sin autorización expresa.

---

## 12. Preguntas abiertas para Diego

1. ¿Ya existe un proyecto de Supabase para Resumen Agrario, o hay que crear uno? ¿En qué organización y región?
2. ¿Mi Campaña sigue el tema oscuro actual (tema A) o usa la paleta clara que sugiere el Documento 2?
3. ¿Qué tipo de cambio se usa para convertir ARS a USD en Mi Campaña: mayorista A3500 (como la curva), MEP (tu preferencia registrada) u otro? ¿Lo elige el productor por campaña?
4. ¿Se aprueba sumar shadcn/ui y Recharts como dependencias nuevas?
5. En el Caso A, ¿los USD 580/ha son costos directos, operativos o incluyen alquiler? ¿El "margen por hectárea" es margen bruto o resultado operativo?
6. Para el alquiler en qq/ha, ¿con qué precio y de qué fecha se valoriza?
7. ¿Cómo se distribuyen los costos cargados a nivel establecimiento o campaña entre cultivos y lotes?
8. ¿El informe de auditoría debe quedar también dentro del repositorio como `docs/AUDITORIA_PROYECTO.md` cuando se apruebe la TAREA 002?
9. ¿Se aprueba modificar `SiteHeader.tsx` para agregar la pestaña "Mi Campaña"?

---

## 13. Archivos revisados

`package.json`, `package-lock.json`, `.env.example`, `.gitignore`, `README.md`, `eslint.config.mjs`, `next.config.ts`, `postcss.config.mjs`, `tsconfig.json`, `vercel.json`, `scripts/sync-resumen-matutino.sh`, `scripts/fetch-noticias-x.mjs`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/curva/page.tsx`, `src/app/globals.css`, `src/app/api/*/route.ts` y `src/app/api/cron/*/route.ts`, `src/components/SiteHeader.tsx`, `src/components/SiteFooter.tsx`, `src/components/CurvaPase.tsx`, `src/components/CostsBlock.tsx`, `src/components/CropIcons.tsx`, `src/components/ui/GrainIcon.tsx`, `src/lib/tema.ts`, `src/lib/bcra.ts`, `src/lib/curva-calc.ts`, `src/lib/curva-tipos.ts`, `src/lib/curva.ts`, `src/lib/curva-blob.ts`, `src/lib/digest-blob.ts`, `src/lib/habiles.ts`, `src/lib/matba.ts`, `src/lib/types.ts`, `src/lib/insumos.ts`, y los archivos de pruebas. También se revisaron la lista de ramas y de PRs, y las respuestas públicas de producción.

**Archivos creados o modificados en el repositorio:** ninguno.

---

## Decisiones de Diego (16/12/2026)

Diego aprobó esta auditoría y respondió las preguntas de la sección 12. Estas decisiones quedan para las tareas siguientes. La TAREA 002 las registra y no las implementa.

1. **Supabase.** No hay proyecto de Supabase para Resumen Agrario. Hay que crearlo. No se crea en esta tarea.
2. **Tema.** Tema oscuro por defecto, con un botón arriba para elegir entre tema claro y oscuro.
3. **Tipo de cambio.** El mismo de la curva de precios y pase: «BCRA A3500 · tipo de cambio de referencia».
4. **Librerías de interfaz.** Sí a sumar shadcn/ui y Recharts. La instalación queda para una tarea posterior.
5. **Caso A.** Los USD 580/ha del Caso A son costos directos. Separar costos directos, alquiler y costos indirectos. Margen bruto = ingresos menos costos directos. Resultado operativo = ingresos menos costos directos, alquiler y costos indirectos.
6. **Alquiler en qq/ha.** Guardar el grano de referencia, la cantidad pactada, la referencia de precio, la fecha de referencia, la moneda y el precio utilizado. Según el contrato, ese precio es la cotización de una fecha determinada, el valor fijado en la liquidación, o un precio estimado editable para presupuestar. Nunca convertir automáticamente con una cotización genérica.
7. **Costos indirectos.** Cuatro criterios: asignación directa, por hectáreas, por producción y porcentaje manual. Por defecto, por hectáreas. Conservar el costo original y cuánto se asignó a cada destino.
8. **Este archivo.** Sí, guardar la auditoría en el repositorio como `docs/AUDITORIA_PROYECTO.md`.
9. **Menú.** Sí, se podrá modificar `SiteHeader.tsx` para agregar la pestaña Mi Campaña. Eso es de una tarea posterior, no de la TAREA 002.
