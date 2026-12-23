import { convertARSToUSD } from "@/lib/economics/conversions";
import { FUENTE_A3500, type Moneda, type TasaCambio } from "@/lib/economics/types";

export const QQ_POR_TN = 10;

export const MODALIDADES = ["disponible", "forward", "a_fijar", "canje"] as const;
export type ModalidadVenta = (typeof MODALIDADES)[number];

export const ETIQUETA_MODALIDAD: Record<ModalidadVenta, string> = {
  disponible: "Disponible",
  forward: "Forward",
  a_fijar: "A fijar",
  canje: "Canje",
};

export const NOTA_PRECIO_COMERCIAL =
  "El precio efectivo combina las ventas con precio cerrado y el remanente valuado a mercado.";

export type VentaGrano = {
  id: string;
  cropId: string;
  saleDate: string;
  modality: ModalidadVenta;
  quantityTn: number;
  currency: Moneda;
  unitPrice: number | null;
  fixedAt: string | null;
  counterparty: string | null;
  notes: string | null;
};

export type LoteComercial = {
  id: string;
  cropId?: string | null;
  cultivo: string | null;
  hectareas: number | null;
  rindeQqHa: number | null;
  precio: number | null;
  monedaPrecio: Moneda | null;
  tasaPrecio: TasaCambio | null;
};

export type ContextoComercial = {
  ventas: VentaGrano[];
  tasa: TasaCambio | null;
  lotesCampana?: LoteComercial[];
};

export type PosicionCultivo = {
  cropId: string;
  cultivo: string;
  produccionTn: number;
  produccionQq: number;
  vendidoTn: number;
  vendidoQq: number;
  conPrecioCerradoTn: number;
  aFijarSinPrecioTn: number;
  remanenteTn: number;
  remanenteQq: number;
  pctVendido: number;
  ingresoPrecioCerradoUsd: number;
  precioMercadoUsdTn: number | null;
  precioPactadoUsdTn: number | null;
  precioPromedioPonderadoUsdTn: number | null;
  ingresoProyectadoUsd: number | null;
  tieneVentas: boolean;
};

export type CultivoCampana = {
  cropId: string;
  cultivo: string;
};

function numero(raw: string): number | null {
  const limpio = raw.trim().replace(",", ".");
  if (!limpio) return null;
  const valor = Number(limpio);
  return Number.isFinite(valor) ? valor : null;
}

function fechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const utc = new Date(Date.UTC(anio, mes - 1, dia));
  return utc.getUTCFullYear() === anio && utc.getUTCMonth() === mes - 1 && utc.getUTCDate() === dia;
}

export function esModalidad(valor: string): valor is ModalidadVenta {
  return (MODALIDADES as readonly string[]).includes(valor);
}

export function tnDesdeQq(qq: number): number {
  return qq / QQ_POR_TN;
}

export function qqDesdeTn(tn: number): number {
  return tn * QQ_POR_TN;
}

export function cantidadATn(cantidad: number, unidad: "tn" | "qq"): number {
  return unidad === "qq" ? tnDesdeQq(cantidad) : cantidad;
}

export function precioVentaUsdTn(venta: Pick<VentaGrano, "currency" | "unitPrice">, tasa: TasaCambio | null): number | null {
  if (venta.unitPrice == null) return null;
  if (venta.currency === "USD") return venta.unitPrice;
  if (!tasa || !(tasa.tasa > 0)) return null;
  try {
    return convertARSToUSD(venta.unitPrice, tasa);
  } catch {
    return null;
  }
}

export function precioLoteUsdTn(lote: LoteComercial, tasa: TasaCambio | null): number | null {
  if (lote.precio == null || !lote.monedaPrecio) return null;
  if (lote.monedaPrecio === "USD") return lote.precio;
  const usada = lote.tasaPrecio ?? tasa;
  if (!usada || !(usada.tasa > 0)) return null;
  try {
    return convertARSToUSD(lote.precio, usada);
  } catch {
    return null;
  }
}

export function produccionLoteTn(lote: LoteComercial): number {
  if (lote.hectareas == null || lote.hectareas <= 0 || lote.rindeQqHa == null || lote.rindeQqHa <= 0) return 0;
  return (lote.hectareas * lote.rindeQqHa) / QQ_POR_TN;
}

export function claveCultivoLote(lote: LoteComercial): string | null {
  if (lote.cropId) return lote.cropId;
  return lote.cultivo;
}

function mismoCultivo(lote: LoteComercial, cropId: string, cultivo?: string | null): boolean {
  if (lote.cropId) return lote.cropId === cropId;
  return Boolean(cultivo && lote.cultivo === cultivo);
}

export function cultivosDeLotes(lotes: LoteComercial[]): CultivoCampana[] {
  const vistos = new Map<string, CultivoCampana>();
  for (const lote of lotes) {
    const cropId = claveCultivoLote(lote);
    if (!cropId || !lote.cultivo) continue;
    if (!vistos.has(cropId)) vistos.set(cropId, { cropId, cultivo: lote.cultivo });
  }
  return [...vistos.values()];
}

export function ventasDelCultivo(ventas: VentaGrano[], cropId: string): VentaGrano[] {
  return ventas.filter((venta) => venta.cropId === cropId);
}

export function saldoDisponibleTn(
  produccionTn: number,
  ventas: VentaGrano[],
  cropId: string,
  excluirId?: string,
): number {
  const vendido = ventasDelCultivo(ventas, cropId)
    .filter((venta) => venta.id !== excluirId)
    .reduce((suma, venta) => suma + venta.quantityTn, 0);
  return Math.max(0, produccionTn - vendido);
}

export function posicionCultivo(input: {
  cropId: string;
  cultivo: string;
  lotes: LoteComercial[];
  ventas: VentaGrano[];
  tasa: TasaCambio | null;
}): PosicionCultivo {
  const lotes = input.lotes.filter((lote) => mismoCultivo(lote, input.cropId, input.cultivo));
  let produccionTn = 0;
  let ingresoMercado = 0;
  let tnConPrecio = 0;
  for (const lote of lotes) {
    const tn = produccionLoteTn(lote);
    produccionTn += tn;
    const precio = precioLoteUsdTn(lote, input.tasa);
    if (tn > 0 && precio != null) {
      ingresoMercado += tn * precio;
      tnConPrecio += tn;
    }
  }
  const precioMercadoUsdTn = tnConPrecio > 0 ? ingresoMercado / tnConPrecio : null;
  const ventas = ventasDelCultivo(input.ventas, input.cropId);
  let vendidoTn = 0;
  let conPrecioCerradoTn = 0;
  let aFijarSinPrecioTn = 0;
  let ingresoPrecioCerradoUsd = 0;
  for (const venta of ventas) {
    vendidoTn += venta.quantityTn;
    const precio = precioVentaUsdTn(venta, input.tasa);
    if (venta.unitPrice != null && precio != null) {
      conPrecioCerradoTn += venta.quantityTn;
      ingresoPrecioCerradoUsd += venta.quantityTn * precio;
    } else {
      aFijarSinPrecioTn += venta.quantityTn;
    }
  }
  const remanenteTn = Math.max(0, produccionTn - vendidoTn);
  const pctVendido = produccionTn > 0 ? vendidoTn / produccionTn : 0;
  const precioPactadoUsdTn = conPrecioCerradoTn > 0 ? ingresoPrecioCerradoUsd / conPrecioCerradoTn : null;
  const abiertasTn = remanenteTn + aFijarSinPrecioTn;
  const precioPromedioPonderadoUsdTn =
    produccionTn > 0 && precioMercadoUsdTn != null
      ? (ingresoPrecioCerradoUsd + abiertasTn * precioMercadoUsdTn) / produccionTn
      : precioMercadoUsdTn;
  const ingresoProyectadoUsd =
    precioPromedioPonderadoUsdTn == null ? null : produccionTn * precioPromedioPonderadoUsdTn;
  return {
    cropId: input.cropId,
    cultivo: input.cultivo,
    produccionTn,
    produccionQq: qqDesdeTn(produccionTn),
    vendidoTn,
    vendidoQq: qqDesdeTn(vendidoTn),
    conPrecioCerradoTn,
    aFijarSinPrecioTn,
    remanenteTn,
    remanenteQq: qqDesdeTn(remanenteTn),
    pctVendido,
    ingresoPrecioCerradoUsd,
    precioMercadoUsdTn,
    precioPactadoUsdTn,
    precioPromedioPonderadoUsdTn,
    ingresoProyectadoUsd,
    tieneVentas: ventas.length > 0,
  };
}

export function posicionesCampana(
  lotes: LoteComercial[],
  ventas: VentaGrano[],
  tasa: TasaCambio | null,
): PosicionCultivo[] {
  return cultivosDeLotes(lotes).map((cultivo) =>
    posicionCultivo({ cropId: cultivo.cropId, cultivo: cultivo.cultivo, lotes, ventas, tasa }),
  );
}

export function resumenPosicion(posiciones: PosicionCultivo[]) {
  const produccionTn = posiciones.reduce((suma, fila) => suma + fila.produccionTn, 0);
  const vendidoTn = posiciones.reduce((suma, fila) => suma + fila.vendidoTn, 0);
  const remanenteTn = posiciones.reduce((suma, fila) => suma + fila.remanenteTn, 0);
  const ingreso = posiciones.reduce((suma, fila) => suma + (fila.ingresoProyectadoUsd ?? 0), 0);
  const hayIngreso = posiciones.some((fila) => fila.ingresoProyectadoUsd != null);
  const ponderado = produccionTn > 0 && hayIngreso ? ingreso / produccionTn : null;
  return {
    produccionTn,
    produccionQq: qqDesdeTn(produccionTn),
    vendidoTn,
    vendidoQq: qqDesdeTn(vendidoTn),
    pctVendido: produccionTn > 0 ? vendidoTn / produccionTn : 0,
    remanenteTn,
    remanenteQq: qqDesdeTn(remanenteTn),
    precioPromedioPonderadoUsdTn: ponderado,
    ingresoProyectadoUsd: hayIngreso ? ingreso : null,
  };
}

export function aplicarPrecioComercial<T extends LoteComercial>(
  lotes: T[],
  contexto: ContextoComercial | null | undefined,
): T[] {
  if (!contexto || contexto.ventas.length === 0) return lotes;
  const base = contexto.lotesCampana ?? lotes;
  const posiciones = posicionesCampana(base, contexto.ventas, contexto.tasa);
  const porClave = new Map(posiciones.filter((fila) => fila.tieneVentas && fila.precioPromedioPonderadoUsdTn != null).map((fila) => [fila.cropId, fila]));
  if (porClave.size === 0) return lotes;
  return lotes.map((lote) => {
    const clave = claveCultivoLote(lote);
    const posicion = clave ? porClave.get(clave) : undefined;
    if (!posicion || posicion.precioPromedioPonderadoUsdTn == null) return lote;
    return {
      ...lote,
      precio: posicion.precioPromedioPonderadoUsdTn,
      monedaPrecio: "USD" as const,
      tasaPrecio: null,
    };
  });
}

export function campanaTieneVentas(ventas: VentaGrano[] | null | undefined): boolean {
  return Boolean(ventas && ventas.length > 0);
}

export type VentaValidada = {
  cropId: string;
  saleDate: string;
  modality: ModalidadVenta;
  quantityTn: number;
  currency: Moneda;
  unitPrice: number | null;
  counterparty: string | null;
  notes: string | null;
};

export function validarVenta(input: {
  cropId: string;
  cultivosPermitidos: string[];
  saleDate: string;
  modality: string;
  cantidad: string;
  unidad: string;
  currency: string;
  unitPrice: string;
  counterparty: string;
  notes: string;
  saldoTn: number;
  tasa: TasaCambio | null;
  cultivoNombre?: string;
}): { ok: true; valor: VentaValidada } | { ok: false; mensaje: string } {
  if (!input.cropId || !input.cultivosPermitidos.includes(input.cropId)) {
    return { ok: false, mensaje: "Elegí un cultivo de esta campaña." };
  }
  if (!fechaValida(input.saleDate)) return { ok: false, mensaje: "La fecha de la venta no es válida." };
  if (!esModalidad(input.modality)) return { ok: false, mensaje: "Elegí la modalidad: disponible, forward, a fijar o canje." };
  if (input.unidad !== "tn" && input.unidad !== "qq") return { ok: false, mensaje: "La cantidad tiene que estar en tn o en qq." };
  const cantidad = numero(input.cantidad);
  if (cantidad == null || cantidad <= 0) return { ok: false, mensaje: "La cantidad tiene que ser mayor que cero." };
  const quantityTn = cantidadATn(cantidad, input.unidad);
  if (quantityTn - input.saldoTn > 1e-9) {
    const nombre = input.cultivoNombre ? ` de ${input.cultivoNombre}` : "";
    return {
      ok: false,
      mensaje: `No hay saldo suficiente${nombre}. Quedan ${formatoTn(input.saldoTn)} tn / ${formatoQq(qqDesdeTn(input.saldoTn))} qq disponibles.`,
    };
  }
  if (input.currency !== "USD" && input.currency !== "ARS") return { ok: false, mensaje: "La moneda tiene que ser USD o ARS." };
  const precioRaw = input.unitPrice.trim();
  let unitPrice: number | null = null;
  if (precioRaw) {
    unitPrice = numero(precioRaw);
    if (unitPrice == null || unitPrice < 0) return { ok: false, mensaje: "El precio tiene que ser un número mayor o igual a cero." };
  }
  if (input.modality !== "a_fijar" && unitPrice == null) {
    return { ok: false, mensaje: "Disponible, forward y canje necesitan el precio por tonelada." };
  }
  if (input.currency === "ARS" && unitPrice != null && (!input.tasa || !(input.tasa.tasa > 0))) {
    return { ok: false, mensaje: "Para un precio en pesos hace falta la cotización A3500 de la campaña." };
  }
  return {
    ok: true,
    valor: {
      cropId: input.cropId,
      saleDate: input.saleDate,
      modality: input.modality,
      quantityTn: Number(quantityTn.toFixed(4)),
      currency: input.currency,
      unitPrice,
      counterparty: input.counterparty.trim() || null,
      notes: input.notes.trim() || null,
    },
  };
}

export function validarFijarPrecio(input: {
  unitPrice: string;
  currency: string;
  fixedAt: string;
  tasa: TasaCambio | null;
}): { ok: true; valor: { unitPrice: number; currency: Moneda; fixedAt: string } } | { ok: false; mensaje: string } {
  if (input.currency !== "USD" && input.currency !== "ARS") return { ok: false, mensaje: "La moneda tiene que ser USD o ARS." };
  const unitPrice = numero(input.unitPrice);
  if (unitPrice == null || unitPrice < 0) return { ok: false, mensaje: "El precio a fijar tiene que ser un número mayor o igual a cero." };
  if (!fechaValida(input.fixedAt)) return { ok: false, mensaje: "La fecha de fijación no es válida." };
  if (input.currency === "ARS" && (!input.tasa || !(input.tasa.tasa > 0))) {
    return { ok: false, mensaje: "Para un precio en pesos hace falta la cotización A3500 de la campaña." };
  }
  return { ok: true, valor: { unitPrice, currency: input.currency, fixedAt: input.fixedAt } };
}

export function formatoTn(valor: number): string {
  return new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(valor);
}

export function formatoQq(valor: number): string {
  return new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(valor);
}

export function formatoUsd(valor: number): string {
  return new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(valor);
}

export function tasaA3500(tasa: number, fecha: string): TasaCambio {
  return { tasa, fecha, unidad: "ARS/USD", fuente: FUENTE_A3500 };
}

export function ventaDesdeFila(fila: {
  id: string;
  crop_id: string;
  sale_date: string;
  modality: string;
  quantity_tn: number | string;
  currency: string;
  unit_price: number | string | null;
  fixed_at: string | null;
  counterparty: string | null;
  notes: string | null;
}): VentaGrano | null {
  if (!esModalidad(fila.modality)) return null;
  if (fila.currency !== "USD" && fila.currency !== "ARS") return null;
  return {
    id: fila.id,
    cropId: fila.crop_id,
    saleDate: fila.sale_date,
    modality: fila.modality,
    quantityTn: Number(fila.quantity_tn),
    currency: fila.currency,
    unitPrice: fila.unit_price == null ? null : Number(fila.unit_price),
    fixedAt: fila.fixed_at,
    counterparty: fila.counterparty,
    notes: fila.notes,
  };
}
