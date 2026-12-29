import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { esUuid } from "@/lib/mi-campana/validar";
import {
  compararCultivosMcp,
  costosCampanaMcp,
  detalleCampanaMcp,
  listarCampanasMcp,
  posicionComercialMcp,
  precioIndiferenciaMcp,
  preciosMercadoMcp,
  rentabilidadCultivosMcp,
  resumenCampanaMcp,
  rindeIndiferenciaMcp,
  simularEscenarioMcp,
} from "@/lib/mi-campana/mcp-herramientas";
import { fuenteMcpProduccion, mcpDatosConfigurados, type FuenteMcp } from "@/lib/mi-campana/mcp-datos";
import { hashDesdePedido } from "@/lib/mi-campana/mcp-tokens";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

export async function manejarPedidoMcp(request: Request, fuente?: FuenteMcp): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }
  if (request.method !== "GET" && request.method !== "POST" && request.method !== "DELETE") {
    return jsonRpc(405, -32000, "Método no permitido.");
  }
  if (!fuente && !mcpDatosConfigurados()) {
    return jsonRpc(503, -32000, "El servidor MCP no tiene configurado Supabase.");
  }
  const origen = fuente ?? fuenteMcpProduccion();
  const hash = hashDesdePedido(request.headers.get("authorization"));
  if (!hash) return noAutorizado();
  let valido = false;
  try {
    valido = await origen.verificar(hash);
  } catch {
    return jsonRpc(503, -32000, "No se pudo validar la clave MCP.");
  }
  if (!valido) return noAutorizado();

  const server = crearServidorMcp(hash, origen);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  const respuesta = await transport.handleRequest(request);
  return conCors(respuesta);
}

export function crearServidorMcp(hash: string, fuente: FuenteMcp): McpServer {
  const server = new McpServer({ name: "mi-campana", version: "1.0.0" });

  server.registerTool(
    "list_campaigns",
    {
      title: "Listar campañas",
      description: "Lista las campañas del productor autenticado: id, nombre, estado, superficie, cultivos y fechas.",
      inputSchema: {},
      annotations: { readOnlyHint: true, destructiveHint: false },
    },
    async () => {
      const campanas = await fuente.listarCampanas(hash);
      if (!campanas) return errorTool("La clave no es válida.");
      return ok(listarCampanasMcp(campanas));
    },
  );

  server.registerTool(
    "get_campaign",
    {
      title: "Detalle de campaña",
      description: "Devuelve campos, lotes, cultivos, supuestos y el tipo de cambio A3500 de una campaña.",
      inputSchema: { campaign_id: z.string().uuid() },
      annotations: { readOnlyHint: true, destructiveHint: false },
    },
    async ({ campaign_id }) => conCampana(fuente, hash, campaign_id, (carga) => detalleCampanaMcp(carga)),
  );

  server.registerTool(
    "get_campaign_summary",
    {
      title: "Resumen RT 54",
      description:
        "Resumen RT 54: ingresos, costos de producción, resultado bruto, gastos y resultado operativo. Si hay ventas, agrega Estimado vs Proyectado y Desvío.",
      inputSchema: { campaign_id: z.string().uuid() },
      annotations: { readOnlyHint: true, destructiveHint: false },
    },
    async ({ campaign_id }) => conCampana(fuente, hash, campaign_id, (carga) => resumenCampanaMcp(carga)),
  );

  server.registerTool(
    "get_crop_profitability",
    {
      title: "Rentabilidad por cultivo",
      description: "Rentabilidad por cultivo y desglose por lote. El cultivo es opcional.",
      inputSchema: { campaign_id: z.string().uuid(), cultivo: z.string().min(1).optional() },
      annotations: { readOnlyHint: true, destructiveHint: false },
    },
    async ({ campaign_id, cultivo }) => conCampana(fuente, hash, campaign_id, (carga) => rentabilidadCultivosMcp(carga, cultivo)),
  );

  server.registerTool(
    "get_costs",
    {
      title: "Costos de la campaña",
      description: "Costos directos por lote y rubro, fletes, comercialización, alquileres e indirectos.",
      inputSchema: { campaign_id: z.string().uuid() },
      annotations: { readOnlyHint: true, destructiveHint: false },
    },
    async ({ campaign_id }) => conCampana(fuente, hash, campaign_id, (carga) => costosCampanaMcp(carga)),
  );

  server.registerTool(
    "get_commercialization_position",
    {
      title: "Posición comercial",
      description: "Posición física por cultivo: total, cerrado, a fijar, disponible, precio promedio ponderado de las ventas cerradas, precio promedio de la proyección y MtM.",
      inputSchema: { campaign_id: z.string().uuid(), cultivo: z.string().min(1).optional() },
      annotations: { readOnlyHint: true, destructiveHint: false },
    },
    async ({ campaign_id, cultivo }) => conCampana(fuente, hash, campaign_id, (carga) => posicionComercialMcp(carga, cultivo)),
  );

  server.registerTool(
    "get_market_prices",
    {
      title: "Precios de mercado",
      description: "Cotizaciones de Resumen Agrario y de la curva de precios, con moneda, unidad, fuente y fecha.",
      inputSchema: {},
      annotations: { readOnlyHint: true, destructiveHint: false },
    },
    async () => {
      const precios = await fuente.precios();
      return ok(preciosMercadoMcp(precios.cotizaciones, precios.errores));
    },
  );

  server.registerTool(
    "calculate_break_even_yield",
    {
      title: "Rinde de indiferencia",
      description: "Calcula el rinde de indiferencia en qq/ha con el motor económico de Mi Campaña.",
      inputSchema: {
        campaign_id: z.string().uuid(),
        cultivo: z.string().min(1).optional(),
        base: z.enum(["directos", "totales"]).optional(),
      },
      annotations: { readOnlyHint: true, destructiveHint: false },
    },
    async ({ campaign_id, cultivo, base }) =>
      conCampana(fuente, hash, campaign_id, (carga) => rindeIndiferenciaMcp(carga, { cultivo, base })),
  );

  server.registerTool(
    "calculate_break_even_price",
    {
      title: "Precio de indiferencia",
      description: "Calcula el precio de indiferencia en USD/t con el motor económico de Mi Campaña.",
      inputSchema: {
        campaign_id: z.string().uuid(),
        cultivo: z.string().min(1).optional(),
        base: z.enum(["directos", "totales"]).optional(),
      },
      annotations: { readOnlyHint: true, destructiveHint: false },
    },
    async ({ campaign_id, cultivo, base }) =>
      conCampana(fuente, hash, campaign_id, (carga) => precioIndiferenciaMcp(carga, { cultivo, base })),
  );

  server.registerTool(
    "simulate_crop_scenario",
    {
      title: "Simular escenario",
      description: "Simula variaciones de rinde, precio y costos. modo estimado o posicion_actual. No modifica la campaña.",
      inputSchema: {
        campaign_id: z.string().uuid(),
        cultivo: z.string().min(1).optional(),
        modo: z.enum(["estimado", "posicion_actual"]).optional(),
        rinde_pct: z.number().optional(),
        precio_pct: z.number().optional(),
        costos_pct: z.number().optional(),
      },
      annotations: { readOnlyHint: true, destructiveHint: false },
    },
    async ({ campaign_id, cultivo, modo, rinde_pct, precio_pct, costos_pct }) =>
      conCampana(fuente, hash, campaign_id, (carga) =>
        simularEscenarioMcp(carga, {
          cultivo,
          modo,
          rindePct: rinde_pct,
          precioPct: precio_pct,
          costosPct: costos_pct,
        }),
      ),
  );

  server.registerTool(
    "compare_crops",
    {
      title: "Comparar cultivos",
      description: "Compara la rentabilidad de los cultivos de una campaña.",
      inputSchema: { campaign_id: z.string().uuid() },
      annotations: { readOnlyHint: true, destructiveHint: false },
    },
    async ({ campaign_id }) => conCampana(fuente, hash, campaign_id, (carga) => compararCultivosMcp(carga)),
  );

  return server;
}

async function conCampana(
  fuente: FuenteMcp,
  hash: string,
  campaignId: string,
  armar: (carga: NonNullable<Awaited<ReturnType<FuenteMcp["cargarCampana"]>>>) => unknown,
) {
  if (!esUuid(campaignId)) return errorTool("El id de campaña no es válido.");
  const carga = await fuente.cargarCampana(hash, campaignId);
  if (!carga) return errorTool("La campaña no existe o no pertenece a esta clave.");
  const resultado = armar(carga);
  if (resultado && typeof resultado === "object" && "error" in resultado && typeof resultado.error === "string") {
    return errorTool(resultado.error);
  }
  return ok(resultado);
}

function ok(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data) }],
  };
}

function errorTool(mensaje: string) {
  return {
    isError: true,
    content: [{ type: "text" as const, text: mensaje }],
  };
}

function noAutorizado() {
  return jsonRpc(401, -32001, "Falta la clave MCP o no es válida.");
}

function jsonRpc(status: number, code: number, message: string) {
  return Response.json(
    { jsonrpc: "2.0", error: { code, message }, id: null },
    { status, headers: CORS },
  );
}

function conCors(respuesta: Response) {
  const headers = new Headers(respuesta.headers);
  for (const [clave, valor] of Object.entries(CORS)) headers.set(clave, valor);
  return new Response(respuesta.body, { status: respuesta.status, statusText: respuesta.statusText, headers });
}
