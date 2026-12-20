"use client";

import Link from "next/link";
import { useState } from "react";
import { cerrarCampana, editarCampana, reabrirCampana } from "@/lib/mi-campana/acciones";
import CampaignForm from "./CampaignForm";
import Drawer from "./Drawer";
import Formulario from "./Formulario";
import KpiStrip from "./KpiStrip";

export default function VistaCampana({
  campana,
}: {
  campana: {
    id: string;
    nombre: string;
    inicio: string | null;
    fin: string | null;
    moneda: string;
    estado: "draft" | "active" | "closed";
  };
}) {
  const [panel, setPanel] = useState<"editar" | "cerrar" | "reabrir" | null>(null);
  const cerrada = campana.estado === "closed";
  return (
    <>
      <KpiStrip
        items={[
          { etiqueta: "Campaña", valor: campana.nombre, icono: "calendario" },
          { etiqueta: "Inicio", valor: campana.inicio ?? "s/d", icono: "calendario" },
          { etiqueta: "Fin", valor: campana.fin ?? "s/d", icono: "calendario" },
          { etiqueta: "Estado", valor: cerrada ? "Cerrada" : campana.estado === "active" ? "Activa" : "Borrador", icono: "escudo" },
        ]}
      />
      <div className="mc-cards">
        <Link href={`/mi-campana/${campana.id}/establecimientos`} className="mc-card-link">
          <span>Campos y lotes</span>
          <strong>Armar la superficie</strong>
        </Link>
        <Link href={`/mi-campana/${campana.id}/cultivos`} className="mc-card-link">
          <span>Cultivos</span>
          <strong>Rinde y precio</strong>
        </Link>
        <Link href={`/mi-campana/${campana.id}/costos`} className="mc-card-link">
          <span>Costos</span>
          <strong>Estructura y gastos</strong>
        </Link>
        <Link href={`/mi-campana/${campana.id}/simulador`} className="mc-card-link">
          <span>Simulador</span>
          <strong>Probar otro escenario</strong>
        </Link>
      </div>
      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>{campana.nombre}</h2>
        </div>
        <p className="mc-note" style={{ padding: "0 14px 12px" }}>
          Moneda {campana.moneda}. Desde acá seguís con los campos, los lotes y el simulador.
        </p>
        <div className="mc-actions" style={{ padding: "0 14px 14px" }}>
          {cerrada ? (
            <button type="button" className="mc-btn mc-btn-primary" onClick={() => setPanel("reabrir")}>
              Reabrir
            </button>
          ) : (
            <>
              <button type="button" className="mc-btn" onClick={() => setPanel("editar")}>
                Editar
              </button>
              <button type="button" className="mc-btn" onClick={() => setPanel("cerrar")}>
                Cerrar campaña
              </button>
            </>
          )}
        </div>
      </section>
      <Drawer abierto={panel === "editar"} titulo="Editar campaña" onCerrar={() => setPanel(null)}>
        <CampaignForm
          accion={editarCampana}
          campanaId={campana.id}
          valores={{
            nombre: campana.nombre,
            inicio: campana.inicio ?? "",
            fin: campana.fin ?? "",
            moneda: campana.moneda === "ARS" ? "ARS" : "USD",
          }}
        />
      </Drawer>
      <Drawer abierto={panel === "cerrar"} titulo="Cerrar campaña" onCerrar={() => setPanel(null)}>
        <Formulario accion={cerrarCampana} boton="Cerrar campaña">
          <input type="hidden" name="campanaId" value={campana.id} />
          <p className="mc-note">Al cerrarla, los datos quedan de consulta. Para cambiarlos después hay que reabrirla con una confirmación.</p>
        </Formulario>
      </Drawer>
      <Drawer abierto={panel === "reabrir"} titulo="Reabrir campaña" onCerrar={() => setPanel(null)}>
        <Formulario accion={reabrirCampana} boton="Reabrir campaña">
          <input type="hidden" name="campanaId" value={campana.id} />
          <label>
            Nota de confirmación
            <input name="nota" required />
          </label>
        </Formulario>
      </Drawer>
    </>
  );
}
