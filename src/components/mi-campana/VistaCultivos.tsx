"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { guardarCultivo } from "@/lib/mi-campana/acciones";
import { hectareasCultivos } from "@/lib/mi-campana/operacion";
import { formatoHa, panelPedido } from "@/lib/mi-campana/presentacion";
import AccionesFila from "./AccionesFila";
import Drawer from "./Drawer";
import Formulario from "./Formulario";
import KpiStrip from "./KpiStrip";
import TablaCampana from "./TablaCampana";

export type FilaCultivo = {
  loteId: string;
  planId: string | null;
  lote: string;
  campo: string;
  hectareas: number | null;
  cultivoId: string | null;
  cultivo: string | null;
  rinde: string;
  precio: string;
  moneda: string;
};

const COLORES = ["#22c55e", "#15803d", "#f59e0b", "#4ade80", "#86efac", "#a3e635"];

export default function VistaCultivos({
  campanaId,
  filas,
  cultivos,
}: {
  campanaId: string;
  filas: FilaCultivo[];
  cultivos: { id: string; nombre: string }[];
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [cerrado, setCerrado] = useState(false);
  const panel = cerrado ? null : panelPedido(params.get("panel"), ["cultivo"]);
  const editando = filas.find((fila) => fila.loteId === params.get("lote"));
  const cuentas = hectareasCultivos(filas.map((fila) => ({ id: fila.loteId, hectareas: fila.hectareas, cultivo: fila.cultivo })));
  const produccion = filas.reduce((suma, fila) => {
    const rinde = Number(String(fila.rinde).replace(",", "."));
    if (!fila.cultivo || fila.hectareas == null || !Number.isFinite(rinde) || rinde <= 0) return suma;
    return suma + rinde * fila.hectareas;
  }, 0);
  const hayProduccion = filas.some((fila) => fila.cultivo && fila.hectareas != null && Number(String(fila.rinde).replace(",", ".")) > 0);
  function abrir(loteId?: string) {
    setCerrado(false);
    router.replace(loteId ? `${pathname}?panel=cultivo&lote=${loteId}` : `${pathname}?panel=cultivo`);
  }
  return (
    <>
      <KpiStrip
        items={[
          { etiqueta: "Hectáreas", valor: filas.length === 0 ? "s/d" : `${formatoHa(cuentas.total)} ha`, icono: "hectareas" },
          { etiqueta: "Hectáreas asignadas", valor: filas.length === 0 ? "s/d" : `${formatoHa(cuentas.asignadas)} ha`, detalle: cuentas.total > 0 ? `${formatoHa((cuentas.asignadas / cuentas.total) * 100)} % de la superficie` : "s/d", icono: "cultivos" },
          { etiqueta: "Hectáreas sin cultivo", valor: filas.length === 0 ? "s/d" : `${formatoHa(cuentas.total - cuentas.asignadas)} ha`, icono: "cultivos" },
          { etiqueta: "Producción esperada", valor: hayProduccion ? `${formatoHa(produccion)} qq` : "s/d", detalle: hayProduccion && cuentas.asignadas > 0 ? `${formatoHa(produccion / cuentas.asignadas)} qq/ha` : "s/d", icono: "semilla" },
        ]}
      />
      <div className="mc-panel" style={{ padding: 14 }}>
        <div className="mc-bar" aria-hidden="true">
          {cuentas.porCultivo.map((fila, indice) => (
            <i key={fila.cultivo} style={{ width: `${cuentas.asignadas ? (fila.hectareas / cuentas.asignadas) * 100 : 0}%`, background: COLORES[indice % COLORES.length] }} />
          ))}
        </div>
        <p className="mc-note" style={{ marginTop: 8 }}>
          {cuentas.porCultivo.map((fila) => `${fila.cultivo} ${formatoHa(fila.hectareas)} ha`).join(" · ") || "Todavía no hay hectáreas asignadas."}
        </p>
      </div>
      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>Lotes</h2>
          <button type="button" className="mc-btn mc-btn-primary" onClick={() => abrir()}>
            + Asignar cultivo
          </button>
        </div>
        <TablaCampana>
          <table className="mc-table">
          <thead>
            <tr>
              <th>Lote</th>
              <th>Campo</th>
              <th className="num">ha</th>
              <th>Cultivo</th>
              <th className="num">Rinde</th>
              <th className="num">Precio / t</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filas.map((fila) => (
              <tr key={fila.loteId}>
                <td>{fila.lote}</td>
                <td>{fila.campo}</td>
                <td className="num">{fila.hectareas == null ? "s/d" : formatoHa(fila.hectareas)}</td>
                <td>{fila.cultivo ?? "Sin asignar"}</td>
                <td className="num">{fila.rinde || "s/d"}</td>
                <td className="num">{fila.precio ? `${fila.precio} ${fila.moneda}` : "s/d"}</td>
                <td>
                  <AccionesFila onEditar={() => abrir(fila.loteId)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
          </TablaCampana>
      </section>
      <Drawer
        abierto={panel === "cultivo"}
        titulo={editando?.planId ? "Editar cultivo" : "Asignar cultivo"}
        onCerrar={() => {
          setCerrado(true);
          router.replace(pathname);
        }}
      >
        <Formulario accion={guardarCultivo} boton="Guardar cultivo">
          <input type="hidden" name="campanaId" value={campanaId} />
          <input type="hidden" name="planId" value={editando?.planId ?? ""} />
          <label>
            Lote
            <select name="loteId" defaultValue={editando?.loteId ?? ""}>
              <option value="">Elegir</option>
              {filas
                .filter((fila) => !fila.planId || fila.loteId === editando?.loteId)
                .map((fila) => (
                  <option key={fila.loteId} value={fila.loteId}>
                    {fila.campo} · {fila.lote}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Cultivo
            <select name="cultivoId" defaultValue={editando?.cultivoId ?? ""}>
              <option value="">Elegir</option>
              {cultivos.map((cultivo) => (
                <option key={cultivo.id} value={cultivo.id}>
                  {cultivo.nombre}
                </option>
              ))}
            </select>
          </label>
          <label>
            Rinde esperado (qq/ha)
            <input name="rinde" inputMode="decimal" defaultValue={editando?.rinde ?? ""} />
          </label>
          <label>
            Precio esperado por tonelada
            <input name="precio" inputMode="decimal" defaultValue={editando?.precio ?? ""} />
          </label>
          <label>
            Moneda
            <select name="moneda" defaultValue={editando?.moneda || "USD"}>
              <option value="USD">USD</option>
              <option value="ARS">ARS</option>
            </select>
          </label>
          <p className="mc-note">Un lote lleva un solo cultivo. Para otro, creá otro lote.</p>
        </Formulario>
      </Drawer>
    </>
  );
}
