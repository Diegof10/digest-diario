import { presentar } from "@/lib/economics/conversions";
import { armarResultados } from "./operacion";
import { aplicarEstructuraLote, type LoteSimulable } from "./simulador";

export type IndicadoresResumen = {
  hectareas: string;
  margen: string;
  margenHa: string;
  resultado: string;
  resultadoHa: string;
};

export function indicadoresUltimaCampana(lotes: LoteSimulable[]): IndicadoresResumen {
  const sinDato = { hectareas: "s/d", margen: "s/d", margenHa: "s/d", resultado: "s/d", resultadoHa: "s/d" };
  if (lotes.length === 0) return sinDato;
  if (lotes.some((lote) => lote.hectareas == null || !(lote.hectareas > 0))) {
    return sinDato;
  }
  const hectareas = lotes.reduce((suma, lote) => suma + (lote.hectareas ?? 0), 0);
  const calculo = armarResultados(lotes.map((lote) => aplicarEstructuraLote(lote)));
  if (calculo.filas.length === 0 || calculo.avisos.length > 0 || calculo.filas.length !== lotes.length) {
    return { ...sinDato, hectareas: presentar(hectareas, 2) };
  }
  const margen = calculo.filas.reduce((suma, fila) => suma + fila.margenBruto, 0);
  const resultado = calculo.filas.reduce((suma, fila) => suma + fila.resultado, 0);
  return {
    hectareas: presentar(hectareas, 2),
    margen: `USD ${presentar(margen, 2)}`,
    margenHa: `${presentar(margen / hectareas, 2)} USD/ha`,
    resultado: `USD ${presentar(resultado, 2)}`,
    resultadoHa: `${presentar(resultado / hectareas, 2)} USD/ha`,
  };
}
