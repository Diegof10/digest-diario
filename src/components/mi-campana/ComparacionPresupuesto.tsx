import { presentar } from "@/lib/economics/conversions";
import type { ComparacionPresupuesto as Comparacion } from "@/lib/mi-campana/resumen";
import TablaCampana from "./TablaCampana";

export default function ComparacionPresupuesto({ comparacion }: { comparacion: Comparacion }) {
  const ha = comparacion.hectareas;
  const filas = [
    {
      concepto: "Ingresos",
      estimado: comparacion.estimadoIngresos,
      proyectado: comparacion.proyectadoIngresos,
      desvio: comparacion.desvioIngresos,
    },
    {
      concepto: "Resultado operativo",
      estimado: comparacion.estimadoResultado,
      proyectado: comparacion.proyectadoResultado,
      desvio: comparacion.desvioResultado,
    },
  ];
  return (
    <section className="mc-panel">
      <div className="mc-panel-head">
        <h2>Estimado vs Proyectado</h2>
        <span className="mc-panel-meta">Real + MtM</span>
      </div>
      <TablaCampana>
        <table className="mc-table">
          <thead>
            <tr>
              <th>Concepto</th>
              <th className="num">Estimado USD</th>
              <th className="num">Estimado USD/ha</th>
              <th className="num">Proyectado USD</th>
              <th className="num">Proyectado USD/ha</th>
              <th className="num">Desvío USD</th>
              <th className="num">Desvío %</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((fila) => (
              <tr key={fila.concepto}>
                <td>{fila.concepto}</td>
                <td className="num">{presentar(fila.estimado, 2)}</td>
                <td className="num">{ha > 0 ? presentar(fila.estimado / ha, 2) : "s/d"}</td>
                <td className="num">{presentar(fila.proyectado, 2)}</td>
                <td className="num">{ha > 0 ? presentar(fila.proyectado / ha, 2) : "s/d"}</td>
                <td className={`num ${fila.desvio < 0 ? "mc-neg" : fila.desvio > 0 ? "mc-pos" : ""}`}>
                  {presentar(fila.desvio, 2)}
                </td>
                <td className={`num ${fila.desvio < 0 ? "mc-neg" : fila.desvio > 0 ? "mc-pos" : ""}`}>
                  {fila.estimado === 0 ? "s/d" : `${presentar((fila.desvio / fila.estimado) * 100, 1)} %`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TablaCampana>
      <p className="mc-note" style={{ padding: "0 16px 12px" }}>
        El Estimado conserva el precio presupuestado. El Proyectado suma las ventas cerradas y el saldo abierto a precio de mercado.
      </p>
    </section>
  );
}
