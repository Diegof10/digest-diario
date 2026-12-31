import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { esUuid } from "./validar";

const raiz = join(process.cwd(), "src");

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const ruta = join(dir, nombre);
    return statSync(ruta).isDirectory() ? archivos(ruta) : [ruta];
  });
}

describe("seguridad defensiva de Mi Campaña", () => {
  it("acepta solo identificadores con forma de UUID", () => {
    assert.equal(esUuid("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1"), true);
    assert.equal(esUuid("no-es-un-id"), false);
    assert.equal(esUuid(""), false);
    assert.equal(esUuid("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1 "), false);
  });

  it("las pantallas de campaña rechazan un id que no es UUID antes de consultar", () => {
    const paginas = [
      "src/app/mi-campana/(panel)/[id]/establecimientos/page.tsx",
      "src/app/mi-campana/(panel)/[id]/cultivos/page.tsx",
      "src/app/mi-campana/(panel)/[id]/costos/page.tsx",
      "src/app/mi-campana/(panel)/[id]/comercializacion/page.tsx",
      "src/app/mi-campana/(panel)/[id]/finanzas/page.tsx",
      "src/lib/mi-campana/cargar-campana.ts",
    ];
    for (const pagina of paginas) {
      const texto = readFileSync(join(process.cwd(), pagina), "utf8");
      assert.match(texto, /esUuid/);
      assert.match(texto, /notFound/);
    }
    const detalle = readFileSync(join(process.cwd(), "src/app/mi-campana/(panel)/[id]/page.tsx"), "utf8");
    assert.match(detalle, /cargarCampana/);
  });

  it("el panel pide sesión y las rutas de Mi Campaña pasan por el refresco de sesión", () => {
    const layout = readFileSync(join(process.cwd(), "src/app/mi-campana/(panel)/layout.tsx"), "utf8");
    const proxy = readFileSync(join(process.cwd(), "src/proxy.ts"), "utf8");
    assert.match(layout, /asegurarPerfil/);
    assert.match(layout, /redirect\("\/mi-campana\/ingresar"\)/);
    assert.match(proxy, /\/mi-campana\/:path\*/);
  });

  it("el cliente no recibe la clave de servicio ni la usa el servidor de Mi Campaña", () => {
    const prohibido = ["SERVICE", "ROLE"].join("_");
    const claveServicio = ["SUPABASE", "SERVICE", "ROLE", "KEY"].join("_");
    for (const archivo of archivos(raiz)) {
      if (!/\.(ts|tsx|js|mjs)$/.test(archivo)) continue;
      if (archivo.endsWith(".test.ts")) continue;
      const texto = readFileSync(archivo, "utf8");
      assert.equal(texto.includes(prohibido) || texto.includes(claveServicio) || texto.includes("service_role"), false, archivo);
    }
    const servidor = readFileSync(join(process.cwd(), "src/lib/supabase/server.ts"), "utf8");
    assert.match(servidor, /NEXT_PUBLIC_SUPABASE_ANON_KEY/);
    assert.equal(servidor.includes("SERVICE_ROLE"), false);
  });

  it("las acciones de campaña usan la sesión y no un user_id del formulario", () => {
    const acciones = readFileSync(join(process.cwd(), "src/lib/mi-campana/acciones.ts"), "utf8");
    assert.match(acciones, /asegurarPerfil/);
    assert.equal(acciones.includes('form.get("user_id")'), false);
    assert.equal(acciones.includes('form.get("userId")'), false);
    assert.match(acciones, /eq\("user_id", userId\)/);
  });

  it("las acciones de comercialización usan la sesión y no un user_id del formulario", () => {
    const acciones = readFileSync(join(process.cwd(), "src/lib/mi-campana/acciones-comercializacion.ts"), "utf8");
    assert.match(acciones, /asegurarPerfil/);
    assert.equal(acciones.includes('form.get("user_id")'), false);
    assert.match(acciones, /eq\("user_id", userId\)/);
    const migracion = readFileSync(join(process.cwd(), "supabase/migrations/20261223180000_comercializacion_ventas.sql"), "utf8");
    assert.match(migracion, /force row level security/);
    assert.match(migracion, /reject_if_closed/);
    assert.match(migracion, /campaign_sales/);
  });

  it("las acciones de finanzas usan la sesión y no un user_id del formulario", () => {
    const acciones = readFileSync(join(process.cwd(), "src/lib/mi-campana/acciones-finanzas.ts"), "utf8");
    assert.match(acciones, /asegurarPerfil/);
    assert.equal(acciones.includes('form.get("user_id")'), false);
    assert.match(acciones, /eq\("user_id", sesionActual\.userId\)/);
    const migracion = readFileSync(join(process.cwd(), "supabase/migrations/20261231180000_finanzas_campana.sql"), "utf8");
    assert.match(migracion, /force row level security/);
    assert.match(migracion, /campaign_financings/);
    assert.match(migracion, /campaign_payment_calendars/);
    assert.match(migracion, /collection_date/);
    const ventanas = readFileSync(join(process.cwd(), "supabase/migrations/20261231190000_ventanas_cultivo_caja.sql"), "utf8");
    assert.match(ventanas, /campaign_crop_windows/);
    assert.match(ventanas, /force row level security/);
  });

  it("las acciones de claves MCP usan la sesión y no un user_id del formulario", () => {
    const acciones = readFileSync(join(process.cwd(), "src/lib/mi-campana/acciones-mcp.ts"), "utf8");
    assert.match(acciones, /asegurarPerfil/);
    assert.equal(acciones.includes('form.get("user_id")'), false);
    assert.match(acciones, /eq\("user_id", userId\)/);
    const migracion = readFileSync(join(process.cwd(), "supabase/migrations/20261224190000_mcp_api_tokens.sql"), "utf8");
    assert.match(migracion, /force row level security/);
    assert.match(migracion, /mcp_api_tokens/);
  });
});
