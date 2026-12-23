import { idCampanaActiva } from "./presentacion";

export const TEXTO_CAMPANA_CREADA = "Campaña creada correctamente";
export const GUIA_CAMPANA_CREADA = "El siguiente paso es cargar los campos y los lotes.";

export type EstadoCampana = "draft" | "active" | "closed";

export type CampanaSelector = {
  id: string;
  nombre: string;
  estado: EstadoCampana;
};

export function destinoCampanaCreada(id: string): string {
  return `/mi-campana/${id}?creada=1`;
}

export function campanaRecienCreada(valor: string | string[] | undefined): boolean {
  if (Array.isArray(valor)) return valor.includes("1");
  return valor === "1";
}

export function estadoCampana(valor: string | null | undefined): EstadoCampana {
  if (valor === "closed") return "closed";
  if (valor === "active") return "active";
  return "draft";
}

export function etiquetaEstadoCampana(estado: EstadoCampana): "Activa" | "Cerrada" | "Borrador" {
  if (estado === "closed") return "Cerrada";
  if (estado === "active") return "Activa";
  return "Borrador";
}

export function textoOpcionCampana(campana: CampanaSelector): string {
  return campana.estado === "closed" ? `${campana.nombre} (Cerrada)` : campana.nombre;
}

export function campanaPorDefecto(campanas: CampanaSelector[]): CampanaSelector | null {
  return campanas.find((campana) => campana.estado !== "closed") ?? campanas[0] ?? null;
}

export function idCampanaEnShell(pathname: string, campanas: CampanaSelector[]): string | null {
  const enRuta = idCampanaActiva(pathname);
  if (enRuta) return enRuta;
  if (pathname === "/mi-campana") return campanaPorDefecto(campanas)?.id ?? campanas[0]?.id ?? null;
  return campanaPorDefecto(campanas)?.id ?? null;
}

export function hrefResumenCampana(pathname: string, campanas: CampanaSelector[]): string {
  const id = idCampanaEnShell(pathname, campanas);
  return id ? `/mi-campana/${id}` : "/mi-campana";
}

export function hrefModuloCampana(
  pathname: string,
  campanas: CampanaSelector[],
  seccion: "establecimientos" | "cultivos" | "costos" | "comercializacion" | "resultados" | "simulador",
): string | null {
  const id = idCampanaEnShell(pathname, campanas);
  return id ? `/mi-campana/${id}/${seccion}` : null;
}

export function campanasDelSelector(campanas: CampanaSelector[], activa: string | null): CampanaSelector[] {
  if (!activa || campanas.some((campana) => campana.id === activa)) return campanas;
  return [{ id: activa, nombre: "Campaña nueva", estado: "draft" }, ...campanas];
}

export function agruparCampanasSelector(campanas: CampanaSelector[]): {
  abiertas: CampanaSelector[];
  cerradas: CampanaSelector[];
} {
  return {
    abiertas: campanas.filter((campana) => campana.estado !== "closed"),
    cerradas: campanas.filter((campana) => campana.estado === "closed"),
  };
}
