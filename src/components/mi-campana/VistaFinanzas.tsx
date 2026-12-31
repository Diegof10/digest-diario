"use client";

import { useActionState, useState } from "react";
import { presentar } from "@/lib/economics/conversions";
import {
  ETIQUETA_RUBRO,
  ETIQUETA_SISTEMA,
  ETIQUETA_TIPO_FINANCIAMIENTO,
  NOTA_CAJA,
  NOTA_CALENDARIO,
  RUBROS_CAJA,
  etiquetaMes,
  etiquetaMesNumero,
  tooltipVentana,
  type Financiamiento,
  type FlujoCaja,
  type RubroCaja,
  type VentanaCultivo,
} from "@/lib/mi-campana/finanzas";
import { borrarFinanciamiento, guardarMesCobroStock } from "@/lib/mi-campana/acciones-finanzas";
import CalendarioForm from "./CalendarioForm";
import Drawer from "./Drawer";
import FinanciamientoForm from "./FinanciamientoForm";
import Formulario from "./Formulario";
import GraficoCaja from "./GraficoCaja";
import KpiStrip from "./KpiStrip";
import TablaCampana from "./TablaCampana";
import VentanaCultivoForm from "./VentanaCultivoForm";

type Panel =
  | { tipo: "calendario"; rubro: RubroCaja }
  | { tipo: "ventana"; ventana: VentanaCultivo }
  | { tipo: "alta" }
  | { tipo: "edicion"; credito: Financiamiento }
  | null;

function usd(valor: number): string {
  const signo = valor < 0 ? "−" : "";
  return `${signo}USD ${presentar(Math.abs(valor), 2)}`;
}

export default function VistaFinanzas({
  campanaId,
  cerrada,
  flujo,
  financiamientos,
  ventanas,
  hoy,
}: {
  campanaId: string;
  cerrada: boolean;
  flujo: FlujoCaja;
  financiamientos: Financiamiento[];
  ventanas: VentanaCultivo[];
  hoy: string;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const titulo =
    panel?.tipo === "calendario"
      ? `Calendario · ${ETIQUETA_RUBRO[panel.rubro]}`
      : panel?.tipo === "ventana"
        ? `Ventana · ${panel.ventana.nombre}`
        : panel?.tipo === "edicion"
          ? "Editar crédito"
          : "Nuevo crédito";
  return (
    <>
      <KpiStrip
        items={[
          {
            etiqueta: "Pico de necesidad de caja",
            valor: usd(flujo.kpis.picoNecesidadUsd),
            detalle: flujo.kpis.picoNecesidadMes ? etiquetaMes(flujo.kpis.picoNecesidadMes) : "Sin faltante",
            icono: "billetera",
            hero: true,
          },
          {
            etiqueta: "Mes crítico",
            valor: flujo.kpis.mesCritico ? etiquetaMes(flujo.kpis.mesCritico) : "s/d",
            detalle: "Menor saldo acumulado",
            icono: "calendario",
          },
          {
            etiqueta: "Costo financiero",
            valor: usd(flujo.kpis.costoFinancieroUsd),
            detalle: flujo.kpis.costoFinancieroUsdHa == null ? "s/d" : `${presentar(flujo.kpis.costoFinancieroUsdHa, 2)} USD/ha`,
            icono: "recibo",
            tono: "resta",
          },
          {
            etiqueta: "Saldo final de campaña",
            valor: usd(flujo.kpis.saldoFinalUsd),
            detalle: "Caja acumulada al último mes",
            icono: "tendencia",
          },
        ]}
      />
      <p className="mc-note">{NOTA_CAJA}</p>
      {flujo.avisos.length > 0 ? (
        <ul className="mc-panel mc-note" style={{ padding: 14, margin: 0 }}>
          {flujo.avisos.map((aviso) => (
            <li key={aviso}>{aviso}</li>
          ))}
        </ul>
      ) : null}
      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>Flujo de caja mensual</h2>
          <span className="mc-panel-meta">USD · A3500 de la campaña</span>
        </div>
        <GraficoCaja filas={flujo.filas} />
        <TablaCampana>
          <table className="mc-table">
            <thead>
              <tr>
                <th>Mes</th>
                <th className="num">Ingresos</th>
                <th className="num">Directos</th>
                <th className="num">Comercialización</th>
                <th className="num">Alquileres</th>
                <th className="num">Indirectos</th>
                <th className="num">Financiamiento</th>
                <th className="num">Flujo neto</th>
                <th className="num">Saldo acumulado</th>
              </tr>
            </thead>
            <tbody>
              {flujo.filas.map((fila) => (
                <tr key={fila.mes}>
                  <td>{fila.etiqueta}</td>
                  <td className="num">{presentar(fila.ingresos, 2)}</td>
                  <td className="num">{presentar(fila.directos, 2)}</td>
                  <td className="num">{presentar(fila.comercializacion, 2)}</td>
                  <td className="num">{presentar(fila.alquileres, 2)}</td>
                  <td className="num">{presentar(fila.indirectos, 2)}</td>
                  <td className="num">{presentar(fila.ingresosFinanciamiento - fila.pagosFinanciamiento, 2)}</td>
                  <td className={`num ${fila.flujoNeto < 0 ? "mc-neg" : "mc-pos"}`}>{presentar(fila.flujoNeto, 2)}</td>
                  <td className={`num ${fila.saldoAcumulado < 0 ? "mc-neg" : "mc-pos"}`}>{presentar(fila.saldoAcumulado, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TablaCampana>
      </section>
      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>Siembra y cosecha por cultivo</h2>
          <span className="mc-panel-meta">Los lotes heredan la ventana del cultivo</span>
        </div>
        {ventanas.length === 0 ? (
          <p className="mc-empty">Cuando haya un cultivo asignado, acá se editan el mes de siembra y el de cosecha.</p>
        ) : (
          <div className="mc-fin-rubros">
            {ventanas.map((ventana) => (
              <article key={ventana.cropId} className="mc-fin-rubro">
                <div>
                  <strong title={tooltipVentana(ventana.variante)}>{ventana.nombre}</strong>
                  <p className="mc-note" title={tooltipVentana(ventana.variante)}>
                    Siembra {etiquetaMesNumero(ventana.mesSiembra)} · cosecha {etiquetaMesNumero(ventana.mesCosecha)}
                  </p>
                </div>
                <button type="button" className="mc-btn" disabled={cerrada} onClick={() => setPanel({ tipo: "ventana", ventana })}>
                  Editar
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>Calendario de pago por rubro</h2>
          <span className="mc-panel-meta" title={NOTA_CALENDARIO}>
            % del rubro · suma 100
          </span>
        </div>
        <p className="mc-note" style={{ padding: "0 14px 8px" }} title={NOTA_CALENDARIO}>
          {NOTA_CALENDARIO}
        </p>
        <div className="mc-fin-rubros">
          {RUBROS_CAJA.map((rubro) => (
            <article key={rubro} className="mc-fin-rubro">
              <div>
                <strong>{ETIQUETA_RUBRO[rubro]}</strong>
                <p className="mc-note">{presentar(flujo.costos[rubro], 2)} USD del Estimado</p>
              </div>
              <button type="button" className="mc-btn" disabled={cerrada} onClick={() => setPanel({ tipo: "calendario", rubro })}>
                Editar %
              </button>
            </article>
          ))}
        </div>
        <Formulario accion={guardarMesCobroStock} boton="Guardar mes de cobro">
          <input type="hidden" name="campanaId" value={campanaId} />
          <label className="mc-label" htmlFor="mes-cobro">
            Mes de cobro del stock no vendido
          </label>
          <select id="mes-cobro" className="mc-input" name="mesCobroStock" defaultValue={flujo.mesCobroStock} disabled={cerrada}>
            {flujo.meses.map((mes) => (
              <option key={mes} value={mes}>
                {etiquetaMes(mes)}
              </option>
            ))}
          </select>
          <p className="mc-note">Default: mes posterior a la cosecha ({etiquetaMes(flujo.mesCosecha)}).</p>
        </Formulario>
      </section>
      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>Financiamiento</h2>
          <button type="button" className="mc-btn mc-btn-primary" disabled={cerrada} onClick={() => setPanel({ tipo: "alta" })}>
            + Nuevo crédito
          </button>
        </div>
        {financiamientos.length === 0 ? (
          <p className="mc-empty">No hay créditos ni canjes. El resultado financiero queda en 0.</p>
        ) : (
          <TablaCampana>
            <table className="mc-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Tipo</th>
                  <th className="num">Monto</th>
                  <th className="num">TNA</th>
                  <th>Sistema</th>
                  <th>Desembolso</th>
                  <th>Vencimiento</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {financiamientos.map((credito) => (
                  <tr key={credito.id}>
                    <td>{credito.nombre}</td>
                    <td>{ETIQUETA_TIPO_FINANCIAMIENTO[credito.tipo]}</td>
                    <td className="num">
                      {credito.moneda} {presentar(credito.monto, 2)}
                    </td>
                    <td className="num">{presentar(credito.tna, 2)} %</td>
                    <td>{ETIQUETA_SISTEMA[credito.sistemaPago]}</td>
                    <td>{credito.fechaDesembolso}</td>
                    <td>{credito.fechaVencimiento}</td>
                    <td>
                      <button type="button" className="mc-btn mc-btn-ghost" disabled={cerrada} onClick={() => setPanel({ tipo: "edicion", credito })}>
                        Editar
                      </button>
                      <BorrarCredito campanaId={campanaId} creditoId={credito.id} cerrada={cerrada} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TablaCampana>
        )}
      </section>
      <Drawer abierto={panel != null} titulo={titulo} onCerrar={() => setPanel(null)}>
        {panel?.tipo === "calendario" ? (
          <CalendarioForm campanaId={campanaId} rubro={panel.rubro} meses={flujo.meses} calendario={flujo.calendarios[panel.rubro]} />
        ) : null}
        {panel?.tipo === "ventana" ? <VentanaCultivoForm campanaId={campanaId} ventana={panel.ventana} /> : null}
        {panel?.tipo === "alta" ? <FinanciamientoForm campanaId={campanaId} hoy={hoy} /> : null}
        {panel?.tipo === "edicion" ? <FinanciamientoForm campanaId={campanaId} credito={panel.credito} hoy={hoy} /> : null}
      </Drawer>
    </>
  );
}

function BorrarCredito({ campanaId, creditoId, cerrada }: { campanaId: string; creditoId: string; cerrada: boolean }) {
  const [estado, enviar, pendiente] = useActionState(borrarFinanciamiento, null);
  return (
    <form action={enviar}>
      <input type="hidden" name="campanaId" value={campanaId} />
      <input type="hidden" name="creditoId" value={creditoId} />
      <button type="submit" className="mc-btn mc-btn-ghost" disabled={cerrada || pendiente}>
        Borrar
      </button>
      {estado?.mensaje ? <p className="mc-error">{estado.mensaje}</p> : null}
    </form>
  );
}
