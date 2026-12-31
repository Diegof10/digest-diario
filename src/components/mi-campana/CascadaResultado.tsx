import { presentar } from "@/lib/economics/conversions";
import { armarEstadoResultados, NOTA_RT54, type FilaEstadoResultados } from "@/lib/mi-campana/estado-resultados";

export { NOTA_RT54 as NOTA_EBITDA };

export default function CascadaResultado({
  filas,
  unidad = "USD",
}: {
  filas: FilaEstadoResultados[];
  unidad?: string;
}) {
  return (
    <section className="mc-panel">
      <div className="mc-panel-head">
        <h2>Estado de resultados</h2>
        <span className="mc-panel-meta">{unidad}</span>
      </div>
      {filas.length === 0 ? (
        <p className="mc-empty">Cuando haya lotes con cultivo, rinde y precio, acá se arma el estado de resultados.</p>
      ) : (
        <div className="mc-estado-wrap">
          <table className="mc-estado">
            <thead>
              <tr>
                <th>Concepto</th>
                <th className="num">USD</th>
                <th className="num">USD/ha</th>
                <th className="num">% s/ Ingresos</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((fila) => (
                <tr key={fila.concepto} className={`${fila.tipo === "subtotal" ? "sub" : ""}${fila.nivel === 1 ? " det" : ""}`}>
                  <td>{fila.concepto}</td>
                  <td className="num">{formatoUsd(fila.usd, fila.tipo)}</td>
                  <td className="num">{fila.usdHa == null ? "s/d" : presentar(fila.usdHa, 2)}</td>
                  <td className="num">{fila.pct == null ? "s/d" : `${presentar(fila.pct * 100, 1)} %`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mc-note" style={{ padding: "0 14px 12px" }}>{NOTA_RT54}</p>
    </section>
  );
}

export function armarPasosCascada(input: {
  ingresos: number | null;
  comercializacion: number | null;
  directos: number | null;
  alquiler: number | null;
  indirectos: number | null;
  hectareas: number;
  resultadoFinanciero?: number;
}): FilaEstadoResultados[] {
  if (
    input.ingresos == null ||
    input.comercializacion == null ||
    input.directos == null ||
    input.alquiler == null ||
    input.indirectos == null
  ) {
    return [];
  }
  return armarEstadoResultados({
    ingresos: input.ingresos,
    directos: input.directos,
    alquiler: input.alquiler,
    comercializacion: input.comercializacion,
    indirectos: input.indirectos,
    hectareas: input.hectareas,
    resultadoFinanciero: input.resultadoFinanciero ?? 0,
  });
}

function formatoUsd(valor: number, tipo: FilaEstadoResultados["tipo"]) {
  const texto = presentar(Math.abs(valor), 2);
  if (tipo === "resta") return `−USD ${texto}`;
  return `USD ${texto}`;
}
