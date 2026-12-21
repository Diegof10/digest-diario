import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validarLinea, type LineaEstructura } from "./estructura";

function vigentes(lineas: (LineaEstructura & { deletedAt: string | null })[]) {
  return lineas.filter((linea) => linea.deletedAt == null);
}

describe("costos dentro de un rubro", () => {
  it("agrega un costo en semilla con dosis y costo unitario", () => {
    const alta = validarLinea({
      nombre: "Semilla nueva",
      grupo: "direct",
      clasificacion: "semilla",
      modo: "quantity",
      unidad: "Bolsa",
      dosis: "1",
      costoUnitario: "160",
      porcentaje: "",
    });
    assert.equal(alta.ok, true);
    if (alta.ok) {
      assert.equal(alta.valor.clasificacion, "semilla");
      assert.equal(alta.valor.dosis, 1);
      assert.equal(alta.valor.costoUnitario, 160);
    }
  });

  it("edita el costo unitario de un ítem del rubro", () => {
    const edicion = validarLinea({
      nombre: "Semilla nueva",
      grupo: "direct",
      clasificacion: "semilla",
      modo: "quantity",
      unidad: "Bolsa",
      dosis: "1",
      costoUnitario: "150",
      porcentaje: "",
    });
    assert.equal(edicion.ok, true);
    if (edicion.ok) assert.equal(edicion.valor.costoUnitario, 150);
  });

  it("al borrar, el ítem deja de contar en el rubro", () => {
    const lineas = [
      { clave: "a", grupo: "direct" as const, clasificacion: "semilla" as const, nombre: "Semilla", modo: "quantity" as const, unidad: "Bolsa", dosis: 1, costoUnitario: 160, porcentaje: null, orden: 1, deletedAt: null },
      { clave: "b", grupo: "direct" as const, clasificacion: "semilla" as const, nombre: "Semilla vieja", modo: "quantity" as const, unidad: "Bolsa", dosis: 1, costoUnitario: 60, porcentaje: null, orden: 2, deletedAt: "2026-12-21T00:00:00.000Z" },
    ];
    assert.deepEqual(vigentes(lineas).map((linea) => linea.clave), ["a"]);
  });
});
