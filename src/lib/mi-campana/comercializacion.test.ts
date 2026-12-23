import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FUENTE_A3500 } from "@/lib/economics/types";
import {
  posicionCultivo,
  qqDesdeTn,
  resumenPosicion,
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
  it("desagota 100 qq en diez ventas de 10 qq, conserva el libro y deja 0 disponible", () => {
    const ventas: VentaGrano[] = [];
    for (let i = 0; i < 10; i += 1) {
      const saldo = saldoDisponibleTn(10, ventas, SOJA);
      assert.equal(Number(qqDesdeTn(saldo).toFixed(4)), 100 - i * 10);
      ventas.push(venta({ id: `v${i}`, quantityTn: tnDesdeQq(10), unitPrice: 310 }));
    }
    const posicion = posicionCultivo({ cropId: SOJA, cultivo: "Soja", lotes: [lote], ventas, tasa: null });
    assert.equal(ventas.length, 10);
    assert.equal(posicion.produccionTn, 10);
    assert.equal(posicion.produccionQq, 100);
    assert.equal(posicion.vendidoTn, 10);
    assert.equal(posicion.remanenteTn, 0);
    assert.equal(posicion.pctDisponible, 0);
    assert.equal(posicion.pctVendido, 1);
    assert.equal(posicion.pctCerrado, 1);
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

  it("el Estimado no cambia al cargar ventas y el desvío cierra Realizado + MtM", () => {
    const ventas = [venta({ id: "c1", quantityTn: 5, unitPrice: 400 })];
    const posicion = posicionCultivo({ cropId: SOJA, cultivo: "Soja", lotes: [lote], ventas, tasa: null });
    assert.equal(posicion.ingresoEstimadoUsd, 10 * 300);
    assert.equal(posicion.ingresoRealizadoUsd, 5 * 400);
    assert.equal(posicion.remanenteMtmUsd, 5 * 300);
    assert.equal(posicion.ingresoProyectadoUsd, posicion.ingresoRealizadoUsd + (posicion.remanenteMtmUsd ?? 0));
    assert.equal(posicion.desvioUsd, (posicion.ingresoProyectadoUsd ?? 0) - (posicion.ingresoEstimadoUsd ?? 0));
    assert.ok((posicion.desvioUsd ?? 0) > 0);

    const abajo = posicionCultivo({
      cropId: SOJA,
      cultivo: "Soja",
      lotes: [lote],
      ventas: [venta({ id: "c2", quantityTn: 5, unitPrice: 200 })],
      tasa: null,
    });
    assert.ok((abajo.desvioUsd ?? 0) < 0);

    const estimado = armarResultados([aplicarEstructuraLote(loteSim)]);
    const tablero = tableroCampana([loteSim], { ventas, tasa: null, lotesCampana: [loteSim] });
    assert.equal(estimado.filas[0].ingreso, 3000);
    assert.equal(tablero.numeros.ingresos, 3000);
    assert.equal(tablero.comparacion?.estimadoIngresos, 3000);
    assert.equal(tablero.comparacion?.proyectadoIngresos, 3500);
    assert.equal(tablero.comparacion?.desvioIngresos, 500);
  });

  it("una venta a fijar sin precio descuenta stock y se valúa a mercado", () => {
    const abierta = posicionCultivo({
      cropId: SOJA,
      cultivo: "Soja",
      lotes: [lote],
      ventas: [venta({ id: "af", quantityTn: 4, modality: "a_fijar", unitPrice: null })],
      tasa: null,
    });
    assert.equal(abierta.aFijarSinPrecioTn, 4);
    assert.equal(abierta.remanenteTn, 6);
    assert.equal(abierta.ingresoEstimadoUsd, 3000);
    assert.equal(abierta.ingresoProyectadoUsd, 3000);
    assert.equal(abierta.desvioUsd, 0);
  });

  it("convierte un precio en pesos con la A3500 de la campaña", () => {
    const posicion = posicionCultivo({
      cropId: SOJA,
      cultivo: "Soja",
      lotes: [lote],
      ventas: [venta({ id: "ars", quantityTn: 5, currency: "ARS", unitPrice: 400000 })],
      tasa,
    });
    assert.equal(posicion.ingresoRealizadoUsd, 5 * 400);
    assert.equal(posicion.ingresoProyectadoUsd, 5 * 400 + 5 * 300);
  });

  it("sin ventas el resumen no arma la comparación y el ingreso sigue el presupuesto", () => {
    const posicion = posicionCultivo({ cropId: SOJA, cultivo: "Soja", lotes: [lote], ventas: [], tasa: null });
    assert.equal(posicion.tieneVentas, false);
    assert.equal(posicion.ingresoEstimadoUsd, 3000);
    assert.equal(tableroCampana([loteSim]).comparacion, null);
    assert.equal(tableroCampana([loteSim]).numeros.ingresos, 3000);
    assert.equal(resumenPosicion([posicion]).desvioUsd, 0);
  });

  it("el simulador en Estimado ignora las ventas y en Posición actual deja firme lo cerrado", () => {
    const ventas = [venta({ id: "c1", quantityTn: 5, unitPrice: 400 })];
    const comercial = { ventas, tasa: null, lotesCampana: [loteSim] };
    const estimado = simularCampana([loteSim], { rindePct: 0, precioPct: 10, costosPct: 0 }, comercial, "estimado");
    const posicion = simularCampana([loteSim], { rindePct: 0, precioPct: 10, costosPct: 0 }, comercial, "posicion");
    const posicionRinde = simularCampana([loteSim], { rindePct: 10, precioPct: 0, costosPct: 0 }, comercial, "posicion");
    assert.equal(estimado.filas[0].ingreso, 10 * 330);
    assert.equal(posicion.filas[0].ingreso, 5 * 400 + 5 * 330);
    assert.ok(Math.abs(posicionRinde.filas[0].ingreso - (5 * 400 + 6 * 300)) < 1e-6);
    const matrizEstimado = matrizSensibilidad([loteSim], { comercial, modo: "estimado" });
    const matrizPosicion = matrizSensibilidad([loteSim], { comercial, modo: "posicion" });
    assert.equal(matrizEstimado.base.ingreso, 3000);
    assert.equal(matrizPosicion.base.ingreso, 3500);
  });

  it("el alquiler en qq/ha sigue el precio de mercado simulado en los dos modos", () => {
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
    const comercial = { ventas: [venta({ id: "c1", quantityTn: 10, unitPrice: 500 })], tasa: null, lotesCampana: [alquilado] };
    for (const modo of ["estimado", "posicion"] as const) {
      const base = simularCampana([alquilado], { rindePct: 0, precioPct: 0, costosPct: 0 }, comercial, modo);
      const masPrecio = simularCampana([alquilado], { rindePct: 0, precioPct: 10, costosPct: 0 }, comercial, modo);
      assert.ok(masPrecio.filas[0].alquiler > base.filas[0].alquiler);
    }
    const posicion = simularCampana([alquilado], { rindePct: 0, precioPct: 10, costosPct: 0 }, comercial, "posicion");
    assert.equal(posicion.filas[0].ingreso, 10 * 500);
  });
});
