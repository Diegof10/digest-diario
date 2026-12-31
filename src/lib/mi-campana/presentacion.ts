export const CLAVE_TEMA = "mi-campana-theme";

export type TemaCampana = "dark" | "light";

export function temaGuardado(valor: string | null | undefined): TemaCampana {
  return valor === "light" ? "light" : "dark";
}

export function alternarTema(actual: TemaCampana): TemaCampana {
  return actual === "dark" ? "light" : "dark";
}

export function panelPedido(valor: string | null | undefined, permitidos: readonly string[]): string | null {
  if (!valor || !permitidos.includes(valor)) return null;
  return valor;
}

export function tituloSeccion(pathname: string, campana?: string | null): string {
  if (pathname.endsWith("/establecimientos")) return "Campos y lotes";
  if (pathname.endsWith("/cultivos")) return "Cultivos";
  if (pathname.endsWith("/costos")) return "Costos";
  if (pathname.endsWith("/comercializacion")) return "Comercialización";
  if (pathname.endsWith("/finanzas") || pathname === "/mi-campana/finanzas") return "Finanzas";
  if (pathname.endsWith("/resultados")) return "Resultados";
  if (pathname.endsWith("/simulador")) return "Simulador";
  if (pathname.endsWith("/asistente")) return "Asistente Agrario";
  if (pathname.endsWith("/campanas") || pathname.endsWith("/nueva")) return "Campañas";
  if (/^\/mi-campana\/[^/]+$/.test(pathname)) return campana?.trim() || "Campaña";
  return "Resumen";
}

export function accionPrimaria(pathname: string): { href: string; etiqueta: string } | null {
  const campos = pathname.match(/^\/mi-campana\/([^/]+)\/establecimientos\/?$/);
  if (campos) return { href: `/mi-campana/${campos[1]}/establecimientos?panel=campo`, etiqueta: "+ Nuevo campo" };
  if (/\/cultivos\/?$/.test(pathname) || /\/costos\/?$/.test(pathname) || /\/comercializacion\/?$/.test(pathname) || /\/finanzas\/?$/.test(pathname)) return null;
  if (/\/resultados\/?$/.test(pathname) || /\/simulador\/?$/.test(pathname)) return null;
  const detalle = pathname.match(/^\/mi-campana\/([^/]+)\/?$/);
  if (detalle && !["campanas", "nueva", "ingresar", "asistente"].includes(detalle[1])) {
    return { href: `/mi-campana/${detalle[1]}/establecimientos`, etiqueta: "Campos y lotes" };
  }
  if (pathname.startsWith("/mi-campana/ingresar") || pathname.startsWith("/mi-campana/asistente")) return null;
  if (pathname === "/mi-campana" || pathname.startsWith("/mi-campana/campanas") || pathname.startsWith("/mi-campana/nueva")) {
    return { href: "/mi-campana?panel=nueva", etiqueta: "+ Nueva campaña" };
  }
  return null;
}

export function idCampanaActiva(pathname: string): string | null {
  const coincidencia = pathname.match(/^\/mi-campana\/([^/]+)/);
  if (!coincidencia) return null;
  if (["campanas", "nueva", "ingresar", "asistente", "finanzas", "comercializacion"].includes(coincidencia[1])) return null;
  return coincidencia[1];
}

const hectareas = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 });

export function formatoHa(valor: number): string {
  return hectareas.format(valor);
}

export function anchoBarraRubro(parcial: number, total: number): number {
  if (!(total > 0) || !(parcial > 0)) return 0;
  return Math.max(0, Math.min(100, (parcial / total) * 100));
}

export type LoteVista = { hectares: number | null; tenure: string };
export type CampoVista = { totalHectares: number | null };

export function agruparLotesPorCampo<T extends { campoId: string }>(campos: { id: string }[], lotes: T[]) {
  const ids = new Set(campos.map((campo) => campo.id));
  return {
    porCampo: campos.map((campo) => ({ campoId: campo.id, lotes: lotes.filter((lote) => lote.campoId === campo.id) })),
    huerfanos: lotes.filter((lote) => !ids.has(lote.campoId)),
  };
}

export function resumirCampos(campos: CampoVista[], lotes: LoteVista[]) {
  const hectareasLotes = lotes.reduce((suma, lote) => suma + (lote.hectares == null ? 0 : Number(lote.hectares)), 0);
  const topes = campos.map((campo) => campo.totalHectares);
  const declarada = topes.length > 0 && topes.every((tope) => tope != null) ? topes.reduce((suma, tope) => suma + Number(tope), 0) : null;
  return {
    campos: campos.length,
    lotes: lotes.length,
    hectareasLotes,
    propios: lotes.filter((lote) => lote.tenure === "own").length,
    alquilados: lotes.filter((lote) => lote.tenure === "rented").length,
    hectareasPropias: lotes.filter((lote) => lote.tenure === "own").reduce((suma, lote) => suma + (lote.hectares == null ? 0 : Number(lote.hectares)), 0),
    hectareasAlquiladas: lotes.filter((lote) => lote.tenure === "rented").reduce((suma, lote) => suma + (lote.hectares == null ? 0 : Number(lote.hectares)), 0),
    disponible: declarada == null ? null : declarada - hectareasLotes,
  };
}

export function resumirCampanas(monedas: string[]) {
  return {
    total: monedas.length,
    usd: monedas.filter((moneda) => moneda === "USD").length,
    ars: monedas.filter((moneda) => moneda === "ARS").length,
  };
}
