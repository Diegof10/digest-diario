import { FUENTE_A3500, type Moneda, type TasaCambio } from "@/lib/economics/types";
import {
  FLETE_LARGO_DEFAULT,
  KM_CORTOS_DEFAULT,
  TC_REFERENCIA,
  TRAMOS_FLETE_CORTO,
  type CultivoClave,
  type LineaEstructura,
  type TramoFlete,
} from "@/lib/mi-campana/estructura";
import { estructuraParaLote, type FleteConLote, type LineaConLote } from "@/lib/mi-campana/estructura-por-lote";
import type { CampanaCargada } from "@/lib/mi-campana/cargar-campana";
import { ventaDesdeFila, type VentaGrano } from "@/lib/mi-campana/comercializacion";
import { financiamientoDesdeFila, type Financiamiento } from "@/lib/mi-campana/finanzas";
import { esUuid } from "@/lib/mi-campana/validar";
import type { SupabaseClient } from "@supabase/supabase-js";

export type LoteExportacion = {
  id: string;
  nombre: string;
  campo: string;
  cropId?: string | null;
  cultivo: string | null;
  cultivoClave: CultivoClave | null;
  hectareas: number | null;
  tenencia: "own" | "rented";
  rindeQqHa: number | null;
  precio: number | null;
  monedaPrecio: Moneda | null;
  alquilerUnidad: "per_ha" | "per_qq_ha" | "total" | null;
  alquilerImporte: number | null;
  alquilerMoneda: Moneda | null;
  alquilerQqHa: number | null;
  alquilerPrecio: number | null;
  alquilerMonedaPrecio: Moneda | null;
  alquilerFecha: string | null;
  alquilerTasa: number | null;
};

export type IndirectoExportacion = {
  id: string;
  descripcion: string;
  importe: number;
  moneda: Moneda;
  metodo: string;
  hectareasImputadas: number | null;
  tasa: number | null;
  fechaTasa: string | null;
  asignaciones: { loteId: string; hectareas: number | null; porcentaje: number | null; produccionQq: number | null }[];
};

export type EstructuraExportacion = {
  loteId: string;
  loteNombre: string;
  campo: string;
  cultivo: CultivoClave;
  lineas: LineaEstructura[];
  km: number;
  largo: number;
  tc: number;
  cortoArsTn: number | null;
  tramos: TramoFlete[];
};

export type DatosExportacion = {
  campana: CampanaCargada;
  tasa: TasaCambio | null;
  lotes: LoteExportacion[];
  estructuras: EstructuraExportacion[];
  indirectos: IndirectoExportacion[];
  ventas?: VentaGrano[];
  financiamientos?: Financiamiento[];
  exportadoEn: Date;
};

function moneda(valor: string | null): Moneda | null {
  return valor === "ARS" || valor === "USD" ? valor : null;
}

function claveCultivoNombre(nombre: string | null): CultivoClave | null {
  if (!nombre) return null;
  const limpio = nombre
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (limpio.includes("maiz")) return "maiz";
  if (limpio.includes("soja")) return "soja";
  if (limpio.includes("trigo")) return "trigo";
  return null;
}

export async function cargarDatosExportacion(
  supabase: SupabaseClient,
  userId: string,
  campanaId: string,
  ahora = new Date(),
): Promise<DatosExportacion | null> {
  if (!esUuid(campanaId)) return null;
  const { data: campana } = await supabase
    .from("campaigns")
    .select("id, name, start_date, end_date, base_currency, status")
    .eq("id", campanaId)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!campana) return null;

  const { data: campos } = await supabase.from("campaign_farms").select("id, name").eq("campaign_id", campanaId).is("deleted_at", null);
  const { data: lotes } = await supabase
    .from("campaign_fields")
    .select("id, name, hectares, tenure_type, campaign_farm_id, rent_unit, rent_amount, rent_currency, rent_qq_per_ha, rent_price_used, rent_price_currency, rent_price_date")
    .eq("campaign_id", campanaId)
    .eq("user_id", userId)
    .is("deleted_at", null);
  const { data: cultivos } = await supabase.from("crops").select("id, name").eq("active", true).is("deleted_at", null);
  const { data: planes } = await supabase
    .from("crop_plans")
    .select("campaign_field_id, crop_id, expected_yield, expected_price, price_currency")
    .eq("campaign_id", campanaId)
    .is("deleted_at", null);
  const { data: tasas } = await supabase
    .from("exchange_rates")
    .select("rate, effective_date")
    .eq("campaign_id", campanaId)
    .is("deleted_at", null)
    .order("effective_date", { ascending: false });
  const { data: lineas } = await supabase
    .from("campaign_cost_lines")
    .select("crop_key, campaign_field_id, group_kind, classification, name, mode, input_unit, dose_per_ha, unit_cost_usd, percent_rate, sort_order")
    .eq("campaign_id", campanaId)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("sort_order");
  const { data: ajustes } = await supabase
    .from("campaign_freight_settings")
    .select("crop_key, campaign_field_id, short_km, long_ars_tn, fx_override, short_ars_tn")
    .eq("campaign_id", campanaId)
    .eq("user_id", userId)
    .is("deleted_at", null);
  const { data: tramosDb } = await supabase
    .from("campaign_freight_brackets")
    .select("km_from, km_to, rate_ars_tn")
    .eq("campaign_id", campanaId)
    .eq("user_id", userId)
    .is("deleted_at", null);
  const { data: costos } = await supabase
    .from("costs")
    .select("id, description, amount, currency, cost_class, allocation_method, hectares_imputed, exchange_rate, rate_effective_date")
    .eq("campaign_id", campanaId)
    .is("deleted_at", null);
  const { data: asignaciones } = await supabase
    .from("cost_allocations")
    .select("cost_id, campaign_field_id, allocated_hectares, allocation_percent, basis_production_qq")
    .eq("campaign_id", campanaId)
    .is("deleted_at", null);
  const { data: ventasDb } = await supabase
    .from("campaign_sales")
    .select("id, crop_id, sale_date, collection_date, modality, quantity_tn, currency, unit_price, fixed_at, counterparty, notes")
    .eq("campaign_id", campanaId)
    .eq("user_id", userId)
    .is("deleted_at", null);
  const { data: financiamientosDb } = await supabase
    .from("campaign_financings")
    .select("id, kind, name, amount, currency, tna, disbursement_date, maturity_date, payment_system, notes")
    .eq("campaign_id", campanaId)
    .eq("user_id", userId)
    .is("deleted_at", null);

  const nombresCampo = new Map((campos ?? []).map((campo) => [campo.id, campo.name]));
  const nombresCultivo = new Map((cultivos ?? []).map((cultivo) => [cultivo.id, cultivo.name]));
  const porFecha = new Map((tasas ?? []).map((tasa) => [tasa.effective_date, Number(tasa.rate)]));
  const ultima = (tasas ?? [])[0];
  const tasa: TasaCambio | null = ultima
    ? { tasa: Number(ultima.rate), fecha: ultima.effective_date, unidad: "ARS/USD", fuente: FUENTE_A3500 }
    : null;
  const tramos: TramoFlete[] =
    (tramosDb ?? []).length > 0
      ? (tramosDb ?? []).map((tramo) => ({
          desde: Number(tramo.km_from),
          hasta: tramo.km_to == null ? Number(tramo.km_from) : Number(tramo.km_to),
          tarifa: Number(tramo.rate_ars_tn),
        }))
      : TRAMOS_FLETE_CORTO;

  const lotesExport: LoteExportacion[] = (lotes ?? []).map((lote) => {
    const plan = (planes ?? []).find((item) => item.campaign_field_id === lote.id);
    const cultivo = plan ? nombresCultivo.get(plan.crop_id) ?? null : null;
    const fechaAlquiler = lote.rent_price_date;
    return {
      id: lote.id,
      nombre: lote.name,
      campo: nombresCampo.get(lote.campaign_farm_id) ?? "",
      cropId: plan?.crop_id ?? null,
      cultivo,
      cultivoClave: claveCultivoNombre(cultivo),
      hectareas: lote.hectares == null ? null : Number(lote.hectares),
      tenencia: lote.tenure_type === "rented" ? "rented" : "own",
      rindeQqHa: plan?.expected_yield == null ? null : Number(plan.expected_yield),
      precio: plan?.expected_price == null ? null : Number(plan.expected_price),
      monedaPrecio: moneda(plan?.price_currency ?? null),
      alquilerUnidad: lote.tenure_type === "rented" ? ((lote.rent_unit as LoteExportacion["alquilerUnidad"]) ?? null) : null,
      alquilerImporte: lote.rent_amount == null ? null : Number(lote.rent_amount),
      alquilerMoneda: moneda(lote.rent_currency),
      alquilerQqHa: lote.tenure_type === "rented" && lote.rent_qq_per_ha != null ? Number(lote.rent_qq_per_ha) : null,
      alquilerPrecio: lote.rent_price_used == null ? null : Number(lote.rent_price_used),
      alquilerMonedaPrecio: moneda(lote.rent_price_currency),
      alquilerFecha: lote.rent_price_date,
      alquilerTasa: fechaAlquiler && porFecha.has(fechaAlquiler) ? porFecha.get(fechaAlquiler)! : tasa?.tasa ?? null,
    };
  });

  const lineasLote: LineaConLote[] = (lineas ?? []).map((linea) => ({
    clave: `${linea.crop_key}-${linea.campaign_field_id ?? "cultivo"}-${linea.sort_order}-${linea.name}`,
    cultivo: linea.crop_key as CultivoClave,
    loteId: linea.campaign_field_id,
    grupo: linea.group_kind === "commercial" ? "commercial" : "direct",
    clasificacion: linea.classification,
    nombre: linea.name,
    modo: linea.mode,
    unidad: linea.input_unit,
    dosis: linea.dose_per_ha == null ? null : Number(linea.dose_per_ha),
    costoUnitario: linea.unit_cost_usd == null ? null : Number(linea.unit_cost_usd),
    porcentaje: linea.percent_rate == null ? null : Number(linea.percent_rate),
    orden: linea.sort_order,
  }));
  const fletes: FleteConLote[] = (ajustes ?? []).map((ajuste) => ({
    cultivo: ajuste.crop_key as CultivoClave,
    loteId: ajuste.campaign_field_id,
    km: ajuste.short_km == null ? KM_CORTOS_DEFAULT : Number(ajuste.short_km),
    largo: ajuste.long_ars_tn == null ? FLETE_LARGO_DEFAULT : Number(ajuste.long_ars_tn),
    tc: ajuste.fx_override != null ? Number(ajuste.fx_override) : tasa?.tasa ?? TC_REFERENCIA,
    cortoArsTn: ajuste.short_ars_tn == null ? null : Number(ajuste.short_ars_tn),
  }));

  const estructuras: EstructuraExportacion[] = lotesExport.flatMap((lote) => {
    const resuelta = estructuraParaLote({
      loteId: lote.id,
      cultivoNombre: lote.cultivo,
      lineas: lineasLote,
      fletes,
      tramos,
      kmDefault: KM_CORTOS_DEFAULT,
      largoDefault: FLETE_LARGO_DEFAULT,
      tcDefault: tasa?.tasa ?? TC_REFERENCIA,
    });
    if (!resuelta) return [];
    return [{
      loteId: lote.id,
      loteNombre: lote.nombre,
      campo: lote.campo,
      cultivo: resuelta.cultivo,
      lineas: resuelta.lineas,
      km: resuelta.km,
      largo: resuelta.largo,
      tc: resuelta.tc,
      cortoArsTn: resuelta.cortoArsTn,
      tramos: resuelta.tramos,
    }];
  });

  const indirectos: IndirectoExportacion[] = (costos ?? [])
    .filter((costo) => costo.cost_class === "indirect")
    .map((costo) => ({
      id: costo.id,
      descripcion: costo.description,
      importe: Number(costo.amount),
      moneda: costo.currency === "ARS" ? "ARS" : "USD",
      metodo: costo.allocation_method ?? "per_hectare",
      hectareasImputadas: costo.hectares_imputed == null ? null : Number(costo.hectares_imputed),
      tasa: costo.exchange_rate == null ? null : Number(costo.exchange_rate),
      fechaTasa: costo.rate_effective_date,
      asignaciones: (asignaciones ?? [])
        .filter((fila) => fila.cost_id === costo.id && fila.campaign_field_id)
        .map((fila) => ({
          loteId: fila.campaign_field_id as string,
          hectareas: fila.allocated_hectares == null ? null : Number(fila.allocated_hectares),
          porcentaje: fila.allocation_percent == null ? null : Number(fila.allocation_percent),
          produccionQq: fila.basis_production_qq == null ? null : Number(fila.basis_production_qq),
        })),
    }));

  return {
    campana: {
      id: campana.id,
      nombre: campana.name,
      inicio: campana.start_date,
      fin: campana.end_date,
      moneda: campana.base_currency,
      estado: campana.status === "closed" ? "closed" : campana.status === "active" ? "active" : "draft",
    },
    tasa,
    lotes: lotesExport,
    estructuras,
    indirectos,
    ventas: (ventasDb ?? []).flatMap((fila) => {
      const venta = ventaDesdeFila(fila);
      return venta ? [venta] : [];
    }),
    financiamientos: (financiamientosDb ?? []).flatMap((fila) => {
      const credito = financiamientoDesdeFila(fila);
      return credito ? [credito] : [];
    }),
    exportadoEn: ahora,
  };
}

export function slugCampana(nombre: string): string {
  const limpio = nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return limpio || "campana";
}
