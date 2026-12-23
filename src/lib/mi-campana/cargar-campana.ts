import { notFound, redirect } from "next/navigation";
import { FUENTE_A3500, type Moneda, type TasaCambio } from "@/lib/economics/types";
import {
  FLETE_LARGO_DEFAULT,
  KM_CORTOS_DEFAULT,
  TC_REFERENCIA,
  type CultivoClave,
  type TramoFlete,
} from "@/lib/mi-campana/estructura";
import type { LoteResultado } from "@/lib/mi-campana/operacion";
import { estructuraParaLote, type FleteConLote, type LineaConLote } from "@/lib/mi-campana/estructura-por-lote";
import { aplicarPrecioComercial, ventaDesdeFila, type ContextoComercial, type VentaGrano } from "@/lib/mi-campana/comercializacion";
import { aplicarEstructuraLote, type LoteSimulable } from "@/lib/mi-campana/simulador";
import { esUuid } from "@/lib/mi-campana/validar";
import { crearClienteServidor } from "@/lib/supabase/server";

export type CampanaCargada = {
  id: string;
  nombre: string;
  inicio: string | null;
  fin: string | null;
  moneda: string;
  estado: "draft" | "active" | "closed";
};

export async function cargarCampana(id: string) {
  if (!esUuid(id)) notFound();
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const { data: campana } = await supabase
    .from("campaigns")
    .select("id, name, start_date, end_date, base_currency, status")
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!campana) notFound();
  return {
    supabase,
    userId: auth.user.id,
    campana: {
      id: campana.id,
      nombre: campana.name,
      inicio: campana.start_date,
      fin: campana.end_date,
      moneda: campana.base_currency,
      estado: campana.status === "closed" ? "closed" : campana.status === "active" ? "active" : "draft",
    } satisfies CampanaCargada,
  };
}

export async function cargarLotesSimulables(id: string): Promise<{
  campana: CampanaCargada;
  lotes: LoteSimulable[];
  tasaGeneral: TasaCambio | null;
  planesArs: boolean;
  ventas: VentaGrano[];
  comercial: ContextoComercial;
}> {
  const { supabase, userId, campana } = await cargarCampana(id);
  const { data: campos } = await supabase.from("campaign_farms").select("id, name").eq("campaign_id", id).is("deleted_at", null);
  const { data: lotes } = await supabase
    .from("campaign_fields")
    .select("id, name, hectares, tenure_type, campaign_farm_id, rent_unit, rent_amount, rent_currency, rent_qq_per_ha, rent_price_used, rent_price_currency, rent_price_date, rent_crop_id")
    .eq("campaign_id", id)
    .eq("user_id", userId)
    .is("deleted_at", null);
  const { data: cultivos } = await supabase.from("crops").select("id, name").eq("active", true).is("deleted_at", null);
  const { data: planes } = await supabase
    .from("crop_plans")
    .select("id, campaign_field_id, crop_id, expected_yield, expected_price, price_currency")
    .eq("campaign_id", id)
    .is("deleted_at", null);
  const { data: costos } = await supabase
    .from("costs")
    .select("id, cost_class, currency, exchange_rate, rate_effective_date")
    .eq("campaign_id", id)
    .is("deleted_at", null);
  const { data: asignaciones } = await supabase
    .from("cost_allocations")
    .select("cost_id, campaign_field_id, allocated_amount")
    .eq("campaign_id", id)
    .is("deleted_at", null);
  const { data: tasas } = await supabase
    .from("exchange_rates")
    .select("rate, effective_date")
    .eq("campaign_id", id)
    .is("deleted_at", null)
    .order("effective_date", { ascending: false });
  const { data: lineasCosto } = await supabase
    .from("campaign_cost_lines")
    .select("crop_key, campaign_field_id, group_kind, classification, name, mode, input_unit, dose_per_ha, unit_cost_usd, percent_rate, sort_order")
    .eq("campaign_id", id)
    .eq("user_id", userId)
    .is("deleted_at", null);
  const { data: ajustesFlete } = await supabase
    .from("campaign_freight_settings")
    .select("crop_key, campaign_field_id, short_km, long_ars_tn, fx_override, short_ars_tn")
    .eq("campaign_id", id)
    .eq("user_id", userId)
    .is("deleted_at", null);
  const { data: tramosFlete } = await supabase
    .from("campaign_freight_brackets")
    .select("km_from, km_to, rate_ars_tn")
    .eq("campaign_id", id)
    .eq("user_id", userId)
    .is("deleted_at", null);
  const { data: ventasDb } = await supabase
    .from("campaign_sales")
    .select("id, crop_id, sale_date, modality, quantity_tn, currency, unit_price, fixed_at, counterparty, notes")
    .eq("campaign_id", id)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("sale_date", { ascending: false });
  const nombresCampo = new Map((campos ?? []).map((campo) => [campo.id, campo.name]));
  const nombresCultivo = new Map((cultivos ?? []).map((cultivo) => [cultivo.id, cultivo.name]));
  const costosPorId = new Map((costos ?? []).map((costo) => [costo.id, costo]));
  const ultima = (tasas ?? [])[0];
  const tasaGeneral: TasaCambio | null = ultima
    ? { tasa: Number(ultima.rate), fecha: ultima.effective_date, unidad: "ARS/USD", fuente: FUENTE_A3500 }
    : null;
  const porFecha = new Map((tasas ?? []).map((tasa) => [tasa.effective_date, Number(tasa.rate)]));
  const tramos: TramoFlete[] = (tramosFlete ?? []).map((tramo) => ({
    desde: Number(tramo.km_from),
    hasta: tramo.km_to == null ? Number(tramo.km_from) : Number(tramo.km_to),
    tarifa: Number(tramo.rate_ars_tn),
  }));
  const lineas: LineaConLote[] = (lineasCosto ?? []).map((linea) => ({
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
  const fletes: FleteConLote[] = (ajustesFlete ?? []).map((ajuste) => ({
    cultivo: ajuste.crop_key as CultivoClave,
    loteId: ajuste.campaign_field_id,
    km: ajuste.short_km == null ? KM_CORTOS_DEFAULT : Number(ajuste.short_km),
    largo: ajuste.long_ars_tn == null ? FLETE_LARGO_DEFAULT : Number(ajuste.long_ars_tn),
    tc: ajuste.fx_override != null ? Number(ajuste.fx_override) : tasaGeneral?.tasa ?? TC_REFERENCIA,
    cortoArsTn: ajuste.short_ars_tn == null ? null : Number(ajuste.short_ars_tn),
  }));
  const lotesSimulables: LoteSimulable[] = (lotes ?? []).map((lote) => {
    const plan = (planes ?? []).find((item) => item.campaign_field_id === lote.id);
    const partes = (asignaciones ?? []).filter((fila) => fila.campaign_field_id === lote.id);
    const cultivo = plan ? nombresCultivo.get(plan.crop_id) ?? null : null;
    const estructura = estructuraParaLote({
      loteId: lote.id,
      cultivoNombre: cultivo,
      lineas,
      fletes,
      tramos,
      kmDefault: KM_CORTOS_DEFAULT,
      largoDefault: FLETE_LARGO_DEFAULT,
      tcDefault: tasaGeneral?.tasa ?? TC_REFERENCIA,
    });
    const fechaAlquiler = lote.rent_price_date;
    const tasaAlquiler = fechaAlquiler && porFecha.has(fechaAlquiler) ? tasaEn(fechaAlquiler, porFecha.get(fechaAlquiler)!) : null;
    const base: LoteResultado = {
      id: lote.id,
      nombre: lote.name,
      campo: nombresCampo.get(lote.campaign_farm_id) ?? "",
      hectareas: lote.hectares == null ? null : Number(lote.hectares),
      cropId: plan?.crop_id ?? null,
      cultivo,
      tenencia: lote.tenure_type === "rented" ? "rented" : "own",
      rindeQqHa: plan?.expected_yield == null ? null : Number(plan.expected_yield),
      precio: plan?.expected_price == null ? null : Number(plan.expected_price),
      monedaPrecio: plan?.price_currency === "ARS" || plan?.price_currency === "USD" ? plan.price_currency : null,
      tasaPrecio: plan?.price_currency === "ARS" ? tasaGeneral : null,
      directos: partes
        .map((fila) => ({ fila, costo: costosPorId.get(fila.cost_id) }))
        .filter((item) => item.costo?.cost_class === "direct")
        .map((item) => partida(item.fila.allocated_amount, item.costo)),
      indirectos: partes
        .map((fila) => ({ fila, costo: costosPorId.get(fila.cost_id) }))
        .filter((item) => item.costo?.cost_class === "indirect")
        .map((item) => partida(item.fila.allocated_amount, item.costo)),
      alquiler:
        lote.tenure_type === "rented"
          ? {
              unidad: lote.rent_unit,
              importe: lote.rent_amount == null ? null : Number(lote.rent_amount),
              moneda: moneda(lote.rent_currency),
              qqHa: lote.rent_qq_per_ha == null ? null : Number(lote.rent_qq_per_ha),
              precio: lote.rent_price_used == null ? null : Number(lote.rent_price_used),
              monedaPrecio: moneda(lote.rent_price_currency),
              fecha: lote.rent_price_date,
              grano: lote.rent_crop_id,
              tasa: tasaAlquiler,
            }
          : null,
    };
    return {
      ...base,
      planId: plan?.id ?? null,
      estructura: estructura
        ? {
            cultivo: estructura.cultivo,
            lineas: estructura.lineas,
            km: estructura.km,
            largo: estructura.largo,
            tc: estructura.tc,
            tramos: estructura.tramos,
            cortoArsTn: estructura.cortoArsTn,
          }
        : null,
    };
  });
  const usaRubros = lotesSimulables.some((lote) => (lote.estructura?.lineas.length ?? 0) > 0);
  const lotesListos = usaRubros ? lotesSimulables.map((lote) => ({ ...lote, directos: [] })) : lotesSimulables;
  const ventas = (ventasDb ?? []).flatMap((fila) => {
    const venta = ventaDesdeFila(fila);
    return venta ? [venta] : [];
  });
  return {
    campana,
    lotes: lotesListos,
    tasaGeneral,
    planesArs: (planes ?? []).some((plan) => plan.price_currency === "ARS"),
    ventas,
    comercial: { ventas, tasa: tasaGeneral, lotesCampana: lotesListos },
  };
}

export function lotesConEstructura(lotes: LoteSimulable[], comercial?: ContextoComercial | null): LoteResultado[] {
  const conPrecio = aplicarPrecioComercial(lotes, comercial ? { ...comercial, lotesCampana: comercial.lotesCampana ?? lotes } : null);
  const usaRubros = conPrecio.some((lote) => (lote.estructura?.lineas.length ?? 0) > 0);
  return conPrecio.map((lote) => aplicarEstructuraLote(usaRubros ? { ...lote, directos: [] } : lote));
}

function moneda(valor: string | null): Moneda | null {
  return valor === "ARS" || valor === "USD" ? valor : null;
}

function tasaEn(fecha: string, tasa: number): TasaCambio {
  return { tasa, fecha, unidad: "ARS/USD", fuente: FUENTE_A3500 };
}

function partida(
  importe: number,
  costo: { currency: string; exchange_rate: number | null; rate_effective_date: string | null } | undefined,
) {
  return {
    importe: Number(importe),
    moneda: (costo?.currency === "ARS" ? "ARS" : "USD") as Moneda,
    unidad: "total" as const,
    tasa: costo?.exchange_rate == null ? null : Number(costo.exchange_rate),
    fecha: costo?.rate_effective_date ?? null,
  };
}
