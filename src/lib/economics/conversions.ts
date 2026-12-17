import {
  type AlquilerEnQuintales,
  type Moneda,
  type TasaCambio,
  FUENTE_A3500,
  esMoneda,
  exigirNoNegativo,
  exigirNumero,
  fallo,
  fechaIsoValida,
} from "./types";

export function presentar(valor: number, decimales: number): string {
  return new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(valor);
}

export function validarTasa(tasa: TasaCambio | undefined): TasaCambio {
  if (!tasa || !tasa.fecha || !tasa.unidad || !tasa.fuente) {
    fallo("TASA_INCOMPLETA", "La conversión necesita tasa, fecha, unidad y fuente.");
  }
  exigirNumero(tasa.tasa, "TASA_INCOMPLETA", "La tasa de cambio no es un número.");
  if (!(tasa.tasa > 0)) {
    fallo("TASA_INCOMPLETA", "La tasa de cambio tiene que ser mayor que cero.");
  }
  if (tasa.unidad !== "ARS/USD") {
    fallo("TASA_INCOMPLETA", "La unidad de la cotización tiene que ser ARS/USD.");
  }
  if (tasa.fuente !== FUENTE_A3500) {
    fallo("FUENTE_INVALIDA", "La fuente de la cotización tiene que ser BCRA A3500.");
  }
  if (!fechaIsoValida(tasa.fecha)) {
    fallo("TASA_INCOMPLETA", "La fecha de la cotización no es válida.");
  }
  return tasa;
}

export function convertQuintalsToTons(quintales: number): number {
  exigirNoNegativo(quintales, "RINDE_INVALIDO", "Los quintales no pueden ser negativos.");
  return quintales / 10;
}

export function convertARSToUSD(pesos: number, tasa: TasaCambio): number {
  exigirNumero(pesos, "MONTO_INVALIDO", "El importe en pesos no es un número.");
  const cotizacion = validarTasa(tasa);
  return pesos / cotizacion.tasa;
}

export const convertARSsToUSD = convertARSToUSD;

export function convertUSDToARS(dolares: number, tasa: TasaCambio): number {
  exigirNumero(dolares, "MONTO_INVALIDO", "El importe en dólares no es un número.");
  const cotizacion = validarTasa(tasa);
  return dolares * cotizacion.tasa;
}

export function convertCostToBaseCurrency(
  importe: number,
  moneda: Moneda,
  base: Moneda,
  tasa?: TasaCambio,
): number {
  if (!esMoneda(moneda) || !esMoneda(base)) {
    fallo("MONEDA_INVALIDA", "La moneda tiene que ser ARS o USD.");
  }
  exigirNumero(importe, "MONTO_INVALIDO", "El importe no es un número.");
  if (moneda === base) return importe;
  const cotizacion = validarTasa(tasa);
  return moneda === "ARS"
    ? convertARSToUSD(importe, cotizacion)
    : convertUSDToARS(importe, cotizacion);
}

export function valorizarAlquilerQq(alquiler: AlquilerEnQuintales): number {
  if (!alquiler || !alquiler.grano?.trim() || !alquiler.fecha) {
    fallo(
      "ALQUILER_INCOMPLETO",
      "El alquiler en qq/ha necesita grano, cantidad, precio, moneda y fecha.",
    );
  }
  if (!esMoneda(alquiler.moneda)) {
    fallo("MONEDA_INVALIDA", "La moneda del alquiler tiene que ser ARS o USD.");
  }
  if (!fechaIsoValida(alquiler.fecha)) {
    fallo("ALQUILER_INCOMPLETO", "La fecha del precio del alquiler no es válida.");
  }
  exigirNoNegativo(
    alquiler.cantidadQqHa,
    "ALQUILER_INCOMPLETO",
    "La cantidad pactada no puede ser negativa.",
  );
  exigirNoNegativo(
    alquiler.precioUsado,
    "ALQUILER_INCOMPLETO",
    "El precio utilizado no puede ser negativo.",
  );
  const precioUsdT =
    alquiler.moneda === "USD"
      ? alquiler.precioUsado
      : convertARSToUSD(alquiler.precioUsado, validarTasa(alquiler.tasa));
  return convertQuintalsToTons(alquiler.cantidadQqHa) * precioUsdT;
}
