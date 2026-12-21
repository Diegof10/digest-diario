import { presentar } from "@/lib/economics/conversions";
import { armarResultados, type FilaResultado } from "./operacion";
import { aplicarEstructuraLote, type LoteSimulable } from "./simulador";

export type IndicadoresResumen = {
  hectareas: string;
  margen: string;
  margenHa: string;
  resultado: string;
  resultadoHa: string;
};

export type TableroResumen = IndicadoresResumen & {
  ingresos: string;
  ingresosHa: string;
  directos: string;
  directosHa: string;
  extras: string;
  extrasHa: string;
  margenPct: number | null;
  resultadoPct: number | null;
  campos: number;
  lotes: number;
  propiaHa: number;
  alquiladaHa: number;
  numeros: {
    hectareas: number | null;
    ingresos: number | null;
    directos: number | null;
    margen: number | null;
    extras: number | null;
    resultado: number | null;
  };
  porCultivo: { cultivo: string; hectareas: number; margen: number }[];
  porLote: FilaResultado[];
};

const SIN_DATO: TableroResumen = {
  hectareas: "s/d",
  margen: "s/d",
  margenHa: "s/d",
  resultado: "s/d",
  resultadoHa: "s/d",
  ingresos: "s/d",
  ingresosHa: "s/d",
  directos: "s/d",
  directosHa: "s/d",
  extras: "s/d",
  extrasHa: "s/d",
  margenPct: null,
  resultadoPct: null,
  campos: 0,
  lotes: 0,
  propiaHa: 0,
  alquiladaHa: 0,
  numeros: { hectareas: null, ingresos: null, directos: null, margen: null, extras: null, resultado: null },
  porCultivo: [],
  porLote: [],
};

export function indicadoresUltimaCampana(lotes: LoteSimulable[]): IndicadoresResumen {
  const tablero = tableroCampana(lotes);
  return {
    hectareas: tablero.hectareas,
    margen: tablero.margen,
    margenHa: tablero.margenHa,
    resultado: tablero.resultado,
    resultadoHa: tablero.resultadoHa,
  };
}

export function tableroCampana(lotes: LoteSimulable[]): TableroResumen {
  if (lotes.length === 0) return SIN_DATO;
  const campos = new Set(lotes.map((lote) => lote.campo).filter(Boolean)).size;
  const propiaHa = lotes.filter((lote) => lote.tenencia === "own").reduce((suma, lote) => suma + (lote.hectareas ?? 0), 0);
  const alquiladaHa = lotes.filter((lote) => lote.tenencia === "rented").reduce((suma, lote) => suma + (lote.hectareas ?? 0), 0);
  if (lotes.some((lote) => lote.hectareas == null || !(lote.hectareas > 0))) {
    return { ...SIN_DATO, campos, lotes: lotes.length, propiaHa, alquiladaHa };
  }
  const hectareas = lotes.reduce((suma, lote) => suma + (lote.hectareas ?? 0), 0);
  const usaRubros = lotes.some((lote) => (lote.estructura?.lineas.length ?? 0) > 0);
  const calculo = armarResultados(lotes.map((lote) => aplicarEstructuraLote(usaRubros ? { ...lote, directos: [] } : lote)));
  if (calculo.filas.length === 0 || calculo.avisos.length > 0 || calculo.filas.length !== lotes.length) {
    return {
      ...SIN_DATO,
      hectareas: presentar(hectareas, 2),
      campos,
      lotes: lotes.length,
      propiaHa,
      alquiladaHa,
      numeros: { ...SIN_DATO.numeros, hectareas },
    };
  }
  const ingresos = calculo.filas.reduce((suma, fila) => suma + fila.ingreso, 0);
  const directos = calculo.filas.reduce((suma, fila) => suma + fila.directos, 0);
  const margen = calculo.filas.reduce((suma, fila) => suma + fila.margenBruto, 0);
  const resultado = calculo.filas.reduce((suma, fila) => suma + fila.resultado, 0);
  const extras = calculo.filas.reduce((suma, fila) => suma + fila.comercializacion + fila.alquiler + fila.indirectos, 0);
  const grupos = new Map<string, { hectareas: number; margen: number }>();
  for (const fila of calculo.filas) {
    const actual = grupos.get(fila.cultivo) ?? { hectareas: 0, margen: 0 };
    actual.hectareas += fila.hectareas;
    actual.margen += fila.margenBruto;
    grupos.set(fila.cultivo, actual);
  }
  return {
    hectareas: presentar(hectareas, 2),
    margen: `USD ${presentar(margen, 2)}`,
    margenHa: `${presentar(margen / hectareas, 2)} USD/ha`,
    resultado: `USD ${presentar(resultado, 2)}`,
    resultadoHa: `${presentar(resultado / hectareas, 2)} USD/ha`,
    ingresos: `USD ${presentar(ingresos, 2)}`,
    ingresosHa: `${presentar(ingresos / hectareas, 2)} USD/ha`,
    directos: `USD ${presentar(directos, 2)}`,
    directosHa: `${presentar(directos / hectareas, 2)} USD/ha`,
    extras: `USD ${presentar(extras, 2)}`,
    extrasHa: `${presentar(extras / hectareas, 2)} USD/ha`,
    margenPct: ingresos === 0 ? null : (margen / ingresos) * 100,
    resultadoPct: ingresos === 0 ? null : (resultado / ingresos) * 100,
    campos,
    lotes: lotes.length,
    propiaHa,
    alquiladaHa,
    numeros: { hectareas, ingresos, directos, margen, extras, resultado },
    porCultivo: [...grupos.entries()].map(([cultivo, fila]) => ({ cultivo, ...fila })),
    porLote: [...calculo.filas].sort((a, b) => b.margenBruto - a.margenBruto),
  };
}
