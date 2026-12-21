import CascadaResultado, { armarPasosCascada, NOTA_EBITDA } from "@/components/mi-campana/CascadaResultado";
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
  const hectareas = calculo.filas.reduce((suma, fila) => suma + fila.hectareas, 0);
  const ingreso = calculo.filas.reduce((suma, fila) => suma + fila.ingreso, 0);
  const directos = calculo.filas.reduce((suma, fila) => suma + fila.directos, 0);
  const margen = calculo.filas.reduce((suma, fila) => suma + fila.margenBruto, 0);
  const comercializacion = calculo.filas.reduce((suma, fila) => suma + fila.comercializacion, 0);
  const ingresoNeto = calculo.filas.reduce((suma, fila) => suma + fila.ingresoNeto, 0);
  const alquiler = calculo.filas.reduce((suma, fila) => suma + fila.alquiler, 0);
  const margenNetoAlquiler = calculo.filas.reduce((suma, fila) => suma + fila.margenNetoAlquiler, 0);
  const indirectos = calculo.filas.reduce((suma, fila) => suma + fila.indirectos, 0);
  const resultado = calculo.filas.reduce((suma, fila) => suma + fila.resultado, 0);
  const hay = calculo.filas.length > 0 && hectareas > 0;
  const ha = (valor: number) => (hay ? `${presentar(valor / hectareas, 2)} USD/ha` : "s/d");
  const pasos = hay
    ? armarPasosCascada({
        ingresos: ingreso,
        comercializacion,
        ingresoNeto,
        directos,
        margen,
        alquiler,
        margenNetoAlquiler,
        indirectos,
        resultado,
        ingresosHa: ha(ingreso),
        comercializacionHa: ha(comercializacion),
        ingresoNetoHa: ha(ingresoNeto),
        directosHa: ha(directos),
        margenHa: ha(margen),
        alquilerHa: ha(alquiler),
        margenNetoAlquilerHa: ha(margenNetoAlquiler),
        indirectosHa: ha(indirectos),
        resultadoHa: ha(resultado),
        formato: (valor) => presentar(valor, 2),
      })
    : [];
  return (
    <>
      <KpiStrip
        items={[
          {
            etiqueta: "Resultado operativo",
            valor: hay ? `USD ${presentar(resultado, 2)}` : "s/d",
            detalle: `${ha(resultado)} · EBITDA operativo económico`,
            icono: "tendencia",
            hero: true,
            anillo: hay && ingreso !== 0 ? (resultado / ingreso) * 100 : null,
          },
          {
            etiqueta: "Margen bruto",
            valor: hay ? `USD ${presentar(margen, 2)}` : "s/d",
            detalle: ha(margen),
            icono: "resultados",
            barra: hay && ingreso !== 0 ? (margen / ingreso) * 100 : null,
          },
          { etiqueta: "Ingresos", valor: hay ? `USD ${presentar(ingreso, 2)}` : "s/d", detalle: ha(ingreso), icono: "billetera" },
          { etiqueta: "Costos directos", valor: hay ? `USD ${presentar(directos, 2)}` : "s/d", detalle: ha(directos), icono: "costos" },
        ]}
      />
      <CascadaResultado pasos={pasos} />
      <p className="mc-note">Moneda de la campaña: {campana.moneda}. El margen bruto es el ingreso neto menos los costos directos. {NOTA_EBITDA}</p>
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
