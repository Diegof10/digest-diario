import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ErrorEconomico,
  FUENTE_A3500,
  agruparCostos,
  asignarCosto,
  calculateBreakEvenPrice,
  calculateBreakEvenYield,
  calculateCostPerHectare,
  calculateCostPerTon,
  calculateDirectCosts,
  calculateGrossMargin,
  calculateOperatingResult,
  calculateProduction,
  calculateProfitabilityPercentage,
  calculateRevenue,
  compareCrops,
  compareScenarios,
  convertARSToUSD,
  convertARSsToUSD,
  convertQuintalsToTons,
  convertUSDToARS,
  presentar,
  simulateScenario,
  validarAsignacionLote,
  valorizarAlquilerQq,
  type PlanCultivo,
  type TasaCambio,
} from "./index";

const tasa: TasaCambio = {
  tasa: 1500,
  fecha: "2026-12-15",
  unidad: "ARS/USD",
  fuente: FUENTE_A3500,
};

const soja: PlanCultivo = {
  hectareas: 150,
  rindeQqHa: 38,
  precioUsdT: 350,
  directosPorHa: 580,
  alquilerPorHa: 0,
  indirectosPorHa: 0,
};

function codigoDe(fn: () => void): string {
  try {
    fn();
  } catch (error) {
    assert.ok(error instanceof ErrorEconomico);
    return error.codigo;
  }
  assert.fail("tenía que fallar");
}

describe("caso A del manual", () => {
  it("calcula soja sin redondear y la presentación cierra 16,57 y 152,63", () => {
    const produccion = calculateProduction(150, 38);
    const ingreso = calculateRevenue(150, 38, 350);
    const directos = calculateDirectCosts(
      [{ id: "directo", clase: "directo", moneda: "USD", modo: "por_ha", importe: 580 }],
      150,
    );
    const margenHa = calculateGrossMargin(ingreso.ingresoPorHa, 580);
    const margenTotal = calculateGrossMargin(ingreso.ingresoTotal, directos);
    const rinde = calculateBreakEvenYield(580, 580, 350, "directos");
    const precio = calculateBreakEvenPrice(580, produccion.toneladasPorHa);
    const costoT = calculateCostPerTon(580, produccion.toneladasPorHa);

    assert.equal(produccion.toneladas, 570);
    assert.equal(ingreso.ingresoTotal, 199500);
    assert.equal(ingreso.ingresoPorHa, 1330);
    assert.equal(margenHa, 750);
    assert.equal(margenTotal, 112500);
    assert.equal(rinde, (580 / 350) * 10);
    assert.equal(precio, 580 / 3.8);
    assert.equal(costoT, precio);
    assert.equal(presentar(rinde, 2), "16,57");
    assert.equal(presentar(precio, 2), "152,63");
    assert.equal(presentar(ingreso.ingresoPorHa, 0), "1.330");
    assert.notEqual(convertQuintalsToTons(38), 38);
  });
});

describe("casos B, C, D y E", () => {
  it("cambia el precio y no toca el plan original", () => {
    const comparado = compareScenarios(soja, { precioUsdT: 320 });
    assert.equal(soja.precioUsdT, 350);
    assert.equal(comparado.simulado.ingresoPorHa, 1216);
    assert.equal(comparado.simulado.margenBrutoPorHa, 636);
    assert.equal(comparado.diferenciaMargenPorHa, -114);
  });

  it("convierte pesos con la cotización fechada", () => {
    const dolares = convertARSToUSD(500000, tasa);
    assert.equal(convertARSsToUSD(500000, tasa), dolares);
    assert.equal(dolares, 500000 / 1500);
    assert.equal(presentar(dolares, 2), "333,33");
    assert.equal(convertUSDToARS(10, tasa), 15000);
  });

  it("imputa un costo total sobre la superficie indicada", () => {
    assert.equal(calculateCostPerHectare(30000, 150), 200);
  });

  it("rechaza dos cultivos en un lote y una superficie que no entra", () => {
    assert.equal(
      codigoDe(() =>
        validarAsignacionLote({
          hectareas: 100,
          cultivos: [
            { nombre: "Soja", hectareas: 70 },
            { nombre: "Maíz", hectareas: 40 },
          ],
        }),
      ),
      "UN_CULTIVO_POR_LOTE",
    );
    assert.equal(
      codigoDe(() =>
        validarAsignacionLote({
          hectareas: 100,
          cultivos: [{ nombre: "Soja", hectareas: 110 }],
        }),
      ),
      "SUPERFICIE_SUPERADA",
    );
  });
});

describe("grupos, alquiler y equilibrio", () => {
  it("separa directos, alquiler e indirectos y no los suma dos veces", () => {
    const grupos = agruparCostos(
      [
        { id: "d", clase: "directo", moneda: "USD", modo: "por_ha", importe: 580 },
        { id: "a", clase: "alquiler", moneda: "USD", modo: "por_ha", importe: 100 },
        { id: "i", clase: "indirecto", moneda: "USD", modo: "total", importe: 15000, origenId: "admin" },
      ],
      150,
    );
    assert.equal(grupos.directos, 87000);
    assert.equal(grupos.alquiler, 15000);
    assert.equal(grupos.indirectos, 15000);
    const ingreso = calculateRevenue(150, 38, 350).ingresoTotal;
    const resultado = calculateOperatingResult(ingreso, grupos.directos, grupos.alquiler, grupos.indirectos);
    assert.equal(resultado, 199500 - 87000 - 15000 - 15000);
    const rindeTotales = calculateBreakEvenYield(580, 580 + 100 + 15000 / 150, 350, "totales");
    assert.equal(rindeTotales, ((580 + 100 + 100) / 350) * 10);
    assert.equal(
      codigoDe(() =>
        agruparCostos(
          [
            { id: "a1", clase: "alquiler", moneda: "USD", modo: "por_ha", importe: 10 },
            { id: "a2", clase: "alquiler", moneda: "USD", modo: "por_ha", importe: 20 },
          ],
          150,
        ),
      ),
      "ALQUILER_DUPLICADO",
    );
    assert.equal(
      codigoDe(() =>
        agruparCostos(
          [
            { id: "orig", clase: "indirecto", moneda: "USD", modo: "total", importe: 1000 },
            { id: "parte", clase: "indirecto", moneda: "USD", modo: "total", importe: 400, origenId: "orig" },
          ],
          150,
        ),
      ),
      "COSTO_DUPLICADO",
    );
  });

  it("no convierte el alquiler en qq sin el contrato completo", () => {
    const completo = valorizarAlquilerQq({
      grano: "soja",
      cantidadQqHa: 16,
      precioUsado: 320,
      moneda: "USD",
      fecha: "2026-12-15",
    });
    assert.equal(completo, 512);
    assert.equal(
      codigoDe(() =>
        valorizarAlquilerQq({
          grano: "",
          cantidadQqHa: 16,
          precioUsado: 320,
          moneda: "USD",
          fecha: "2026-12-15",
        }),
      ),
      "ALQUILER_INCOMPLETO",
    );
    assert.equal(
      codigoDe(() => convertARSToUSD(1000, { ...tasa, fecha: "", fuente: FUENTE_A3500 })),
      "TASA_INCOMPLETA",
    );
    assert.equal(
      codigoDe(() => convertARSToUSD(1000, { ...tasa, fuente: "dólar MEP" })),
      "FUENTE_INVALIDA",
    );
  });

  it("devuelve null si no hay costos operativos", () => {
    assert.equal(calculateProfitabilityPercentage(100, 0), null);
    assert.equal(calculateProfitabilityPercentage(112500, 87000), (112500 / 87000) * 100);
  });
});

describe("indirectos y escenarios", () => {
  it("asigna por hectáreas y deja el resto como otros", () => {
    const reparto = asignarCosto({
      importeOriginal: 15000,
      moneda: "USD",
      destinos: [
        { id: "soja", hectareas: 60 },
        { id: "maiz", hectareas: 40 },
      ],
      baseHectareas: 150,
    });
    assert.equal(reparto.metodo, "por_hectareas");
    assert.deepEqual(reparto.asignado, [
      { destinoId: "soja", importe: 6000 },
      { destinoId: "maiz", importe: 4000 },
    ]);
    assert.equal(reparto.otros, 5000);
    assert.equal(
      codigoDe(() =>
        asignarCosto({
          importeOriginal: 1000,
          moneda: "USD",
          metodo: "directa",
          destinos: [{ id: "soja", importe: 1001 }],
        }),
      ),
      "ASIGNACION_EXCEDE",
    );
    const manual = asignarCosto({
      importeOriginal: 1000,
      moneda: "USD",
      metodo: "porcentaje_manual",
      destinos: [
        { id: "soja", porcentaje: 60 },
        { id: "maiz", porcentaje: 30 },
      ],
    });
    assert.equal(manual.otros, 100);
    const produccion = asignarCosto({
      importeOriginal: 1000,
      moneda: "USD",
      metodo: "por_produccion",
      baseProduccionQq: 1000,
      destinos: [
        { id: "soja", produccionQq: 400 },
        { id: "maiz", produccionQq: 100 },
      ],
    });
    assert.equal(produccion.asignado[0].importe, 400);
    assert.equal(produccion.otros, 500);
  });

  it("simula sin cambiar el original y ordena cultivos", () => {
    const orden = ["soja", "maiz"];
    const ranking = compareCrops([
      { nombre: "maiz", plan: { ...soja, precioUsdT: 200, rindeQqHa: 80 } },
      { nombre: "soja", plan: soja },
    ]);
    assert.deepEqual(orden, ["soja", "maiz"]);
    assert.equal(ranking[0].nombre, "maiz");
    const simulado = simulateScenario(soja, { rindeQqHa: 20 });
    assert.equal(soja.rindeQqHa, 38);
    assert.equal(simulado.toneladas, 300);
    assert.equal(codigoDe(() => calculateBreakEvenYield(580, 580, 0, "directos")), "DIVISION_POR_CERO");
    assert.equal(codigoDe(() => calculateProduction(-1, 38)), "SUPERFICIE_INVALIDA");
    assert.equal(codigoDe(() => calculateRevenue(150, -1, 350)), "RINDE_INVALIDO");
    assert.equal(codigoDe(() => calculateRevenue(150, 38, -1)), "PRECIO_INVALIDO");
  });
});
