"use client";

import { useRouter } from "next/navigation";

export type CampanaResumenOpcion = {
  id: string;
  nombre: string;
  inicio: string | null;
  fin: string | null;
  estado: "draft" | "active" | "closed";
};

export function etiquetaResumenCampana(campana: CampanaResumenOpcion): string {
  const ciclo = campana.inicio || campana.fin ? `${campana.inicio ?? "s/d"}/${campana.fin ?? "s/d"}` : "sin ciclo";
  const estado = campana.estado === "closed" ? "Cerrada" : "Abierta";
  return `${campana.nombre} (${ciclo} · ${estado})`;
}

export default function SelectorResumenCampana({
  campanas,
  seleccionada,
}: {
  campanas: CampanaResumenOpcion[];
  seleccionada: string;
}) {
  const router = useRouter();
  return (
    <label className="mc-resumen-selector">
      <span>Resumen de campaña:</span>
      <select
        className="mc-input"
        value={seleccionada}
        onChange={(evento) => router.push(`/mi-campana?campana=${evento.target.value}`)}
      >
        {campanas.map((campana) => (
          <option key={campana.id} value={campana.id}>
            {etiquetaResumenCampana(campana)}
          </option>
        ))}
      </select>
    </label>
  );
}
