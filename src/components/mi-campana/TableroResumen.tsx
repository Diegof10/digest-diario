import Link from "next/link";
import { presentar } from "@/lib/economics/conversions";
import type { TableroResumen as Tablero } from "@/lib/mi-campana/resumen";
import CascadaResultado, { armarPasosCascada } from "./CascadaResultado";
import KpiStrip from "./KpiStrip";
import TablaCampana from "./TablaCampana";

const COLORES = ["#22C55E", "#EAB308", "#A3E635", "#38BDF8", "#A78BFA", "#F59E0B"];

export default function TableroResumen({
  tablero,
  campanaId,
  titulo,
  subtitulo,
}: {
  tablero: Tablero;
  campanaId: string;
  titulo: string;
  subtitulo: string;
}) {
  const pasos = armarPasosCascada({
    ingresos: tablero.numeros.ingresos,
    comercializacion: tablero.numeros.comercializacion,
    ingresoNeto: tablero.numeros.ingresoNeto,
    directos: tablero.numeros.directos,
    margen: tablero.numeros.margen,
    alquiler: tablero.numeros.alquiler,
    margenNetoAlquiler: tablero.numeros.margenNetoAlquiler,
    indirectos: tablero.numeros.indirectos,
    resultado: tablero.numeros.resultado,
    ingresosHa: tablero.ingresosHa,
    comercializacionHa: tablero.comercializacionHa,
    ingresoNetoHa: tablero.ingresoNetoHa,
    directosHa: tablero.directosHa,
    margenHa: tablero.margenHa,
    alquilerHa: tablero.alquilerHa,
    margenNetoAlquilerHa: tablero.margenNetoAlquilerHa,
    indirectosHa: tablero.indirectosHa,
    resultadoHa: tablero.resultadoHa,
    formato: (valor) => presentar(valor, 2),
  });
  const haCultivo = tablero.porCultivo.reduce((suma, fila) => suma + fila.hectareas, 0);
  return (
    <>
      <div className="mc-page-head">
        <h2>{titulo}</h2>
        <p>{subtitulo}</p>
        <span className="mc-chip">
          {tablero.hectareas} ha · {tablero.campos || "s/d"} campos · {tablero.lotes || "s/d"} lotes
        </span>
      </div>
      <KpiStrip
        items={[
          {
            etiqueta: "Resultado operativo",
            valor: tablero.resultado,
            detalle: `${tablero.resultadoHa}${tablero.resultadoPct == null ? "" : ` · margen ${presentar(tablero.resultadoPct, 1)} % s/ ingresos`} · EBITDA operativo económico`,
            icono: "tendencia",
            hero: true,
            anillo: tablero.resultadoPct,
          },
          {
            etiqueta: "Margen bruto",
            valor: tablero.margen,
            detalle: `${tablero.margenHa}${tablero.margenPct == null ? "" : ` · ${presentar(tablero.margenPct, 1)} % s/ ingresos`}`,
            icono: "resultados",
            barra: tablero.margenPct,
          },
          { etiqueta: "Ingresos", valor: tablero.ingresos, detalle: tablero.ingresosHa, icono: "billetera" },
          { etiqueta: "Costos directos", valor: tablero.directos, detalle: tablero.directosHa, icono: "costos" },
        ]}
      />
      <div className="mc-grid-2">
        <CascadaResultado pasos={pasos} />
        <section className="mc-panel">
          <div className="mc-panel-head">
            <h2>Margen bruto por cultivo</h2>
            <span className="mc-panel-meta">{tablero.hectareas} ha</span>
          </div>
          <div style={{ padding: "14px 16px" }}>
            {tablero.porCultivo.length === 0 ? (
              <p className="mc-note">Todavía no hay cultivos con margen calculable.</p>
            ) : (
              <>
                <div className="mc-share" aria-hidden="true">
                  {tablero.porCultivo.map((fila, indice) => (
                    <span
                      key={fila.cultivo}
                      style={{
                        width: `${haCultivo ? (fila.hectareas / haCultivo) * 100 : 0}%`,
                        background: COLORES[indice % COLORES.length],
                      }}
                    />
                  ))}
                </div>
                <div className="mc-legend">
                  {tablero.porCultivo.map((fila, indice) => (
                    <div key={fila.cultivo}>
                      <i style={{ background: COLORES[indice % COLORES.length] }} />
                      {fila.cultivo}
                      <span>
                        {presentar(fila.hectareas, 2)} ha
                        {haCultivo ? ` · ${presentar((fila.hectareas / haCultivo) * 100, 0)} %` : ""}
                      </span>
                      <b className="mc-num">USD {presentar(fila.margen, 2)}</b>
                    </div>
                  ))}
                </div>
              </>
            )}
            <div className="mc-mini">
              <div>
                <span>Tenencia propia</span>
                <b className="mc-num">{tablero.propiaHa ? `${presentar(tablero.propiaHa, 2)} ha` : "s/d"}</b>
              </div>
              <div>
                <span>Alquilada</span>
                <b className="mc-num">{tablero.alquiladaHa ? `${presentar(tablero.alquiladaHa, 2)} ha` : "s/d"}</b>
              </div>
            </div>
          </div>
        </section>
      </div>
      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>Margen bruto por lote</h2>
          <span className="mc-panel-meta">ordenado por margen</span>
          <Link href={`/mi-campana/${campanaId}/resultados`} className="mc-btn">
            Ver resultados
          </Link>
        </div>
        {tablero.porLote.length === 0 ? (
          <p className="mc-empty">Cuando los lotes tengan cultivo, rinde, precio y costos, acá aparece el margen de cada uno.</p>
        ) : (
          <TablaCampana>
            <table className="mc-table">
              <thead>
                <tr>
                  <th>Lote</th>
                  <th>Campo</th>
                  <th>Cultivo</th>
                  <th className="num">Sup. (ha)</th>
                  <th className="num">MB USD</th>
                  <th className="num">MB USD/ha</th>
                </tr>
              </thead>
              <tbody>
                {tablero.porLote.map((fila) => (
                  <tr key={fila.id}>
                    <td>{fila.nombre}</td>
                    <td>{fila.campo}</td>
                    <td>{fila.cultivo}</td>
                    <td className="num">{presentar(fila.hectareas, 2)}</td>
                    <td className={`num ${fila.margenBruto < 0 ? "mc-neg" : "mc-pos"}`}>{presentar(fila.margenBruto, 2)}</td>
                    <td className="num">{presentar(fila.margenBruto / fila.hectareas, 2)}</td>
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
