export const NOTA_RT54 =
  "Estructura basada en RT 54 (NUA FACPCE). El resultado operativo es EBITDA, antes de amortizaciones. Debajo se restan los resultados financieros (intereses de créditos y canjes). Queda el resultado antes de impuestos, antes de resultados por tenencia e Impuesto a las Ganancias; no es caja.";

export type FilaEstadoResultados = {
  concepto: string;
  usd: number;
  usdHa: number | null;
  pct: number | null;
  nivel: 0 | 1;
  tipo: "ingreso" | "resta" | "subtotal";
};

export function armarEstadoResultados(input: {
  ingresos: number;
  directos: number;
  alquiler: number;
  comercializacion: number;
  indirectos: number;
  hectareas: number;
  resultadoFinanciero?: number;
}): FilaEstadoResultados[] {
  const costosProduccion = input.directos + input.alquiler;
  const resultadoBruto = input.ingresos - costosProduccion;
  const resultadoOperativo = resultadoBruto - input.comercializacion - input.indirectos;
  const resultadoFinanciero = input.resultadoFinanciero ?? 0;
  const resultadoAntesImpuestos = resultadoOperativo - resultadoFinanciero;
  const ha = (valor: number) => (input.hectareas > 0 ? valor / input.hectareas : null);
  const pct = (valor: number) => (input.ingresos === 0 ? null : valor / input.ingresos);
  const fila = (
    concepto: string,
    usd: number,
    nivel: 0 | 1,
    tipo: FilaEstadoResultados["tipo"],
  ): FilaEstadoResultados => ({
    concepto,
    usd,
    usdHa: ha(usd),
    pct: pct(usd),
    nivel,
    tipo,
  });
  return [
    fila("Ingresos por ventas / producción", input.ingresos, 0, "ingreso"),
    fila("(-) Costos de producción", costosProduccion, 0, "resta"),
    fila("Costos directos de producción", input.directos, 1, "resta"),
    fila("Alquileres / arrendamientos rurales", input.alquiler, 1, "resta"),
    fila("(=) Resultado bruto", resultadoBruto, 0, "subtotal"),
    fila("(-) Gastos de comercialización", input.comercializacion, 0, "resta"),
    fila("(-) Gastos de administración / estructura", input.indirectos, 0, "resta"),
    fila("(=) Resultado operativo", resultadoOperativo, 0, "subtotal"),
    fila("(-) Resultados financieros", resultadoFinanciero, 0, "resta"),
    fila("(=) Resultado antes de impuestos", resultadoAntesImpuestos, 0, "subtotal"),
  ];
}

export function margenOperativoPct(resultado: number, ingreso: number): number | null {
  if (!(ingreso > 0) || !Number.isFinite(resultado) || !Number.isFinite(ingreso)) return null;
  return (resultado / ingreso) * 100;
}

export type BloqueRt54 = {
  moneda: "USD";
  ingresos: number;
  costosProduccion: number;
  costosDirectos: number;
  alquileres: number;
  resultadoBruto: number;
  gastosComercializacion: number;
  gastosAdministracion: number;
  resultadoOperativo: number;
  resultadoFinanciero: number;
  resultadoAntesImpuestos: number;
  margenPct: number | null;
  filas: FilaEstadoResultados[];
};

export function bloqueRt54(input: {
  ingresos: number;
  directos: number;
  alquiler: number;
  comercializacion: number;
  indirectos: number;
  hectareas: number;
  resultadoFinanciero?: number;
}): BloqueRt54 {
  const filas = armarEstadoResultados(input);
  const costosProduccion = input.directos + input.alquiler;
  const resultadoBruto = input.ingresos - costosProduccion;
  const resultadoOperativo = resultadoBruto - input.comercializacion - input.indirectos;
  const resultadoFinanciero = input.resultadoFinanciero ?? 0;
  return {
    moneda: "USD",
    ingresos: input.ingresos,
    costosProduccion,
    costosDirectos: input.directos,
    alquileres: input.alquiler,
    resultadoBruto,
    gastosComercializacion: input.comercializacion,
    gastosAdministracion: input.indirectos,
    resultadoOperativo,
    resultadoFinanciero,
    resultadoAntesImpuestos: resultadoOperativo - resultadoFinanciero,
    margenPct: margenOperativoPct(resultadoOperativo, input.ingresos),
    filas,
  };
}

export function rt54DeFilas(
  filas: { ingreso: number; directos: number; alquiler: number; comercializacion: number; indirectos: number; hectareas: number }[],
  resultadoFinanciero = 0,
): BloqueRt54 | null {
  if (filas.length === 0) return null;
  const suma = (campo: "ingreso" | "directos" | "alquiler" | "comercializacion" | "indirectos" | "hectareas") =>
    filas.reduce((total, fila) => total + fila[campo], 0);
  return bloqueRt54({
    ingresos: suma("ingreso"),
    directos: suma("directos"),
    alquiler: suma("alquiler"),
    comercializacion: suma("comercializacion"),
    indirectos: suma("indirectos"),
    hectareas: suma("hectareas"),
    resultadoFinanciero,
  });
}

export function presentarUsd(valor: number): string {
  return `USD ${new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(valor)}`;
}
