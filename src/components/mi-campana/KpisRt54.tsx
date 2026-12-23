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
  return (
    <KpiStrip
      items={[
        { etiqueta: "Ingresos brutos", valor: usd(ingresos), detalle: ingresos == null ? "s/d" : ha(ingresos), icono: "billetera" },
        {
          etiqueta: "(−) Costos de producción",
          valor: usd(costosProduccion, true),
          detalle: `${ha(costosProduccion)} · directos + alquileres`,
          icono: "costos",
          tono: "resta",
        },
        {
          etiqueta: "= Resultado bruto",
          valor: usd(resultadoBruto),
          detalle: ha(resultadoBruto),
          icono: "resultados",
          barra: hay && ingresos ? (resultadoBruto / ingresos) * 100 : null,
        },
        {
          etiqueta: "(−) Gastos",
          valor: usd(gastos, true),
          detalle: `${ha(gastos)} · comercialización + administración`,
          icono: "recibo",
          tono: "resta",
        },
        {
          etiqueta: "= Resultado operativo (EBITDA)",
          valor: usd(resultado),
          detalle: `${resultado == null ? "s/d" : ha(resultado)}${resultadoPct == null ? "" : ` · margen ${presentar(resultadoPct, 1)} % s/ ingresos`}`,
          icono: "tendencia",
          hero: true,
          anillo: hay ? resultadoPct : null,
        },
      ]}
    />
  );
}
