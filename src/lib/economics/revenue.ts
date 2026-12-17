import { convertQuintalsToTons } from "./conversions";
import { exigirNoNegativo } from "./types";

export function calculateProduction(hectareas: number, rindeQqHa: number): {
  toneladas: number;
  toneladasPorHa: number;
} {
  exigirNoNegativo(hectareas, "SUPERFICIE_INVALIDA", "La superficie no puede ser negativa.");
  exigirNoNegativo(rindeQqHa, "RINDE_INVALIDO", "El rinde no puede ser negativo.");
  const toneladasPorHa = convertQuintalsToTons(rindeQqHa);
  return { toneladas: hectareas * toneladasPorHa, toneladasPorHa };
}

export function calculateRevenue(hectareas: number, rindeQqHa: number, precioUsdT: number): {
  toneladas: number;
  toneladasPorHa: number;
  ingresoPorHa: number;
  ingresoTotal: number;
} {
  exigirNoNegativo(precioUsdT, "PRECIO_INVALIDO", "El precio no puede ser negativo.");
  const produccion = calculateProduction(hectareas, rindeQqHa);
  const ingresoPorHa = produccion.toneladasPorHa * precioUsdT;
  return {
    ...produccion,
    ingresoPorHa,
    ingresoTotal: produccion.toneladas * precioUsdT,
  };
}
