import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cordobaParts, etiquetaFecha } from "./digest";

describe("fecha del encabezado", () => {
  it("deja en minúscula el mes y la preposición", () => {
    assert.equal(etiquetaFecha("martes, 15 de diciembre de 2026"), "Martes, 15 de diciembre de 2026");
    assert.equal(etiquetaFecha("Martes, 15 De Diciembre De 2026"), "Martes, 15 de diciembre de 2026");
    assert.equal(etiquetaFecha("miércoles, 16 de diciembre de 2026"), "Miércoles, 16 de diciembre de 2026");
    assert.equal(etiquetaFecha(""), "");
  });

  it("arma el 15/12/2026 como «Martes, 15 de diciembre de 2026»", () => {
    const { fecha, fechaCorta, label } = cordobaParts(new Date("2026-12-15T18:00:00.000Z"));
    assert.equal(fecha, "2026-12-15");
    assert.equal(fechaCorta, "15/12/2026");
    assert.equal(label, "Martes, 15 de diciembre de 2026");
  });
});
