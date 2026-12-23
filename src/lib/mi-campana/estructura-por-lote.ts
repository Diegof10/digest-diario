import { claveCultivo, type CultivoClave, type LineaEstructura, type TramoFlete } from "./estructura";

export type LineaConLote = LineaEstructura & {
  id?: string;
  cultivo: CultivoClave;
  loteId: string | null;
};

export type FleteConLote = {
  cultivo: CultivoClave;
  loteId: string | null;
  km: number;
  largo: number;
  tc: number;
  cortoArsTn: number | null;
};

export type EstructuraResuelta = {
  cultivo: CultivoClave;
  loteId: string | null;
  lineas: LineaEstructura[];
  km: number;
  largo: number;
  tc: number;
  tramos: TramoFlete[];
  cortoArsTn: number | null;
  origen: "lote" | "cultivo";
};

export function estructuraParaLote(input: {
  loteId: string;
  cultivoNombre: string | null;
  lineas: LineaConLote[];
  fletes: FleteConLote[];
  tramos: TramoFlete[];
  kmDefault: number;
  largoDefault: number;
  tcDefault: number;
}): EstructuraResuelta | null {
  const clave = input.cultivoNombre ? claveCultivo(input.cultivoNombre) : null;
  if (!clave) return null;
  const propias = input.lineas.filter((linea) => linea.loteId === input.loteId);
  const legado = input.lineas.filter((linea) => linea.loteId == null && linea.cultivo === clave);
  const lineas = propias.length > 0 ? propias : legado;
  if (lineas.length === 0) return null;
  const fleteLote = input.fletes.find((item) => item.loteId === input.loteId);
  const fleteCultivo = input.fletes.find((item) => item.loteId == null && item.cultivo === clave);
  const flete = fleteLote ?? fleteCultivo;
  return {
    cultivo: clave,
    loteId: propias.length > 0 ? input.loteId : null,
    lineas,
    km: flete?.km ?? input.kmDefault,
    largo: flete?.largo ?? input.largoDefault,
    tc: flete?.tc ?? input.tcDefault,
    tramos: input.tramos,
    cortoArsTn: flete?.cortoArsTn ?? null,
    origen: propias.length > 0 ? "lote" : "cultivo",
  };
}

export function leyendaCalculoLote(input: {
  rindeQqHa: number | null;
  precioQq: number | null;
  moneda: string | null;
}): string {
  if (input.rindeQqHa == null || input.rindeQqHa <= 0 || input.precioQq == null || input.precioQq <= 0) {
    return "Este lote todavía no tiene rinde o precio cargado. Sin esos valores no se calculan los costos expresados en % del ingreso (comercialización y seguro).";
  }
  const rinde = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(input.rindeQqHa);
  const precio = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(input.precioQq);
  const moneda = input.moneda === "ARS" ? "ARS" : "USD";
  return `Calculado con el rinde y precio de este lote: ${rinde} qq/ha a ${precio} ${moneda}/qq. Con esos valores se calculan los costos expresados en % del ingreso (comercialización y seguro).`;
}
