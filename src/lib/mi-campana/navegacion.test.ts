import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  agruparCampanasSelector,
  campanaPorDefecto,
  campanaRecienCreada,
  campanasDelSelector,
  destinoCampanaCreada,
  etiquetaEstadoCampana,
  GUIA_CAMPANA_CREADA,
  hrefCambioCampana,
  hrefModuloCampana,
  hrefResumenCampana,
  idCampanaEnShell,
  navegacionPendiente,
  TEXTO_CAMPANA_CREADA,
  textoOpcionCampana,
  type CampanaSelector,
} from "./navegacion";

const abierta: CampanaSelector = { id: "trigo", nombre: "2027 trigo", estado: "active" };
const cerrada: CampanaSelector = { id: "diego", nombre: "diego ferrari", estado: "closed" };
const borrador: CampanaSelector = { id: "nueva", nombre: "Maíz 26", estado: "draft" };

describe("navegación después de crear una campaña", () => {
  it("redirige a la campaña nueva con el aviso de confirmación", () => {
    assert.equal(destinoCampanaCreada("abc"), "/mi-campana/abc?creada=1");
    assert.equal(campanaRecienCreada("1"), true);
    assert.equal(campanaRecienCreada(["1"]), true);
    assert.equal(campanaRecienCreada(undefined), false);
    assert.equal(campanaRecienCreada("0"), false);
    assert.equal(TEXTO_CAMPANA_CREADA, "Campaña creada correctamente");
    assert.match(GUIA_CAMPANA_CREADA, /campos y los lotes/);
  });

  it("mantiene la campaña de la URL en el selector aunque el listado todavía no la tenga", () => {
    const lista = [abierta];
    assert.deepEqual(campanasDelSelector(lista, "trigo"), lista);
    assert.deepEqual(campanasDelSelector(lista, "nueva"), [{ id: "nueva", nombre: "Campaña nueva", estado: "draft" }, ...lista]);
    assert.deepEqual(campanasDelSelector(lista, null), lista);
  });

  it("las acciones de campaña revalidan el layout del panel antes de redirigir", () => {
    const acciones = readFileSync(join(process.cwd(), "src/lib/mi-campana/acciones.ts"), "utf8");
    assert.match(acciones, /revalidatePath\("\/mi-campana", "layout"\)/);
    assert.match(acciones, /destinoCampanaCreada/);
    for (const nombre of ["crearCampana", "editarCampana", "cerrarCampana", "reabrirCampana"]) {
      const inicio = acciones.indexOf(`export async function ${nombre}`);
      assert.ok(inicio >= 0, nombre);
      const siguiente = acciones.indexOf("export async function ", inicio + 1);
      const cuerpo = acciones.slice(inicio, siguiente === -1 ? undefined : siguiente);
      assert.match(cuerpo, /refrescarCampanas/, nombre);
      assert.match(cuerpo, /redirect\(/, nombre);
      assert.ok(cuerpo.indexOf("refrescarCampanas") < cuerpo.indexOf("redirect("), nombre);
    }
  });
});

describe("navegación del panel según la campaña abierta", () => {
  const campanas = [abierta, cerrada];

  it("el resumen y los módulos conservan la campaña de la ruta, aunque esté cerrada", () => {
    assert.equal(hrefResumenCampana("/mi-campana/diego/costos", campanas), "/mi-campana/diego");
    assert.equal(hrefResumenCampana("/mi-campana/diego", campanas), "/mi-campana/diego");
    assert.equal(hrefModuloCampana("/mi-campana/diego/costos", campanas, "establecimientos"), "/mi-campana/diego/establecimientos");
    assert.equal(hrefModuloCampana("/mi-campana/diego/resultados", campanas, "simulador"), "/mi-campana/diego/simulador");
    assert.equal(hrefModuloCampana("/mi-campana/diego/costos", campanas, "comercializacion"), "/mi-campana/diego/comercializacion");
    assert.equal(hrefModuloCampana("/mi-campana/diego/costos", campanas, "finanzas"), "/mi-campana/diego/finanzas");
    assert.equal(hrefCambioCampana("/mi-campana/trigo/finanzas", "diego"), "/mi-campana/diego/finanzas");
    assert.equal(idCampanaEnShell("/mi-campana/diego/cultivos", campanas), "diego");
  });

  it("sin id en la ruta, el resumen va a la campaña abierta por defecto", () => {
    assert.equal(campanaPorDefecto(campanas)?.id, "trigo");
    assert.equal(campanaPorDefecto([cerrada, abierta])?.id, "trigo");
    assert.equal(campanaPorDefecto([cerrada])?.id, "diego");
    assert.equal(hrefResumenCampana("/mi-campana/campanas", campanas), "/mi-campana/trigo");
    assert.equal(hrefResumenCampana("/mi-campana/nueva", campanas), "/mi-campana/trigo");
    assert.equal(hrefResumenCampana("/mi-campana", campanas), "/mi-campana/trigo");
    assert.equal(hrefResumenCampana("/mi-campana/campanas", []), "/mi-campana");
    assert.equal(idCampanaEnShell("/mi-campana/asistente", campanas, "diego"), "diego");
    assert.equal(hrefCambioCampana("/mi-campana/trigo/costos", "diego"), "/mi-campana/diego/costos");
    assert.equal(hrefCambioCampana("/mi-campana/asistente", "diego"), "/mi-campana/asistente");
  });

  it("el indicador de carga se apaga cuando la ruta ya cambió, aunque haya habido un redirect", () => {
    assert.equal(navegacionPendiente("/mi-campana/trigo/cultivos", "/mi-campana/trigo", "/mi-campana/trigo"), true);
    assert.equal(navegacionPendiente("/mi-campana/campanas", "/mi-campana/trigo/cultivos", "/mi-campana/trigo"), false);
    assert.equal(navegacionPendiente("/mi-campana/trigo/cultivos", "/mi-campana/trigo/cultivos", "/mi-campana/trigo"), false);
    assert.equal(navegacionPendiente(null, "/mi-campana/trigo/cultivos", "/mi-campana/trigo"), false);
    const shell = readFileSync(join(process.cwd(), "src/components/mi-campana/AppShell.tsx"), "utf8");
    assert.match(shell, /navegacionPendiente\(destino, pathname, origen\)/);
    assert.match(shell, /pathname !== rutaVista/);
  });

  it("distingue campañas abiertas y cerradas en el selector", () => {
    assert.equal(etiquetaEstadoCampana("closed"), "Cerrada");
    assert.equal(etiquetaEstadoCampana("active"), "Activa");
    assert.equal(etiquetaEstadoCampana("draft"), "Borrador");
    assert.equal(textoOpcionCampana(cerrada), "diego ferrari (Cerrada)");
    assert.equal(textoOpcionCampana(abierta), "2027 trigo");
    assert.deepEqual(agruparCampanasSelector([abierta, cerrada, borrador]), {
      abiertas: [abierta, borrador],
      cerradas: [cerrada],
    });
  });

  it("el layout del panel lee el estado de cada campaña", () => {
    const layout = readFileSync(join(process.cwd(), "src/app/mi-campana/(panel)/layout.tsx"), "utf8");
    const shell = readFileSync(join(process.cwd(), "src/components/mi-campana/AppShell.tsx"), "utf8");
    assert.match(layout, /select\("id, name, status, start_date, end_date, base_currency"\)/);
    assert.match(shell, /hrefResumenCampana/);
    assert.match(shell, />\s*Campaña\s*</);
    assert.equal(shell.includes("Campaña activa"), false);
    assert.equal(shell.includes("/mi-campana/campanas"), false);
    assert.equal(shell.includes("Elegí una campaña"), false);
    const selector = readFileSync(join(process.cwd(), "src/components/mi-campana/SelectorCampana.tsx"), "utf8");
    assert.match(selector, /\+ Nueva campaña/);
    assert.match(selector, /Escape/);
  });
});
