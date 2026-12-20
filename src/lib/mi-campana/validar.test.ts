import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { esUuid, validarCampana, validarEstablecimiento, validarLote } from "./validar";

describe("identificadores", () => {
  it("acepta solo un UUID", () => {
    assert.equal(esUuid("11111111-1111-4111-8111-111111111111"), true);
    assert.equal(esUuid("campana"), false);
  });
});

describe("campaña", () => {
  it("exige nombre, fechas ordenadas y moneda", () => {
    assert.equal(validarCampana({ nombre: "  ", inicio: "2026-05-01", fin: "2027-04-30", moneda: "USD" }).ok, false);
    assert.equal(validarCampana({ nombre: "26/27", inicio: "2027-04-30", fin: "2026-05-01", moneda: "USD" }).ok, false);
    assert.equal(validarCampana({ nombre: "26/27", inicio: "2026-05-01", fin: "2026-05-01", moneda: "USD" }).ok, false);
    assert.equal(validarCampana({ nombre: "26/27", inicio: "2026-05-01", fin: "2027-04-30", moneda: "EUR" }).ok, false);
    const ok = validarCampana({ nombre: " 26/27 ", inicio: "2026-05-01", fin: "2027-04-30", moneda: "ARS" });
    assert.equal(ok.ok, true);
    if (ok.ok) assert.equal(ok.valor.nombre, "26/27");
  });
});

describe("establecimiento y lote", () => {
  it("rechaza superficie negativa o cero", () => {
    assert.equal(validarEstablecimiento({ nombre: "La Esperanza", ubicacion: "", superficie: "-5" }).ok, false);
    assert.equal(validarEstablecimiento({ nombre: "La Esperanza", ubicacion: "", superficie: "0" }).ok, false);
    assert.equal(validarLote(base({ hectareas: "-1" })).ok, false);
  });

  it("el alquiler en qq no se arma sin grano, cantidad, referencia, fecha y precio", () => {
    const incompleto = validarLote(base({ tenencia: "rented", unidad: "per_qq_ha", grano: "", cantidadQq: "16" }));
    assert.equal(incompleto.ok, false);
    const completo = validarLote(
      base({
        tenencia: "rented",
        unidad: "per_qq_ha",
        grano: "11111111-1111-4111-8111-111111111111",
        cantidadQq: "16",
        referencia: "quote_on_date",
        fecha: "2026-12-15",
        precio: "320",
        monedaPrecio: "USD",
      }),
    );
    assert.equal(completo.ok, true);
    if (completo.ok) {
      assert.equal(completo.valor.alquiler.rent_amount, null);
      assert.equal(completo.valor.alquiler.rent_price_used, 320);
    }
  });

  it("un lote propio no guarda alquiler aunque el formulario lo mande", () => {
    const propio = validarLote(
      base({
        tenencia: "own",
        unidad: "per_qq_ha",
        grano: "11111111-1111-4111-8111-111111111111",
        cantidadQq: "16",
        referencia: "quote_on_date",
        fecha: "2026-12-15",
        precio: "320",
        monedaPrecio: "USD",
      }),
    );
    assert.equal(propio.ok, true);
    if (propio.ok) {
      assert.equal(propio.valor.tenencia, "own");
      assert.equal(propio.valor.alquiler.rent_unit, null);
      assert.equal(propio.valor.alquiler.rent_qq_per_ha, null);
      assert.equal(propio.valor.alquiler.rent_price_used, null);
    }
  });
});

function base(parcial: Partial<Parameters<typeof validarLote>[0]>) {
  return {
    nombre: "Lote 1",
    hectareas: "40",
    tenencia: "own",
    unidad: "",
    importe: "",
    moneda: "",
    grano: "",
    cantidadQq: "",
    referencia: "",
    fecha: "",
    precio: "",
    monedaPrecio: "",
    ...parcial,
  };
}
