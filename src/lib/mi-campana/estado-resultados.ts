export const NOTA_RT54 =
  "Estructura basada en RT 54 (NUA FACPCE). Antes de amortizaciones, resultados financieros y por tenencia e Impuesto a las Ganancias; no es caja.";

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
}): FilaEstadoResultados[] {
  const costosProduccion = input.directos + input.alquiler;
  const resultadoBruto = input.ingresos - costosProduccion;
  const resultadoOperativo = resultadoBruto - input.comercializacion - input.indirectos;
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
  ];
}

export function margenOperativoPct(resultado: number, ingreso: number): number | null {
  if (!(ingreso > 0) || !Number.isFinite(resultado) || !Number.isFinite(ingreso)) return null;
  return (resultado / ingreso) * 100;
}
