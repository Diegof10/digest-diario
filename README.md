# Resumen agrario

Producto matutino de DHF Advisory (**Resumen agrario**): tablero web + APIs del resumen agro del día (mercado, costos CATAC, fiscal, lectura, Resumen matutino).

Repo GitHub: `Diegof10/alerta-sisa` (mismo remote; el deploy Vercel de ese proyecto sirve esta página). **No** toca Agro Planeamiento ni `dhf-margenes`.

## Qué muestra la home

1. Fecha (America/Argentina/Cordoba)
2. Tablero Mercado — Chicago / Matba / CAC Rosario / USDA / BNA / Clima AR·BR·US (noticias/WTI vacíos sin fuente)
3. Costos — flete CATAC (km → ARS/t) + slots fert/gasoil vacíos
4. Fiscal (ARCA / consejos) — novedades + vencimientos desde `src/data/fiscal-snapshot.json` (vacío → `sin novedad fiscal`)
5. Lectura — 5–6 líneas (slot Informe)
6. Resumen matutino (copiar) — Chief of Staff brief; sin agenda personal
7. Pie: *Elaborado por DHF Advisory. Análisis de gestión. No es orden de venta ni dictamen impositivo.*

## APIs

| Ruta | Rol |
|------|-----|
| `GET /api/health` | Salud + nombre de producto |
| `GET /api/digest?km=` | Arma el snapshot completo |
| `GET /api/catac?km=` | Tarifa CATAC km→ARS/t |
| `GET /api/mercado` | Mercado live vía feed granos (Chicago/Matba/CAC/USDA/BNA) |
| `GET /api/fiscal` | Snapshot fiscal (novedades + vencimientos; never invent) |
| `GET /api/resumen-matutino` | Resumen matutino activo (CoS o fallback) |
| `GET /api/granos` | Feed granos con ajustes oficiales A3 Matba (contrato, US$/t, fecha de rueda) |
| `GET /api/cron/digest` | Cron diario (Bearer `CRON_SECRET`) |

## Mercado (feed granos)

`GET https://lark-lake-solar-craft.grok.me/api/granos` — server-side, User-Agent browser-like. Mapea CBOT, CAC Rosario, FAS/pizarra, BNA, WASDE/Crop Progress. **No inventa precios**; celdas vacías si falta fuente.

**Matba** ya no sale de ese feed (su bloque `matba` devolvía valores clavados, p. ej. soja May-27 332,5 con la fecha del día). Sale de `src/lib/matba.ts`: precios de **ajuste** oficiales de A3 Matba Rofex desde la API pública de cierres `https://apicem.matbarofex.com.ar/api/v2/closing-prices?from=YYYY-MM-DD&to=YYYY-MM-DD` (sin usuario ni key). Posiciones: soja Nov/May, maíz Dic/Abr, trigo Dic/Ene (contrato vivo más cercano de cada mes; nunca el disponible `DIS`). Cada contrato lleva `symbol`, `contract`, `value` (US$/t) y `asOf` = fecha de la rueda. Frescura con `REGLAS.matba` (ajuste de D esperado desde las 19:00 de D): 1–3 hábiles de atraso → `viejo`, más → `vencido` (no se muestra el precio). Si A3 no responde se usa el último ajuste guardado en Blob (`series/plazas.json`, serie `matba.usd`) con su fecha real.

`GET /api/granos` (este proyecto) = feed lark-lake + bloque `matba` reemplazado por A3 (`matba`, `matbaAsOf`, `matbaStatus`). Lo consume también `dhf-margenes`.

## Clima AR / BR / US

Snapshot fechado en `src/lib/clima.ts` (texto + link + fecha; **sin heatmap**):

- **AR** — SMN Pronóstico Climático Trimestral (ago-2026)
- **BR** — INMET Boletim Agroclimatológico set/2026 (pub. 10/9)
- **US** — Drought Monitor 15/9 + NOAA CPC Seasonal Drought Outlook 17/9

Fetch live opcional (probe URL). Si falla → etiqueta **último valor guardado** con los bullets HECHO aprobados. Nunca inventa clima distinto.

## CATAC

- Intenta media WordPress en `api.apicatac.com`.
- Si el fetch falla (bot-wall / sin JSON), usa **fallback embebido** de la tarifa de referencia **abril 2026**, etiquetada **último valor guardado (abr-26)**.
- **Nunca** se inventan precios. Fert/gasoil quedan vacíos hasta fuente fechada.

PDF oficial de referencia:

https://api.apicatac.com/wp-content/uploads/2026/04/TARIFA-REFERENCIA-CATAC-ABRIL-26.pdf


## Fiscal (ARCA / consejos)

Snapshot fechado en `src/data/fiscal-snapshot.json` (Fiscal & Estructura AR). **Nunca inventa** RGs ni fechas: archivo ausente/vacío → `sin novedad fiscal` + vencimientos `[]`.

Fuentes de referencia (documentación; no scrape en runtime):

- [ARCA SISA Info Productiva](https://www.arca.gob.ar/actividadesAgropecuarias/sector-agro/sisa/informacion-productiva.asp)
- [ARCA vencimientos](https://www.afip.gob.ar/vencimientos/)
- [ARCA anticipos Ganancias PH](https://arca.gob.ar/gananciasYBienes/ganancias/personas-humanas-sucesiones-indivisas/declaracion-jurada/determinativa/anticipos.asp)
- [Boletín Oficial](https://www.boletinoficial.gob.ar/)
- [CPCECABA calendario](https://www.consejo.org.ar/calendar_vencimientos)
- [CPCE Córdoba](https://web.cpcecba.org.ar/)

Refresh: Fiscal agent → actualizar JSON → commit. Pie panel: *No es dictamen impositivo. Sujeto a revisión de Diego.*

```bash
curl -s http://localhost:3000/api/fiscal | jq .
```

## Resumen matutino (Chief of Staff)

UI title: **Resumen matutino** (nunca WhatsApp).

- **Source of truth (shared box):** `/workspace/dhf-digest/latest.txt` (siempre hoy) y `resumen-matutino-YYYY-MM-DD.txt` (histórico).
- **Bundled copy (Vercel):** `src/data/resumen-matutino.txt` — Vercel no lee `/workspace`, así que el cron/sync copia el txt al repo y se pushea.
- **Formato CoS:**
  ```
  fecha: YYYY-MM-DD ART
  titulo_ui: Resumen matutino

  <líneas de mercado / FX / granos>
  ```
- **Filtro:** se omiten líneas `Agenda:` (calendario personal / reuniones / recordatorios). Solo mercados/FX/granos.
- **Timing:** CoS escribe ~08:00 ART. Correr sync **después** de eso, luego commit+push. No inventar líneas.
- **Fallback:** si el archivo falta o el body está vacío, `assembleDigest` usa el short digest auto-armado (mismo contenido que el viejo buildWhatsApp).

```bash
./scripts/sync-resumen-matutino.sh
# opcional API:
curl -s http://localhost:3000/api/resumen-matutino | jq .
```

| Ruta | Rol |
|------|-----|
| `GET /api/resumen-matutino` | Líneas activas del panel (CoS txt o fallback) |

## Curva de precios y pase

Pestaña `/curva`. No usa la base de la otra computadora ni Yahoo: cada visita (y el cron) lee las fuentes oficiales y, si responden, deja una copia en Blob (`curva/latest.json`) por si la vez siguiente fallan.

| Dato | Fuente |
|------|--------|
| Pizarra Rosario, en pesos y la de hace un año | Cámara Arbitral de Cereales, [precios de pizarra](https://www.cac.bcr.com.ar/es/precios-de-pizarra) |
| Dólares por tonelada | esa pizarra ÷ mayorista A3500 **del mismo día** (BCRA) |
| FOB | Secretaría de Agricultura, [precios](https://www.magyp.gob.ar/mercadosagropecuarios/precios.php) |
| FAS teórico | Bolsa de Comercio de Rosario, planilla de FAS de exportación, embarque spot |
| Curva de futuros | A3 Mercados, ajustes de `SOJ`/`MAI`/`TRI.ROS` |
| Curva de hace un año | la misma API de A3, en la fecha de un año antes (o el día hábil más cercano) |
| Chicago | liquidación CBOT que publica el USDA en el informe diario de granos, pasada a US$/t con el factor del bushel |
| Tasa en dólares del ejemplo | BCRA, plazo fijo a 30 días en dólares (serie 1213). Se puede cambiar en la pantalla |

El mes base se elige en la pestaña (por cultivo): el disponible, o cualquier posición. El pase y la tasa se calculan solo contra las posiciones posteriores. La tasa anual es `(ajuste / base − 1) × (365 / días corridos)`. Los días van de la fecha del disponible, o del vencimiento de la base, al vencimiento de cada posición. El resultado de 100 toneladas es el pase por tonelada multiplicado por 100. El vencimiento es el del reglamento: la última rueda previa a las últimas cinco ruedas del mes. Una rueda es un día de semana que no es feriado nacional. No se descuentan feriados puente. Si la base es una posición, el precio de acopio no la reemplaza.

`GET /api/curva` devuelve el mismo armado. La página `/curva` es dinámica (`force-dynamic`, sin caché de build): en cada visita lee `curva/latest.json`. Si ese archivo tiene menos de 18 horas, lo muestra. Si no está o está viejo, vuelve a consultar las fuentes y lo reescribe. No hace falta un deploy para ver el dato nuevo.

El cron es `/api/cron/curva`, de lunes a viernes:

| Expresión UTC | Hora en Córdoba (UTC−3, sin horario de verano) |
|---|---|
| `30 14 * * 1-5` | 11:30, después de la pizarra |
| `45 22 * * 1-5` | 19:45, después de Chicago y de A3 |

Los cron de Vercel solo se ejecutan en el deployment de producción. En un preview se puede llamar el endpoint a mano (`Authorization: Bearer` con `CRON_SECRET`), pero el reloj no dispara solo.

## Cron

`vercel.json`: `0 10 * * *` → `/api/cron/digest`

7:00 ARG = 10:00 UTC (UTC−3).

## Local

```bash
npm i
npm run dev
# http://localhost:3000
# http://localhost:3000/?km=180
curl -s 'http://localhost:3000/api/digest?km=180' | jq .
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/digest
```

## Env

Ver `.env.example`: `CRON_SECRET`.

## Dueños de formato / datos

- **Informe**: Resumen matutino + PDF 1 página + pie DHF.
- **Costos**: CATAC + fert/gasoil (si hay fuente fechada).
- **Mercado**: plug-in Chicago/Matba/CAC/USDA/clima/WTI.
- **Fiscal**: panel novedades + vencimientos (`fiscal-snapshot.json`); stub vacío si falta.
