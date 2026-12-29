import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { manejarChatAsistente, reiniciarLimiteChat, type GenerarGemini } from "./asistente-chat";
import { simularEscenarioMcp } from "./mcp-herramientas";
import { comentarioConMontosValidos, montosDeHerramientas, quitarTablasMarkdown, tablasDeHerramienta, usdChat } from "./asistente-tablas";
import { armarCargaCampana, campanaDesdeFila, type CargaCampana } from "./armar-carga";
import type { FuenteLectura } from "./asistente-herramientas";

const CAMPANA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const SOJA = "11111111-1111-4111-8111-111111111111";
const LOTE = "22222222-2222-4222-8222-222222222222";

function cargaFixture(): CargaCampana {
  return armarCargaCampana(
    campanaDesdeFila({
      id: CAMPANA,
      name: "don mateo",
      start_date: "2026-07-01",
      end_date: "2027-06-30",
      base_currency: "USD",
      status: "active",
    }),
    {
      campos: [{ id: "campo-1", name: "don mateo" }],
      lotes: [{
        id: LOTE,
        name: "don mateo",
        hectares: 500,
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
      }],
      cultivos: [{ id: SOJA, name: "Soja" }],
      planes: [{ id: "plan-1", campaign_field_id: LOTE, crop_id: SOJA, expected_yield: 35, expected_price: 327, price_currency: "USD" }],
      costos: [],
      asignaciones: [],
      tasas: [],
      lineasCosto: [
        { crop_key: "soja", campaign_field_id: LOTE, group_kind: "direct", classification: "labores", name: "Labores", mode: "quantity", input_unit: "ha", dose_per_ha: 1, unit_cost_usd: 249737.75 / 500, percent_rate: null, sort_order: 1 },
        { crop_key: "soja", campaign_field_id: LOTE, group_kind: "commercial", classification: "gastos", name: "Comercialización", mode: "income_percent", input_unit: "%", dose_per_ha: null, unit_cost_usd: null, percent_rate: (59018.88 / 572250) * 100, sort_order: 2 },
      ],
      ajustesFlete: [],
      tramosFlete: [],
      ventasDb: [],
    },
  );
}

function fuente(carga: CargaCampana): FuenteLectura {
  return {
    async listarCampanas() {
      return [{ id: CAMPANA, nombre: "don mateo", estado: "active", inicio: null, fin: null, moneda: "USD", superficie: 500, cultivos: ["Soja"] }];
    },
    async cargarCampana(id) {
      return id === CAMPANA ? carga : null;
    },
    async precios() {
      return { cotizaciones: [], errores: [] };
    },
  };
}

describe("tablas del chat", () => {
  it("la tabla de simulación coincide con la salida de la herramienta", () => {
    const carga = cargaFixture();
    const salida = simularEscenarioMcp(carga, { rindePct: -10 });
    const tablas = tablasDeHerramienta("simulate_crop_scenario", salida, { rinde_pct: -10 });
    assert.equal(tablas.length, 1);
    assert.deepEqual(tablas[0]?.columnas, ["Concepto", "Estimado", "Simulado", "Diferencia"]);
    const comercial = tablas[0]?.filas.find((fila) => fila[0] === "(−) Gastos de comercialización");
    assert.equal(comercial?.[1], usdChat(salida.estimado?.gastosComercializacion));
    assert.equal(comercial?.[2], usdChat(salida.simulado?.gastosComercializacion));
    assert.equal(comercial?.[3], usdChat(salida.diferencia?.gastosComercializacion));
    assert.match(tablas[0]?.titulo ?? "", /rinde -10/);
  });

  it("descarta la tabla markdown inventada por el modelo y un monto que no sale de la herramienta", async () => {
    reiniciarLimiteChat();
    const carga = cargaFixture();
    const generar: GenerarGemini = async ({ contents }) => {
      const ultima = contents.at(-1);
      if (ultima?.parts.some((parte) => parte.functionResponse)) {
        return {
          role: "model",
          parts: [{
            text: "| Concepto | Estimado |\n| --- | --- |\n| Comercialización | USD 5.3116,99 |\n\nLa comercialización simulada queda en USD 5.3116,99.",
          }],
        };
      }
      return { role: "model", parts: [{ functionCall: { name: "simulate_crop_scenario", args: { rinde_pct: -10 } } }] };
    };
    const respuesta = await manejarChatAsistente(
      new Request("http://127.0.0.1/api/mi-campana/asistente/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ campaign_id: CAMPANA, messages: [{ role: "user", content: "Si el rinde baja 10%" }] }),
      }),
      {
        sesion: async () => ({ userId: "user-tabla", fuente: fuente(carga) }),
        claveLista: () => true,
        generar,
      },
    );
    assert.equal(respuesta.status, 200);
    const json = (await respuesta.json()) as { texto: string; tablas: { filas: string[][] }[] };
    assert.equal(json.texto.includes("|"), false);
    assert.equal(json.texto.includes("5.3116"), false);
    assert.equal(json.texto, "Los importes de esta respuesta están en la tabla.");
    const salida = simularEscenarioMcp(carga, { rindePct: -10 });
    const comercial = json.tablas[0]?.filas.find((fila) => fila[0] === "(−) Gastos de comercialización");
    assert.equal(comercial?.[2], usdChat(salida.simulado?.gastosComercializacion));
  });

  it("quita tablas markdown y detecta montos ajenos", () => {
    assert.equal(quitarTablasMarkdown("Hola\n| a | b |\n| 1 | 2 |\nChau"), "Hola\nChau");
    const permitidos = montosDeHerramientas([{ gastos: 59018.88 }]);
    assert.equal(comentarioConMontosValidos("Baja a USD 53.116,99.", permitidos), "Los importes de esta respuesta están en la tabla.");
    assert.equal(comentarioConMontosValidos("Queda en USD 59.018,88.", permitidos), "Queda en USD 59.018,88.");
  });
});
