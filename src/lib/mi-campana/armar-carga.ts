import { FUENTE_A3500, type Moneda, type TasaCambio } from "@/lib/economics/types";
import {
  FLETE_LARGO_DEFAULT,
  KM_CORTOS_DEFAULT,
  TC_REFERENCIA,
  type Clasificacion,
  type CultivoClave,
  type ModoLinea,
  type TramoFlete,
} from "@/lib/mi-campana/estructura";
import type { LoteResultado } from "@/lib/mi-campana/operacion";
import { estructuraParaLote, type FleteConLote, type LineaConLote } from "@/lib/mi-campana/estructura-por-lote";
import { ventaDesdeFila, type ContextoComercial, type VentaGrano } from "@/lib/mi-campana/comercializacion";
import {
  calendarioDesdeFilas,
  financiamientoDesdeFila,
  ventanaDesdeFila,
  type AjusteCaja,
  type Financiamiento,
  type VentanaCultivo,
} from "@/lib/mi-campana/finanzas";
import type { LoteSimulable } from "@/lib/mi-campana/simulador";

export type CampanaCargada = {
  id: string;
  nombre: string;
  inicio: string | null;
  fin: string | null;
  moneda: string;
  estado: "draft" | "active" | "closed";
};

export type FilaCampo = { id: string; name: string };
export type FilaLote = {
  id: string;
  name: string;
  hectares: number | string | null;
  tenure_type: string | null;
  campaign_farm_id: string | null;
  rent_unit: string | null;
  rent_amount: number | string | null;
  rent_currency: string | null;
  rent_qq_per_ha: number | string | null;
  rent_price_used: number | string | null;
  rent_price_currency: string | null;
  rent_price_date: string | null;
  rent_crop_id: string | null;
};
export type FilaCultivo = { id: string; name: string };
export type FilaPlan = {
  id: string;
  campaign_field_id: string;
  crop_id: string;
  expected_yield: number | string | null;
  expected_price: number | string | null;
  price_currency: string | null;
};
export type FilaCosto = {
  id: string;
  cost_class: string;
  currency: string;
  exchange_rate: number | string | null;
  rate_effective_date: string | null;
};
export type FilaAsignacion = {
  cost_id: string;
  campaign_field_id: string | null;
  allocated_amount: number | string;
};
export type FilaTasa = { rate: number | string; effective_date: string };
export type FilaLineaCosto = {
  crop_key: string;
  campaign_field_id: string | null;
  group_kind: string;
  classification: string;
  name: string;
  mode: string;
  input_unit: string | null;
  dose_per_ha: number | string | null;
  unit_cost_usd: number | string | null;
  percent_rate: number | string | null;
  sort_order: number;
};
export type FilaFlete = {
  crop_key: string;
  campaign_field_id: string | null;
  short_km: number | string | null;
  long_ars_tn: number | string | null;
  fx_override: number | string | null;
  short_ars_tn: number | string | null;
};
export type FilaTramo = {
  km_from: number | string;
  km_to: number | string | null;
  rate_ars_tn: number | string;
};
export type FilaVenta = {
  id: string;
  crop_id: string;
  sale_date: string;
  collection_date?: string | null;
  modality: string;
  quantity_tn: number | string;
  currency: string;
  unit_price: number | string | null;
  fixed_at: string | null;
  counterparty: string | null;
  notes: string | null;
};

export type FilasCampana = {
  campos: FilaCampo[] | null;
  lotes: FilaLote[] | null;
  cultivos: FilaCultivo[] | null;
  planes: FilaPlan[] | null;
  costos: FilaCosto[] | null;
  asignaciones: FilaAsignacion[] | null;
  tasas: FilaTasa[] | null;
  lineasCosto: FilaLineaCosto[] | null;
  ajustesFlete: FilaFlete[] | null;
  tramosFlete: FilaTramo[] | null;
  ventasDb: FilaVenta[] | null;
  calendarios?: { rubro: string; months: unknown }[] | null;
  caja?: { stock_collection_month: string | null } | null;
  ventanasDb?: {
    crop_id: string;
    variant: string;
    planting_month: number | string;
    harvest_month: number | string;
  }[] | null;
  financiamientosDb?: {
    id: string;
    kind: string;
    name: string;
    amount: number | string;
    currency: string;
    tna: number | string;
    disbursement_date: string;
    maturity_date: string;
    payment_system: string;
    notes: string | null;
  }[] | null;
};

export type CargaCampana = {
  campana: CampanaCargada;
  lotes: LoteSimulable[];
  tasaGeneral: TasaCambio | null;
  planesArs: boolean;
  ventas: VentaGrano[];
  comercial: ContextoComercial;
  financiamientos: Financiamiento[];
  caja: AjusteCaja;
};

export function campanaDesdeFila(fila: {
  id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  base_currency: string;
  status: string;
}): CampanaCargada {
  return {
    id: fila.id,
    nombre: fila.name,
    inicio: fila.start_date,
    fin: fila.end_date,
    moneda: fila.base_currency,
    estado: fila.status === "closed" ? "closed" : fila.status === "active" ? "active" : "draft",
  };
}

export function armarCargaCampana(campana: CampanaCargada, filas: FilasCampana): CargaCampana {
  const nombresCampo = new Map((filas.campos ?? []).map((campo) => [campo.id, campo.name]));
  const nombresCultivo = new Map((filas.cultivos ?? []).map((cultivo) => [cultivo.id, cultivo.name]));
  const costosPorId = new Map((filas.costos ?? []).map((costo) => [costo.id, costo]));
  const ultima = (filas.tasas ?? [])[0];
  const tasaGeneral: TasaCambio | null = ultima
    ? { tasa: Number(ultima.rate), fecha: ultima.effective_date, unidad: "ARS/USD", fuente: FUENTE_A3500 }
    : null;
  const porFecha = new Map((filas.tasas ?? []).map((tasa) => [tasa.effective_date, Number(tasa.rate)]));
  const tramos: TramoFlete[] = (filas.tramosFlete ?? []).map((tramo) => ({
    desde: Number(tramo.km_from),
    hasta: tramo.km_to == null ? Number(tramo.km_from) : Number(tramo.km_to),
    tarifa: Number(tramo.rate_ars_tn),
  }));
  const lineas: LineaConLote[] = (filas.lineasCosto ?? []).map((linea) => ({
    clave: `${linea.crop_key}-${linea.campaign_field_id ?? "cultivo"}-${linea.sort_order}-${linea.name}`,
    cultivo: linea.crop_key as CultivoClave,
    loteId: linea.campaign_field_id,
    grupo: linea.group_kind === "commercial" ? "commercial" : "direct",
    clasificacion: linea.classification as Clasificacion,
    nombre: linea.name,
    modo: linea.mode as ModoLinea,
    unidad: linea.input_unit ?? "",
    dosis: linea.dose_per_ha == null ? null : Number(linea.dose_per_ha),
    costoUnitario: linea.unit_cost_usd == null ? null : Number(linea.unit_cost_usd),
    porcentaje: linea.percent_rate == null ? null : Number(linea.percent_rate),
    orden: linea.sort_order,
  }));
  const fletes: FleteConLote[] = (filas.ajustesFlete ?? []).map((ajuste) => ({
    cultivo: ajuste.crop_key as CultivoClave,
    loteId: ajuste.campaign_field_id,
    km: ajuste.short_km == null ? KM_CORTOS_DEFAULT : Number(ajuste.short_km),
    largo: ajuste.long_ars_tn == null ? FLETE_LARGO_DEFAULT : Number(ajuste.long_ars_tn),
    tc: ajuste.fx_override != null ? Number(ajuste.fx_override) : tasaGeneral?.tasa ?? TC_REFERENCIA,
    cortoArsTn: ajuste.short_ars_tn == null ? null : Number(ajuste.short_ars_tn),
  }));
  const lotesSimulables: LoteSimulable[] = (filas.lotes ?? []).map((lote) => {
    const plan = (filas.planes ?? []).find((item) => item.campaign_field_id === lote.id);
    const partes = (filas.asignaciones ?? []).filter((fila) => fila.campaign_field_id === lote.id);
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
      campo: lote.campaign_farm_id ? nombresCampo.get(lote.campaign_farm_id) ?? "" : "",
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
              unidad:
                lote.rent_unit === "per_ha" || lote.rent_unit === "per_qq_ha" || lote.rent_unit === "total"
                  ? lote.rent_unit
                  : null,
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
  const ventas = (filas.ventasDb ?? []).flatMap((fila) => {
    const venta = ventaDesdeFila(fila);
    return venta ? [venta] : [];
  });
  const financiamientos = (filas.financiamientosDb ?? []).flatMap((fila) => {
    const credito = financiamientoDesdeFila(fila);
    return credito ? [credito] : [];
  });
  return {
    campana,
    lotes: lotesListos,
    tasaGeneral,
    planesArs: (filas.planes ?? []).some((plan) => plan.price_currency === "ARS"),
    ventas,
    comercial: { ventas, tasa: tasaGeneral, lotesCampana: lotesListos },
    financiamientos,
    caja: {
      calendarios: calendarioDesdeFilas(filas.calendarios),
      mesCobroStock: filas.caja?.stock_collection_month ?? null,
      ventanas: (filas.ventanasDb ?? []).flatMap((fila) => {
        const nombre = nombresCultivo.get(fila.crop_id) ?? "";
        const ventana = ventanaDesdeFila(fila, nombre);
        return ventana ? [ventana] : [];
      }) as VentanaCultivo[],
    },
  };
}

function moneda(valor: string | null): Moneda | null {
  return valor === "ARS" || valor === "USD" ? valor : null;
}

function tasaEn(fecha: string, tasa: number): TasaCambio {
  return { tasa, fecha, unidad: "ARS/USD", fuente: FUENTE_A3500 };
}

function partida(
  importe: number | string,
  costo: { currency: string; exchange_rate: number | string | null; rate_effective_date: string | null } | undefined,
) {
  return {
    importe: Number(importe),
    moneda: (costo?.currency === "ARS" ? "ARS" : "USD") as Moneda,
    unidad: "total" as const,
    tasa: costo?.exchange_rate == null ? null : Number(costo.exchange_rate),
    fecha: costo?.rate_effective_date ?? null,
  };
}
