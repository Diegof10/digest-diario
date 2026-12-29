# Asistente Agrario y servidor MCP

`/mi-campana/asistente` tiene dos pestañas: **Chat en vivo** y **Conectar MCP externo**.

El chat usa Gemini. El servidor MCP sigue siendo de solo lectura y simulaciones, sin clave de modelo.

La migración `supabase/migrations/20261224190000_mcp_api_tokens.sql` no se aplica sola. Hay que correrla en Supabase antes de crear claves MCP. Este cambio de chat y tarjetas KPI no agrega migraciones.

## Chat en vivo

- Endpoint: `POST /api/mi-campana/asistente/chat`
- Pide sesión de Supabase. Lee campañas con el cliente autenticado y RLS. No usa la service role.
- Variables de servidor:
  - `GEMINI_API_KEY`: obligatoria para el chat. Si falta, el endpoint responde 503 con un mensaje en español y la pantalla muestra el aviso sin romperse.
  - `GEMINI_MODEL`: opcional. Por defecto `gemini-3.5-flash-lite`.
- El modelo llama a las mismas 11 herramientas de lectura y simulación del MCP. Tope de 5 pasos. No hay herramientas de escritura. El Estimado no se pisa.
- Límite: 30 mensajes por hora por usuario, en memoria del proceso.
- La campaña elegida arriba del chat viaja como `campaign_id` de contexto.

No poner `GEMINI_API_KEY` en una variable `NEXT_PUBLIC_`.

## Servidor MCP

- Endpoint: `POST/GET/DELETE https://resumen-agrario.vercel.app/api/mcp`
- Transporte: Streamable HTTP del SDK `@modelcontextprotocol/sdk`, modo stateless (`sessionIdGenerator: undefined`), compatible con Next.js App Router en Vercel.
- Cada pedido crea un servidor y un transporte nuevos.
- Las 11 herramientas reutilizan el motor de Mi Campaña: RT 54, costos por lote, simulador y comercialización.

## Seguridad MCP

- El productor crea una clave en la pestaña **Conectar MCP externo**. El token plano se muestra una sola vez.
- En la base queda el prefijo visible y el hash SHA-256. Nunca el token plano.
- El cliente MCP manda `Authorization: Bearer <clave>`.
- Sin clave, con clave inválida o revocada, `/api/mcp` responde HTTP 401.
- `/api/mcp` usa `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`. No usa la service role.
- La validación y la lectura pasan por funciones `SECURITY DEFINER`:
  - `mcp_verificar_token`
  - `mcp_listar_campanas`
  - `mcp_snapshot_campana`
- Esas funciones resuelven el `user_id` desde el hash de una clave activa. No aceptan `user_id` desde afuera ni SQL arbitrario. Una clave no lee campañas de otro productor.
- La tabla `mcp_api_tokens` tiene RLS y `FORCE ROW LEVEL SECURITY`. El productor solo ve y revoca sus claves.

## Herramientas

Todas son de solo lectura o cálculo. No hay `create_cost`, `create_scenario` ni `update_crop_plan`.

1. `list_campaigns` — campañas del productor: id, nombre, estado, superficie, cultivos y fechas.
2. `get_campaign` — campos, lotes, cultivos, supuestos y A3500. Argumento: `campaign_id`.
3. `get_campaign_summary` — RT 54 (ingresos, costos de producción, resultado bruto, gastos, resultado operativo) y, si hay ventas, Estimado vs Proyectado y Desvío. Argumento: `campaign_id`.
4. `get_crop_profitability` — rentabilidad por cultivo y por lote. Argumentos: `campaign_id`, `cultivo` opcional.
5. `get_costs` — directos por lote y rubro, fletes, comercialización, alquileres e indirectos. Argumento: `campaign_id`.
6. `get_commercialization_position` — total, cerrado, a fijar, disponible, precio promedio ponderado de las ventas cerradas, precio promedio de la proyección y MtM. Argumentos: `campaign_id`, `cultivo` opcional.
7. `get_market_prices` — cotizaciones de Resumen Agrario y de la curva, con precio, moneda, unidad, fuente y fecha.
8. `calculate_break_even_yield` — rinde de indiferencia en qq/ha. Argumentos: `campaign_id`, `cultivo` opcional, `base` (`directos` o `totales`).
9. `calculate_break_even_price` — precio de indiferencia en USD/t. Mismos argumentos.
10. `simulate_crop_scenario` — variaciones de rinde, precio y costos. `modo`: `estimado` o `posicion_actual`. No guarda el escenario.
11. `compare_crops` — compara rentabilidad de los cultivos de la campaña. Argumento: `campaign_id`.

## Conexión MCP

1. Aplicar la migración SQL en el proyecto de Supabase.
2. Entrar a Mi Campaña → Asistente Agrario → Conectar MCP externo.
3. Crear una clave y copiarla.
4. En el cliente MCP configurar:
   - URL: `https://resumen-agrario.vercel.app/api/mcp`
   - Header: `Authorization: Bearer <clave>`
5. Pedir, por ejemplo:
   - ¿Cuál es el resultado operativo RT 54 de mi última campaña?
   - ¿Cómo está la posición comercial de soja?
   - Si el rinde baja 10%, ¿cómo queda el resultado en modo posición actual?

Para revocar una clave, usar Revocar en la misma pantalla. El siguiente pedido con esa clave responde 401.
