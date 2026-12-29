"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { panelPedido } from "@/lib/mi-campana/presentacion";
import AccionesFila from "./AccionesFila";
import CampaignForm from "./CampaignForm";
import Drawer from "./Drawer";
import KpiStrip from "./KpiStrip";
import TablaCampana from "./TablaCampana";

export type CampanaFila = {
  id: string;
  nombre: string;
  inicio: string | null;
  fin: string | null;
  moneda: string;
};

export type IndicadoresCampanas = {
  hectareas: string;
  margen: string;
  margenHa: string;
  resultado: string;
  resultadoHa: string;
  resultadoPct: number | null;
  campana: string | null;
};

export default function VistaCampanas({
  campanas,
  indicadores,
  forzarNueva = false,
}: {
  campanas: CampanaFila[];
  indicadores: IndicadoresCampanas;
  forzarNueva?: boolean;
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [cerrado, setCerrado] = useState(false);
  const abierta = !cerrado && panelPedido(forzarNueva ? "nueva" : params.get("panel"), ["nueva"]) === "nueva";
  return (
    <>
      <KpiStrip
        items={[
          { etiqueta: "Resultado operativo", valor: indicadores.resultado, detalle: indicadores.resultadoHa, icono: "tendencia", hero: true, anillo: indicadores.resultadoPct },
          { etiqueta: "Hectáreas", valor: indicadores.hectareas === "s/d" ? "s/d" : `${indicadores.hectareas} ha`, detalle: indicadores.campana ?? "s/d", icono: "hectareas" },
          { etiqueta: "Resultado bruto", valor: indicadores.margen, detalle: indicadores.margenHa, icono: "resultados" },
        ]}
      />
      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>Campañas</h2>
        </div>
        {campanas.length === 0 ? (
          <p className="mc-empty">Todavía no hay campañas.</p>
        ) : (
          <TablaCampana>
          <table className="mc-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Inicio</th>
                <th>Fin</th>
                <th className="num">Moneda</th>
                <th className="num">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {campanas.map((campana) => (
                <tr key={campana.id}>
                  <td>
                    <Link href={`/mi-campana/${campana.id}`}>{campana.nombre}</Link>
                  </td>
                  <td className="mc-num">{campana.inicio ?? "s/d"}</td>
                  <td className="mc-num">{campana.fin ?? "s/d"}</td>
                  <td className="num">{campana.moneda}</td>
                  <td>
                    <AccionesFila />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </TablaCampana>
        )}
      </section>
      <Drawer
        abierto={abierta}
        titulo="Nueva campaña"
        onCerrar={() => {
          setCerrado(true);
          router.replace(pathname);
        }}
      >
        <CampaignForm />
      </Drawer>
    </>
  );
}
