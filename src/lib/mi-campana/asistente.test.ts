import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { ETIQUETAS_KPI_RT54, itemsKpiRt54 } from "@/components/mi-campana/KpisRt54";
import { armarCargaCampana, campanaDesdeFila, type CargaCampana } from "./armar-carga";
import {
  ErrorGemini,
  manejarChatAsistente,
  MENSAJE_CLAVE_GEMINI,
  MENSAJE_CUOTA_GEMINI,
  MENSAJE_MODELO_GEMINI,
  MENSAJE_SIN_GEMINI,
  modeloGemini,
  ocultarIdsInternos,
  promptSistema,
  reiniciarLimiteChat,
  type GenerarGemini,
} from "./asistente-chat";
import { DECLARACIONES_HERRAMIENTAS, ejecutarHerramientaLectura, type FuenteLectura } from "./asistente-herramientas";
import { resumenCampanaMcp } from "./mcp-herramientas";
import { tableroCampana } from "./resumen";

const CAMPANA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const SOJA = "11111111-1111-4111-8111-111111111111";
const LOTE = "22222222-2222-4222-8222-222222222222";

function cargaFixture(): CargaCampana {
  return armarCargaCampana(
    campanaDesdeFila({
      id: CAMPANA,
      name: "Soja 26",
      start_date: "2026-07-01",
      end_date: "2027-06-30",
      base_currency: "USD",
      status: "active",
    }),
    {
      campos: [{ id: "campo-1", name: "La Esperanza" }],
      lotes: [
        {
          id: LOTE,
          name: "Lote 1",
          hectares: 10,
          tenure_type: "own",
          campaign_farm_id: "campo-1",
          rent_unit: null,
          rent_amount: null,
          rent_currency: null,
          rent_qq_per_ha: null,
          rent_price_used: null,
          rent_price_currency: null,
          rent_price_date: null,
          rent_crop_id: null,
        },
      ],
      cultivos: [{ id: SOJA, name: "Soja" }],
      planes: [
        {
          id: "plan-1",
          campaign_field_id: LOTE,
          crop_id: SOJA,
          expected_yield: 10,
          expected_price: 300,
          price_currency: "USD",
        },
      ],
      costos: [{ id: "costo-1", cost_class: "direct", currency: "USD", exchange_rate: null, rate_effective_date: null }],
      asignaciones: [{ cost_id: "costo-1", campaign_field_id: LOTE, allocated_amount: 1000 }],
      tasas: [],
      lineasCosto: [],
      ajustesFlete: [],
      tramosFlete: [],
      ventasDb: [],
    },
  );
}

function fuenteFixture(carga: CargaCampana): FuenteLectura {
  return {
    async listarCampanas() {
      return [
        {
          id: CAMPANA,
          nombre: "Soja 26",
          estado: "active",
          inicio: "2026-07-01",
          fin: "2027-06-30",
          moneda: "USD",
          superficie: 10,
          cultivos: ["Soja"],
        },
      ];
    },
    async cargarCampana(id) {
      return id === CAMPANA ? carga : null;
    },
    async precios() {
      return { cotizaciones: [], errores: [] };
    },
  };
}

function pedido(body: unknown) {
  return new Request("http://127.0.0.1/api/mi-campana/asistente/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("tarjetas KPI RT 54", () => {
  it("pone el resultado operativo primero a la izquierda", () => {
    const items = itemsKpiRt54({
      hay: true,
      hectareas: 10,
      ingresos: 3000,
      costosProduccion: 1000,
      resultadoBruto: 2000,
      gastos: 0,
      resultado: 2000,
      resultadoPct: 66.6,
      ha: (valor) => `${valor}`,
      usd: (valor) => (valor == null ? "s/d" : `USD ${valor}`),
    });
    assert.deepEqual(
      items.map((item) => item.etiqueta),
      [...ETIQUETAS_KPI_RT54],
    );
    assert.equal(items[0]?.etiqueta, "Resultado operativo (EBITDA)");
    assert.equal(items[0]?.hero, true);
    assert.equal(items[0]?.anillo, 66.6);
    assert.equal(items[0]?.etiqueta.startsWith("="), false);
  });

  it("deja la columna ancha en la primera tarjeta KPI", () => {
    const css = readFileSync(join(process.cwd(), "src/app/mi-campana/campana.css"), "utf8");
    assert.match(css, /\.mc-kpis-hero \{\s*grid-template-columns: minmax\(0, 1\.35fr\) repeat\(4, minmax\(0, 1fr\)\);/);
    assert.equal(css.includes("grid-template-columns: 1fr 1fr 1fr 1fr 1.35fr"), false);
  });
});

describe("chat del asistente", () => {
  it("usa gemini-3.5-flash-lite si no hay GEMINI_MODEL", () => {
    const previo = process.env.GEMINI_MODEL;
    delete process.env.GEMINI_MODEL;
    assert.equal(modeloGemini(), "gemini-3.5-flash-lite");
    if (previo == null) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = previo;
  });

  it("responde 401 sin sesión", async () => {
    reiniciarLimiteChat();
    const respuesta = await manejarChatAsistente(pedido({ messages: [{ role: "user", content: "Hola" }] }), {
      sesion: async () => null,
      claveLista: () => true,
      generar: async () => ({ role: "model", parts: [{ text: "no" }] }),
    });
    assert.equal(respuesta.status, 401);
  });

  it("responde 503 amigable si falta GEMINI_API_KEY", async () => {
    reiniciarLimiteChat();
    const carga = cargaFixture();
    const respuesta = await manejarChatAsistente(pedido({ messages: [{ role: "user", content: "Hola" }] }), {
      sesion: async () => ({ userId: "user-1", fuente: fuenteFixture(carga) }),
      claveLista: () => false,
      generar: async () => ({ role: "model", parts: [{ text: "no" }] }),
    });
    assert.equal(respuesta.status, 503);
    const json = (await respuesta.json()) as { error: string };
    assert.equal(json.error, MENSAJE_SIN_GEMINI);
  });

  it("rechaza un historial inválido", async () => {
    reiniciarLimiteChat();
    const respuesta = await manejarChatAsistente(pedido({ messages: [] }), {
      sesion: async () => ({ userId: "user-2", fuente: fuenteFixture(cargaFixture()) }),
      claveLista: () => true,
    });
    assert.equal(respuesta.status, 400);
  });

  it("el loop mockeado llama a las herramientas reales del motor", async () => {
    reiniciarLimiteChat();
    const carga = cargaFixture();
    let llamadas = 0;
    const generar: GenerarGemini = async ({ contents }) => {
      llamadas += 1;
      const ultima = contents.at(-1);
      if (ultima?.parts.some((parte) => parte.functionResponse)) {
        const resumen = ultima.parts[0]?.functionResponse?.response as { result?: { tablas?: { filas?: string[][] }[] } };
        const operativo = resumen.result?.tablas?.[0]?.filas?.at(-1)?.[1] ?? "";
        return { role: "model", parts: [{ text: `El resultado operativo es ${operativo}.` }] };
      }
      return {
        role: "model",
        parts: [{ functionCall: { name: "get_campaign_summary", args: {} } }],
      };
    };
    const respuesta = await manejarChatAsistente(
      pedido({ campaign_id: CAMPANA, messages: [{ role: "user", content: "¿Cómo viene mi resultado operativo?" }] }),
      {
        sesion: async () => ({ userId: "user-3", fuente: fuenteFixture(carga) }),
        claveLista: () => true,
        generar,
      },
    );
    assert.equal(respuesta.status, 200);
    const json = (await respuesta.json()) as { texto: string; herramientas: string[]; tablas: { filas: string[][] }[] };
    const esperado = tableroCampana(carga.lotes, carga.comercial).numeros.resultado;
    assert.equal(json.herramientas[0], "get_campaign_summary");
    assert.ok(json.tablas[0]?.filas.at(-1)?.[1]?.includes("USD"));
    assert.match(json.texto, /USD/);
    assert.equal(typeof esperado, "number");
    assert.equal(llamadas, 2);
    const directo = await ejecutarHerramientaLectura("get_campaign_summary", {}, fuenteFixture(carga), CAMPANA);
    assert.deepEqual(directo, resumenCampanaMcp(carga));
  });

  it("declara herramientas compatibles con Gemini v1beta", () => {
    for (const herramienta of DECLARACIONES_HERRAMIENTAS) {
      if (herramienta.name === "list_campaigns" || herramienta.name === "get_market_prices") {
        assert.equal("parameters" in herramienta, false, herramienta.name);
        continue;
      }
      assert.equal("parameters" in herramienta, true, herramienta.name);
      if (!("parameters" in herramienta)) continue;
      assert.equal(herramienta.parameters.type, "OBJECT");
      assert.ok(Object.keys(herramienta.parameters.properties).length > 0, herramienta.name);
      for (const propiedad of Object.values(herramienta.parameters.properties)) {
        assert.ok(propiedad.type === "STRING" || propiedad.type === "NUMBER", herramienta.name);
        if ("enum" in propiedad) assert.equal(propiedad.type, "STRING");
      }
    }
  });

  it("el prompt exige el orden RT 54 y no pone el UUID de la campaña", () => {
    const prompt = promptSistema("Soja 26");
    assert.match(prompt, /Ingresos brutos/);
    assert.match(prompt, /Costos de producción/);
    assert.match(prompt, /Resultado bruto/);
    assert.match(prompt, /Gastos de comercialización/);
    assert.match(prompt, /Gastos de administración/);
    assert.match(prompt, /Resultado operativo/);
    assert.match(prompt, /Soja 26/);
    assert.equal(prompt.includes(CAMPANA), false);
    assert.match(prompt, /Nunca muestres identificadores internos/);
    assert.match(prompt, /No reescribas tablas/);
    assert.equal(ocultarIdsInternos(`campaña ${CAMPANA}`).includes(CAMPANA), false);
    assert.equal(ocultarIdsInternos(`El lote ${LOTE} rinde bien.`), "El lote rinde bien.");
    assert.equal(ocultarIdsInternos(`Campaña Soja 26 (${CAMPANA}).`).includes("esa campaña"), false);
  });

  it("sin UUID en el prompt, el chat usa la campaña seleccionada aunque la herramienta no mande el id", async () => {
    reiniciarLimiteChat();
    const carga = cargaFixture();
    let systemVisto = "";
    const generar: GenerarGemini = async ({ system, contents }) => {
      systemVisto = system;
      const ultima = contents.at(-1);
      if (ultima?.parts.some((parte) => parte.functionResponse)) {
        const resumen = ultima.parts[0]?.functionResponse?.response as { result?: { tablas?: { titulo?: string; filas?: string[][] }[] } };
        return { role: "model", parts: [{ text: `${resumen.result?.tablas?.[0]?.titulo}: ${resumen.result?.tablas?.[0]?.filas?.at(-1)?.[1]}` }] };
      }
      return { role: "model", parts: [{ functionCall: { name: "get_campaign_summary", args: {} } }] };
    };
    const respuesta = await manejarChatAsistente(
      pedido({ campaign_id: CAMPANA, messages: [{ role: "user", content: "¿Cómo viene el resultado?" }] }),
      {
        sesion: async () => ({ userId: "user-contexto", fuente: fuenteFixture(carga) }),
        claveLista: () => true,
        generar,
      },
    );
    assert.equal(respuesta.status, 200);
    const json = (await respuesta.json()) as { texto: string };
    assert.equal(systemVisto.includes(CAMPANA), false);
    assert.match(systemVisto, /Soja 26/);
    assert.match(json.texto, /Soja 26/);
    const porNombre = await ejecutarHerramientaLectura("get_campaign_summary", { campaign_id: "Soja 26" }, fuenteFixture(carga), null);
    assert.deepEqual(porNombre, resumenCampanaMcp(carga));
  });

  it("traduce errores 401, 403, 429 y 404 de Gemini", async () => {
    const casos = [
      { status: 401, http: 502, error: MENSAJE_CLAVE_GEMINI, user: "user-401" },
      { status: 403, http: 502, error: MENSAJE_CLAVE_GEMINI, user: "user-403" },
      { status: 429, http: 429, error: MENSAJE_CUOTA_GEMINI, user: "user-429" },
      { status: 404, http: 502, error: MENSAJE_MODELO_GEMINI, user: "user-404" },
    ];
    for (const caso of casos) {
      reiniciarLimiteChat();
      const respuesta = await manejarChatAsistente(pedido({ messages: [{ role: "user", content: "Hola" }] }), {
        sesion: async () => ({ userId: caso.user, fuente: fuenteFixture(cargaFixture()) }),
        claveLista: () => true,
        generar: async () => {
          throw new ErrorGemini(caso.status);
        },
      });
      assert.equal(respuesta.status, caso.http, String(caso.status));
      const json = (await respuesta.json()) as { error: string };
      assert.equal(json.error, caso.error);
    }
  });
});
