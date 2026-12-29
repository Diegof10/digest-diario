import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FUENTE_A3500 } from "@/lib/economics/types";
import { calcularEstructura, desgloseFlete, plantilla, TRAMOS_FLETE_CORTO } from "./estructura";
import { armarResultados, hectareasCultivos, textoTarjetaUsd, totalesTarjetasCostos, validarCosto, validarCultivo } from "./operacion";

describe("cultivos", () => {
  it("exige lote, cultivo, rinde y precio", () => {
    assert.equal(validarCultivo({ loteId: "", cultivoId: "c", rinde: "38", precio: "350", moneda: "USD" }).ok, false);
    const ok = validarCultivo({ loteId: "l", cultivoId: "c", rinde: "38", precio: "350", moneda: "USD" });
    assert.equal(ok.ok, true);
    const cuentas = hectareasCultivos([
      { id: "a", hectareas: 100, cultivo: "Soja" },
      { id: "b", hectareas: 50, cultivo: null },
      { id: "c", hectareas: 40, cultivo: "Maíz" },
    ]);
    assert.equal(cuentas.total, 190);
    assert.equal(cuentas.asignadas, 140);
  });
});

describe("costos", () => {
  it("reparte el indirecto por hectáreas y deja el resto como otros", () => {
    const ok = validarCosto({
      clase: "indirect",
      descripcion: "Administración",
      importe: "1000",
      moneda: "USD",
      unidad: "total",
      metodo: "per_hectare",
      hectareasImputadas: "200",
      destinos: [
        { id: "a", hectareas: 40 },
        { id: "b", hectareas: 60 },
      ],
      fechaTasa: "",
      tasa: "",
    });
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.valor.asignacion.otros, 500);
      assert.equal(ok.valor.asignacion.asignado[0].importe, 200);
    }
  });

  it("un costo en pesos sin A3500 no pasa", () => {
    const mal = validarCosto({
      clase: "direct",
      descripcion: "Semilla",
      importe: "100",
      moneda: "ARS",
      unidad: "total",
      metodo: "direct",
      hectareasImputadas: "",
      destinos: [{ id: "a", hectareas: 10 }],
      fechaTasa: "",
      tasa: "",
    });
    assert.equal(mal.ok, false);
  });
});

describe("resultados", () => {
  it("calcula el margen del caso A y no inventa el alquiler en qq incompleto", () => {
    const completo = armarResultados([
      {
        id: "l",
        nombre: "Lote 1",
        campo: "La Esperanza",
        hectareas: 150,
        cultivo: "Soja",
        tenencia: "own",
        rindeQqHa: 38,
        precio: 350,
        monedaPrecio: "USD",
        tasaPrecio: null,
        directos: [{ importe: 580, moneda: "USD", unidad: "per_ha", tasa: null, fecha: null }],
        indirectos: [],
        alquiler: null,
      },
    ]);
    assert.equal(completo.avisos.length, 0);
    assert.equal(completo.filas[0].margenBruto, 112500);
    assert.equal(completo.filas[0].resultado, 112500);
    assert.ok(Math.abs(completo.filas[0].rindeDirecto - (580 / 350) * 10) < 1e-9);

    const incompleto = armarResultados([
      {
        id: "l2",
        nombre: "Lote 2",
        campo: "La Esperanza",
        hectareas: 40,
        cultivo: "Soja",
        tenencia: "rented",
        rindeQqHa: 38,
        precio: 350,
        monedaPrecio: "USD",
        tasaPrecio: null,
        directos: [],
        indirectos: [],
        alquiler: {
          unidad: "per_qq_ha",
          importe: null,
          moneda: null,
          qqHa: 16,
          precio: null,
          monedaPrecio: null,
          fecha: null,
          grano: "Soja",
          tasa: null,
        },
      },
    ]);
    assert.equal(incompleto.filas.length, 0);
    assert.match(incompleto.avisos[0], /qq\/ha/);
    assert.equal(FUENTE_A3500.includes("A3500"), true);
  });

  it("con comercialización y sin alquiler ni indirectos, el margen bruto ya la descuenta y coincide con el resultado", () => {
    const calculo = armarResultados([
      {
        id: "l",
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
      },
    ]);
    const fila = calculo.filas[0];
    assert.equal(calculo.avisos.length, 0);
    assert.equal(fila.directos, 40000);
    assert.equal(fila.comercializacion, 5000);
    assert.equal(fila.ingresoNeto, 135000);
    assert.equal(fila.margenBruto, 100000);
    assert.equal(fila.resultado, 95000);
    assert.equal(fila.margenBruto, fila.ingreso - fila.directos - fila.alquiler);
    assert.ok(Math.abs(fila.rindeDirecto - (400 / 350) * 10) < 1e-9);
    assert.ok(Math.abs(fila.rindeTotal - ((400 + 50) / 350) * 10) < 1e-9);
  });

  it("sin comercialización, alquiler ni indirectos, el resultado operativo coincide con el margen bruto", () => {
    const calculo = armarResultados([
      {
        id: "l",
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
        comercializacionPorHa: 0,
        alquiler: null,
      },
    ]);
    const fila = calculo.filas[0];
    assert.equal(fila.margenBruto, 100000);
    assert.equal(fila.resultado, 100000);
    assert.equal(fila.comercializacion, 0);
    assert.equal(fila.alquiler, 0);
    assert.equal(fila.indirectos, 0);
  });

  it("el resultado operativo resta comercialización, alquiler e indirectos", () => {
    const calculo = armarResultados([
      {
        id: "l",
        nombre: "Lote 1",
        campo: "La Esperanza",
        hectareas: 100,
        cultivo: "Soja",
        tenencia: "rented",
        rindeQqHa: 40,
        precio: 350,
        monedaPrecio: "USD",
        tasaPrecio: null,
        directos: [{ importe: 400, moneda: "USD", unidad: "per_ha", tasa: null, fecha: null }],
        indirectos: [{ importe: 2000, moneda: "USD", tasa: null, fecha: null }],
        comercializacionPorHa: 50,
        alquiler: {
          unidad: "per_ha",
          importe: 80,
          moneda: "USD",
          qqHa: null,
          precio: null,
          monedaPrecio: null,
          fecha: null,
          grano: null,
          tasa: null,
        },
      },
    ]);
    const fila = calculo.filas[0];
    assert.equal(calculo.avisos.length, 0);
    assert.equal(fila.ingresoNeto, 135000);
    assert.equal(fila.margenBruto, 92000);
    assert.equal(fila.margenNetoAlquiler, 92000);
    assert.equal(fila.comercializacion, 5000);
    assert.equal(fila.alquiler, 8000);
    assert.equal(fila.indirectos, 2000);
    assert.equal(fila.resultado, fila.margenBruto - fila.comercializacion - fila.indirectos);
    assert.equal(fila.resultado, 85000);
    assert.ok(Math.abs(fila.rindeDirecto - ((400 + 80) / 350) * 10) < 1e-9);
    assert.ok(Math.abs(fila.rindeTotal - ((400 + 50 + 80 + 20) / 350) * 10) < 1e-9);
  });
});

describe("tarjetas de costos", () => {
  const tasa = { tasa: 1000, fecha: "2026-12-15", unidad: "ARS/USD" as const, fuente: FUENTE_A3500 };

  it("si hay estructura, los directos salen de los rubros y no suma costos directos viejos", () => {
    const totales = totalesTarjetasCostos({
      tasaA3500: tasa,
      estructuras: [
        {
          cultivo: "soja",
          lineas: plantilla("soja").filter((linea) => linea.nombre === "Semilla"),
          km: 15,
          largo: 0,
          tc: 1000,
          tramos: TRAMOS_FLETE_CORTO,
        },
      ],
      costos: [
        { clase: "direct", importe: 100, moneda: "USD", unidad: "total", tasa: null, fechaTasa: null, hectareas: null },
        { clase: "direct", importe: 2000, moneda: "ARS", unidad: "per_ha", tasa: null, fechaTasa: null, hectareas: 10 },
        { clase: "indirect", importe: 500, moneda: "USD", unidad: "total", tasa: null, fechaTasa: null, hectareas: null },
      ],
      lotes: [
        {
          hectareas: 10,
          tenencia: "rented",
          cultivo: "Soja",
          rindeQqHa: 40,
          precio: 340,
          monedaPrecio: "USD",
          alquiler: {
            unidad: "per_ha",
            importe: 50,
            moneda: "USD",
            qqHa: null,
            precio: null,
            monedaPrecio: null,
            fecha: null,
            grano: null,
            tasa: null,
          },
        },
      ],
    });
    assert.equal(totales.hectareas, 10);
    assert.equal(totales.indirectosUsd, 500);
    assert.equal(totales.alquilerUsd, 500);
    assert.equal(totales.directosUsd, 1.5 * 40 * 10);
    assert.deepEqual(textoTarjetaUsd(0, 10), { valor: "USD 0", detalle: "0 USD/ha" });
    assert.equal(textoTarjetaUsd(0, 0).detalle, "s/d");
  });

  it("no convierte un alquiler en qq sin el precio de esa fecha", () => {
    const totales = totalesTarjetasCostos({
      tasaA3500: tasa,
      estructuras: [],
      costos: [],
      lotes: [
        {
          hectareas: 20,
          tenencia: "rented",
          cultivo: null,
          rindeQqHa: null,
          precio: null,
          monedaPrecio: null,
          alquiler: {
            unidad: "per_qq_ha",
            importe: null,
            moneda: null,
            qqHa: 16,
            precio: null,
            monedaPrecio: null,
            fecha: null,
            grano: "Soja",
            tasa: null,
          },
        },
      ],
    });
    assert.equal(totales.alquilerUsd, 0);
    assert.equal(totales.directosUsd, 0);
  });

  it("la tarjeta de directos no suma la comercialización de la estructura", () => {
    const lineas = plantilla("soja");
    const totales = totalesTarjetasCostos({
      tasaA3500: tasa,
      estructuras: [
        {
          cultivo: "soja",
          lineas,
          km: 15,
          largo: 0,
          tc: 1000,
          tramos: TRAMOS_FLETE_CORTO,
        },
      ],
      costos: [],
      lotes: [
        {
          hectareas: 10,
          tenencia: "own",
          cultivo: "Soja",
          rindeQqHa: 40,
          precio: 340,
          monedaPrecio: "USD",
          alquiler: null,
        },
      ],
    });
    const calculo = calcularEstructura({
      lineas,
      rindeQq: 40,
      precioQq: 34,
      fleteUsdHa: desgloseFlete({ km: 15, tramos: TRAMOS_FLETE_CORTO, largoArsTn: 0, tc: 1000, rindeQq: 40 })?.usdHa ?? 0,
    });
    assert.ok(calculo.comercialHa > 0);
    assert.ok(Math.abs(totales.directosUsd - calculo.directosHa * 10) < 1e-6);
    assert.ok(Math.abs(totales.directosUsd - (calculo.directosHa + calculo.comercialHa) * 10) > 1);
  });
});
