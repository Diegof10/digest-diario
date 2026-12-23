import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { indicadoresUltimaCampana, tableroCampana } from "./resumen";
import type { LoteSimulable } from "./simulador";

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

describe("resumen de la última campaña", () => {
  it("muestra hectáreas, margen bruto y resultado operativo con el valor por hectárea", () => {
    const indicadores = indicadoresUltimaCampana([lote]);
    assert.equal(indicadores.hectareas, "100,00");
    assert.equal(indicadores.margen, "USD 100.000,00");
    assert.equal(indicadores.margenHa, "1.000,00 USD/ha");
    assert.equal(indicadores.resultado, "USD 95.000,00");
    assert.equal(indicadores.resultadoHa, "950,00 USD/ha");
  });

  it("no inventa el margen ni el resultado si falta un dato", () => {
    const incompleto = indicadoresUltimaCampana([{ ...lote, rindeQqHa: null }]);
    assert.equal(incompleto.hectareas, "100,00");
    assert.equal(incompleto.margen, "s/d");
    assert.equal(incompleto.resultado, "s/d");
    assert.equal(indicadoresUltimaCampana([]).hectareas, "s/d");
  });

  it("arma ingresos, comercialización y directos sin cambiar el resultado", () => {
    const tablero = tableroCampana([lote]);
    assert.equal(tablero.ingresos, "USD 140.000,00");
    assert.equal(tablero.directos, "USD 40.000,00");
    assert.equal(tablero.comercializacion, "USD 5.000,00");
    assert.equal(tablero.ingresoNeto, "USD 135.000,00");
    assert.equal(tablero.margen, "USD 100.000,00");
    assert.equal(tablero.resultado, "USD 95.000,00");
    assert.equal(tablero.porLote.length, 1);
  });
});
