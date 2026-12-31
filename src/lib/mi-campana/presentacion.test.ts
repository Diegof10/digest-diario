import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  accionPrimaria,
  alternarTema,
  anchoBarraRubro,
  formatoHa,
  idCampanaActiva,
  panelPedido,
  resumirCampanas,
  resumirCampos,
  temaGuardado,
  tituloSeccion,
} from "./presentacion";

describe("tema de Mi Campaña", () => {
  it("arranca en oscuro y solo acepta claro si está guardado", () => {
    assert.equal(temaGuardado(null), "dark");
    assert.equal(temaGuardado("oscuro"), "dark");
    assert.equal(temaGuardado("light"), "light");
    assert.equal(alternarTema("dark"), "light");
    assert.equal(alternarTema("light"), "dark");
  });
});

describe("shell", () => {
  it("arma título, campaña activa y acción primaria según la ruta", () => {
    assert.equal(tituloSeccion("/mi-campana"), "Resumen");
    assert.equal(tituloSeccion("/mi-campana/campanas"), "Campañas");
    assert.equal(tituloSeccion("/mi-campana/abc/establecimientos"), "Campos y lotes");
    assert.equal(tituloSeccion("/mi-campana/abc/simulador"), "Simulador");
    assert.equal(tituloSeccion("/mi-campana/abc/comercializacion"), "Comercialización");
    assert.equal(tituloSeccion("/mi-campana/abc/finanzas"), "Finanzas");
    assert.equal(idCampanaActiva("/mi-campana/finanzas"), null);
    assert.equal(tituloSeccion("/mi-campana/abc", "Soja 26"), "Soja 26");
    assert.equal(idCampanaActiva("/mi-campana/abc/establecimientos"), "abc");
    assert.equal(idCampanaActiva("/mi-campana/campanas"), null);
    assert.equal(idCampanaActiva("/mi-campana/asistente"), null);
    assert.equal(tituloSeccion("/mi-campana/asistente"), "Asistente Agrario");
    assert.equal(accionPrimaria("/mi-campana/asistente"), null);
    assert.equal(accionPrimaria("/mi-campana")?.etiqueta, "+ Nueva campaña");
    assert.equal(accionPrimaria("/mi-campana/abc/establecimientos")?.href, "/mi-campana/abc/establecimientos?panel=campo");
    assert.equal(accionPrimaria("/mi-campana/abc/cultivos"), null);
    assert.equal(accionPrimaria("/mi-campana/abc/costos"), null);
    assert.equal(accionPrimaria("/mi-campana/abc/comercializacion"), null);
    assert.equal(accionPrimaria("/mi-campana/ingresar"), null);
  });

  it("abre el drawer solo con un panel conocido", () => {
    assert.equal(panelPedido("nueva", ["nueva"]), "nueva");
    assert.equal(panelPedido("lote", ["campo", "lote"]), "lote");
    assert.equal(panelPedido("borrar", ["campo", "lote"]), null);
    assert.equal(panelPedido(null, ["nueva"]), null);
  });
});

describe("indicadores", () => {
  it("suma hectáreas y separa propio de alquilado", () => {
    const resumen = resumirCampos(
      [{ totalHectares: 100 }, { totalHectares: 40 }],
      [
        { hectares: 60, tenure: "own" },
        { hectares: 40, tenure: "rented" },
        { hectares: 10, tenure: "own" },
      ],
    );
    assert.equal(resumen.campos, 2);
    assert.equal(resumen.lotes, 3);
    assert.equal(resumen.hectareasLotes, 110);
    assert.equal(resumen.propios, 2);
    assert.equal(resumen.alquilados, 1);
    assert.equal(resumen.hectareasPropias, 70);
    assert.equal(resumen.hectareasAlquiladas, 40);
    assert.equal(resumen.disponible, 30);
    assert.equal(resumirCampos([{ totalHectares: null }], []).disponible, null);
    assert.deepEqual(resumirCampanas(["USD", "ARS", "USD"]), { total: 3, usd: 2, ars: 1 });
    assert.equal(formatoHa(1200.5), "1.200,5");
  });

  it("la barra de un rubro usa el porcentaje sobre el costo total", () => {
    assert.ok(anchoBarraRubro(119.9, 617.4) > anchoBarraRubro(83.7, 617.4));
    assert.equal(Number(anchoBarraRubro(119.9, 617.4).toFixed(2)), 19.42);
    assert.equal(Number(anchoBarraRubro(83.7, 617.4).toFixed(2)), 13.56);
    assert.equal(anchoBarraRubro(10, 0), 0);
  });
});
