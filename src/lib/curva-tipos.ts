/**
 * Formas de la pestaña Curva de precios y pase.
 * Cada número oficial viaja con su fecha y su fuente. Lo que no se pudo leer queda en null.
 */

export type GranoCurva = "maiz" | "soja" | "trigo";

export const GRANOS_CURVA: GranoCurva[] = ["maiz", "soja", "trigo"];

export const NOMBRE_GRANO: Record<GranoCurva, string> = {
  maiz: "Maíz",
  soja: "Soja",
  trigo: "Trigo",
};

export type MesContrato =
  | "ENE" | "FEB" | "MAR" | "ABR" | "MAY" | "JUN"
  | "JUL" | "AGO" | "SEP" | "OCT" | "NOV" | "DIC";

export interface DatoPrecio {
  valor: number;
  /** yyyy-mm-dd de la publicación, no de la lectura */
  fecha: string;
  fuente: string;
  url: string;
  /** Aclaración corta (estimativo, conversión, día distinto) */
  nota: string | null;
}

export interface ContratoCurva {
  simbolo: string;
  grano: GranoCurva;
  mes: MesContrato;
  anio: number;
  /** "DIC26" */
  etiqueta: string;
  ajusteUsd: number;
  /** Fecha de la rueda del ajuste */
  fecha: string;
  /** Último día de negociación, según el reglamento. null si no se pudo fechar. */
  vencimiento: string | null;
  chicago: {
    centavos: number;
    usdT: number;
    /** "DIC26", el mes de Chicago que se emparejó */
    etiqueta: string;
    fecha: string;
  } | null;
}

export interface PuntoAnterior {
  etiqueta: string;
  ajusteUsd: number;
  fecha: string;
}

export interface GranoCurvaDatos {
  grano: GranoCurva;
  pizarra: DatoPrecio | null;
  /** true si la Cámara marcó el precio como estimativo */
  pizarraEstimativa: boolean;
  mayorista: DatoPrecio | null;
  /** Pizarra / mayorista del mismo día. null si falta uno de los dos. */
  disponibleUsd: number | null;
  fob: DatoPrecio | null;
  fas: DatoPrecio | null;
  pizarraAnterior: (DatoPrecio & { usdT: number | null; mayorista: DatoPrecio | null }) | null;
  ajustesFecha: string | null;
  contratos: ContratoCurva[];
  /** Curva del año anterior, alineada por mes con `contratos` (null = ese mes no cotizó). */
  anterior: Array<PuntoAnterior | null>;
  anteriorFecha: string | null;
  anteriorDisponibleUsd: number | null;
  errores: string[];
}

export interface TasaDolar {
  /** Porcentaje nominal anual, tal como lo publica la fuente (0,81 = 0,81 % anual) */
  tnaPct: number;
  fecha: string;
  fuente: string;
  url: string;
}

export interface CurvaSnapshot {
  armadoEn: string;
  origen: "vivo" | "guardado";
  granos: Record<GranoCurva, GranoCurvaDatos>;
  tasaDolar: TasaDolar | null;
  fuentes: {
    pizarra: string;
    mayorista: string;
    fob: string;
    fas: string;
    ajustes: string;
    chicago: string;
    vencimiento: string;
  };
  errores: string[];
  /**
   * Motivo si el informe de Chicago no se pudo leer (por ejemplo "HTTP 403").
   * null cuando el informe llegó: un mes que no existe ahí es "sin contrato".
   */
  chicagoError: string | null;
}
