"use client";

import { useMemo, useState } from "react";
import { useActionState } from "react";
import {
  ETIQUETA_MODALIDAD,
  formatoQq,
  formatoTn,
  formatoUsd,
  MODALIDADES,
  qqDesdeTn,
  resumenPosicion,
  type PosicionCultivo,
  type VentaGrano,
} from "@/lib/mi-campana/comercializacion";
import { borrarVenta } from "@/lib/mi-campana/acciones-comercializacion";
import Drawer from "./Drawer";
import KpiStrip from "./KpiStrip";
import TablaCampana from "./TablaCampana";
import VentaForm from "./VentaForm";

type Panel = { tipo: "alta"; cropId?: string } | { tipo: "edicion"; venta: VentaGrano } | { tipo: "fijar"; venta: VentaGrano } | null;

export default function VistaComercializacion({
  campanaId,
  cerrada,
  posiciones,
  ventas,
  nombres,
  tasa,
  hoy,
}: {
  campanaId: string;
  cerrada: boolean;
  posiciones: PosicionCultivo[];
  ventas: VentaGrano[];
  nombres: Record<string, string>;
  tasa: number | null;
  hoy: string;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const [cultivoFiltro, setCultivoFiltro] = useState("");
  const [modalidadFiltro, setModalidadFiltro] = useState("");
  const resumen = resumenPosicion(posiciones);
  const filtradas = useMemo(
    () =>
      ventas.filter((venta) => {
        if (cultivoFiltro && venta.cropId !== cultivoFiltro) return false;
        if (modalidadFiltro && venta.modality !== modalidadFiltro) return false;
        return true;
      }),
    [ventas, cultivoFiltro, modalidadFiltro],
  );
  const titulo =
    panel?.tipo === "fijar" ? "Fijar precio" : panel?.tipo === "edicion" ? "Editar venta" : "Registrar venta";

  return (
    <>
      <KpiStrip
        items={[
          {
            etiqueta: "Producción total",
            valor: `${formatoTn(resumen.produccionTn)} tn`,
            detalle: `${formatoQq(resumen.produccionQq)} qq`,
            icono: "cultivos",
            hero: true,
          },
          {
            etiqueta: "Vendido",
            valor: `${formatoTn(resumen.vendidoTn)} tn`,
            detalle: `${formatoQq(resumen.vendidoQq)} qq · ${formatoTn(resumen.pctVendido * 100)} %`,
            icono: "tendencia",
            barra: resumen.pctVendido * 100,
          },
          {
            etiqueta: "Saldo disponible",
            valor: `${formatoTn(resumen.remanenteTn)} tn`,
            detalle: `${formatoQq(resumen.remanenteQq)} qq`,
            icono: "hectareas",
          },
          {
            etiqueta: "Realizado vs Estimado",
            valor: resumen.desvioUsd == null ? "s/d" : `USD ${formatoUsd(resumen.desvioUsd)}`,
            detalle:
              resumen.ingresoEstimadoUsd == null || resumen.ingresoProyectadoUsd == null
                ? "Desvío proyectado s/d"
                : `Estimado USD ${formatoUsd(resumen.ingresoEstimadoUsd)} · Proyectado USD ${formatoUsd(resumen.ingresoProyectadoUsd)}${resumen.desvioPct == null ? "" : ` · ${formatoTn(resumen.desvioPct * 100)} %`}`,
            icono: "billetera",
          },
        ]}
      />

      {cerrada ? <p className="mc-note">La campaña está cerrada. Las ventas se ven, pero no se pueden cambiar.</p> : null}

      <div className="mc-venta-toolbar">
        <p className="mc-note">Cada venta descuenta el saldo del cultivo. 1 tn = 10 qq. El Estimado de la campaña no se modifica.</p>
        {cerrada || posiciones.length === 0 ? null : (
          <button type="button" className="mc-btn mc-btn-primary" onClick={() => setPanel({ tipo: "alta" })}>
            + Registrar venta
          </button>
        )}
      </div>

      {posiciones.length === 0 ? (
        <section className="mc-panel">
          <div className="mc-panel-head">
            <h2>Sin cultivos</h2>
          </div>
          <p className="mc-note" style={{ padding: "0 16px 16px" }}>
            Asigná cultivos y rindes para armar el stock de cada grano.
          </p>
        </section>
      ) : (
        <div className="mc-venta-grid">
          {posiciones.map((fila) => {
            const cerrado = Math.min(100, fila.pctCerrado * 100);
            const aFijar = Math.min(100 - cerrado, fila.pctAFijar * 100);
            return (
              <article key={fila.cropId} className="mc-panel mc-venta-card">
                <div className="mc-panel-head">
                  <h2>{fila.cultivo}</h2>
                  <span className="mc-panel-meta">{formatoTn(fila.pctDisponible * 100)} % disponible</span>
                </div>
                <div className="mc-venta-card-body">
                  <div className="mc-venta-bar mc-venta-bar-3" aria-hidden="true">
                    <i className="cerrado" style={{ width: `${cerrado}%` }} />
                    <i className="afijar" style={{ width: `${aFijar}%` }} />
                  </div>
                  <p className="mc-venta-saldo">
                    Disponible {formatoTn(fila.remanenteTn)} tn · {formatoQq(fila.remanenteQq)} qq
                  </p>
                  <dl className="mc-venta-desglose">
                    <div>
                      <dt>Cerrado</dt>
                      <dd>{formatoTn(fila.conPrecioCerradoTn)} tn · {formatoTn(fila.pctCerrado * 100)} %</dd>
                    </div>
                    <div>
                      <dt>A fijar</dt>
                      <dd>{formatoTn(fila.aFijarSinPrecioTn)} tn · {formatoTn(fila.pctAFijar * 100)} %</dd>
                    </div>
                    <div>
                      <dt>Disponible</dt>
                      <dd>{formatoTn(fila.remanenteTn)} tn · {formatoTn(fila.pctDisponible * 100)} %</dd>
                    </div>
                  </dl>
                  <dl className="mc-venta-desglose">
                    <div>
                      <dt>Estimado</dt>
                      <dd>{fila.ingresoEstimadoUsd == null ? "s/d" : `USD ${formatoUsd(fila.ingresoEstimadoUsd)}`}</dd>
                    </div>
                    <div>
                      <dt>Realizado</dt>
                      <dd>USD {formatoUsd(fila.ingresoRealizadoUsd)}</dd>
                    </div>
                    <div>
                      <dt>Proyectado</dt>
                      <dd>{fila.ingresoProyectadoUsd == null ? "s/d" : `USD ${formatoUsd(fila.ingresoProyectadoUsd)}`}</dd>
                    </div>
                  </dl>
                  <p className={`mc-note${fila.desvioUsd != null && fila.desvioUsd < 0 ? " mc-neg" : fila.desvioUsd != null && fila.desvioUsd > 0 ? " mc-pos" : ""}`}>
                    Desvío {fila.desvioUsd == null ? "s/d" : `USD ${formatoUsd(fila.desvioUsd)}`}
                    {fila.desvioPct == null ? "" : ` · ${formatoTn(fila.desvioPct * 100)} %`}
                    {" · "}
                    Realizado {fila.precioPromedioCerradoUsdTn == null ? "s/d" : `USD ${formatoUsd(fila.precioPromedioCerradoUsdTn)}`}
                    {" vs presupuestado "}
                    {fila.precioMercadoUsdTn == null ? "s/d" : `USD ${formatoUsd(fila.precioMercadoUsdTn)}`}
                  </p>
                  {cerrada ? null : (
                    <button type="button" className="mc-btn" onClick={() => setPanel({ tipo: "alta", cropId: fila.cropId })}>
                      + Registrar venta
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>Operaciones</h2>
        </div>
        <div className="mc-venta-filtros">
          <label className="mc-label" htmlFor="filtro-cultivo">
            Cultivo
          </label>
          <select id="filtro-cultivo" className="mc-input" value={cultivoFiltro} onChange={(evento) => setCultivoFiltro(evento.target.value)}>
            <option value="">Todos</option>
            {posiciones.map((fila) => (
              <option key={fila.cropId} value={fila.cropId}>
                {fila.cultivo}
              </option>
            ))}
          </select>
          <label className="mc-label" htmlFor="filtro-modalidad">
            Modalidad
          </label>
          <select id="filtro-modalidad" className="mc-input" value={modalidadFiltro} onChange={(evento) => setModalidadFiltro(evento.target.value)}>
            <option value="">Todas</option>
            {MODALIDADES.map((item) => (
              <option key={item} value={item}>
                {ETIQUETA_MODALIDAD[item]}
              </option>
            ))}
          </select>
        </div>
        {filtradas.length === 0 ? (
          <p className="mc-note" style={{ padding: "0 16px 16px" }}>
            Todavía no hay ventas cargadas.
          </p>
        ) : (
          <TablaCampana>
            <table className="mc-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Cultivo</th>
                  <th>Modalidad</th>
                  <th className="num">tn</th>
                  <th className="num">qq</th>
                  <th className="num">Precio</th>
                  <th>Contraparte</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtradas.map((venta) => (
                  <tr key={venta.id}>
                    <td>{venta.saleDate}</td>
                    <td>{nombres[venta.cropId] ?? "Cultivo"}</td>
                    <td>{ETIQUETA_MODALIDAD[venta.modality]}</td>
                    <td className="num">{formatoTn(venta.quantityTn)}</td>
                    <td className="num">{formatoQq(qqDesdeTn(venta.quantityTn))}</td>
                    <td className="num">
                      {venta.unitPrice == null ? "A mercado" : `${venta.currency} ${formatoUsd(venta.unitPrice)}`}
                    </td>
                    <td>{venta.counterparty ?? "—"}</td>
                    <td>
                      {cerrada ? (
                        "—"
                      ) : (
                        <div className="mc-actions">
                          <button type="button" className="mc-btn mc-btn-ghost" onClick={() => setPanel({ tipo: "edicion", venta })}>
                            Editar
                          </button>
                          {venta.modality === "a_fijar" && venta.unitPrice == null ? (
                            <button type="button" className="mc-btn mc-btn-ghost" onClick={() => setPanel({ tipo: "fijar", venta })}>
                              Fijar precio
                            </button>
                          ) : null}
                          <BotonBorrar campanaId={campanaId} ventaId={venta.id} />
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TablaCampana>
        )}
      </section>

      <Drawer abierto={panel != null} titulo={titulo} onCerrar={() => setPanel(null)}>
        {panel ? (
          <VentaForm
            campanaId={campanaId}
            posiciones={posiciones}
            venta={panel.tipo === "alta" ? null : panel.venta}
            cultivoInicial={panel.tipo === "alta" ? panel.cropId : panel.venta.cropId}
            modo={panel.tipo === "alta" ? "alta" : panel.tipo === "edicion" ? "edicion" : "fijar"}
            tasa={tasa}
            hoy={hoy}
          />
        ) : null}
      </Drawer>
    </>
  );
}

function BotonBorrar({ campanaId, ventaId }: { campanaId: string; ventaId: string }) {
  const [estado, enviar, pendiente] = useActionState(borrarVenta, null);
  return (
    <form
      action={enviar}
      onSubmit={(evento) => {
        if (!window.confirm("¿Borrar esta venta? El saldo del cultivo vuelve a subir.")) evento.preventDefault();
      }}
    >
      <input type="hidden" name="campanaId" value={campanaId} />
      <input type="hidden" name="ventaId" value={ventaId} />
      <button type="submit" className="mc-btn mc-btn-ghost" disabled={pendiente}>
        {pendiente ? "Borrando…" : "Borrar"}
      </button>
      {estado?.mensaje ? <span className="mc-error">{estado.mensaje}</span> : null}
    </form>
  );
}
