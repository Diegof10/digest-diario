"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { agruparLotesPorCampo, formatoHa, panelPedido, resumirCampos } from "@/lib/mi-campana/presentacion";
import AccionesFila from "./AccionesFila";
import Drawer from "./Drawer";
import FarmForm from "./FarmForm";
import FieldForm from "./FieldForm";
import KpiStrip from "./KpiStrip";
import TablaCampana from "./TablaCampana";

type Campo = { id: string; farmId: string; nombre: string; totalHectares: number | null };
type Lote = {
  id: string;
  fieldId: string;
  nombre: string;
  hectares: number | null;
  tenure: "own" | "rented";
  campoId: string;
  farmId: string;
  unidad: string;
  importe: string;
  moneda: string;
  grano: string;
  cantidadQq: string;
  referencia: string;
  fecha: string;
  precio: string;
  monedaPrecio: string;
};
type Cultivo = { id: string; nombre: string };

export default function VistaCampos({
  campanaId,
  campos,
  lotes,
  cultivos,
}: {
  campanaId: string;
  campos: Campo[];
  lotes: Lote[];
  cultivos: Cultivo[];
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [cerrado, setCerrado] = useState(false);
  const panel = cerrado ? null : panelPedido(params.get("panel"), ["campo", "lote", "editar"]);
  const editando = lotes.find((lote) => lote.id === params.get("lote"));
  const campoPedido = params.get("campo");
  const resumen = resumirCampos(
    campos.map((campo) => ({ totalHectares: campo.totalHectares })),
    lotes.map((lote) => ({ hectares: lote.hectares, tenure: lote.tenure })),
  );
  const arbol = agruparLotesPorCampo(campos, lotes);
  function cerrar() {
    setCerrado(true);
    router.replace(pathname);
  }
  function abrir(siguiente: "campo" | "lote" | "editar", extra?: { loteId?: string; campoId?: string }) {
    setCerrado(false);
    const query = new URLSearchParams({ panel: siguiente });
    if (extra?.loteId) query.set("lote", extra.loteId);
    if (extra?.campoId) query.set("campo", extra.campoId);
    router.replace(`${pathname}?${query.toString()}`);
  }
  const campoInicial = campos.find((campo) => campo.id === campoPedido) ?? campos[0];
  return (
    <>
      <KpiStrip
        items={[
          { etiqueta: "Hectáreas en lotes", valor: lotes.length === 0 ? "s/d" : `${formatoHa(resumen.hectareasLotes)} ha`, icono: "hectareas" },
          { etiqueta: "Hectáreas propias", valor: lotes.length === 0 ? "s/d" : `${formatoHa(resumen.hectareasPropias)} ha`, detalle: resumen.hectareasLotes > 0 ? `${formatoHa((resumen.hectareasPropias / resumen.hectareasLotes) * 100)} % de la superficie` : "s/d", icono: "campos" },
          { etiqueta: "Hectáreas alquiladas", valor: lotes.length === 0 ? "s/d" : `${formatoHa(resumen.hectareasAlquiladas)} ha`, detalle: resumen.hectareasLotes > 0 ? `${formatoHa((resumen.hectareasAlquiladas / resumen.hectareasLotes) * 100)} % de la superficie` : "s/d", icono: "llave" },
          { etiqueta: "Superficie disponible", valor: resumen.disponible == null ? "s/d" : `${formatoHa(resumen.disponible)} ha`, detalle: resumen.disponible == null ? "Indicá el total de cada campo" : "sobre la superficie declarada", icono: "hectareas" },
        ]}
      />
      {resumen.disponible == null ? (
        <p className="mc-note">Para ver la superficie disponible, indicá el total de cada campo.</p>
      ) : (
        <p className="mc-note mc-num">Superficie disponible: {formatoHa(resumen.disponible)} ha.</p>
      )}
      {campos.length === 0 && lotes.length === 0 ? (
        <p className="mc-empty">Todavía no hay campos.</p>
      ) : (
        <div className="mc-arbol">
          {campos.map((campo) => {
            const delCampo = arbol.porCampo.find((item) => item.campoId === campo.id)?.lotes ?? [];
            return (
              <details key={campo.id} className="mc-panel mc-arbol-campo" open>
                <summary>
                  <strong>{campo.nombre}</strong>
                  <span className="mc-note">{campo.totalHectares == null ? "s/d" : `${formatoHa(campo.totalHectares)} ha tope`}</span>
                  <button
                    type="button"
                    className="mc-btn"
                    onClick={(evento) => {
                      evento.preventDefault();
                      abrir("lote", { campoId: campo.id });
                    }}
                  >
                    + Lote
                  </button>
                </summary>
                {delCampo.length === 0 ? (
                  <p className="mc-empty">Este campo todavía no tiene lotes.</p>
                ) : (
                  <TablaLotes lotes={delCampo} onEditar={(loteId) => abrir("editar", { loteId })} />
                )}
              </details>
            );
          })}
          {arbol.huerfanos.length > 0 ? (
            <section className="mc-panel">
              <div className="mc-panel-head">
                <h2>Lotes sin campo</h2>
              </div>
              <TablaLotes lotes={arbol.huerfanos} onEditar={(loteId) => abrir("editar", { loteId })} />
            </section>
          ) : null}
        </div>
      )}
      <Drawer abierto={panel === "campo"} titulo="Nuevo campo" onCerrar={cerrar}>
        <FarmForm campanaId={campanaId} />
      </Drawer>
      <Drawer abierto={panel === "lote" || panel === "editar"} titulo={panel === "editar" ? "Editar lote" : "Nuevo lote"} onCerrar={cerrar}>
        {campos.length === 0 ? (
          <p className="mc-note">Primero cargá un campo.</p>
        ) : (
          <FieldForm
            campanaId={campanaId}
            establecimientos={campos.map((campo) => ({ id: campo.id, farmId: campo.farmId, nombre: campo.nombre }))}
            cultivos={cultivos}
            campoPreferido={campoInicial?.id}
            inicial={
              editando
                ? {
                    loteId: editando.id,
                    fieldId: editando.fieldId,
                    nombre: editando.nombre,
                    hectareas: editando.hectares == null ? "" : String(editando.hectares),
                    tenencia: editando.tenure,
                    campaignFarmId: editando.campoId,
                    farmId: editando.farmId,
                    unidad: editando.unidad,
                    importe: editando.importe,
                    moneda: editando.moneda,
                    grano: editando.grano,
                    cantidadQq: editando.cantidadQq,
                    referencia: editando.referencia,
                    fecha: editando.fecha,
                    precio: editando.precio,
                    monedaPrecio: editando.monedaPrecio,
                  }
                : undefined
            }
          />
        )}
      </Drawer>
    </>
  );
}

function TablaLotes({ lotes, onEditar }: { lotes: Lote[]; onEditar: (loteId: string) => void }) {
  return (
    <TablaCampana>
      <table className="mc-table">
        <thead>
          <tr>
            <th>Lote</th>
            <th className="num">Hectáreas</th>
            <th>Tenencia</th>
            <th className="num">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {lotes.map((lote) => (
            <tr key={lote.id}>
              <td>{lote.nombre}</td>
              <td className="num">{lote.hectares == null ? "s/d" : formatoHa(lote.hectares)}</td>
              <td>
                <span className={`mc-tenencia ${lote.tenure === "own" ? "own" : "rented"}`}>
                  {lote.tenure === "own" ? "Propio" : "Alquilado"}
                </span>
              </td>
              <td>
                <AccionesFila onEditar={() => onEditar(lote.id)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TablaCampana>
  );
}
