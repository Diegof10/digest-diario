import { type BaseEquilibrio, exigirNoNegativo, fallo } from "./types";

export function costoDeEquilibrio(
  base: BaseEquilibrio,
  directosPorHa: number,
  totalesPorHa: number,
): number {
  exigirNoNegativo(directosPorHa, "COSTO_INVALIDO", "Los costos directos no pueden ser negativos.");
  exigirNoNegativo(totalesPorHa, "COSTO_INVALIDO", "Los costos totales no pueden ser negativos.");
  if (base !== "directos" && base !== "totales") {
    fallo("BASE_INVALIDA", "La base del equilibrio tiene que ser directos o totales.");
  }
  return base === "directos" ? directosPorHa : totalesPorHa;
}

export function calculateBreakEvenYield(
  directosPorHa: number,
  totalesPorHa: number,
  precioUsdT: number,
  base: BaseEquilibrio,
): number {
  if (!(precioUsdT > 0)) {
    fallo("DIVISION_POR_CERO", "El precio tiene que ser mayor que cero.");
  }
  const costoPorHa = costoDeEquilibrio(base, directosPorHa, totalesPorHa);
  return (costoPorHa / precioUsdT) * 10;
}

export function calculateBreakEvenPrice(costoPorHa: number, toneladasPorHa: number): number {
  exigirNoNegativo(costoPorHa, "COSTO_INVALIDO", "El costo por hectárea no puede ser negativo.");
  if (!(toneladasPorHa > 0)) {
    fallo("DIVISION_POR_CERO", "La producción por hectárea tiene que ser mayor que cero.");
  }
  return costoPorHa / toneladasPorHa;
}

export function calculateCostPerTon(costoPorHa: number, toneladasPorHa: number): number {
  return calculateBreakEvenPrice(costoPorHa, toneladasPorHa);
}
