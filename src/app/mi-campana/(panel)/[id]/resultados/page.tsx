import KpiStrip from "@/components/mi-campana/KpiStrip";
import TablaResultados from "@/components/mi-campana/TablaResultados";
import { presentar } from "@/lib/economics/conversions";
import { cargarLotesSimulables, lotesConEstructura } from "@/lib/mi-campana/cargar-campana";
import { armarResultados } from "@/lib/mi-campana/operacion";
import TablaCampana from "@/components/mi-campana/TablaCampana";

export default async function ResultadosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { campana, lotes, tasaGeneral, planesArs } = await cargarLotesSimulables(id);
  const calculo = armarResultados(lotesConEstructura(lotes));
  const avisos = [...calculo.avisos];
  if (planesArs) {
    avisos.unshift(
      tasaGeneral
        ? `Los precios en pesos usan la cotización A3500 del ${tasaGeneral.fecha}.`
        : "Hay precios en pesos y la campaña no tiene una cotización A3500 cargada.",
    );
  }
  const ingreso = calculo.filas.reduce((suma, fila) => suma + fila.ingreso, 0);
  const margen = calculo.filas.reduce((suma, fila) => suma + fila.margenBruto, 0);
  const resultado = calculo.filas.reduce((suma, fila) => suma + fila.resultado, 0);
  return (
    <>
      <KpiStrip
        items={[
          { etiqueta: "Ingresos USD", valor: presentar(ingreso, 2) },
          { etiqueta: "Margen bruto", valor: presentar(margen, 2) },
          { etiqueta: "Resultado operativo", valor: presentar(resultado, 2) },
          { etiqueta: "Moneda de la campaña", valor: campana.moneda },
        ]}
      />
      <TablaResultados filas={calculo.filas} avisos={avisos} />
      {calculo.porCultivo.length > 0 ? (
        <section className="mc-panel">
          <div className="mc-panel-head">
            <h2>Por cultivo</h2>
          </div>
          <TablaCampana>
          <table className="mc-table">
            <thead>
              <tr>
                <th>Cultivo</th>
                <th className="num">ha</th>
                <th className="num">Resultado USD</th>
              </tr>
            </thead>
            <tbody>
              {calculo.porCultivo.map((fila) => (
                <tr key={fila.cultivo}>
                  <td>{fila.cultivo}</td>
                  <td className="num">{presentar(fila.hectareas, 2)}</td>
                  <td className="num">{presentar(fila.resultado, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </TablaCampana>
        </section>
      ) : null}
    </>
  );
}
