import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FUENTE_A3500 } from "@/lib/economics/types";
import { armarResultados, hectareasCultivos, validarCosto, validarCultivo } from "./operacion";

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
});
