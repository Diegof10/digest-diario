import { presentar } from "@/lib/economics/conversions";
import type { FilaResultado } from "@/lib/mi-campana/operacion";
import TablaCampana from "./TablaCampana";

export default function TablaResultados({ filas, avisos }: { filas: FilaResultado[]; avisos: string[] }) {
  const maximo = Math.max(1, ...filas.map((fila) => Math.abs(fila.margenBruto)));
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
              {filas.map((fila) => (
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
                    <span className="mc-bar" style={{ width: 88 }}>
                      <i
                        style={{
                          width: `${(Math.abs(fila.margenBruto) / maximo) * 100}%`,
                          background: fila.margenBruto < 0 ? "var(--mc-amber)" : "var(--mc-accent)",
                        }}
                      />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </TablaCampana>
        )}
      </section>
    </>
  );
}
