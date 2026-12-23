import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FUENTE_A3500 } from "@/lib/economics/types";
import {
  aplicarPrecioComercial,
  posicionCultivo,
  qqDesdeTn,
  saldoDisponibleTn,
  tnDesdeQq,
  validarVenta,
  type LoteComercial,
  type VentaGrano,
} from "./comercializacion";
import { armarResultados } from "./operacion";
import { tableroCampana } from "./resumen";
import { aplicarEstructuraLote, matrizSensibilidad, simularCampana, type LoteSimulable } from "./simulador";

const SOJA = "11111111-1111-4111-8111-111111111111";
const tasa = { tasa: 1000, fecha: "2026-12-18", unidad: "ARS/USD" as const, fuente: FUENTE_A3500 };

const lote: LoteComercial = {
  id: "l1",
  cropId: SOJA,
  cultivo: "Soja",
  hectareas: 10,
  rindeQqHa: 10,
  precio: 300,
  monedaPrecio: "USD",
  tasaPrecio: null,
};

function venta(parcial: Partial<VentaGrano> & Pick<VentaGrano, "id" | "quantityTn">): VentaGrano {
  return {
    cropId: SOJA,
    saleDate: "2026-12-20",
    modality: "disponible",
    currency: "USD",
    unitPrice: 320,
    fixedAt: null,
    counterparty: null,
    notes: null,
    ...parcial,
  };
}

const loteSim: LoteSimulable = {
  id: "l1",
  planId: "p1",
  nombre: "Lote 1",
  campo: "La Esperanza",
  hectareas: 10,
  cropId: SOJA,
  cultivo: "Soja",
  tenencia: "own",
  rindeQqHa: 10,
  precio: 300,
  monedaPrecio: "USD",
  tasaPrecio: null,
  directos: [{ importe: 100, moneda: "USD", unidad: "per_ha", tasa: null, fecha: null }],
  indirectos: [],
  comercializacionPorHa: 0,
  alquiler: null,
  estructura: null,
};

describe("comercialización de granos", () => {
  it("desagota 100 qq en diez ventas de 10 qq hasta saldo cero", () => {
    const ventas: VentaGrano[] = [];
    for (let i = 0; i < 10; i += 1) {
      const saldo = saldoDisponibleTn(10, ventas, SOJA);
      assert.equal(Number(qqDesdeTn(saldo).toFixed(4)), 100 - i * 10);
      ventas.push(venta({ id: `v${i}`, quantityTn: tnDesdeQq(10), unitPrice: 310 }));
    }
    const posicion = posicionCultivo({ cropId: SOJA, cultivo: "Soja", lotes: [lote], ventas, tasa: null });
    assert.equal(posicion.produccionTn, 10);
    assert.equal(posicion.produccionQq, 100);
    assert.equal(posicion.vendidoTn, 10);
    assert.equal(posicion.remanenteTn, 0);
    assert.equal(posicion.remanenteQq, 0);
    assert.equal(posicion.pctVendido, 1);
  });

  it("rechaza una venta que supera el saldo e informa tn y qq", () => {
    const ventas = [venta({ id: "v1", quantityTn: 8 })];
    const saldo = saldoDisponibleTn(10, ventas, SOJA);
    const rechazo = validarVenta({
      cropId: SOJA,
      cultivosPermitidos: [SOJA],
      saleDate: "2026-12-21",
      modality: "disponible",
      cantidad: "30",
      unidad: "qq",
      currency: "USD",
      unitPrice: "300",
      counterparty: "",
      notes: "",
      saldoTn: saldo,
      tasa: null,
      cultivoNombre: "Soja",
    });
    assert.equal(rechazo.ok, false);
    if (!rechazo.ok) {
      assert.match(rechazo.mensaje, /2,00 tn/);
      assert.match(rechazo.mensaje, /20,00 qq/);
    }
  });

  it("una venta a fijar sin precio descuenta stock y se valúa a mercado", () => {
    const ventas = [venta({ id: "af", quantityTn: 4, modality: "a_fijar", unitPrice: null })];
    const abierta = posicionCultivo({ cropId: SOJA, cultivo: "Soja", lotes: [lote], ventas, tasa: null });
    assert.equal(abierta.vendidoTn, 4);
    assert.equal(abierta.aFijarSinPrecioTn, 4);
    assert.equal(abierta.conPrecioCerradoTn, 0);
    assert.equal(abierta.remanenteTn, 6);
    assert.equal(abierta.precioPromedioPonderadoUsdTn, 300);

    const fijada = posicionCultivo({
      cropId: SOJA,
      cultivo: "Soja",
      lotes: [lote],
      ventas: [venta({ id: "af", quantityTn: 4, modality: "a_fijar", unitPrice: 350, fixedAt: "2026-12-22" })],
      tasa: null,
    });
    assert.equal(fijada.aFijarSinPrecioTn, 0);
    assert.equal(fijada.conPrecioCerradoTn, 4);
    assert.equal(fijada.precioPromedioPonderadoUsdTn, (4 * 350 + 6 * 300) / 10);
  });

  it("convierte un precio en pesos con la A3500 de la campaña", () => {
    const ventas = [venta({ id: "ars", quantityTn: 5, currency: "ARS", unitPrice: 400000 })];
    const posicion = posicionCultivo({ cropId: SOJA, cultivo: "Soja", lotes: [lote], ventas, tasa });
    assert.equal(posicion.ingresoPrecioCerradoUsd, 5 * 400);
    assert.equal(posicion.precioPactadoUsdTn, 400);
    assert.equal(posicion.precioPromedioPonderadoUsdTn, (5 * 400 + 5 * 300) / 10);
  });

  it("sin ventas el precio ponderado queda igual al de mercado", () => {
    const posicion = posicionCultivo({ cropId: SOJA, cultivo: "Soja", lotes: [lote], ventas: [], tasa: null });
    assert.equal(posicion.tieneVentas, false);
    assert.equal(posicion.precioPromedioPonderadoUsdTn, 300);
    const mismos = aplicarPrecioComercial([loteSim], { ventas: [], tasa: null });
    assert.equal(mismos[0].precio, 300);
    const resultados = armarResultados([aplicarEstructuraLote(loteSim)]);
    assert.equal(resultados.filas[0].ingreso, (10 * 10) / 10 * 300);
  });

  it("el precio ponderado entra al resultado RT 54 y al resumen", () => {
    const ventas = [venta({ id: "c1", quantityTn: 5, unitPrice: 400 })];
    const comercial = { ventas, tasa: null, lotesCampana: [loteSim] };
    const resultados = armarResultados(aplicarPrecioComercial([loteSim], comercial).map((item) => aplicarEstructuraLote(item)));
    const ponderado = (5 * 400 + 5 * 300) / 10;
    assert.equal(resultados.filas[0].ingreso, 10 * ponderado);
    const tablero = tableroCampana([loteSim], comercial);
    assert.equal(tablero.numeros.ingresos, 10 * ponderado);
  });

  it("en el simulador el precio cerrado no se mueve y el rinde cambia el remanente", () => {
    const ventas = [venta({ id: "c1", quantityTn: 5, unitPrice: 400 })];
    const comercial = { ventas, tasa: null, lotesCampana: [loteSim] };
    const base = simularCampana([loteSim], { rindePct: 0, precioPct: 0, costosPct: 0 }, comercial);
    const masPrecio = simularCampana([loteSim], { rindePct: 0, precioPct: 10, costosPct: 0 }, comercial);
    const masRinde = simularCampana([loteSim], { rindePct: 10, precioPct: 0, costosPct: 0 }, comercial);
    const ponderadoBase = (5 * 400 + 5 * 300) / 10;
    const ponderadoPrecio = (5 * 400 + 5 * 330) / 10;
    const ponderadoRinde = (5 * 400 + 6 * 300) / 11;
    assert.equal(base.filas[0].ingreso, 10 * ponderadoBase);
    assert.equal(masPrecio.filas[0].ingreso, 10 * ponderadoPrecio);
    assert.ok(Math.abs(masRinde.filas[0].ingreso - 11 * ponderadoRinde) < 1e-6);
    const sinVentas = simularCampana([loteSim], { rindePct: 0, precioPct: 10, costosPct: 0 });
    assert.equal(sinVentas.filas[0].ingreso, 10 * 330);
    const matriz = matrizSensibilidad([loteSim], { comercial });
    assert.equal(matriz.celdas.length, 9);
    assert.ok(matriz.base.ingreso > 0);
  });

  it("el alquiler en qq/ha sigue el precio de mercado simulado", () => {
    const alquilado: LoteSimulable = {
      ...loteSim,
      tenencia: "rented",
      alquiler: {
        unidad: "per_qq_ha",
        importe: null,
        moneda: null,
        qqHa: 10,
        precio: 300,
        monedaPrecio: "USD",
        fecha: "2026-12-18",
        grano: "Soja",
        tasa: null,
      },
    };
    const ventas = [venta({ id: "c1", quantityTn: 10, unitPrice: 500 })];
    const comercial = { ventas, tasa: null, lotesCampana: [alquilado] };
    const base = simularCampana([alquilado], { rindePct: 0, precioPct: 0, costosPct: 0 }, comercial);
    const masPrecio = simularCampana([alquilado], { rindePct: 0, precioPct: 10, costosPct: 0 }, comercial);
    assert.equal(base.filas[0].ingreso, 10 * 500);
    assert.equal(masPrecio.filas[0].ingreso, 10 * 500);
    assert.ok(masPrecio.filas[0].alquiler > base.filas[0].alquiler);
  });
});
