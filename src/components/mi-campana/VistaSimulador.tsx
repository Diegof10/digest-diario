"use client";

import { useMemo, useState } from "react";
import { presentar } from "@/lib/economics/conversions";
import { guardarEscenario } from "@/lib/mi-campana/acciones";
import type { ContextoComercial } from "@/lib/mi-campana/comercializacion";
import {
  AJUSTE_BASE,
  etiquetaAlcance,
  etiquetaPaso,
  filtrarLotes,
  matrizSensibilidad,
  simularCampana,
  validarAjuste,
  type AjusteEscenario,
  type AlcanceSimulacion,
  type CeldaSensibilidad,
  type LoteSimulable,
  type MetricaSensibilidad,
  type ModoSimulacion,
} from "@/lib/mi-campana/simulador";
import Formulario from "./Formulario";

const METRICAS: { id: MetricaSensibilidad; etiqueta: string }[] = [
  { id: "resultado_ha", etiqueta: "Resultado operativo (USD/ha)" },
  { id: "margen_ha", etiqueta: "Resultado bruto (USD/ha)" },
  { id: "margen_pct", etiqueta: "Margen (%)" },
];

export default function VistaSimulador({
  campanaId,
  cerrada,
  lotes,
  comercial,
  avisoPesos,
  guardados,
}: {
  campanaId: string;
  cerrada: boolean;
  lotes: LoteSimulable[];
  comercial?: ContextoComercial | null;
  avisoPesos: string | null;
  guardados: { id: string; nombre: string; planId: string; rinde: number | null; precio: number | null; moneda: string | null }[];
}) {
  const cultivos = useMemo(() => [...new Set(lotes.map((lote) => lote.cultivo).filter((nombre): nombre is string => Boolean(nombre)))], [lotes]);
  const lotesPorCampo = useMemo(() => {
    const grupos = new Map<string, LoteSimulable[]>();
    for (const lote of lotes) {
      const campo = lote.campo.trim() || "Sin campo";
      grupos.set(campo, [...(grupos.get(campo) ?? []), lote]);
    }
    return [...grupos.entries()];
  }, [lotes]);
  const [alcance, setAlcance] = useState<AlcanceSimulacion>({ tipo: "campana" });
  const [metrica, setMetrica] = useState<MetricaSensibilidad>("resultado_ha");
  const [costosPct, setCostosPct] = useState(0);
  const [celda, setCelda] = useState<CeldaSensibilidad | null>(null);
  const [ajuste, setAjuste] = useState<AjusteEscenario>(AJUSTE_BASE);
  const [borrador, setBorrador] = useState({ rindePct: "0", precioPct: "0", costosPct: "0" });
  const [modo, setModo] = useState<ModoSimulacion>("estimado");
  const hayVentas = Boolean(comercial && comercial.ventas.length > 0);
  const modoActivo: ModoSimulacion = hayVentas ? modo : "estimado";
  const matriz = useMemo(
    () => matrizSensibilidad(lotes, { costosPct, metrica, alcance, comercial, modo: modoActivo }),
    [lotes, costosPct, metrica, alcance, comercial, modoActivo],
  );
  const filtrados = useMemo(() => filtrarLotes(lotes, alcance), [lotes, alcance]);
  const activa = celda ?? matriz.base;
  const loteGuardar = filtrados.find((lote) => lote.planId) ?? lotes.find((lote) => lote.planId);
  const error = validarAjuste(borrador);
  const puntual = useMemo(
    () => simularCampana(filtrados, ajuste, comercial ? { ...comercial, lotesCampana: lotes } : null, modoActivo),
    [filtrados, ajuste, comercial, lotes, modoActivo],
  );
  const sinAjuste = ajuste.rindePct === 0 && ajuste.precioPct === 0 && ajuste.costosPct === 0;

  return (
    <div className="mc-sim">
      {avisoPesos ? <p className="mc-note">{avisoPesos}</p> : null}
      <section className="mc-sim-controles">
        <div className="mc-sim-alcance">
          <span className="mc-sim-kicker">Modo</span>
          <div className="mc-sim-chips">
            <button type="button" className={modoActivo === "estimado" ? "on" : undefined} onClick={() => setModo("estimado")}>
              Estimado (100% abierto)
            </button>
            <button
              type="button"
              className={modoActivo === "posicion" ? "on" : undefined}
              onClick={() => setModo("posicion")}
              disabled={!hayVentas}
            >
              Posición actual (Real + remanente)
            </button>
          </div>
          <p className="mc-note">
            {hayVentas
              ? modoActivo === "posicion"
                ? "Las toneladas con precio cerrado quedan firmes. Solo el disponible y lo que está a fijar siguen el precio simulado."
                : "Simula toda la producción contra el precio presupuestado. El Estimado no cambia por las ventas."
              : "Sin ventas cargadas, la simulación usa el precio presupuestado."}{" "}
            El alquiler en qq/ha sigue el precio de mercado simulado.
          </p>
        </div>
        <div className="mc-sim-alcance">
          <span className="mc-sim-kicker">Alcance</span>
          <div className="mc-sim-chips">
            <button type="button" className={alcance.tipo === "campana" ? "on" : undefined} onClick={() => setAlcance({ tipo: "campana" })}>
              Campaña completa
            </button>
          </div>
          {cultivos.length > 0 ? (
            <div>
              <span className="mc-sim-kicker">Cultivos</span>
              <div className="mc-sim-chips">
                {cultivos.map((cultivo) => (
                  <button
                    key={cultivo}
                    type="button"
                    className={alcance.tipo === "cultivo" && alcance.cultivo === cultivo ? "on" : undefined}
                    onClick={() => setAlcance({ tipo: "cultivo", cultivo })}
                  >
                    {cultivo}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {lotesPorCampo.length > 0 ? (
            <div>
              <span className="mc-sim-kicker">Por lote</span>
              {lotesPorCampo.map(([campo, delCampo]) => (
                <div key={campo} className="mc-sim-campo">
                  <span className="mc-note">{campo}</span>
                  <div className="mc-sim-chips">
                    {delCampo.map((lote) => (
                      <button
                        key={lote.id}
                        type="button"
                        className={alcance.tipo === "lote" && alcance.loteId === lote.id ? "on" : undefined}
                        onClick={() => setAlcance({ tipo: "lote", loteId: lote.id })}
                      >
                        {lote.campo ? `${lote.campo} · ${lote.nombre}` : lote.nombre}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
        <div>
          <span className="mc-sim-kicker">Métrica</span>
          <div className="mc-sim-seg" role="radiogroup" aria-label="Métrica">
            {METRICAS.map((item) => (
              <button key={item.id} type="button" role="radio" aria-checked={metrica === item.id} className={metrica === item.id ? "on" : undefined} onClick={() => setMetrica(item.id)}>
                {item.etiqueta}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="mc-sim-kicker">Costos</span>
          <div className="mc-sim-seg">
            {[-10, 0, 10].map((pct) => (
              <button key={pct} type="button" className={costosPct === pct ? "on" : undefined} onClick={() => setCostosPct(pct)}>
                {pct === 0 ? "Base 0 %" : `${pct > 0 ? "+" : ""}${pct} %`}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="mc-sim-kpis">
        <KpiSim titulo="Base" subtitulo="planteo actual" celda={matriz.base} metrica={metrica} />
        <KpiSim titulo="Mínimo en la grilla" subtitulo={combo(matriz.minimo)} celda={matriz.minimo} metrica={metrica} />
        <KpiSim titulo="Máximo en la grilla" subtitulo={combo(matriz.maximo)} celda={matriz.maximo} metrica={metrica} />
      </section>

      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>Mapa de calor · Rinde \\ Precio</h2>
        </div>
        <p className="mc-sim-subtitulo">{etiquetaAlcance(alcance, lotes)}</p>
        <div className="mc-heat-wrap">
          <table className="mc-heat">
            <thead>
              <tr>
                <th className="mc-heat-corner">Rinde \\ Precio</th>
                {matriz.pasos.map((precio) => (
                  <th key={precio}>{etiquetaPaso(precio)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matriz.celdas.map((fila) => (
                <tr key={fila[0].rindePct}>
                  <th>{etiquetaPaso(fila[0].rindePct)}</th>
                  {fila.map((item) => {
                    const base = item.rindePct === 0 && item.precioPct === 0;
                    return (
                      <td key={`${item.rindePct}-${item.precioPct}`}>
                        <button
                          type="button"
                          className={`mc-heat-celda${base ? " base" : ""}${item.valor != null && item.valor < 0 ? " neg" : ""}`}
                          style={{ background: colorCelda(item.valor, matriz.minimo.valor, matriz.maximo.valor) }}
                          onMouseEnter={() => setCelda(item)}
                          onFocus={() => setCelda(item)}
                          onClick={() => setCelda(item)}
                        >
                          {formatoMetrica(item.valor, metrica)}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mc-heat-detalle">
          <strong>{combo(activa)}</strong>
          <span>{formatoMetrica(activa.valor, metrica)}</span>
          <span>
            vs Base {deltaTexto(activa, matriz.base, metrica)}
          </span>
          {alcance.tipo !== "campana" ? <span>{lecturaLote(filtrados, activa)}</span> : null}
        </div>
        <p className="mc-heat-leyenda">
          <span className="peor">menor margen</span> · <span className="medio">medio</span> · <span className="mejor">mayor margen</span>
          {" · "}La celda Base queda enmarcada. Resultado operativo = EBITDA económico, antes de amortizaciones, intereses e impuestos; no es caja.
        </p>
      </section>

      <p className="mc-sim-lectura">
        Δ precio +10 %: {formatoDelta(matriz.lectura.deltaPrecioHa, metrica)} · Δ rinde +10 %: {formatoDelta(matriz.lectura.deltaRindeHa, metrica)} ·{" "}
        {matriz.lectura.masMueve === "precio"
          ? "Lo que más mueve el resultado es el precio"
          : matriz.lectura.masMueve === "rinde"
            ? "Lo que más mueve el resultado es el rinde"
            : "El precio y el rinde mueven el resultado por igual"}
      </p>

      <details className="mc-panel mc-sim-extra">
        <summary>Simulación puntual y escenarios guardados</summary>
        <form
          className="mc-form"
          onSubmit={(evento) => {
            evento.preventDefault();
            const validado = validarAjuste(borrador);
            if (!validado.ok) return;
            setAjuste(validado.valor);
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
        {sinAjuste ? (
          <p className="mc-note">Sin ajuste aplicado.</p>
        ) : (
          <p className="mc-note">
            Resultado simulado: USD {presentar(puntual.totales.resultado, 2)}
            {puntual.totales.resultadoHa == null ? "" : ` · ${presentar(puntual.totales.resultadoHa, 2)} USD/ha`}
          </p>
        )}
        {loteGuardar?.planId && !cerrada ? (
          <Formulario accion={guardarEscenario} boton="Guardar escenario">
            <input type="hidden" name="campanaId" value={campanaId} />
            <input type="hidden" name="planId" value={loteGuardar.planId} />
            <input type="hidden" name="moneda" value={loteGuardar.monedaPrecio ?? "USD"} />
            <label>
              Nombre
              <input name="nombre" defaultValue={`Simulado ${loteGuardar.nombre}`} />
            </label>
            <label>
              Rinde qq/ha
              <input name="rinde" defaultValue={loteGuardar.rindeQqHa == null ? "" : String(loteGuardar.rindeQqHa * (1 + ajuste.rindePct / 100))} />
            </label>
            <label>
              Precio
              <input name="precio" defaultValue={loteGuardar.precio == null ? "" : String(loteGuardar.precio * (1 + ajuste.precioPct / 100))} />
            </label>
          </Formulario>
        ) : (
          <p className="mc-note">{cerrada ? "La campaña está cerrada. Los escenarios no se guardan." : "Asigná un cultivo para guardar el escenario."}</p>
        )}
        {guardados.length === 0 ? (
          <p className="mc-empty">Todavía no hay escenarios guardados.</p>
        ) : (
          <ul className="mc-sim-guardados">
            {guardados.map((escenario) => (
              <li key={escenario.id}>
                {escenario.nombre}: rinde {escenario.rinde == null ? "s/d" : presentar(escenario.rinde, 2)} · precio{" "}
                {escenario.precio == null ? "s/d" : presentar(escenario.precio, 2)} {escenario.moneda ?? ""}
              </li>
            ))}
          </ul>
        )}
      </details>
    </div>
  );
}

function KpiSim({
  titulo,
  subtitulo,
  celda,
  metrica,
}: {
  titulo: string;
  subtitulo: string;
  celda: CeldaSensibilidad;
  metrica: MetricaSensibilidad;
}) {
  return (
    <article className="mc-sim-kpi">
      <span>{titulo}</span>
      <strong>{formatoMetrica(celda.valor, metrica)}</strong>
      <em>{metrica === "margen_pct" ? subtitulo : `${subtitulo} · USD ${presentar(celda.resultado, 2)}`}</em>
    </article>
  );
}

function combo(celda: CeldaSensibilidad) {
  return `Rinde ${etiquetaPaso(celda.rindePct)} · Precio ${etiquetaPaso(celda.precioPct)}`;
}

function formatoMetrica(valor: number | null, metrica: MetricaSensibilidad) {
  if (valor == null) return "s/d";
  if (metrica === "margen_pct") return `${presentar(valor, 1)} %`;
  return presentar(valor, 2);
}

function formatoDelta(valor: number | null, metrica: MetricaSensibilidad) {
  if (valor == null) return "s/d";
  const signo = valor > 0 ? "+" : "";
  return `${signo}${formatoMetrica(valor, metrica)}${metrica === "margen_pct" ? "" : " USD/ha"}`;
}

function deltaTexto(celda: CeldaSensibilidad, base: CeldaSensibilidad, metrica: MetricaSensibilidad) {
  if (celda.valor == null || base.valor == null) return "s/d";
  const delta = celda.valor - base.valor;
  const total = celda.resultado - base.resultado;
  if (metrica === "margen_pct") return `${delta > 0 ? "+" : ""}${presentar(delta, 1)} pp · USD ${presentar(total, 2)}`;
  return `${delta > 0 ? "+" : ""}${presentar(delta, 2)} USD/ha · USD ${presentar(total, 2)}`;
}

function lecturaLote(lotes: LoteSimulable[], celda: CeldaSensibilidad) {
  const lote = lotes[0];
  if (!lote || lotes.length !== 1) {
    const rindes = lotes.map((item) => item.rindeQqHa).filter((valor): valor is number => valor != null);
    const precios = lotes.map((item) => item.precio).filter((valor): valor is number => valor != null);
    if (rindes.length === 0 || precios.length === 0) return "";
    const rinde = (rindes.reduce((s, v) => s + v, 0) / rindes.length) * (1 + celda.rindePct / 100);
    const precio = (precios.reduce((s, v) => s + v, 0) / precios.length) * (1 + celda.precioPct / 100);
    return `Rinde simulado ${presentar(rinde, 2)} qq/ha · Precio simulado ${presentar(precio, 2)}`;
  }
  const rinde = lote.rindeQqHa == null ? null : lote.rindeQqHa * (1 + celda.rindePct / 100);
  const precio = lote.precio == null ? null : lote.precio * (1 + celda.precioPct / 100);
  return `Rinde simulado ${rinde == null ? "s/d" : presentar(rinde, 2)} qq/ha · Precio simulado ${precio == null ? "s/d" : presentar(precio, 2)}`;
}

function colorCelda(valor: number | null, minimo: number | null, maximo: number | null) {
  if (valor == null || minimo == null || maximo == null) return "#E2E8F0";
  if (valor < 0) return "#F8696B";
  if (maximo === minimo) return "#FFEB84";
  const t = (valor - minimo) / (maximo - minimo);
  if (t < 0.5) return mezclar("#F8696B", "#FFEB84", t * 2);
  return mezclar("#FFEB84", "#63BE7B", (t - 0.5) * 2);
}

function mezclar(a: string, b: string, t: number) {
  const pa = hex(a);
  const pb = hex(b);
  const c = pa.map((canal, i) => Math.round(canal + (pb[i] - canal) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

function hex(valor: string) {
  return [1, 3, 5].map((i) => Number.parseInt(valor.slice(i, i + 2), 16));
}
