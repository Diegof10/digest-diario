"use client";

import { useMemo, useState } from "react";
import { presentar } from "@/lib/economics/conversions";
import { guardarEscenario } from "@/lib/mi-campana/acciones";
import {
  AJUSTE_BASE,
  compararEscenarios,
  validarAjuste,
  type AjusteEscenario,
  type LoteSimulable,
} from "@/lib/mi-campana/simulador";
import Drawer from "./Drawer";
import Formulario from "./Formulario";
import KpiStrip from "./KpiStrip";
import TablaCampana from "./TablaCampana";

export default function VistaSimulador({
  campanaId,
  cerrada,
  lotes,
  avisoPesos,
  guardados,
}: {
  campanaId: string;
  cerrada: boolean;
  lotes: LoteSimulable[];
  avisoPesos: string | null;
  guardados: { id: string; nombre: string; planId: string; rinde: number | null; precio: number | null; moneda: string | null }[];
}) {
  const [ajuste, setAjuste] = useState<AjusteEscenario>(AJUSTE_BASE);
  const [borrador, setBorrador] = useState({ rindePct: "0", precioPct: "0", costosPct: "0" });
  const [panel, setPanel] = useState(false);
  const [loteId, setLoteId] = useState(lotes[0]?.id ?? "");
  const comparacion = useMemo(() => compararEscenarios(lotes, ajuste), [lotes, ajuste]);
  const base = comparacion.find((item) => item.clave === "base");
  const simulado = comparacion.find((item) => item.clave === "simulado");
  const lote = lotes.find((item) => item.id === loteId) ?? lotes[0];
  const error = validarAjuste(borrador);

  return (
    <>
      <KpiStrip
        items={[
          { etiqueta: "Resultado base", valor: base ? `USD ${presentar(base.totales.resultado, 2)}` : "s/d", detalle: base?.totales.resultadoHa == null ? "s/d" : `${presentar(base.totales.resultadoHa, 2)} USD/ha`, icono: "tendencia", hero: true, anillo: base && base.totales.ingreso !== 0 ? (base.totales.resultado / base.totales.ingreso) * 100 : null },
          { etiqueta: "Resultado simulado", valor: simulado ? `USD ${presentar(simulado.totales.resultado, 2)}` : "s/d", detalle: simulado?.totales.resultadoHa == null ? "s/d" : `${presentar(simulado.totales.resultadoHa, 2)} USD/ha`, icono: "simulador" },
          { etiqueta: "Diferencia", valor: simulado ? `USD ${presentar(simulado.diferenciaAbsoluta, 2)}` : "s/d", icono: "resultados" },
          { etiqueta: "Variación", valor: simulado?.diferenciaPorcentual == null ? "s/d" : `${presentar(simulado.diferenciaPorcentual, 2)} %`, icono: "resultados" },
        ]}
      />
      {avisoPesos ? <p className="mc-note">{avisoPesos}</p> : null}
      <div className="mc-split">
        <section className="mc-panel">
          <div className="mc-panel-head">
            <h2>Lotes</h2>
          </div>
          {lotes.length === 0 ? (
            <p className="mc-empty">No hay lotes para simular.</p>
          ) : (
            <TablaCampana>
          <table className="mc-table">
              <thead>
                <tr>
                  <th>Lote</th>
                  <th>Cultivo</th>
                </tr>
              </thead>
              <tbody>
                {lotes.map((fila) => (
                  <tr key={fila.id}>
                    <td>
                      <button type="button" className="mc-btn mc-btn-ghost" onClick={() => setLoteId(fila.id)}>
                        {fila.nombre}
                      </button>
                      <div className="mc-note">{fila.campo}</div>
                    </td>
                    <td>{fila.cultivo ?? "s/d"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TablaCampana>
          )}
        </section>
        <section className="mc-panel">
          <div className="mc-panel-head">
            <h2>Escenarios</h2>
            <button type="button" className="mc-btn mc-btn-primary" onClick={() => setPanel(true)}>
              Ajustar simulación
            </button>
          </div>
          <TablaCampana>
          <table className="mc-table">
            <thead>
              <tr>
                <th>Indicador</th>
                {comparacion.map((escenario) => (
                  <th key={escenario.clave} className="num">
                    {escenario.nombre}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <Fila etiqueta="Rinde" valores={comparacion.map((escenario) => `${presentar(escenario.ajuste.rindePct, 1)} %`)} />
              <Fila etiqueta="Precio" valores={comparacion.map((escenario) => `${presentar(escenario.ajuste.precioPct, 1)} %`)} />
              <Fila etiqueta="Costos" valores={comparacion.map((escenario) => `${presentar(escenario.ajuste.costosPct, 1)} %`)} />
              <Fila etiqueta="Margen bruto USD" valores={comparacion.map((escenario) => presentar(escenario.totales.margenBruto, 2))} />
              <Fila etiqueta="Resultado USD" valores={comparacion.map((escenario) => presentar(escenario.totales.resultado, 2))} />
              <Fila
                etiqueta="Resultado USD/ha"
                valores={comparacion.map((escenario) => (escenario.totales.resultadoHa == null ? "s/d" : presentar(escenario.totales.resultadoHa, 2)))}
              />
              <Fila etiqueta="Diferencia USD" valores={comparacion.map((escenario) => presentar(escenario.diferenciaAbsoluta, 2))} />
              <Fila
                etiqueta="Variación"
                valores={comparacion.map((escenario) => (escenario.diferenciaPorcentual == null ? "s/d" : `${presentar(escenario.diferenciaPorcentual, 2)} %`))}
              />
            </tbody>
          </table>
          </TablaCampana>
          <p className="mc-note" style={{ padding: "0 14px 12px" }}>
            El margen bruto es el ingreso neto, después de flete y comercialización, menos los costos directos. El resultado operativo es EBITDA operativo económico y no es flujo de caja. La simulación no cambia el presupuesto original.
          </p>
        </section>
      </div>
      {lote ? (
        <section className="mc-panel">
          <div className="mc-panel-head">
            <h2>
              {lote.nombre} · {lote.cultivo ?? "sin cultivo"}
            </h2>
          </div>
          <TablaCampana>
          <table className="mc-table">
            <thead>
              <tr>
                <th>Escenario</th>
                <th className="num">Rinde qq/ha</th>
                <th className="num">Margen bruto</th>
                <th className="num">Resultado</th>
              </tr>
            </thead>
            <tbody>
              {comparacion.map((escenario) => {
                const fila = escenario.filas.find((item) => item.id === lote.id);
                return (
                  <tr key={escenario.clave}>
                    <td>{escenario.nombre}</td>
                    <td className="num">{lote.rindeQqHa == null ? "s/d" : presentar(lote.rindeQqHa * (1 + escenario.ajuste.rindePct / 100), 2)}</td>
                    <td className="num">{fila ? presentar(fila.margenBruto, 2) : "s/d"}</td>
                    <td className="num">{fila ? presentar(fila.resultado, 2) : "s/d"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </TablaCampana>
        </section>
      ) : null}
      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>Escenarios guardados</h2>
        </div>
        {guardados.length === 0 ? (
          <p className="mc-empty">Todavía no hay escenarios guardados.</p>
        ) : (
          <TablaCampana>
          <table className="mc-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th className="num">Rinde</th>
                <th className="num">Precio</th>
                <th>Moneda</th>
              </tr>
            </thead>
            <tbody>
              {guardados.map((escenario) => (
                <tr key={escenario.id}>
                  <td>{escenario.nombre}</td>
                  <td className="num">{escenario.rinde == null ? "s/d" : presentar(escenario.rinde, 2)}</td>
                  <td className="num">{escenario.precio == null ? "s/d" : presentar(escenario.precio, 2)}</td>
                  <td>{escenario.moneda ?? "s/d"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </TablaCampana>
        )}
      </section>
      <Drawer abierto={panel} titulo="Ajustar simulación" onCerrar={() => setPanel(false)}>
        <form
          className="mc-form"
          onSubmit={(evento) => {
            evento.preventDefault();
            const validado = validarAjuste(borrador);
            if (!validado.ok) return;
            setAjuste(validado.valor);
            setPanel(false);
          }}
        >
          <label>
            Rinde %
            <input value={borrador.rindePct} onChange={(evento) => setBorrador({ ...borrador, rindePct: evento.target.value })} />
          </label>
          <label>
            Precio %
            <input value={borrador.precioPct} onChange={(evento) => setBorrador({ ...borrador, precioPct: evento.target.value })} />
          </label>
          <label>
            Costos %
            <input value={borrador.costosPct} onChange={(evento) => setBorrador({ ...borrador, costosPct: evento.target.value })} />
          </label>
          {!error.ok ? <p className="mc-error">{error.mensaje}</p> : null}
          <button type="submit" className="mc-btn mc-btn-primary">
            Aplicar
          </button>
        </form>
        {lote?.planId && !cerrada ? (
          <Formulario accion={guardarEscenario} boton="Guardar escenario">
            <input type="hidden" name="campanaId" value={campanaId} />
            <input type="hidden" name="planId" value={lote.planId} />
            <input type="hidden" name="moneda" value={lote.monedaPrecio ?? "USD"} />
            <label>
              Nombre
              <input name="nombre" defaultValue={`Simulado ${lote.nombre}`} />
            </label>
            <label>
              Rinde qq/ha
              <input name="rinde" defaultValue={lote.rindeQqHa == null ? "" : String(lote.rindeQqHa * (1 + ajuste.rindePct / 100))} />
            </label>
            <label>
              Precio
              <input name="precio" defaultValue={lote.precio == null ? "" : String(lote.precio * (1 + ajuste.precioPct / 100))} />
            </label>
          </Formulario>
        ) : (
          <p className="mc-note">{cerrada ? "La campaña está cerrada. Los escenarios no se guardan." : "Asigná un cultivo para guardar el escenario."}</p>
        )}
      </Drawer>
    </>
  );
}

function Fila({ etiqueta, valores }: { etiqueta: string; valores: string[] }) {
  return (
    <tr>
      <td>{etiqueta}</td>
      {valores.map((valor, indice) => (
        <td key={`${etiqueta}-${indice}`} className="num">
          {valor}
        </td>
      ))}
    </tr>
  );
}
