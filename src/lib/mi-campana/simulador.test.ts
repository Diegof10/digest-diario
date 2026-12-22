import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { plantilla } from "./estructura";
import {
  AJUSTE_BASE,
  compararEscenarios,
  margenOperativoPct,
  matrizSensibilidad,
  PASOS_SENSIBILIDAD,
  simularCampana,
  validarAjuste,
  validarEscenarioGuardado,
  type LoteSimulable,
} from "./simulador";

const lote: LoteSimulable = {
  id: "l1",
  planId: "p1",
  nombre: "Lote 1",
  campo: "La Esperanza",
  hectareas: 100,
  cultivo: "Soja",
  tenencia: "own",
  rindeQqHa: 40,
  precio: 350,
  monedaPrecio: "USD",
  tasaPrecio: null,
  directos: [{ importe: 400, moneda: "USD", unidad: "per_ha", tasa: null, fecha: null }],
  indirectos: [],
  comercializacionPorHa: 50,
  alquiler: null,
  estructura: null,
};

describe("simulador", () => {
  it("compara base, pesimista, optimista y simulado sin tocar el plan original", () => {
    const original = structuredClone(lote);
    const escenarios = compararEscenarios([lote], { rindePct: 5, precioPct: -5, costosPct: 0 });
    assert.deepEqual(lote, original);
    const base = escenarios.find((item) => item.clave === "base");
    const pesimista = escenarios.find((item) => item.clave === "pesimista");
    const optimista = escenarios.find((item) => item.clave === "optimista");
    const simulado = escenarios.find((item) => item.clave === "simulado");
    assert.ok(base && pesimista && optimista && simulado);
    assert.equal(base.totales.margenBruto, 95000);
    assert.equal(base.totales.resultado, 95000);
    assert.equal(base.totales.margenBruto, base.totales.resultado);
    assert.equal(base.diferenciaAbsoluta, 0);
    assert.ok(pesimista.totales.resultado < base.totales.resultado);
    assert.ok(optimista.totales.resultado > base.totales.resultado);
    assert.equal(simulado.diferenciaAbsoluta, simulado.totales.resultado - base.totales.resultado);
    assert.ok(simulado.diferenciaPorcentual != null);
    assert.equal(base.totales.resultadoHa, 950);
  });

  it("con comercialización el margen bruto ya la descuenta y el resultado sigue igual", () => {
    const calculo = simularCampana([lote], AJUSTE_BASE);
    assert.equal(calculo.filas[0].margenBruto, calculo.filas[0].ingreso - calculo.filas[0].comercializacion - calculo.filas[0].directos);
    assert.equal(calculo.filas[0].resultado, 95000);
  });

  it("recalcula la comercialización de la estructura cuando cambia el rinde", () => {
    const conEstructura: LoteSimulable = {
      ...lote,
      comercializacionPorHa: undefined,
      directos: [],
      estructura: {
        cultivo: "soja",
        lineas: plantilla("soja"),
        km: 15,
        largo: 0,
        tc: 1000,
        tramos: [],
      },
    };
    const base = simularCampana([conEstructura], AJUSTE_BASE);
    const masRinde = simularCampana([conEstructura], { rindePct: 10, precioPct: 0, costosPct: 0 });
    assert.ok(base.filas[0].comercializacion > 0);
    assert.ok(masRinde.filas[0].comercializacion !== base.filas[0].comercializacion);
    assert.equal(conEstructura.rindeQqHa, 40);
  });

  it("con estructura, un costo directo viejo no se suma al margen", () => {
    const conEstructura: LoteSimulable = {
      ...lote,
      comercializacionPorHa: undefined,
      estructura: {
        cultivo: "soja",
        lineas: plantilla("soja"),
        km: 15,
        largo: 0,
        tc: 1000,
        tramos: [],
      },
    };
    const sinViejo = simularCampana([{ ...conEstructura, directos: [] }], AJUSTE_BASE);
    const conViejo = simularCampana([conEstructura], AJUSTE_BASE);
    assert.equal(conViejo.filas[0].directos, sinViejo.filas[0].directos);
    assert.equal(conViejo.filas[0].margenBruto, sinViejo.filas[0].margenBruto);
  });

  it("el alquiler en qq/ha acompaña el precio simulado", () => {
    const alquilado: LoteSimulable = {
      ...lote,
      tenencia: "rented",
      alquiler: {
        unidad: "per_qq_ha",
        importe: null,
        moneda: null,
        qqHa: 10,
        precio: 350,
        monedaPrecio: "USD",
        fecha: "2026-12-18",
        grano: "Soja",
        tasa: null,
      },
    };
    const base = simularCampana([alquilado], AJUSTE_BASE);
    const masPrecio = simularCampana([alquilado], { rindePct: 0, precioPct: 10, costosPct: 0 });
    assert.equal(Math.round(base.filas[0].alquiler), 35000);
    assert.equal(Math.round(masPrecio.filas[0].alquiler), 38500);
    assert.equal(alquilado.alquiler?.precio, 350);
  });

  it("arma la matriz 9x9, el margen porcentual y el filtro por cultivo y lote", () => {
    const maiz: LoteSimulable = { ...lote, id: "l2", nombre: "Lote 2", cultivo: "Maíz", rindeQqHa: 80, precio: 180 };
    const matriz = matrizSensibilidad([lote, maiz]);
    assert.deepEqual([...PASOS_SENSIBILIDAD], [-20, -15, -10, -5, 0, 5, 10, 15, 20]);
    assert.equal(matriz.celdas.length, 9);
    assert.equal(matriz.celdas.flat().length, 81);
    assert.equal(matriz.base.rindePct, 0);
    assert.equal(matriz.base.precioPct, 0);
    assert.equal(matriz.base.valor, matriz.base.resultadoHa);
    assert.equal(matriz.minimo.valor, Math.min(...matriz.celdas.flat().map((celda) => celda.valor ?? 0)));
    assert.equal(matriz.maximo.valor, Math.max(...matriz.celdas.flat().map((celda) => celda.valor ?? 0)));
    const pct = matrizSensibilidad([lote], { metrica: "margen_pct" });
    assert.equal(pct.base.valor, margenOperativoPct(pct.base.resultado, pct.base.ingreso));
    const soloSoja = matrizSensibilidad([lote, maiz], { alcance: { tipo: "cultivo", cultivo: "Soja" } });
    const soloLote = matrizSensibilidad([lote, maiz], { alcance: { tipo: "lote", loteId: "l1" } });
    assert.equal(soloSoja.base.hectareas, 100);
    assert.equal(soloLote.base.resultado, simularCampana([lote], AJUSTE_BASE).totales.resultado);
    assert.notEqual(soloSoja.base.resultado, matriz.base.resultado);
  });

  it("rechaza un ajuste que deja el rinde en cero y un escenario sin nombre", () => {
    assert.equal(validarAjuste({ rindePct: "-100", precioPct: "0", costosPct: "0" }).ok, false);
    assert.equal(validarEscenarioGuardado({ nombre: " ", planId: "p1", rinde: "40", precio: "350", moneda: "USD" }).ok, false);
    assert.equal(validarEscenarioGuardado({ nombre: "Base soja", planId: "p1", rinde: "38", precio: "340", moneda: "USD" }).ok, true);
  });
});
