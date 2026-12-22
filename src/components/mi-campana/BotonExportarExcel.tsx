"use client";

import { useState } from "react";

export default function BotonExportarExcel({ campanaId }: { campanaId: string }) {
  const [estado, setEstado] = useState<"listo" | "exportando" | "error">("listo");

  async function exportar() {
    setEstado("exportando");
    try {
      const res = await fetch(`/api/mi-campana/${campanaId}/exportar-excel`, { credentials: "same-origin" });
      if (!res.ok) {
        setEstado("error");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement("a");
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const nombre = disposition.match(/filename="([^"]+)"/)?.[1] ?? "campana.xlsx";
      enlace.href = url;
      enlace.download = nombre;
      enlace.click();
      URL.revokeObjectURL(url);
      setEstado("listo");
    } catch {
      setEstado("error");
    }
  }

  return (
    <span className="mc-exportar">
      <button type="button" className="mc-btn" onClick={exportar} disabled={estado === "exportando"}>
        {estado === "exportando" ? "Exportando…" : "Exportar Excel"}
      </button>
      {estado === "error" ? <span className="mc-exportar-error">No se pudo exportar.</span> : null}
    </span>
  );
}
