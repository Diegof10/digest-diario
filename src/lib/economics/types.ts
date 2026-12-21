export const FUENTE_A3500 = "BCRA A3500 · tipo de cambio de referencia";

export type Moneda = "ARS" | "USD";
export type ClaseCosto = "directo" | "alquiler" | "indirecto";
export type BaseEquilibrio = "directos" | "totales";
export type MetodoAsignacion =
  | "directa"
  | "por_hectareas"
  | "por_produccion"
  | "porcentaje_manual";

export type TasaCambio = {
  tasa: number;
  fecha: string;
  unidad: "ARS/USD";
  fuente: string;
};

export type AlquilerEnQuintales = {
  grano: string;
  cantidadQqHa: number;
  precioUsado: number;
  moneda: Moneda;
  fecha: string;
  tasa?: TasaCambio;
};

export type PartidaCosto = {
  id: string;
  clase: ClaseCosto;
  moneda: Moneda;
  modo: "por_ha" | "total";
  importe: number;
  hectareas?: number;
  origenId?: string;
};

export type DestinoAsignacion = {
  id: string;
  hectareas?: number;
  produccionQq?: number;
  porcentaje?: number;
  importe?: number;
};

export type AsignacionCosto = {
  original: number;
  moneda: Moneda;
  metodo: MetodoAsignacion;
  asignado: { destinoId: string; importe: number }[];
  otros: number;
};

export type PlanCultivo = {
  hectareas: number;
  rindeQqHa: number;
  precioUsdT: number;
  directosPorHa: number;
  alquilerPorHa: number;
  indirectosPorHa: number;
  comercializacionPorHa?: number;
};

export type ResultadoCultivo = {
  hectareas: number;
  toneladas: number;
  toneladasPorHa: number;
  ingresoPorHa: number;
  ingresoTotal: number;
  directos: number;
  alquiler: number;
  indirectos: number;
  margenBruto: number;
  margenBrutoPorHa: number;
  resultadoOperativo: number;
  resultadoOperativoPorHa: number;
  rentabilidad: number | null;
};

export class ErrorEconomico extends Error {
  readonly codigo: string;

  constructor(codigo: string, mensaje: string) {
    super(mensaje);
    this.name = "ErrorEconomico";
    this.codigo = codigo;
  }
}

export function fallo(codigo: string, mensaje: string): never {
  throw new ErrorEconomico(codigo, mensaje);
}

export function exigirNumero(valor: number, codigo: string, mensaje: string): number {
  if (typeof valor !== "number" || !Number.isFinite(valor)) fallo(codigo, mensaje);
  return valor;
}

export function exigirNoNegativo(valor: number, codigo: string, mensaje: string): number {
  exigirNumero(valor, codigo, mensaje);
  if (valor < 0) fallo(codigo, mensaje);
  return valor;
}

export function esMoneda(valor: string): valor is Moneda {
  return valor === "ARS" || valor === "USD";
}

export function fechaIsoValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const fechaUtc = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    fechaUtc.getUTCFullYear() === anio &&
    fechaUtc.getUTCMonth() === mes - 1 &&
    fechaUtc.getUTCDate() === dia
  );
}
