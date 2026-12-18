import { notFound, redirect } from "next/navigation";
import KpiStrip from "@/components/mi-campana/KpiStrip";
import TablaResultados from "@/components/mi-campana/TablaResultados";
import { presentar } from "@/lib/economics/conversions";
import { armarResultados, type LoteResultado } from "@/lib/mi-campana/operacion";
import {
  FLETE_LARGO_DEFAULT,
  KM_CORTOS_DEFAULT,
  TC_REFERENCIA,
  calcularEstructura,
  claveCultivo,
  desgloseFlete,
  type CultivoClave,
  type LineaEstructura,
  type TramoFlete,
} from "@/lib/mi-campana/estructura";
import { FUENTE_A3500, type Moneda, type TasaCambio } from "@/lib/economics/types";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function ResultadosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const { data: campana } = await supabase
    .from("campaigns")
    .select("id, base_currency")
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!campana) notFound();
  const { data: campos } = await supabase.from("campaign_farms").select("id, name").eq("campaign_id", id).is("deleted_at", null);
  const { data: lotes } = await supabase
    .from("campaign_fields")
    .select("id, name, hectares, tenure_type, campaign_farm_id, rent_unit, rent_amount, rent_currency, rent_qq_per_ha, rent_price_used, rent_price_currency, rent_price_date, rent_crop_id")
    .eq("campaign_id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null);
  const { data: cultivos } = await supabase.from("crops").select("id, name").eq("active", true).is("deleted_at", null);
  const { data: planes } = await supabase
    .from("crop_plans")
    .select("campaign_field_id, crop_id, expected_yield, expected_price, price_currency")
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
  const nombresCampo = new Map((campos ?? []).map((campo) => [campo.id, campo.name]));
  const nombresCultivo = new Map((cultivos ?? []).map((cultivo) => [cultivo.id, cultivo.name]));
  const costosPorId = new Map((costos ?? []).map((costo) => [costo.id, costo]));
  const ultima = (tasas ?? [])[0];
  const tasaGeneral: TasaCambio | null = ultima
    ? { tasa: Number(ultima.rate), fecha: ultima.effective_date, unidad: "ARS/USD", fuente: FUENTE_A3500 }
    : null;
  const porFecha = new Map((tasas ?? []).map((tasa) => [tasa.effective_date, Number(tasa.rate)]));
  const entrada: LoteResultado[] = (lotes ?? []).map((lote) => {
    const plan = (planes ?? []).find((item) => item.campaign_field_id === lote.id);
    const partes = (asignaciones ?? []).filter((fila) => fila.campaign_field_id === lote.id);
    const directos = partes
      .map((fila) => ({ fila, costo: costosPorId.get(fila.cost_id) }))
      .filter((item) => item.costo?.cost_class === "direct")
      .map((item) => partida(item.fila.allocated_amount, item.costo));
    const indirectos = partes
      .map((fila) => ({ fila, costo: costosPorId.get(fila.cost_id) }))
      .filter((item) => item.costo?.cost_class === "indirect")
      .map((item) => partida(item.fila.allocated_amount, item.costo));
    const fechaAlquiler = lote.rent_price_date;
    const tasaAlquiler = fechaAlquiler && porFecha.has(fechaAlquiler) ? tasaEn(fechaAlquiler, porFecha.get(fechaAlquiler)!) : null;
    return {
      id: lote.id,
      nombre: lote.name,
      campo: nombresCampo.get(lote.campaign_farm_id) ?? "",
      hectareas: lote.hectares == null ? null : Number(lote.hectares),
      cultivo: plan ? nombresCultivo.get(plan.crop_id) ?? null : null,
      tenencia: lote.tenure_type === "rented" ? "rented" : "own",
      rindeQqHa: plan?.expected_yield == null ? null : Number(plan.expected_yield),
      precio: plan?.expected_price == null ? null : Number(plan.expected_price),
      monedaPrecio: plan?.price_currency === "ARS" || plan?.price_currency === "USD" ? plan.price_currency : null,
      tasaPrecio: plan?.price_currency === "ARS" ? tasaGeneral : null,
      directos,
      indirectos,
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
  });
  const { data: lineasCosto } = await supabase
    .from("campaign_cost_lines")
    .select("crop_key, group_kind, classification, name, mode, input_unit, dose_per_ha, unit_cost_usd, percent_rate, sort_order")
    .eq("campaign_id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null);
  const { data: ajustesFlete } = await supabase
    .from("campaign_freight_settings")
    .select("crop_key, short_km, long_ars_tn, fx_override")
    .eq("campaign_id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null);
  const { data: tramosFlete } = await supabase
    .from("campaign_freight_brackets")
    .select("km_from, km_to, rate_ars_tn")
    .eq("campaign_id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null);
  const tramos: TramoFlete[] = (tramosFlete ?? []).map((tramo) => ({
    desde: Number(tramo.km_from),
    hasta: tramo.km_to == null ? Number(tramo.km_from) : Number(tramo.km_to),
    tarifa: Number(tramo.rate_ars_tn),
  }));
  const porCultivo = new Map<CultivoClave, LineaEstructura[]>();
  for (const linea of lineasCosto ?? []) {
    const clave = linea.crop_key as CultivoClave;
    const lista = porCultivo.get(clave) ?? [];
    lista.push({
      clave: `${linea.crop_key}-${linea.sort_order}-${linea.name}`,
      grupo: linea.group_kind === "commercial" ? "commercial" : "direct",
      clasificacion: linea.classification,
      nombre: linea.name,
      modo: linea.mode,
      unidad: linea.input_unit,
      dosis: linea.dose_per_ha == null ? null : Number(linea.dose_per_ha),
      costoUnitario: linea.unit_cost_usd == null ? null : Number(linea.unit_cost_usd),
      porcentaje: linea.percent_rate == null ? null : Number(linea.percent_rate),
      orden: linea.sort_order,
    });
    porCultivo.set(clave, lista);
  }
  const conEstructura = entrada.map((lote) => aplicarEstructura(lote, porCultivo, ajustesFlete ?? [], tramos, tasaGeneral?.tasa ?? TC_REFERENCIA));
  const calculo = armarResultados(conEstructura);
  const avisos = [...calculo.avisos];
  if ((planes ?? []).some((plan) => plan.price_currency === "ARS")) {
    avisos.unshift(
      tasaGeneral
        ? `Los precios en pesos usan la cotización A3500 del ${tasaGeneral.fecha}.`
        : "Hay precios en pesos y la campaña no tiene una cotización A3500 cargada.",
    );
  }
  const ingreso = calculo.filas.reduce((suma, fila) => suma + fila.ingreso, 0);
  const margen = calculo.filas.reduce((suma, fila) => suma + fila.margenBruto, 0);
  const resultado = calculo.filas.reduce((suma, fila) => suma + fila.resultado, 0);
  return (
    <>
      <KpiStrip
        items={[
          { etiqueta: "Ingresos USD", valor: presentar(ingreso, 2) },
          { etiqueta: "Margen bruto", valor: presentar(margen, 2) },
          { etiqueta: "Resultado operativo", valor: presentar(resultado, 2) },
          { etiqueta: "Moneda de la campaña", valor: campana.base_currency },
        ]}
      />
      <TablaResultados filas={calculo.filas} avisos={avisos} />
      {calculo.porCultivo.length > 0 ? (
        <section className="mc-panel">
          <div className="mc-panel-head">
            <h2>Por cultivo</h2>
          </div>
          <table className="mc-table">
            <thead>
              <tr>
                <th>Cultivo</th>
                <th className="num">ha</th>
                <th className="num">Resultado USD</th>
              </tr>
            </thead>
            <tbody>
              {calculo.porCultivo.map((fila) => (
                <tr key={fila.cultivo}>
                  <td>{fila.cultivo}</td>
                  <td className="num">{presentar(fila.hectareas, 2)}</td>
                  <td className="num">{presentar(fila.resultado, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
    </>
  );
}

function aplicarEstructura(
  lote: LoteResultado,
  porCultivo: Map<CultivoClave, LineaEstructura[]>,
  ajustes: { crop_key: string; short_km: number; long_ars_tn: number; fx_override: number | null }[],
  tramos: TramoFlete[],
  tcCampana: number,
): LoteResultado {
  const clave = lote.cultivo ? claveCultivo(lote.cultivo) : null;
  const lineas = clave ? porCultivo.get(clave) : undefined;
  if (!clave || !lineas?.length || lote.rindeQqHa == null || lote.precio == null || !lote.monedaPrecio) return lote;
  const precioUsd = lote.monedaPrecio === "USD" ? lote.precio : lote.tasaPrecio ? lote.precio / lote.tasaPrecio.tasa : null;
  if (precioUsd == null) return lote;
  const ajuste = ajustes.find((item) => item.crop_key === clave);
  const tc = ajuste?.fx_override != null ? Number(ajuste.fx_override) : tcCampana;
  const flete = desgloseFlete({
    km: ajuste?.short_km == null ? KM_CORTOS_DEFAULT : Number(ajuste.short_km),
    tramos,
    largoArsTn: ajuste?.long_ars_tn == null ? FLETE_LARGO_DEFAULT : Number(ajuste.long_ars_tn),
    tc,
    rindeQq: lote.rindeQqHa,
  });
  const calculo = calcularEstructura({
    lineas,
    rindeQq: lote.rindeQqHa,
    precioQq: precioUsd / 10,
    fleteUsdHa: flete?.usdHa ?? 0,
  });
  return {
    ...lote,
    comercializacionPorHa: calculo.comercialHa,
    directos: [
      ...lote.directos,
      { importe: calculo.directosHa, moneda: "USD", unidad: "per_ha", tasa: null, fecha: null },
    ],
  };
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
