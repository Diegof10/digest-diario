"use client";

import { useEffect, useRef, useState } from "react";
import { editarCampana, eliminarCampana } from "@/lib/mi-campana/acciones";
import {
  agruparCampanasSelector,
  etiquetaEstadoCampana,
  type CampanaSelector,
} from "@/lib/mi-campana/navegacion";
import CampaignForm from "./CampaignForm";
import Drawer from "./Drawer";

export default function SelectorCampana({
  campanas,
  activa,
  onElegir,
  abrirNueva,
  onNueva,
  onCerrarNueva,
}: {
  campanas: CampanaSelector[];
  activa: string | null;
  onElegir: (id: string) => void;
  abrirNueva: boolean;
  onNueva: () => void;
  onCerrarNueva: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [editar, setEditar] = useState<CampanaSelector | null>(null);
  const [borrar, setBorrar] = useState<string | null>(null);
  const caja = useRef<HTMLDivElement>(null);
  const seleccionada = campanas.find((campana) => campana.id === activa) ?? null;
  const grupos = agruparCampanasSelector(campanas);

  useEffect(() => {
    if (!abierto) return;
    const onKey = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") setAbierto(false);
    };
    const onClick = (evento: MouseEvent) => {
      if (!caja.current?.contains(evento.target as Node)) setAbierto(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, [abierto]);

  return (
    <div className="mc-switch" ref={caja}>
      <button
        type="button"
        className="mc-switch-btn"
        aria-haspopup="listbox"
        aria-expanded={abierto}
        onClick={() => setAbierto((valor) => !valor)}
      >
        <span>{seleccionada ? seleccionada.nombre : campanas.length === 0 ? "Sin campañas" : "Elegí una campaña"}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {abierto ? (
        <div className="mc-switch-menu" role="listbox" aria-label="Campañas">
          {grupos.abiertas.length > 0 ? <p className="mc-switch-grupo">Activas</p> : null}
          {grupos.abiertas.map((campana) => (
            <FilaCampana
              key={campana.id}
              campana={campana}
              activa={campana.id === activa}
              confirmando={borrar === campana.id}
              onElegir={() => {
                onElegir(campana.id);
                setAbierto(false);
              }}
              onEditar={() => {
                setEditar(campana);
                setAbierto(false);
              }}
              onPedirBorrar={() => setBorrar(campana.id)}
              onCancelarBorrar={() => setBorrar(null)}
            />
          ))}
          {grupos.cerradas.length > 0 ? <p className="mc-switch-grupo">Cerradas</p> : null}
          {grupos.cerradas.map((campana) => (
            <FilaCampana
              key={campana.id}
              campana={campana}
              activa={campana.id === activa}
              confirmando={borrar === campana.id}
              onElegir={() => {
                onElegir(campana.id);
                setAbierto(false);
              }}
              onEditar={() => {
                setEditar(campana);
                setAbierto(false);
              }}
              onPedirBorrar={() => setBorrar(campana.id)}
              onCancelarBorrar={() => setBorrar(null)}
            />
          ))}
          <div className="mc-switch-pie">
            <button
              type="button"
              className="mc-btn mc-btn-primary"
              onClick={() => {
                setAbierto(false);
                onNueva();
              }}
            >
              + Nueva campaña
            </button>
          </div>
        </div>
      ) : null}
      <Drawer abierto={abrirNueva} titulo="Nueva campaña" onCerrar={onCerrarNueva}>
        <CampaignForm />
      </Drawer>
      <Drawer abierto={Boolean(editar)} titulo="Editar campaña" onCerrar={() => setEditar(null)}>
        {editar ? (
          <CampaignForm
            accion={editarCampana}
            campanaId={editar.id}
            valores={{
              nombre: editar.nombre,
              inicio: editar.inicio ?? "",
              fin: editar.fin ?? "",
              moneda: editar.moneda === "ARS" ? "ARS" : "USD",
            }}
          />
        ) : null}
      </Drawer>
    </div>
  );
}

function FilaCampana({
  campana,
  activa,
  confirmando,
  onElegir,
  onEditar,
  onPedirBorrar,
  onCancelarBorrar,
}: {
  campana: CampanaSelector;
  activa: boolean;
  confirmando: boolean;
  onElegir: () => void;
  onEditar: () => void;
  onPedirBorrar: () => void;
  onCancelarBorrar: () => void;
}) {
  return (
    <div className={`mc-switch-fila${activa ? " on" : ""}`}>
      <button type="button" className="mc-switch-nombre" role="option" aria-selected={activa} onClick={onElegir}>
        <span>{campana.nombre}</span>
        <small>{activa ? "Activa" : etiquetaEstadoCampana(campana.estado)}</small>
      </button>
      {confirmando ? (
        <form action={eliminarCampana} className="mc-switch-confirma">
          <input type="hidden" name="campanaId" value={campana.id} />
          <button type="submit" className="mc-btn">
            Eliminar
          </button>
          <button type="button" className="mc-btn mc-btn-ghost" onClick={onCancelarBorrar}>
            No
          </button>
        </form>
      ) : (
        <div className="mc-switch-acciones">
          <button type="button" className="mc-icon-btn" aria-label={`Editar ${campana.nombre}`} title="Editar" onClick={onEditar} disabled={campana.estado === "closed"}>
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 20h4l10-10-4-4L4 16z" />
            </svg>
          </button>
          <button
            type="button"
            className="mc-icon-btn"
            aria-label={`Eliminar ${campana.nombre}`}
            title={campana.estado === "closed" ? "Reabrila antes de eliminarla" : "Eliminar"}
            onClick={onPedirBorrar}
            disabled={campana.estado === "closed"}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 7h14M9 7V5h6v2M8 7l1 13h6l1-13" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
