"use client";

import { useState } from "react";
import { borrarLinea, cargarEjemplo, copiarEstructura, guardarFlete, guardarLinea } from "@/lib/mi-campana/acciones-estructura";
import { leyendaCalculoLote } from "@/lib/mi-campana/estructura-por-lote";
import {
  ETIQUETA_CLASIFICACION,
  ETIQUETA_GRUPO,
  REFERENCIA,
  TRAMOS_FLETE_CORTO,
  calcularEstructura,
  desgloseFlete,
  tarifaFleteCorto,
  textoResumenFlete,
  type Clasificacion,
  type CultivoClave,
  type GrupoCosto,
  type LineaEstructura,
  type TramoFlete,
} from "@/lib/mi-campana/estructura";
import { anchoBarraRubro, formatoHa } from "@/lib/mi-campana/presentacion";
import Drawer from "./Drawer";
import Formulario from "./Formulario";
import { ICONO, Icono, type NombreIcono } from "./Iconos";

export type LineaGuardada = LineaEstructura & { id: string; cultivo: CultivoClave; loteId: string | null };

export type LoteEstructuraVista = {
  id: string;
  nombre: string;
  campo: string;
  cultivo: string | null;
  cultivoClave: CultivoClave | null;
  rindeQqHa: number | null;
  precioQq: number | null;
  monedaPrecio: string | null;
  lineas: LineaGuardada[];
  km: number;
  largo: number;
  tc: number;
  cortoManual: number | null;
};

const CLASIFICACIONES: Clasificacion[] = ["semilla", "agroquimicos", "coadyuvantes", "fertilizantes", "labores", "seguro", "flete", "gastos"];
const GRUPOS: GrupoCosto[] = ["direct", "commercial"];
const COLOR_GRUPO: Record<Clasificacion, string> = {
  semilla: "#4ADE80",
  agroquimicos: "#38BDF8",
  coadyuvantes: "#67E8F9",
  fertilizantes: "#A78BFA",
  labores: "#F59E0B",
  seguro: "#F472B6",
  flete: "#FB923C",
  gastos: "#FACC15",
};
const ICONO_GRUPO: Record<Clasificacion, NombreIcono> = {
  semilla: "semilla",
  agroquimicos: "gota",
  coadyuvantes: "gota",
  fertilizantes: "matraz",
  labores: "tractor",
  seguro: "escudo",
  flete: "camion",
  gastos: "recibo",
};

export default function VistaEstructura({
  campanaId,
  loteInicial,
  lotes,
  tramos,
  cerrada = false,
}: {
  campanaId: string;
  loteInicial: string;
  lotes: LoteEstructuraVista[];
  tramos: TramoFlete[];
  cerrada?: boolean;
}) {
  const [loteId, setLoteId] = useState(loteInicial || lotes[0]?.id || "");
  const [editando, setEditando] = useState<LineaGuardada | null>(null);
  const [nueva, setNueva] = useState<{ grupo: GrupoCosto; clasificacion: Clasificacion } | null>(null);
  const [fleteAbierto, setFleteAbierto] = useState(false);
  const lote = lotes.find((item) => item.id === loteId) ?? lotes[0];
  const cultivo = lote?.cultivoClave ?? "maiz";
  const visibles = lote?.lineas ?? [];
  const referencia = REFERENCIA[cultivo];
  const rindeQq = lote?.rindeQqHa && lote.rindeQqHa > 0 ? lote.rindeQqHa : 0;
  const precioQq = lote?.precioQq && lote.precioQq > 0 ? lote.precioQq : 0;
  const ajuste = { km: lote?.km ?? 15, largo: lote?.largo ?? 29925, tc: lote?.tc ?? 0, cortoManual: lote?.cortoManual ?? null };
  const flete = rindeQq > 0 ? desgloseFlete({ km: ajuste.km, tramos, largoArsTn: ajuste.largo, tc: ajuste.tc, rindeQq, cortoArsTn: ajuste.cortoManual }) : null;
  const resumenFlete = flete ? textoResumenFlete({ km: ajuste.km, usdTnCorto: flete.usdTnCorto, usdTnLargo: flete.usdTnLargo }) : null;
  const editandoFlete = editando?.modo === "freight" || fleteAbierto;
  const calculo = calcularEstructura({
    lineas: visibles,
    rindeQq,
    precioQq,
    fleteUsdHa: flete?.usdHa ?? 0,
  });
  const usd = new Map(calculo.filas.map((fila) => [fila.clave, fila.usdHa]));
  const participacion = CLASIFICACIONES.map((clasificacion) => {
    const items = visibles.filter((linea) => linea.clasificacion === clasificacion);
    const parcial = items.reduce((suma, linea) => suma + (usd.get(linea.clave) ?? 0), 0);
    return { clasificacion, parcial };
  }).filter((fila) => fila.parcial > 0);
  const campos = [...new Set(lotes.map((item) => item.campo || "Sin campo"))];
  if (!lote) {
    return <p className="mc-empty">Cargá un lote y asignale un cultivo para editar su estructura de costos.</p>;
  }
  return (
    <section className="mc-panel" style={{ padding: 14, display: "grid", gap: 12 }}>
      <div className="mc-panel-head" style={{ padding: 0, border: 0 }}>
        <h2>Estructura por lote</h2>
      </div>
      <div className="mc-arbol">
        {campos.map((campo) => (
          <details key={campo} className="mc-arbol-campo" open>
            <summary><strong>{campo}</strong></summary>
            <div className="mc-sim-chips">
              {lotes.filter((item) => (item.campo || "Sin campo") === campo).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`mc-chip${item.id === lote.id ? " on" : ""}`}
                  onClick={() => { setLoteId(item.id); setEditando(null); setNueva(null); setFleteAbierto(false); }}
                >
                  {item.nombre}{item.cultivo ? ` · ${item.cultivo}` : " · sin cultivo"}
                </button>
              ))}
            </div>
          </details>
        ))}
      </div>
      {!cerrada && lotes.length > 1 ? (
        <Formulario accion={copiarEstructura} boton="Copiar estructura de otro lote">
          <input type="hidden" name="campanaId" value={campanaId} />
          <input type="hidden" name="loteId" value={lote.id} />
          <label>
            Lote de origen
            <select name="origenId" defaultValue="">
              <option value="">Elegir lote</option>
              {lotes.filter((item) => item.id !== lote.id).map((item) => (
                <option key={item.id} value={item.id}>{item.campo} · {item.nombre}</option>
              ))}
            </select>
          </label>
        </Formulario>
      ) : null}
      <p className="mc-note">
        {leyendaCalculoLote({ rindeQqHa: lote.rindeQqHa, precioQq: lote.precioQq, moneda: lote.monedaPrecio })}
      </p>
      <div className="mc-hero-costo">
        <div style={{ display: "flex", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
          <div>
            <div className="mc-label">Costo total · {lote.nombre}</div>
            <strong className="mc-num">
              {formatoHa(calculo.totalHa)} <small style={{ fontSize: 13, color: "var(--mc-muted)", fontWeight: 600 }}>USD/ha</small>
            </strong>
          </div>
          <div style={{ marginLeft: "auto", textAlign: "right" }}>
            <div className="mc-note">Costos directos</div>
            <b className="mc-num">{formatoHa(calculo.directosHa)}</b>
            <div className="mc-note" style={{ marginTop: 6 }}>Comercialización</div>
            <b className="mc-num">{formatoHa(calculo.comercialHa)}</b>
          </div>
        </div>
        <div className="mc-share mc-share-costo" style={{ marginTop: 12 }}>
          {participacion.map((fila) => {
            const pct = calculo.totalHa ? (fila.parcial / calculo.totalHa) * 100 : 0;
            return (
              <button
                key={fila.clasificacion}
                type="button"
                className="mc-share-seg"
                style={{ width: `${pct}%`, background: COLOR_GRUPO[fila.clasificacion] }}
                aria-label={`${ETIQUETA_CLASIFICACION[fila.clasificacion]}: ${formatoHa(fila.parcial)} USD/ha, ${formatoHa(pct)} % del total`}
              >
                <span className="mc-tip" role="tooltip">
                  <b>{ETIQUETA_CLASIFICACION[fila.clasificacion]}</b>
                  <span>{formatoHa(fila.parcial)} USD/ha</span>
                  <span>{formatoHa(pct)} % del total</span>
                </span>
              </button>
            );
          })}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }} className="mc-note">
          <span>Directos {calculo.totalHa ? formatoHa((calculo.directosHa / calculo.totalHa) * 100) : "s/d"} %</span>
          <span>Comercialización {calculo.totalHa ? formatoHa((calculo.comercialHa / calculo.totalHa) * 100) : "s/d"} %</span>
        </div>
      </div>
      <div className="mc-kpis">
        <article className="mc-kpi"><span>Resultado bruto USD/ha</span><strong>{formatoHa(calculo.margenHa)}</strong></article>
        <article className="mc-kpi"><span>Resultado USD/ha</span><strong>{formatoHa(calculo.resultadoHa)}</strong></article>
        <article className="mc-kpi"><span>Indif. directos qq/ha</span><strong>{calculo.indiferenciaDirectoQq == null ? "s/d" : formatoHa(calculo.indiferenciaDirectoQq)}</strong></article>
        <article className="mc-kpi"><span>Indif. totales qq/ha</span><strong>{calculo.indiferenciaQq == null ? "s/d" : formatoHa(calculo.indiferenciaQq)}</strong></article>
      </div>
      {visibles.length === 0 && !cerrada ? (
        <Formulario accion={cargarEjemplo} boton={`Cargar ejemplo de ${referencia.nombre}`}>
          <input type="hidden" name="campanaId" value={campanaId} />
          <input type="hidden" name="loteId" value={lote.id} />
          <p className="mc-note">Todavía no hay ítems para este lote. También podés agregar un costo en cada rubro.</p>
        </Formulario>
      ) : null}
      <>
          {GRUPOS.map((grupo) => {
            const delGrupo = visibles.filter((linea) => linea.grupo === grupo);
            const subtotal = delGrupo.reduce((suma, linea) => suma + (usd.get(linea.clave) ?? 0), 0);
            return (
              <div key={grupo} style={{ display: "grid", gap: 8 }}>
                <div className="mc-sect">
                  {ETIQUETA_GRUPO[grupo]}
                  <b className="mc-num">{formatoHa(subtotal)} USD/ha</b>
                </div>
                {CLASIFICACIONES.filter((clasificacion) => (grupo === "direct" ? clasificacion !== "flete" && clasificacion !== "gastos" : clasificacion === "flete" || clasificacion === "gastos")).map((clasificacion) => {
                  const items = delGrupo.filter((linea) => linea.clasificacion === clasificacion);
                  const parcial = items.reduce((suma, linea) => suma + (usd.get(linea.clave) ?? 0), 0);
                  const pctTotal = anchoBarraRubro(parcial, calculo.totalHa);
                  return (
                    <details key={clasificacion} className="mc-grupo" open={items.length > 0 && (clasificacion === "agroquimicos" || items.length <= 2)}>
                      <summary>
                        <span className="mc-grupo-icon" style={{ background: `${COLOR_GRUPO[clasificacion]}1F`, color: COLOR_GRUPO[clasificacion] }}>
                          <Icono d={ICONO[ICONO_GRUPO[clasificacion]]} size={17} />
                        </span>
                        <span>
                          <div className="mc-grupo-name">{ETIQUETA_CLASIFICACION[clasificacion]}</div>
                          <div className="mc-grupo-count">{items.length} {items.length === 1 ? "ítem" : "ítems"}</div>
                        </span>
                        <span className="mc-grupo-val">
                          <b className="mc-num">{formatoHa(parcial)}</b>
                          <small>USD/ha</small>
                          <em>{calculo.totalHa ? formatoHa(pctTotal) : "s/d"} % del total</em>
                        </span>
                        <span className="mc-grupo-bar" aria-hidden="true">
                          <i style={{ width: `${pctTotal}%`, background: COLOR_GRUPO[clasificacion] }} />
                        </span>
                      </summary>
                      {cerrada ? null : (
                        <div className="mc-grupo-add">
                          <button type="button" className="mc-btn" onClick={() => setNueva({ grupo, clasificacion })}>
                            + Agregar en {ETIQUETA_CLASIFICACION[clasificacion]}
                          </button>
                        </div>
                      )}
                      {items.length === 0 ? <p className="mc-empty">Todavía no hay costos en este rubro.</p> : null}
                      {clasificacion === "flete" && !cerrada && !items.some((linea) => linea.modo === "freight") ? (
                        <div className="mc-grupo-add">
                          <button type="button" className="mc-btn" onClick={() => setFleteAbierto(true)}>Configurar flete corto y largo</button>
                        </div>
                      ) : null}
                      {items.map((linea) => {
                        const usdHa = usd.get(linea.clave) ?? 0;
                        const resumen = linea.modo === "freight" ? resumenFlete : null;
                        const dosis = resumen ? resumen.corto : linea.porcentaje != null ? `${formatoNum(linea.porcentaje)}%` : linea.dosis == null ? "s/d" : `${formatoNum(linea.dosis)} ${linea.unidad}/ha`;
                        const unitario = resumen ? resumen.largo : linea.costoUnitario == null ? "s/d" : `${formatoNum(linea.costoUnitario)} USD/${linea.unidad || "u"}`;
                        return (
                          <div key={linea.id} className="mc-item">
                            <div className="mc-item-main">
                              <div className="mc-item-name">{linea.nombre}</div>
                              <div className="mc-item-meta">
                                <span>{dosis}</span>
                                <span>{unitario}</span>
                              </div>
                            </div>
                            <div className="mc-item-val">
                              <b className="mc-num">{formatoHa(usdHa)}</b>
                              <small>USD/ha · {calculo.totalHa ? formatoHa((usdHa / calculo.totalHa) * 100) : "s/d"} %</small>
                            </div>
                            {cerrada ? null : (
                              <div className="mc-item-acciones">
                                <button type="button" className="mc-btn mc-item-edit" onClick={() => setEditando(linea)}>Editar</button>
                                <form action={borrarLinea}>
                                  <input type="hidden" name="campanaId" value={campanaId} />
                                  <input type="hidden" name="loteId" value={lote.id} />
                                  <input type="hidden" name="lineaId" value={linea.id} />
                                  <button type="submit" className="mc-btn mc-item-edit">Borrar</button>
                                </form>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </details>
                  );
                })}
              </div>
            );
          })}
      </>
      <Drawer abierto={nueva != null || editando != null || fleteAbierto} titulo={editandoFlete ? "Flete corto y largo" : editando ? "Editar ítem" : `Nuevo costo en ${ETIQUETA_CLASIFICACION[nueva?.clasificacion ?? "semilla"]}`} onCerrar={() => { setNueva(null); setEditando(null); setFleteAbierto(false); }}>
        {editandoFlete ? (
          <Flete key={lote.id} campanaId={campanaId} loteId={lote.id} tramos={tramos} km={ajuste.km} largo={ajuste.largo} tc={ajuste.tc} cortoManual={ajuste.cortoManual} rindeQq={rindeQq || 1} />
        ) : (
        <Formulario key={editando?.id ?? nueva?.clasificacion ?? "nuevo"} accion={guardarLinea} boton="Guardar ítem">
          <input type="hidden" name="campanaId" value={campanaId} />
          <input type="hidden" name="loteId" value={lote.id} />
          <input type="hidden" name="lineaId" value={editando?.id ?? ""} />
          <Campo nombre="nombre" etiqueta="Nombre" valor={editando?.nombre} />
          <Select nombre="grupo" etiqueta="Tipo de costo" valor={editando?.grupo ?? nueva?.grupo ?? "direct"} opciones={[["direct", "Costos directos"], ["commercial", "Gastos de comercialización"]]} />
          <Select nombre="clasificacion" etiqueta="Rubro" valor={editando?.clasificacion ?? nueva?.clasificacion ?? "semilla"} opciones={CLASIFICACIONES.map((clave) => [clave, ETIQUETA_CLASIFICACION[clave]])} />
          <Select nombre="modo" etiqueta="Cálculo" valor={editando?.modo ?? "quantity"} opciones={[["quantity", "Dosis por costo unitario"], ["income_percent", "Porcentaje del ingreso"], ["insured_percent", "Porcentaje del valor asegurado"], ["freight", "Flete corto + largo"]]} />
          <Campo nombre="unidad" etiqueta="Unidad" valor={editando?.unidad ?? "Lts"} />
          <Campo nombre="dosis" etiqueta="Dosis por ha" valor={editando?.dosis == null ? "" : String(editando.dosis)} />
          <Campo nombre="costoUnitario" etiqueta="Costo unitario USD" valor={editando?.costoUnitario == null ? "" : String(editando.costoUnitario)} />
          <Campo nombre="porcentaje" etiqueta="Porcentaje" valor={editando?.porcentaje == null ? "" : String(editando.porcentaje)} />
        </Formulario>
        )}
        {editando ? (
          <form action={borrarLinea} style={{ marginTop: 12 }}>
            <input type="hidden" name="campanaId" value={campanaId} />
            <input type="hidden" name="loteId" value={lote.id} />
            <input type="hidden" name="lineaId" value={editando.id} />
            <button type="submit" className="mc-btn">Eliminar ítem</button>
          </form>
        ) : null}
      </Drawer>
    </section>
  );
}

function Flete({
  campanaId,
  loteId,
  tramos,
  km,
  largo,
  tc,
  cortoManual,
  rindeQq,
}: {
  campanaId: string;
  loteId: string;
  tramos: TramoFlete[];
  km: number;
  largo: number;
  tc: number;
  cortoManual: number | null;
  rindeQq: number;
}) {
  const lista = tramos.length > 0 ? tramos : TRAMOS_FLETE_CORTO;
  const tarifaInicial = cortoManual ?? tarifaFleteCorto(km, lista) ?? 0;
  const [kmValor, setKmValor] = useState(String(km));
  const [cortoValor, setCortoValor] = useState(String(tarifaInicial));
  const [largoValor, setLargoValor] = useState(String(largo));
  const [tcValor, setTcValor] = useState(String(tc));
  const kmNumero = Number(kmValor.replace(",", "."));
  const cortoNumero = Number(cortoValor.replace(",", "."));
  const largoNumero = Number(largoValor.replace(",", "."));
  const tcNumero = Number(tcValor.replace(",", "."));
  const flete = desgloseFlete({
    km: kmNumero,
    tramos: lista,
    largoArsTn: largoNumero,
    tc: tcNumero,
    rindeQq,
    cortoArsTn: Number.isFinite(cortoNumero) ? cortoNumero : null,
  });
  return (
    <div className="mc-sub">
        <p className="mc-note">
          {flete
            ? `Corto ${formatoNum(flete.usdTnCorto)} USD/tn y ${formatoHa(flete.usdHaCorto)} USD/ha. Largo ${formatoNum(flete.usdTnLargo)} USD/tn y ${formatoHa(flete.usdHaLargo)} USD/ha. Tipo de cambio ${formatoNum(tcNumero)}.`
            : "Falta una tarifa o el tipo de cambio."}
        </p>
        <p className="mc-note">
          El costo del flete corto sale de la tabla según los kilómetros. Podés cambiarlo. Si después cambiás los kilómetros, el costo vuelve a la tarifa de la tabla.
        </p>
        <Formulario accion={guardarFlete} boton="Guardar flete">
          <input type="hidden" name="campanaId" value={campanaId} />
          <input type="hidden" name="loteId" value={loteId} />
          <label>
            Kilómetros cortos
            <input
              name="km"
              value={kmValor}
              onChange={(evento) => {
                const siguiente = evento.target.value;
                setKmValor(siguiente);
                const kmNuevo = Number(siguiente.replace(",", "."));
                const tarifa = tarifaFleteCorto(kmNuevo, lista);
                if (tarifa != null) setCortoValor(String(tarifa));
              }}
            />
          </label>
          <label>
            Costo flete corto (ARS/tn)
            <input name="corto" value={cortoValor} onChange={(evento) => setCortoValor(evento.target.value)} />
          </label>
          <label>
            Flete largo (ARS/tn)
            <input name="largo" value={largoValor} onChange={(evento) => setLargoValor(evento.target.value)} />
          </label>
          <label>
            Tipo de cambio (pesos por dólar)
            <input name="tc" value={tcValor} onChange={(evento) => setTcValor(evento.target.value)} />
          </label>
        </Formulario>
    </div>
  );
}

function formatoNum(valor: number) {
  return new Intl.NumberFormat("es-AR", { maximumFractionDigits: 3 }).format(valor);
}

function Campo({ nombre, etiqueta, valor }: { nombre: string; etiqueta: string; valor?: string }) {
  return (
    <label>
      {etiqueta}
      <input name={nombre} defaultValue={valor} />
    </label>
  );
}

function Select({ nombre, etiqueta, valor, opciones }: { nombre: string; etiqueta: string; valor: string; opciones: string[][] }) {
  return (
    <label>
      {etiqueta}
      <select name={nombre} defaultValue={valor}>
        {opciones.map(([id, texto]) => (
          <option key={id} value={id}>{texto}</option>
        ))}
      </select>
    </label>
  );
}
