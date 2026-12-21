import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { lotesParaImpuestoInmobiliario, modelosIndirectosPendientes } from "./indirectos-modelo";

describe("modelos de costos indirectos", () => {
  it("oculta un modelo ya cargado sin distinguir mayúsculas", () => {
    const pendientes = modelosIndirectosPendientes(["honorarios a contadores", "Otro gasto"]);
    assert.deepEqual(
      pendientes.map((modelo) => modelo.descripcion),
      ["Ingeniero agrónomo", "Impuestos inmobiliarios"],
    );
  });

  it("en impuestos inmobiliarios preselecciona solo lotes propios si también hay alquilados", () => {
    assert.deepEqual(
      lotesParaImpuestoInmobiliario([
        { id: "propio", tenencia: "own" },
        { id: "alquilado", tenencia: "rented" },
      ]),
      ["propio"],
    );
    assert.deepEqual(lotesParaImpuestoInmobiliario([{ id: "propio", tenencia: "own" }]), []);
  });
});
