import { presentar } from "@/lib/economics/conversions";
import KpiStrip from "./KpiStrip";

export default function KpisRt54({
  hay,
  hectareas,
  ingresos,
  directos,
  alquiler,
  comercializacion,
  indirectos,
  resultado,
  resultadoPct,
}: {
  hay: boolean;
  hectareas: number;
  ingresos: number | null;
  directos: number | null;
  alquiler: number | null;
  comercializacion: number | null;
  indirectos: number | null;
  resultado: number | null;
  resultadoPct: number | null;
}) {
  const costosProduccion = (directos ?? 0) + (alquiler ?? 0);
  const gastos = (comercializacion ?? 0) + (indirectos ?? 0);
  const resultadoBruto = (ingresos ?? 0) - costosProduccion;
  const ha = (valor: number) => (hay && hectareas > 0 ? `${presentar(valor / hectareas, 2)} USD/ha` : "s/d");
  const usd = (valor: number | null, negativo = false) => {
    if (!hay || valor == null) return "s/d";
    return `${negativo ? "−" : ""}USD ${presentar(Math.abs(valor), 2)}`;
  };
  return <KpiStrip items={itemsKpiRt54({ hay, hectareas, ingresos, costosProduccion, resultadoBruto, gastos, resultado, resultadoPct, ha, usd })} />;
}

export const ETIQUETAS_KPI_RT54 = [
  "Resultado operativo (EBITDA)",
  "Ingresos brutos",
  "(−) Costos de producción",
  "= Resultado bruto",
  "(−) Gastos",
] as const;

export function itemsKpiRt54(input: {
  hay: boolean;
  hectareas: number;
  ingresos: number | null;
  costosProduccion: number;
  resultadoBruto: number;
  gastos: number;
  resultado: number | null;
  resultadoPct: number | null;
  ha: (valor: number) => string;
  usd: (valor: number | null, negativo?: boolean) => string;
}) {
  const { hay, ingresos, costosProduccion, resultadoBruto, gastos, resultado, resultadoPct, ha, usd } = input;
  return [
    {
      etiqueta: ETIQUETAS_KPI_RT54[0],
      valor: usd(resultado),
      detalle: `${resultado == null ? "s/d" : ha(resultado)}${resultadoPct == null ? "" : ` · margen ${presentar(resultadoPct, 1)} % s/ ingresos`}`,
      icono: "tendencia" as const,
      hero: true,
      anillo: hay ? resultadoPct : null,
    },
    { etiqueta: ETIQUETAS_KPI_RT54[1], valor: usd(ingresos), detalle: ingresos == null ? "s/d" : ha(ingresos), icono: "billetera" as const },
    {
      etiqueta: ETIQUETAS_KPI_RT54[2],
      valor: usd(costosProduccion, true),
      detalle: `${ha(costosProduccion)} · directos + alquileres`,
      icono: "costos" as const,
      tono: "resta" as const,
    },
    {
      etiqueta: ETIQUETAS_KPI_RT54[3],
      valor: usd(resultadoBruto),
      detalle: ha(resultadoBruto),
      icono: "resultados" as const,
      barra: hay && ingresos ? (resultadoBruto / ingresos) * 100 : null,
    },
    {
      etiqueta: ETIQUETAS_KPI_RT54[4],
      valor: usd(gastos, true),
      detalle: `${ha(gastos)} · comercialización + administración`,
      icono: "recibo" as const,
      tono: "resta" as const,
    },
  ];
}
