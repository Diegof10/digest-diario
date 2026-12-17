import { exigirNumero, fallo } from "./types";

export function calculateGrossMargin(ingreso: number, costosDirectos: number): number {
  exigirNumero(ingreso, "MONTO_INVALIDO", "El ingreso no es un número.");
  exigirNumero(costosDirectos, "COSTO_INVALIDO", "Los costos directos no son un número.");
  return ingreso - costosDirectos;
}

export function calculateOperatingResult(
  ingreso: number,
  costosDirectos: number,
  alquiler: number,
  costosIndirectos: number,
): number {
  exigirNumero(alquiler, "COSTO_INVALIDO", "El alquiler no es un número.");
  exigirNumero(costosIndirectos, "COSTO_INVALIDO", "Los costos indirectos no son un número.");
  return calculateGrossMargin(ingreso, costosDirectos) - alquiler - costosIndirectos;
}

export function calculateProfitabilityPercentage(
  resultadoOperativo: number,
  costosOperativos: number,
): number | null {
  exigirNumero(resultadoOperativo, "MONTO_INVALIDO", "El resultado operativo no es un número.");
  exigirNumero(costosOperativos, "COSTO_INVALIDO", "Los costos operativos no son un número.");
  if (costosOperativos === 0) return null;
  if (costosOperativos < 0) {
    fallo("COSTO_INVALIDO", "Los costos operativos no pueden ser negativos.");
  }
  return (resultadoOperativo / costosOperativos) * 100;
}
