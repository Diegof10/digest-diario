import { z } from "zod";
import { esUuid } from "@/lib/mi-campana/validar";
import {
  compararCultivosMcp,
  costosCampanaMcp,
  detalleCampanaMcp,
  HERRAMIENTAS_MCP,
  listarCampanasMcp,
  posicionComercialMcp,
  precioIndiferenciaMcp,
  preciosMercadoMcp,
  rentabilidadCultivosMcp,
  resumenCampanaMcp,
  rindeIndiferenciaMcp,
  simularEscenarioMcp,
} from "@/lib/mi-campana/mcp-herramientas";
import type { CampanaListaMcp, CotizacionMcp } from "@/lib/mi-campana/mcp-datos";
import type { CargaCampana } from "@/lib/mi-campana/armar-carga";

export type FuenteLectura = {
  listarCampanas(): Promise<CampanaListaMcp[]>;
  cargarCampana(campaignId: string): Promise<CargaCampana | null>;
  precios(): Promise<{ cotizaciones: CotizacionMcp[]; errores: string[] }>;
};

const campaignId = z.string().uuid();
const cultivo = z.string().min(1).max(80).optional();
const base = z.enum(["directos", "totales"]).optional();

export const DECLARACIONES_HERRAMIENTAS = [
  {
    name: "list_campaigns",
    description: "Lista las campañas del productor autenticado: id, nombre, estado, superficie, cultivos y fechas.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "get_campaign",
    description: "Detalle de una campaña: campos, lotes, cultivos, supuestos y tipo de cambio A3500.",
    parameters: {
      type: "object",
      properties: { campaign_id: { type: "string", description: "UUID de la campaña" } },
      required: ["campaign_id"],
    },
  },
  {
    name: "get_campaign_summary",
    description: "Resumen RT 54 y, si hay ventas, Estimado versus Proyectado y Desvío. El Estimado no se pisa.",
    parameters: {
      type: "object",
      properties: { campaign_id: { type: "string" } },
      required: ["campaign_id"],
    },
  },
  {
    name: "get_crop_profitability",
    description: "Rentabilidad por cultivo y desglose por lote.",
    parameters: {
      type: "object",
      properties: { campaign_id: { type: "string" }, cultivo: { type: "string" } },
      required: ["campaign_id"],
    },
  },
  {
    name: "get_costs",
    description: "Costos directos por lote y rubro, fletes, comercialización, alquileres e indirectos.",
    parameters: {
      type: "object",
      properties: { campaign_id: { type: "string" } },
      required: ["campaign_id"],
    },
  },
  {
    name: "get_commercialization_position",
    description: "Posición física: total, cerrado, a fijar, disponible, precio promedio ponderado y MtM.",
    parameters: {
      type: "object",
      properties: { campaign_id: { type: "string" }, cultivo: { type: "string" } },
      required: ["campaign_id"],
    },
  },
  {
    name: "get_market_prices",
    description: "Cotizaciones de Resumen Agrario y de la curva, con precio, moneda, unidad, fuente y fecha.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "calculate_break_even_yield",
    description: "Rinde de indiferencia en qq/ha.",
    parameters: {
      type: "object",
      properties: {
        campaign_id: { type: "string" },
        cultivo: { type: "string" },
        base: { type: "string", enum: ["directos", "totales"] },
      },
      required: ["campaign_id"],
    },
  },
  {
    name: "calculate_break_even_price",
    description: "Precio de indiferencia en USD/t.",
    parameters: {
      type: "object",
      properties: {
        campaign_id: { type: "string" },
        cultivo: { type: "string" },
        base: { type: "string", enum: ["directos", "totales"] },
      },
      required: ["campaign_id"],
    },
  },
  {
    name: "simulate_crop_scenario",
    description: "Simula variaciones de rinde, precio y costos. No guarda el escenario ni modifica el Estimado.",
    parameters: {
      type: "object",
      properties: {
        campaign_id: { type: "string" },
        cultivo: { type: "string" },
        modo: { type: "string", enum: ["estimado", "posicion_actual"] },
        rinde_pct: { type: "number" },
        precio_pct: { type: "number" },
        costos_pct: { type: "number" },
      },
      required: ["campaign_id"],
    },
  },
  {
    name: "compare_crops",
    description: "Compara la rentabilidad de los cultivos de una campaña.",
    parameters: {
      type: "object",
      properties: { campaign_id: { type: "string" } },
      required: ["campaign_id"],
    },
  },
] as const;

export async function ejecutarHerramientaLectura(
  nombre: string,
  args: Record<string, unknown>,
  fuente: FuenteLectura,
  campaignIdContexto?: string | null,
): Promise<unknown> {
  if (!(HERRAMIENTAS_MCP as readonly string[]).includes(nombre)) {
    return { error: "Esa herramienta no está disponible." };
  }
  if (nombre === "list_campaigns") return listarCampanasMcp(await fuente.listarCampanas());
  if (nombre === "get_market_prices") {
    const precios = await fuente.precios();
    return preciosMercadoMcp(precios.cotizaciones, precios.errores);
  }
  const id = campaignId.safeParse(args.campaign_id ?? campaignIdContexto);
  if (!id.success || !esUuid(id.data)) return { error: "Falta un campaign_id válido." };
  const carga = await fuente.cargarCampana(id.data);
  if (!carga) return { error: "La campaña no existe o no pertenece a esta sesión." };
  const cultivoPedido = cultivo.safeParse(args.cultivo);
  const basePedida = base.safeParse(args.base);
  if (nombre === "get_campaign") return detalleCampanaMcp(carga);
  if (nombre === "get_campaign_summary") return resumenCampanaMcp(carga);
  if (nombre === "get_crop_profitability") return rentabilidadCultivosMcp(carga, cultivoPedido.success ? cultivoPedido.data : null);
  if (nombre === "get_costs") return costosCampanaMcp(carga);
  if (nombre === "get_commercialization_position") {
    return posicionComercialMcp(carga, cultivoPedido.success ? cultivoPedido.data : null);
  }
  if (nombre === "calculate_break_even_yield") {
    return rindeIndiferenciaMcp(carga, {
      cultivo: cultivoPedido.success ? cultivoPedido.data : null,
      base: basePedida.success ? basePedida.data : null,
    });
  }
  if (nombre === "calculate_break_even_price") {
    return precioIndiferenciaMcp(carga, {
      cultivo: cultivoPedido.success ? cultivoPedido.data : null,
      base: basePedida.success ? basePedida.data : null,
    });
  }
  if (nombre === "simulate_crop_scenario") {
    return simularEscenarioMcp(carga, {
      cultivo: cultivoPedido.success ? cultivoPedido.data : null,
      modo: args.modo === "posicion_actual" ? "posicion_actual" : "estimado",
      rindePct: numero(args.rinde_pct),
      precioPct: numero(args.precio_pct),
      costosPct: numero(args.costos_pct),
    });
  }
  return compararCultivosMcp(carga);
}

function numero(valor: unknown): number | null {
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
}
