import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import type { LoteResultado } from "@/lib/mi-campana/operacion";
import { aplicarEstructuraLote, type LoteSimulable } from "@/lib/mi-campana/simulador";
import { armarCargaCampana, campanaDesdeFila, type CampanaCargada } from "@/lib/mi-campana/armar-carga";
import { esUuid } from "@/lib/mi-campana/validar";
import { crearClienteServidor } from "@/lib/supabase/server";

export type { CampanaCargada };

export const cargarCampana = cache(async function cargarCampana(id: string) {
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
    campana: campanaDesdeFila(campana),
  };
});

export async function consultarFilasCampana(
  supabase: Awaited<ReturnType<typeof crearClienteServidor>>,
  userId: string,
  id: string,
) {
  const [
    { data: campos },
    { data: lotes },
    { data: cultivos },
    { data: planes },
    { data: costos },
    { data: asignaciones },
    { data: tasas },
    { data: lineasCosto },
    { data: ajustesFlete },
    { data: tramosFlete },
    { data: ventasDb },
    { data: calendarios },
    { data: caja },
    { data: financiamientosDb },
    { data: ventanasDb },
  ] = await Promise.all([
    supabase.from("campaign_farms").select("id, name").eq("campaign_id", id).is("deleted_at", null),
    supabase
      .from("campaign_fields")
      .select("id, name, hectares, tenure_type, campaign_farm_id, rent_unit, rent_amount, rent_currency, rent_qq_per_ha, rent_price_used, rent_price_currency, rent_price_date, rent_crop_id")
      .eq("campaign_id", id)
      .eq("user_id", userId)
      .is("deleted_at", null),
    supabase.from("crops").select("id, name").eq("active", true).is("deleted_at", null),
    supabase
      .from("crop_plans")
      .select("id, campaign_field_id, crop_id, expected_yield, expected_price, price_currency")
      .eq("campaign_id", id)
      .is("deleted_at", null),
    supabase.from("costs").select("id, cost_class, currency, exchange_rate, rate_effective_date").eq("campaign_id", id).is("deleted_at", null),
    supabase.from("cost_allocations").select("cost_id, campaign_field_id, allocated_amount").eq("campaign_id", id).is("deleted_at", null),
    supabase.from("exchange_rates").select("rate, effective_date").eq("campaign_id", id).is("deleted_at", null).order("effective_date", { ascending: false }),
    supabase
      .from("campaign_cost_lines")
      .select("crop_key, campaign_field_id, group_kind, classification, name, mode, input_unit, dose_per_ha, unit_cost_usd, percent_rate, sort_order")
      .eq("campaign_id", id)
      .eq("user_id", userId)
      .is("deleted_at", null),
    supabase
      .from("campaign_freight_settings")
      .select("crop_key, campaign_field_id, short_km, long_ars_tn, fx_override, short_ars_tn")
      .eq("campaign_id", id)
      .eq("user_id", userId)
      .is("deleted_at", null),
    supabase.from("campaign_freight_brackets").select("km_from, km_to, rate_ars_tn").eq("campaign_id", id).eq("user_id", userId).is("deleted_at", null),
    supabase
      .from("campaign_sales")
      .select("id, crop_id, sale_date, collection_date, modality, quantity_tn, currency, unit_price, fixed_at, counterparty, notes")
      .eq("campaign_id", id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("sale_date", { ascending: false }),
    supabase
      .from("campaign_payment_calendars")
      .select("rubro, months")
      .eq("campaign_id", id)
      .eq("user_id", userId)
      .is("deleted_at", null),
    supabase
      .from("campaign_cash_settings")
      .select("stock_collection_month")
      .eq("campaign_id", id)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("campaign_financings")
      .select("id, kind, name, amount, currency, tna, disbursement_date, maturity_date, payment_system, notes")
      .eq("campaign_id", id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("disbursement_date", { ascending: true }),
    supabase
      .from("campaign_crop_windows")
      .select("crop_id, variant, planting_month, harvest_month")
      .eq("campaign_id", id)
      .eq("user_id", userId)
      .is("deleted_at", null),
  ]);
  return {
    campos,
    lotes,
    cultivos,
    planes,
    costos,
    asignaciones,
    tasas,
    lineasCosto,
    ajustesFlete,
    tramosFlete,
    ventasDb,
    calendarios,
    caja,
    financiamientosDb,
    ventanasDb,
  };
}

export const cargarLotesSimulables = cache(async function cargarLotesSimulables(id: string) {
  const { supabase, userId, campana } = await cargarCampana(id);
  return armarCargaCampana(campana, await consultarFilasCampana(supabase, userId, id));
});

export function lotesConEstructura(lotes: LoteSimulable[]): LoteResultado[] {
  const usaRubros = lotes.some((lote) => (lote.estructura?.lineas.length ?? 0) > 0);
  return lotes.map((lote) => aplicarEstructuraLote(usaRubros ? { ...lote, directos: [] } : lote));
}
