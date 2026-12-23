import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import VistaCostos from "@/components/mi-campana/VistaCostos";
import { type LineaGuardada, type LoteEstructuraVista } from "@/components/mi-campana/VistaEstructura";
import { FLETE_LARGO_DEFAULT, KM_CORTOS_DEFAULT, TC_REFERENCIA, claveCultivo, type CultivoClave, type TramoFlete } from "@/lib/mi-campana/estructura";
import { estructuraParaLote, type FleteConLote, type LineaConLote } from "@/lib/mi-campana/estructura-por-lote";
import { textoTarjetaUsd, totalesTarjetasCostos } from "@/lib/mi-campana/operacion";
import { FUENTE_A3500, type Moneda, type TasaCambio } from "@/lib/economics/types";
import { esUuid } from "@/lib/mi-campana/validar";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function CostosPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lote?: string }>;
}) {
  const { id } = await params;
  if (!esUuid(id)) notFound();
  const consulta = await searchParams;
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const { data: campana } = await supabase.from("campaigns").select("id, status").eq("id", id).eq("user_id", auth.user.id).is("deleted_at", null).maybeSingle();
  if (!campana) notFound();
  const { data: campos } = await supabase.from("campaign_farms").select("id, name").eq("campaign_id", id).is("deleted_at", null);
  const { data: lotes } = await supabase
    .from("campaign_fields")
    .select("id, name, hectares, tenure_type, campaign_farm_id, rent_unit, rent_amount, rent_currency, rent_qq_per_ha, rent_price_used, rent_price_currency, rent_price_date, rent_crop_id")
    .eq("campaign_id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null);
  const { data: planes } = await supabase
    .from("crop_plans")
    .select("campaign_field_id, crop_id, expected_yield, expected_price, price_currency")
    .eq("campaign_id", id)
    .is("deleted_at", null);
  const { data: cultivos } = await supabase.from("crops").select("id, name").eq("active", true).is("deleted_at", null);
  const { data: costos } = await supabase
    .from("costs")
    .select("id, description, amount, currency, unit_type, cost_class, allocation_method, exchange_rate, rate_effective_date, campaign_field_id")
    .eq("campaign_id", id)
    .is("deleted_at", null);
  const nombres = new Map((campos ?? []).map((campo) => [campo.id, campo.name]));
  const { data: lineas } = await supabase
    .from("campaign_cost_lines")
    .select("id, crop_key, campaign_field_id, group_kind, classification, name, mode, input_unit, dose_per_ha, unit_cost_usd, percent_rate, sort_order")
    .eq("campaign_id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null)
    .order("sort_order");
  const { data: ajustes } = await supabase
    .from("campaign_freight_settings")
    .select("crop_key, campaign_field_id, short_km, long_ars_tn, fx_override, short_ars_tn")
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
    .select("rate, effective_date")
    .eq("campaign_id", id)
    .is("deleted_at", null)
    .order("effective_date", { ascending: false });
  const { data: asignaciones } = await supabase
    .from("cost_allocations")
    .select("cost_id, allocated_hectares, campaign_field_id")
    .eq("campaign_id", id)
    .is("deleted_at", null);
  const tasaUltima: TasaCambio | null = tasas?.[0]
    ? { tasa: Number(tasas[0].rate), fecha: tasas[0].effective_date, unidad: "ARS/USD", fuente: FUENTE_A3500 }
    : null;
  const porFecha = new Map((tasas ?? []).map((tasa) => [tasa.effective_date, Number(tasa.rate)]));
  const nombresCultivo = new Map((cultivos ?? []).map((cultivo) => [cultivo.id, cultivo.name]));
  const hectareasCampo = new Map((lotes ?? []).map((lote) => [lote.id, lote.hectares == null ? null : Number(lote.hectares)]));
  const tramos: TramoFlete[] = (tramosDb ?? []).map((tramo) => ({
    desde: Number(tramo.km_from),
    hasta: tramo.km_to == null ? Number(tramo.km_from) : Number(tramo.km_to),
    tarifa: Number(tramo.rate_ars_tn),
  }));
  const lineasLote: LineaConLote[] = (lineas ?? []).map((linea) => ({
    id: linea.id,
    clave: linea.id,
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
    tc: ajuste.fx_override != null ? Number(ajuste.fx_override) : tasaUltima?.tasa ?? TC_REFERENCIA,
    cortoArsTn: ajuste.short_ars_tn == null ? null : Number(ajuste.short_ars_tn),
  }));
  const lotesEstructura: LoteEstructuraVista[] = (lotes ?? []).map((lote) => {
    const plan = (planes ?? []).find((item) => item.campaign_field_id === lote.id);
    const cultivoNombre = plan ? nombresCultivo.get(plan.crop_id) ?? null : null;
    const resuelta = estructuraParaLote({
      loteId: lote.id,
      cultivoNombre,
      lineas: lineasLote,
      fletes,
      tramos,
      kmDefault: KM_CORTOS_DEFAULT,
      largoDefault: FLETE_LARGO_DEFAULT,
      tcDefault: tasaUltima?.tasa ?? TC_REFERENCIA,
    });
    const precioT = plan?.expected_price == null ? null : Number(plan.expected_price);
    const moneda = plan?.price_currency === "ARS" || plan?.price_currency === "USD" ? plan.price_currency : null;
    const precioUsdT = precioT == null || !moneda ? null : moneda === "USD" ? precioT : tasaUltima ? precioT / tasaUltima.tasa : null;
    return {
      id: lote.id,
      nombre: lote.name,
      campo: nombres.get(lote.campaign_farm_id) ?? "",
      cultivo: cultivoNombre,
      cultivoClave: cultivoNombre ? claveCultivo(cultivoNombre) : null,
      rindeQqHa: plan?.expected_yield == null ? null : Number(plan.expected_yield),
      precioQq: precioUsdT == null ? null : precioUsdT / 10,
      monedaPrecio: precioUsdT == null ? moneda : "USD",
      lineas: (resuelta?.lineas ?? []).map((linea) => ({
        ...(linea as LineaGuardada),
        id: (linea as LineaConLote).id ?? linea.clave,
        cultivo: resuelta?.cultivo ?? "maiz",
        loteId: lote.id,
      })),
      km: resuelta?.km ?? KM_CORTOS_DEFAULT,
      largo: resuelta?.largo ?? FLETE_LARGO_DEFAULT,
      tc: resuelta?.tc ?? tasaUltima?.tasa ?? TC_REFERENCIA,
      cortoManual: resuelta?.cortoArsTn ?? null,
    };
  });
  const estructuras = lotesEstructura.flatMap((lote) => {
    if (!lote.cultivoClave || lote.lineas.length === 0) return [];
    return [{
      loteId: lote.id,
      cultivo: lote.cultivoClave,
      lineas: lote.lineas,
      km: lote.km,
      largo: lote.largo,
      tc: lote.tc,
      tramos,
      cortoArsTn: lote.cortoManual,
    }];
  });
  const loteInicial = lotesEstructura.some((lote) => lote.id === consulta.lote) ? consulta.lote! : lotesEstructura[0]?.id ?? "";
  const totales = totalesTarjetasCostos({
    tasaA3500: tasaUltima,
    estructuras,
    costos: (costos ?? [])
      .filter((costo) => costo.cost_class === "direct" || costo.cost_class === "indirect")
      .map((costo) => ({
        clase: costo.cost_class as "direct" | "indirect",
        importe: Number(costo.amount),
        moneda: (costo.currency === "ARS" ? "ARS" : "USD") as Moneda,
        unidad: (costo.unit_type === "per_ha" ? "per_ha" : "total") as "per_ha" | "total",
        tasa: costo.exchange_rate == null ? null : Number(costo.exchange_rate),
        fechaTasa: costo.rate_effective_date,
        hectareas: hectareasDeCosto(costo.id, costo.campaign_field_id, asignaciones ?? [], hectareasCampo),
      })),
    lotes: (lotes ?? []).map((lote) => {
      const plan = (planes ?? []).find((item) => item.campaign_field_id === lote.id);
      const fecha = lote.rent_price_date;
      const tasaFecha = fecha && porFecha.has(fecha) ? porFecha.get(fecha)! : null;
      const dinero = lote.rent_unit === "per_ha" || lote.rent_unit === "total";
      return {
        id: lote.id,
        hectareas: lote.hectares == null ? null : Number(lote.hectares),
        tenencia: lote.tenure_type === "rented" ? ("rented" as const) : ("own" as const),
        cultivo: plan ? nombresCultivo.get(plan.crop_id) ?? null : null,
        rindeQqHa: plan?.expected_yield == null ? null : Number(plan.expected_yield),
        precio: plan?.expected_price == null ? null : Number(plan.expected_price),
        monedaPrecio: plan?.price_currency === "ARS" || plan?.price_currency === "USD" ? plan.price_currency : null,
        alquiler:
          lote.tenure_type === "rented"
            ? {
                unidad: lote.rent_unit,
                importe: lote.rent_amount == null ? null : Number(lote.rent_amount),
                moneda: lote.rent_currency === "ARS" || lote.rent_currency === "USD" ? lote.rent_currency : null,
                qqHa: lote.rent_qq_per_ha == null ? null : Number(lote.rent_qq_per_ha),
                precio: lote.rent_price_used == null ? null : Number(lote.rent_price_used),
                monedaPrecio: lote.rent_price_currency === "ARS" || lote.rent_price_currency === "USD" ? lote.rent_price_currency : null,
                fecha,
                grano: lote.rent_crop_id,
                tasa:
                  lote.rent_unit === "per_qq_ha" && tasaFecha && fecha
                    ? { tasa: tasaFecha, fecha, unidad: "ARS/USD" as const, fuente: FUENTE_A3500 }
                    : dinero && tasaUltima
                      ? tasaUltima
                      : null,
              }
            : null,
      };
    }),
  });
  const tarjetaDirectos = textoTarjetaUsd(totales.directosUsd, totales.hectareas);
  const tarjetaAlquiler = textoTarjetaUsd(totales.alquilerUsd, totales.hectareas);
  const tarjetaIndirectos = textoTarjetaUsd(totales.indirectosUsd, totales.hectareas);
  return (
    <Suspense fallback={<p className="mc-note">Cargando costos…</p>}>
      <VistaCostos
        campanaId={id}
        cerrada={campana.status === "closed"}
        estructura={{
          loteInicial,
          lotes: lotesEstructura,
          tramos,
        }}
        costos={(costos ?? [])
          .filter((costo) => costo.cost_class === "indirect")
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
        tarjetas={{
          directos: tarjetaDirectos.valor,
          directosHa: tarjetaDirectos.detalle,
          alquileres: tarjetaAlquiler.valor,
          alquileresHa: tarjetaAlquiler.detalle,
          indirectos: tarjetaIndirectos.valor,
          indirectosHa: tarjetaIndirectos.detalle,
        }}
      />
    </Suspense>
  );
}

function hectareasDeCosto(
  costoId: string,
  campoId: string | null,
  asignaciones: { cost_id: string; allocated_hectares: number | null; campaign_field_id: string | null }[],
  hectareasCampo: Map<string, number | null>,
) {
  const delCosto = asignaciones.filter((fila) => fila.cost_id === costoId);
  const suma = delCosto.reduce((total, fila) => total + (fila.allocated_hectares == null ? 0 : Number(fila.allocated_hectares)), 0);
  if (suma > 0) return suma;
  if (campoId && hectareasCampo.get(campoId)) return hectareasCampo.get(campoId) ?? null;
  const campo = delCosto.find((fila) => fila.campaign_field_id)?.campaign_field_id;
  return campo ? hectareasCampo.get(campo) ?? null : null;
}

function describirAlquiler(unidad: string | null, importe: number | null, moneda: string | null, qq: number | null) {
  if (unidad === "per_qq_ha") return qq == null ? "qq/ha sin cantidad" : `${qq} qq/ha`;
  if (unidad === "per_ha") return `${importe ?? "s/d"} ${moneda ?? ""} por ha`;
  if (unidad === "total") return `${importe ?? "s/d"} ${moneda ?? ""} total`;
  return "Sin contrato";
}
