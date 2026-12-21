import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  campanaRecienCreada,
  campanasDelSelector,
  destinoCampanaCreada,
  GUIA_CAMPANA_CREADA,
  TEXTO_CAMPANA_CREADA,
} from "./navegacion";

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
    const lista = [{ id: "vieja", nombre: "Soja 26" }];
    assert.deepEqual(campanasDelSelector(lista, "vieja"), lista);
    assert.deepEqual(campanasDelSelector(lista, "nueva"), [{ id: "nueva", nombre: "Campaña nueva" }, ...lista]);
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
