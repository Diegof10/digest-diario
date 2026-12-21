export type ModeloIndirecto = {
  descripcion: string;
  categoria: "administracion" | "otros";
  nota: string;
};

export const MODELOS_INDIRECTOS: ModeloIndirecto[] = [
  {
    descripcion: "Honorarios a contadores",
    categoria: "administracion",
    nota: "Estructura general. Cargar por devengado, neto de IVA si sos RI.",
  },
  {
    descripcion: "Ingeniero agrónomo",
    categoria: "administracion",
    nota: "Solo si es abono fijo. Si cobra por ha o lote, va en Directos.",
  },
  {
    descripcion: "Impuestos inmobiliarios",
    categoria: "otros",
    nota: "Solo campo propio. No prorratear sobre lotes alquilados.",
  },
];

export function modelosIndirectosPendientes(descripciones: string[]): ModeloIndirecto[] {
  const cargadas = new Set(descripciones.map((descripcion) => descripcion.trim().toLowerCase()));
  return MODELOS_INDIRECTOS.filter((modelo) => !cargadas.has(modelo.descripcion.toLowerCase()));
}

export function lotesParaImpuestoInmobiliario(lotes: { id: string; tenencia: string }[]): string[] {
  const propios = lotes.filter((lote) => lote.tenencia === "own");
  const alquilados = lotes.filter((lote) => lote.tenencia === "rented");
  if (propios.length > 0 && alquilados.length > 0) return propios.map((lote) => lote.id);
  return [];
}
