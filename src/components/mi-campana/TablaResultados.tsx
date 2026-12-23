import { presentar } from "@/lib/economics/conversions";
import type { FilaResultado } from "@/lib/mi-campana/operacion";
import TablaCampana from "./TablaCampana";

export default function TablaResultados({ filas, avisos }: { filas: FilaResultado[]; avisos: string[] }) {
  const margenes = filas.map((fila) => (fila.ingreso > 0 ? (fila.resultado / fila.ingreso) * 100 : 0));
  const maximo = Math.max(1, ...margenes.map((valor) => Math.abs(valor)));
  return (
    <>
      {avisos.length > 0 ? (
        <ul className="mc-panel mc-note" style={{ padding: 14, margin: 0 }}>
          {avisos.map((aviso) => (
            <li key={aviso}>{aviso}</li>
          ))}
        </ul>
      ) : null}
      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>Por lote</h2>
          <span className="mc-panel-meta">Deslizá al costado para ver todas las columnas</span>
        </div>
        {filas.length === 0 ? (
          <p className="mc-empty">No hay un lote con cultivo, rinde y precio para calcular.</p>
        ) : (
          <TablaCampana>
          <table className="mc-table">
            <thead>
              <tr>
                <th>Lote</th>
                <th>Cultivo</th>
                <th className="num">ha</th>
                <th className="num">Ingreso</th>
                <th className="num">Comercialización</th>
                <th className="num">Ingreso neto</th>
                <th className="num">Directos</th>
                <th className="num">Margen bruto</th>
                <th className="num">Alquiler</th>
                <th className="num">MB neto alquiler</th>
                <th className="num">Indirectos</th>
                <th className="num">Resultado</th>
                <th className="num">Indif. directos</th>
                <th className="num">Indif. totales</th>
                <th>Margen</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((fila) => {
                const margenPct = fila.ingreso > 0 ? (fila.resultado / fila.ingreso) * 100 : null;
                return (
                <tr key={fila.id}>
                  <td>
                    {fila.nombre}
                    <div className="mc-note">{fila.campo}</div>
                  </td>
                  <td>{fila.cultivo}</td>
                  <td className="num">{presentar(fila.hectareas, 2)}</td>
                  <td className="num">{presentar(fila.ingreso, 2)}</td>
                  <td className="num">{presentar(fila.comercializacion, 2)}</td>
                  <td className="num">{presentar(fila.ingresoNeto, 2)}</td>
                  <td className="num">{presentar(fila.directos, 2)}</td>
                  <td className="num">{presentar(fila.margenBruto, 2)}</td>
                  <td className="num">{presentar(fila.alquiler, 2)}</td>
                  <td className="num">{presentar(fila.margenNetoAlquiler, 2)}</td>
                  <td className="num">{presentar(fila.indirectos, 2)}</td>
                  <td className="num">{presentar(fila.resultado, 2)}</td>
                  <td className="num">{presentar(fila.rindeDirecto, 2)}</td>
                  <td className="num">{presentar(fila.rindeTotal, 2)}</td>
                  <td>
                    <div className="mc-margen-celda">
                      <span className={`mc-num ${margenPct != null && margenPct < 0 ? "mc-neg" : "mc-pos"}`}>
                        {margenPct == null ? "s/d" : `${presentar(margenPct, 1)} %`}
                      </span>
                      <span className="mc-bar" style={{ width: 88 }}>
                        <i
                          style={{
                            width: `${margenPct == null ? 0 : (Math.abs(margenPct) / maximo) * 100}%`,
                            background: margenPct != null && margenPct < 0 ? "#ef4444" : "#22c55e",
                          }}
                        />
                      </span>
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
          </TablaCampana>
        )}
      </section>
    </>
  );
}
