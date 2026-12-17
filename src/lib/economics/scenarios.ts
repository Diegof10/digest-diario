import { calculateBreakEvenPrice, calculateBreakEvenYield, calculateCostPerTon } from "./break-even";
import {
  calculateGrossMargin,
  calculateOperatingResult,
  calculateProfitabilityPercentage,
} from "./profitability";
import { calculateRevenue } from "./revenue";
import { type PlanCultivo, type ResultadoCultivo, exigirNoNegativo } from "./types";

function costosDelPlan(plan: PlanCultivo) {
  exigirNoNegativo(plan.directosPorHa, "COSTO_INVALIDO", "Los costos directos no pueden ser negativos.");
  exigirNoNegativo(plan.alquilerPorHa, "COSTO_INVALIDO", "El alquiler no puede ser negativo.");
  exigirNoNegativo(plan.indirectosPorHa, "COSTO_INVALIDO", "Los costos indirectos no pueden ser negativos.");
  return {
    directos: plan.directosPorHa * plan.hectareas,
    alquiler: plan.alquilerPorHa * plan.hectareas,
    indirectos: plan.indirectosPorHa * plan.hectareas,
  };
}

export function resultadoDePlan(plan: PlanCultivo): ResultadoCultivo {
  const ingreso = calculateRevenue(plan.hectareas, plan.rindeQqHa, plan.precioUsdT);
  const costos = costosDelPlan(plan);
  const margenBruto = calculateGrossMargin(ingreso.ingresoTotal, costos.directos);
  const resultadoOperativo = calculateOperatingResult(
    ingreso.ingresoTotal,
    costos.directos,
    costos.alquiler,
    costos.indirectos,
  );
  const costosOperativos = costos.directos + costos.alquiler + costos.indirectos;
  const porHa = (total: number) => (plan.hectareas === 0 ? 0 : total / plan.hectareas);
  return {
    hectareas: plan.hectareas,
    toneladas: ingreso.toneladas,
    toneladasPorHa: ingreso.toneladasPorHa,
    ingresoPorHa: ingreso.ingresoPorHa,
    ingresoTotal: ingreso.ingresoTotal,
    ...costos,
    margenBruto,
    margenBrutoPorHa: porHa(margenBruto),
    resultadoOperativo,
    resultadoOperativoPorHa: porHa(resultadoOperativo),
    rentabilidad: calculateProfitabilityPercentage(resultadoOperativo, costosOperativos),
  };
}

export type CambioEscenario = Partial<
  Pick<PlanCultivo, "rindeQqHa" | "precioUsdT" | "directosPorHa" | "alquilerPorHa" | "indirectosPorHa">
>;

export function simulateScenario(plan: PlanCultivo, cambios: CambioEscenario = {}): ResultadoCultivo {
  return resultadoDePlan({ ...plan, ...cambios });
}

export function compareScenarios(plan: PlanCultivo, cambios: CambioEscenario) {
  const original = resultadoDePlan(plan);
  const simulado = simulateScenario(plan, cambios);
  const diferenciaMargenPorHa = simulado.margenBrutoPorHa - original.margenBrutoPorHa;
  const diferenciaPorcentual =
    original.margenBrutoPorHa === 0 ? null : (diferenciaMargenPorHa / original.margenBrutoPorHa) * 100;
  return { original, simulado, diferenciaMargenPorHa, diferenciaPorcentual };
}

export function compareCrops(cultivos: { nombre: string; plan: PlanCultivo }[]) {
  return cultivos
    .map((cultivo) => ({ nombre: cultivo.nombre, ...resultadoDePlan(cultivo.plan) }))
    .sort((a, b) => b.resultadoOperativoPorHa - a.resultadoOperativoPorHa);
}

export function equilibrioDelPlan(plan: PlanCultivo, base: "directos" | "totales") {
  const costoDirecto = plan.directosPorHa;
  const costoTotal = plan.directosPorHa + plan.alquilerPorHa + plan.indirectosPorHa;
  const rinde = calculateBreakEvenYield(costoDirecto, costoTotal, plan.precioUsdT, base);
  const costoPorHa = base === "directos" ? costoDirecto : costoTotal;
  const toneladasPorHa = plan.rindeQqHa / 10;
  return {
    rindeQqHa: rinde,
    precioUsdT: calculateBreakEvenPrice(costoPorHa, toneladasPorHa),
    costoPorTonelada: calculateCostPerTon(costoPorHa, toneladasPorHa),
  };
}
