import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import VistaCostos from "@/components/mi-campana/VistaCostos";
import VistaEstructura, { type LineaGuardada } from "@/components/mi-campana/VistaEstructura";
import { FLETE_LARGO_DEFAULT, KM_CORTOS_DEFAULT, TC_REFERENCIA, type CultivoClave, type TramoFlete } from "@/lib/mi-campana/estructura";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function CostosPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ cultivo?: string }>;
}) {
  const { id } = await params;
  const consulta = await searchParams;
  const cultivoInicial: CultivoClave = consulta.cultivo === "soja" || consulta.cultivo === "trigo" ? consulta.cultivo : "maiz";
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const { data: campana } = await supabase.from("campaigns").select("id").eq("id", id).eq("user_id", auth.user.id).is("deleted_at", null).maybeSingle();
  if (!campana) notFound();
  const { data: campos } = await supabase.from("campaign_farms").select("id, name").eq("campaign_id", id).is("deleted_at", null);
  const { data: lotes } = await supabase
    .from("campaign_fields")
    .select("id, name, hectares, tenure_type, campaign_farm_id, rent_unit, rent_amount, rent_currency, rent_qq_per_ha")
    .eq("campaign_id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null);
  const { data: planes } = await supabase.from("crop_plans").select("campaign_field_id, expected_yield").eq("campaign_id", id).is("deleted_at", null);
  const { data: costos } = await supabase
    .from("costs")
    .select("id, description, amount, currency, unit_type, cost_class, allocation_method")
    .eq("campaign_id", id)
    .is("deleted_at", null);
  const nombres = new Map((campos ?? []).map((campo) => [campo.id, campo.name]));
  const { data: lineas } = await supabase
    .from("campaign_cost_lines")
    .select("id, crop_key, group_kind, classification, name, mode, input_unit, dose_per_ha, unit_cost_usd, percent_rate, sort_order")
    .eq("campaign_id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null)
    .order("sort_order");
  const { data: ajustes } = await supabase
    .from("campaign_freight_settings")
    .select("crop_key, short_km, long_ars_tn, fx_override")
    .eq("campaign_id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null);
  const { data: tramosDb } = await supabase
    .from("campaign_freight_brackets")
    .select("km_from, km_to, rate_ars_tn")
    .eq("campaign_id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null)
    .order("km_from");
  const { data: tasas } = await supabase
    .from("exchange_rates")
    .select("rate")
    .eq("campaign_id", id)
    .is("deleted_at", null)
    .order("effective_date", { ascending: false })
    .limit(1);
  const ajuste = (ajustes ?? []).find((item) => item.crop_key === cultivoInicial);
  const tc = ajuste?.fx_override != null ? Number(ajuste.fx_override) : tasas?.[0]?.rate != null ? Number(tasas[0].rate) : TC_REFERENCIA;
  const tramos: TramoFlete[] = (tramosDb ?? []).map((tramo) => ({
    desde: Number(tramo.km_from),
    hasta: tramo.km_to == null ? Number(tramo.km_from) : Number(tramo.km_to),
    tarifa: Number(tramo.rate_ars_tn),
  }));
  const lineasVista: LineaGuardada[] = (lineas ?? []).map((linea) => ({
    id: linea.id,
    cultivo: linea.crop_key as CultivoClave,
    clave: linea.id,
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
  return (
    <>
      <VistaEstructura
        campanaId={id}
        cultivoInicial={cultivoInicial}
        lineas={lineasVista}
        tramos={tramos}
        km={ajuste?.short_km == null ? KM_CORTOS_DEFAULT : Number(ajuste.short_km)}
        largo={ajuste?.long_ars_tn == null ? FLETE_LARGO_DEFAULT : Number(ajuste.long_ars_tn)}
        tc={tc}
      />
    <Suspense fallback={<p className="mc-note">Cargando costos…</p>}>
      <VistaCostos
        campanaId={id}
        costos={(costos ?? [])
          .filter((costo) => costo.cost_class === "direct" || costo.cost_class === "indirect")
          .map((costo) => ({
            id: costo.id,
            clase: costo.cost_class,
            descripcion: costo.description,
            importe: Number(costo.amount),
            moneda: costo.currency,
            unidad: costo.unit_type,
            metodo: costo.allocation_method,
          }))}
        lotes={(lotes ?? []).map((lote) => {
          const plan = (planes ?? []).find((item) => item.campaign_field_id === lote.id);
          const ha = lote.hectares == null ? null : Number(lote.hectares);
          return {
            id: lote.id,
            farmId: lote.campaign_farm_id,
            nombre: lote.name,
            campo: nombres.get(lote.campaign_farm_id) ?? "",
            hectareas: ha,
            tenencia: lote.tenure_type,
            produccionQq: plan?.expected_yield != null && ha != null ? Number(plan.expected_yield) * ha : null,
            alquiler: lote.rent_unit ?? "",
          };
        })}
        contratos={(lotes ?? [])
          .filter((lote) => lote.tenure_type === "rented")
          .map((lote) => ({
            nombre: lote.name,
            detalle: describirAlquiler(lote.rent_unit, lote.rent_amount, lote.rent_currency, lote.rent_qq_per_ha),
          }))}
      />
    </Suspense>
    </>
  );
}

function describirAlquiler(unidad: string | null, importe: number | null, moneda: string | null, qq: number | null) {
  if (unidad === "per_qq_ha") return qq == null ? "qq/ha sin cantidad" : `${qq} qq/ha`;
  if (unidad === "per_ha") return `${importe ?? "s/d"} ${moneda ?? ""} por ha`;
  if (unidad === "total") return `${importe ?? "s/d"} ${moneda ?? ""} total`;
  return "Sin contrato";
}
