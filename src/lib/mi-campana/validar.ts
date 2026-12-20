export type Moneda = "ARS" | "USD";
export type Tenencia = "own" | "rented";
export type UnidadAlquiler = "per_ha" | "per_qq_ha" | "total";
export type ReferenciaPrecio = "quote_on_date" | "fixed_at_settlement" | "estimated";

export type Resultado<T> = { ok: true; valor: T } | { ok: false; mensaje: string };

function fallo(mensaje: string): Resultado<never> {
  return { ok: false, mensaje };
}

function fechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const utc = new Date(Date.UTC(anio, mes - 1, dia));
  return utc.getUTCFullYear() === anio && utc.getUTCMonth() === mes - 1 && utc.getUTCDate() === dia;
}

function numero(raw: string): number | null {
  const limpio = raw.trim().replace(",", ".");
  if (!limpio) return null;
  const valor = Number(limpio);
  return Number.isFinite(valor) ? valor : null;
}

export function esUuid(valor: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(valor);
}

export function validarCampana(input: {
  nombre: string;
  inicio: string;
  fin: string;
  moneda: string;
}): Resultado<{ nombre: string; inicio: string; fin: string; moneda: Moneda }> {
  const nombre = input.nombre.trim();
  if (!nombre) return fallo("El nombre de la campaña es obligatorio.");
  if (!fechaValida(input.inicio) || !fechaValida(input.fin)) {
    return fallo("Las fechas tienen que ser válidas.");
  }
  if (input.fin <= input.inicio) {
    return fallo("La fecha final tiene que ser posterior a la inicial.");
  }
  if (input.moneda !== "ARS" && input.moneda !== "USD") {
    return fallo("La moneda tiene que ser ARS o USD.");
  }
  return { ok: true, valor: { nombre, inicio: input.inicio, fin: input.fin, moneda: input.moneda } };
}

export function validarEstablecimiento(input: {
  nombre: string;
  ubicacion: string;
  superficie: string;
}): Resultado<{ nombre: string; ubicacion: string | null; superficie: number | null }> {
  const nombre = input.nombre.trim();
  if (!nombre) return fallo("El nombre del establecimiento es obligatorio.");
  const ubicacion = input.ubicacion.trim();
  if (!input.superficie.trim()) {
    return { ok: true, valor: { nombre, ubicacion: ubicacion || null, superficie: null } };
  }
  const superficie = numero(input.superficie);
  if (superficie == null || superficie <= 0) {
    return fallo("La superficie total tiene que ser mayor que cero.");
  }
  return { ok: true, valor: { nombre, ubicacion: ubicacion || null, superficie } };
}

export const COLUMNAS_ALQUILER = [
  "rent_amount",
  "rent_currency",
  "rent_unit",
  "rent_crop_id",
  "rent_qq_per_ha",
  "rent_price_reference",
  "rent_price_date",
  "rent_price_currency",
  "rent_price_used",
  "rent_price_source",
] as const;

export function alquilerVacio(): Record<(typeof COLUMNAS_ALQUILER)[number], null> {
  return {
    rent_amount: null,
    rent_currency: null,
    rent_unit: null,
    rent_crop_id: null,
    rent_qq_per_ha: null,
    rent_price_reference: null,
    rent_price_date: null,
    rent_price_currency: null,
    rent_price_used: null,
    rent_price_source: null,
  };
}

export type LoteValido = {
  nombre: string;
  hectareas: number;
  tenencia: Tenencia;
  alquiler: Record<string, string | number | null>;
};

export function validarLote(input: {
  nombre: string;
  hectareas: string;
  tenencia: string;
  unidad: string;
  importe: string;
  moneda: string;
  grano: string;
  cantidadQq: string;
  referencia: string;
  fecha: string;
  precio: string;
  monedaPrecio: string;
}): Resultado<LoteValido> {
  const nombre = input.nombre.trim();
  if (!nombre) return fallo("El nombre del lote es obligatorio.");
  const hectareas = numero(input.hectareas);
  if (hectareas == null || hectareas <= 0) {
    return fallo("Las hectáreas tienen que ser mayores que cero.");
  }
  if (input.tenencia !== "own" && input.tenencia !== "rented") {
    return fallo("La tenencia tiene que ser propio o alquilado.");
  }
  if (input.tenencia === "own") {
    return { ok: true, valor: { nombre, hectareas, tenencia: "own", alquiler: alquilerVacio() } };
  }
  if (input.unidad !== "per_ha" && input.unidad !== "total" && input.unidad !== "per_qq_ha") {
    return fallo("Elegí la unidad del alquiler.");
  }
  if (input.unidad === "per_ha" || input.unidad === "total") {
    const importe = numero(input.importe);
    if (importe == null || importe <= 0) return fallo("El importe del alquiler tiene que ser mayor que cero.");
    if (input.moneda !== "ARS" && input.moneda !== "USD") return fallo("La moneda del alquiler tiene que ser ARS o USD.");
    return {
      ok: true,
      valor: {
        nombre,
        hectareas,
        tenencia: "rented",
        alquiler: { rent_unit: input.unidad, rent_amount: importe, rent_currency: input.moneda },
      },
    };
  }
  if (!input.grano.trim() || !input.cantidadQq.trim() || !input.referencia) {
    return fallo("El alquiler en qq/ha necesita grano, cantidad y referencia de precio.");
  }
  const cantidad = numero(input.cantidadQq);
  if (cantidad == null || cantidad <= 0) return fallo("El alquiler pactado tiene que ser mayor que cero.");
  const referencia = input.referencia as ReferenciaPrecio;
  if (!["quote_on_date", "fixed_at_settlement", "estimated"].includes(referencia)) {
    return fallo("La referencia de precio no es válida.");
  }
  const alquiler: LoteValido["alquiler"] = {
    rent_unit: "per_qq_ha",
    rent_crop_id: input.grano,
    rent_qq_per_ha: cantidad,
    rent_price_reference: referencia,
    rent_amount: null,
    rent_currency: null,
  };
  if (referencia === "quote_on_date" || referencia === "estimated") {
    if (!fechaValida(input.fecha)) return fallo("Indicá la fecha del precio usado.");
    const precio = numero(input.precio);
    if (precio == null || precio <= 0) return fallo("El precio utilizado tiene que ser mayor que cero.");
    if (input.monedaPrecio !== "ARS" && input.monedaPrecio !== "USD") {
      return fallo("La moneda del precio tiene que ser ARS o USD.");
    }
    alquiler.rent_price_date = input.fecha;
    alquiler.rent_price_used = precio;
    alquiler.rent_price_currency = input.monedaPrecio;
  }
  return { ok: true, valor: { nombre, hectareas, tenencia: "rented", alquiler } };
}
