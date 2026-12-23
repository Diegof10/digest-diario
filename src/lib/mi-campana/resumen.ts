import { presentar } from "@/lib/economics/conversions";
import { aplicarPrecioProyectado, campanaTieneVentas, type ContextoComercial } from "./comercializacion";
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
  comercializacion: string;
  comercializacionHa: string;
  ingresoNeto: string;
  ingresoNetoHa: string;
  alquiler: string;
  alquilerHa: string;
  margenNetoAlquiler: string;
  margenNetoAlquilerHa: string;
  indirectos: string;
  indirectosHa: string;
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
    comercializacion: number | null;
    ingresoNeto: number | null;
    alquiler: number | null;
    margenNetoAlquiler: number | null;
    indirectos: number | null;
    resultado: number | null;
  };
  porCultivo: { cultivo: string; hectareas: number; margen: number }[];
  porLote: FilaResultado[];
  comparacion: ComparacionPresupuesto | null;
};

export type ComparacionPresupuesto = {
  estimadoIngresos: number;
  estimadoResultado: number;
  proyectadoIngresos: number;
  proyectadoResultado: number;
  proyectadoDirectos: number;
  proyectadoComercializacion: number;
  proyectadoAlquiler: number;
  proyectadoIndirectos: number;
  desvioIngresos: number;
  desvioResultado: number;
  desvioPct: number | null;
  hectareas: number;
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
  comercializacion: "s/d",
  comercializacionHa: "s/d",
  ingresoNeto: "s/d",
  ingresoNetoHa: "s/d",
  alquiler: "s/d",
  alquilerHa: "s/d",
  margenNetoAlquiler: "s/d",
  margenNetoAlquilerHa: "s/d",
  indirectos: "s/d",
  indirectosHa: "s/d",
  margenPct: null,
  resultadoPct: null,
  campos: 0,
  lotes: 0,
  propiaHa: 0,
  alquiladaHa: 0,
  numeros: { hectareas: null, ingresos: null, directos: null, margen: null, comercializacion: null, ingresoNeto: null, alquiler: null, margenNetoAlquiler: null, indirectos: null, resultado: null },
  porCultivo: [],
  porLote: [],
  comparacion: null,
};

export function indicadoresUltimaCampana(lotes: LoteSimulable[], comercial?: ContextoComercial | null): IndicadoresResumen {
  const tablero = tableroCampana(lotes, comercial);
  return {
    hectareas: tablero.hectareas,
    margen: tablero.margen,
    margenHa: tablero.margenHa,
    resultado: tablero.resultado,
    resultadoHa: tablero.resultadoHa,
  };
}

export function tableroCampana(lotes: LoteSimulable[], comercial?: ContextoComercial | null): TableroResumen {
  if (lotes.length === 0) return SIN_DATO;
  const conPrecio = lotes;
  const campos = new Set(lotes.map((lote) => lote.campo).filter(Boolean)).size;
  const propiaHa = lotes.filter((lote) => lote.tenencia === "own").reduce((suma, lote) => suma + (lote.hectareas ?? 0), 0);
  const alquiladaHa = lotes.filter((lote) => lote.tenencia === "rented").reduce((suma, lote) => suma + (lote.hectareas ?? 0), 0);
  if (lotes.some((lote) => lote.hectareas == null || !(lote.hectareas > 0))) {
    return { ...SIN_DATO, campos, lotes: lotes.length, propiaHa, alquiladaHa };
  }
  const hectareas = conPrecio.reduce((suma, lote) => suma + (lote.hectareas ?? 0), 0);
  const usaRubros = conPrecio.some((lote) => (lote.estructura?.lineas.length ?? 0) > 0);
  const calculo = armarResultados(conPrecio.map((lote) => aplicarEstructuraLote(usaRubros ? { ...lote, directos: [] } : lote)));
  if (calculo.filas.length === 0 || calculo.avisos.length > 0 || calculo.filas.length !== conPrecio.length) {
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
  const comercializacion = calculo.filas.reduce((suma, fila) => suma + fila.comercializacion, 0);
  const ingresoNeto = calculo.filas.reduce((suma, fila) => suma + fila.ingresoNeto, 0);
  const alquiler = calculo.filas.reduce((suma, fila) => suma + fila.alquiler, 0);
  const margenNetoAlquiler = calculo.filas.reduce((suma, fila) => suma + fila.margenNetoAlquiler, 0);
  const indirectos = calculo.filas.reduce((suma, fila) => suma + fila.indirectos, 0);
  const resultado = calculo.filas.reduce((suma, fila) => suma + fila.resultado, 0);
  const margen = ingresos - directos - alquiler;
  const grupos = new Map<string, { hectareas: number; margen: number }>();
  for (const fila of calculo.filas) {
    const actual = grupos.get(fila.cultivo) ?? { hectareas: 0, margen: 0 };
    actual.hectareas += fila.hectareas;
    actual.margen += fila.ingreso - fila.directos - fila.alquiler;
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
    comercializacion: `USD ${presentar(comercializacion, 2)}`,
    comercializacionHa: `${presentar(comercializacion / hectareas, 2)} USD/ha`,
    ingresoNeto: `USD ${presentar(ingresoNeto, 2)}`,
    ingresoNetoHa: `${presentar(ingresoNeto / hectareas, 2)} USD/ha`,
    alquiler: `USD ${presentar(alquiler, 2)}`,
    alquilerHa: `${presentar(alquiler / hectareas, 2)} USD/ha`,
    margenNetoAlquiler: `USD ${presentar(margenNetoAlquiler, 2)}`,
    margenNetoAlquilerHa: `${presentar(margenNetoAlquiler / hectareas, 2)} USD/ha`,
    indirectos: `USD ${presentar(indirectos, 2)}`,
    indirectosHa: `${presentar(indirectos / hectareas, 2)} USD/ha`,
    margenPct: ingresos === 0 ? null : (margen / ingresos) * 100,
    resultadoPct: ingresos === 0 ? null : (resultado / ingresos) * 100,
    campos,
    lotes: lotes.length,
    propiaHa,
    alquiladaHa,
    numeros: { hectareas, ingresos, directos, margen, comercializacion, ingresoNeto, alquiler, margenNetoAlquiler, indirectos, resultado },
    porCultivo: [...grupos.entries()].map(([cultivo, fila]) => ({ cultivo, ...fila })),
    porLote: [...calculo.filas].sort((a, b) => b.margenBruto - a.margenBruto),
    comparacion: campanaTieneVentas(comercial?.ventas) ? compararPresupuesto(conPrecio, comercial!, hectareas, ingresos, resultado) : null,
  };
}

function compararPresupuesto(
  lotes: LoteSimulable[],
  comercial: ContextoComercial,
  hectareas: number,
  estimadoIngresos: number,
  estimadoResultado: number,
): ComparacionPresupuesto | null {
  const proyectados = aplicarPrecioProyectado(lotes, { ...comercial, lotesCampana: comercial.lotesCampana ?? lotes });
  const usaRubros = proyectados.some((lote) => (lote.estructura?.lineas.length ?? 0) > 0);
  const calculo = armarResultados(proyectados.map((lote) => aplicarEstructuraLote(usaRubros ? { ...lote, directos: [] } : lote)));
  if (calculo.filas.length === 0) return null;
  const proyectadoIngresos = calculo.filas.reduce((suma, fila) => suma + fila.ingreso, 0);
  const proyectadoDirectos = calculo.filas.reduce((suma, fila) => suma + fila.directos, 0);
  const proyectadoComercializacion = calculo.filas.reduce((suma, fila) => suma + fila.comercializacion, 0);
  const proyectadoAlquiler = calculo.filas.reduce((suma, fila) => suma + fila.alquiler, 0);
  const proyectadoIndirectos = calculo.filas.reduce((suma, fila) => suma + fila.indirectos, 0);
  const proyectadoResultado = calculo.filas.reduce((suma, fila) => suma + fila.resultado, 0);
  const desvioIngresos = proyectadoIngresos - estimadoIngresos;
  return {
    estimadoIngresos,
    estimadoResultado,
    proyectadoIngresos,
    proyectadoResultado,
    proyectadoDirectos,
    proyectadoComercializacion,
    proyectadoAlquiler,
    proyectadoIndirectos,
    desvioIngresos,
    desvioResultado: proyectadoResultado - estimadoResultado,
    desvioPct: estimadoIngresos === 0 ? null : desvioIngresos / estimadoIngresos,
    hectareas,
  };
}
