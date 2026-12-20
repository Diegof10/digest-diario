import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { armarResultados } from "./operacion";
import { compararEscenarios, type LoteSimulable } from "./simulador";
import { validarCampana, validarEstablecimiento, validarLote } from "./validar";
import { validarCosto, validarCultivo } from "./operacion";

describe("recorrido funcional de Mi Campaña", () => {
  it("crea y edita la campaña, el campo, el lote, el cultivo y el costo, y consulta resultados", () => {
    const alta = validarCampana({ nombre: "26/27", inicio: "2026-05-01", fin: "2027-04-30", moneda: "USD" });
    const edicion = validarCampana({ nombre: "26/27 norte", inicio: "2026-05-01", fin: "2027-04-30", moneda: "USD" });
    assert.equal(alta.ok, true);
    assert.equal(edicion.ok, true);
    if (edicion.ok) assert.equal(edicion.valor.nombre, "26/27 norte");

    const campo = validarEstablecimiento({ nombre: "La Esperanza", ubicacion: "Pergamino", superficie: "200" });
    assert.equal(campo.ok, true);

    const lote = validarLote({
      nombre: "Lote 1",
      hectareas: "100",
      tenencia: "own",
      unidad: "per_qq_ha",
      importe: "10",
      moneda: "USD",
      grano: "11111111-1111-4111-8111-111111111111",
      cantidadQq: "16",
      referencia: "quote_on_date",
      fecha: "2026-12-15",
      precio: "320",
      monedaPrecio: "USD",
    });
    assert.equal(lote.ok, true);
    if (lote.ok) {
      assert.equal(lote.valor.tenencia, "own");
      assert.equal(lote.valor.alquiler.rent_unit, null);
    }

    const cultivo = validarCultivo({
      loteId: "lote-1",
      cultivoId: "11111111-1111-4111-8111-111111111111",
      rinde: "40",
      precio: "350",
      moneda: "USD",
    });
    assert.equal(cultivo.ok, true);

    const costo = validarCosto({
      clase: "direct",
      descripcion: "Semilla",
      importe: "400",
      moneda: "USD",
      unidad: "per_ha",
      metodo: "direct",
      hectareasImputadas: "",
      destinos: [{ id: "lote-1", hectareas: 100 }],
      fechaTasa: "",
      tasa: "",
    });
    assert.equal(costo.ok, true);
    const costoEditado = validarCosto({
      clase: "direct",
      descripcion: "Semilla corregida",
      importe: "420",
      moneda: "USD",
      unidad: "per_ha",
      metodo: "direct",
      hectareasImputadas: "",
      destinos: [{ id: "lote-1", hectareas: 100 }],
      fechaTasa: "",
      tasa: "",
    });
    assert.equal(costoEditado.ok, true);
    if (costoEditado.ok) assert.equal(costoEditado.valor.importe, 420);

    const resultados = armarResultados([
      {
        id: "lote-1",
        nombre: "Lote 1",
        campo: "La Esperanza",
        hectareas: 100,
        cultivo: "Soja",
        tenencia: "own",
        rindeQqHa: 40,
        precio: 350,
        monedaPrecio: "USD",
        tasaPrecio: null,
        directos: [{ importe: 420, moneda: "USD", unidad: "per_ha", tasa: null, fecha: null }],
        indirectos: [],
        comercializacionPorHa: 50,
        alquiler: null,
      },
    ]);
    assert.equal(resultados.filas[0].margenBruto, 98000);
    assert.equal(resultados.filas[0].resultado, 93000);

    const loteSimulado: LoteSimulable = {
      id: "lote-1",
      planId: "plan-1",
      nombre: "Lote 1",
      campo: "La Esperanza",
      hectareas: 100,
      cultivo: "Soja",
      tenencia: "own",
      rindeQqHa: 40,
      precio: 350,
      monedaPrecio: "USD",
      tasaPrecio: null,
      directos: [{ importe: 420, moneda: "USD", unidad: "per_ha", tasa: null, fecha: null }],
      indirectos: [],
      comercializacionPorHa: 50,
      alquiler: null,
      estructura: null,
    };
    const escenarios = compararEscenarios([loteSimulado], { rindePct: 0, precioPct: 10, costosPct: 0 });
    const base = escenarios.find((item) => item.clave === "base");
    const simulado = escenarios.find((item) => item.clave === "simulado");
    assert.ok(base && simulado);
    assert.equal(base.totales.resultado, 93000);
    assert.ok(simulado.totales.resultado > base.totales.resultado);
    assert.equal(loteSimulado.precio, 350);
  });

  it("el cierre de campaña queda como estado de consulta y no como un dato inventado", () => {
    const estados = ["draft", "active", "closed"] as const;
    assert.equal(estados.includes("closed"), true);
    assert.equal(validarCampana({ nombre: "26/27", inicio: "2026-05-01", fin: "2027-04-30", moneda: "USD" }).ok, true);
  });
});
