import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { armarCargaCampana, campanaDesdeFila, type CargaCampana } from "./armar-carga";
import { posicionesCampana, resumenPosicion } from "./comercializacion";
import { armarEstadoResultados } from "./estado-resultados";
import {
  HERRAMIENTAS_MCP,
  resumenCampanaMcp,
  simularEscenarioMcp,
} from "./mcp-herramientas";
import type { FuenteMcp } from "./mcp-datos";
import { manejarPedidoMcp } from "./mcp-servidor";
import { extraerBearer, generarClaveMcp, hashClaveMcp, hashDesdePedido } from "./mcp-tokens";
import { tableroCampana } from "./resumen";
import { simularCampana } from "./simulador";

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
      ventasDb: [
        {
          id: "venta-1",
          crop_id: SOJA,
          sale_date: "2026-12-20",
          modality: "disponible",
          quantity_tn: 4,
          currency: "USD",
          unit_price: 320,
          fixed_at: null,
          counterparty: null,
          notes: null,
        },
      ],
    },
  );
}

function fuenteMemoria(opciones: {
  hashValido: string;
  revocado?: string;
  carga: CargaCampana;
  otroHash?: string;
}): FuenteMcp {
  return {
    async verificar(hash) {
      if (opciones.revocado && hash === opciones.revocado) return false;
      return hash === opciones.hashValido;
    },
    async listarCampanas(hash) {
      if (hash !== opciones.hashValido) return null;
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
    async cargarCampana(hash, campaignId) {
      if (hash !== opciones.hashValido || campaignId !== CAMPANA) return null;
      return opciones.carga;
    },
    async precios() {
      return {
        cotizaciones: [
          {
            nombre: "Soja pizarra",
            precio: 300000,
            moneda: "ARS",
            unidad: "ARS/t",
            fuente: "CAC",
            fecha: "2026-12-24",
          },
        ],
        errores: [],
      };
    },
  };
}

async function rpc(fuente: FuenteMcp, token: string | null, body: unknown) {
  const headers = new Headers({
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
  });
  if (token) headers.set("authorization", `Bearer ${token}`);
  return manejarPedidoMcp(
    new Request("https://resumen-agrario.vercel.app/api/mcp", {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
    fuente,
  );
}

async function leerJson(respuesta: Response) {
  const texto = await respuesta.text();
  try {
    return JSON.parse(texto) as Record<string, unknown>;
  } catch {
    const data = texto
      .split("\n")
      .filter((linea) => linea.startsWith("data:"))
      .map((linea) => linea.slice(5).trim())
      .find(Boolean);
    return data ? (JSON.parse(data) as Record<string, unknown>) : { raw: texto };
  }
}

describe("claves MCP", () => {
  it("hashea el token y lee el Bearer", () => {
    const clave = generarClaveMcp();
    assert.equal(clave.token.startsWith("mc_live_"), true);
    assert.equal(clave.prefijo, clave.token.slice(0, 12));
    assert.equal(clave.hash, hashClaveMcp(clave.token));
    assert.equal(clave.hash.length, 64);
    assert.equal(extraerBearer(`Bearer ${clave.token}`), clave.token);
    assert.equal(hashDesdePedido(`Bearer ${clave.token}`), clave.hash);
    assert.equal(hashDesdePedido(null), null);
  });
});

describe("servidor MCP", () => {
  const clave = generarClaveMcp();
  const revocada = generarClaveMcp();
  const carga = cargaFixture();
  const fuente = fuenteMemoria({ hashValido: clave.hash, revocado: revocada.hash, carga });

  it("responde 401 sin token, con token inválido o revocado", async () => {
    const sin = await rpc(fuente, null, { jsonrpc: "2.0", id: 1, method: "tools/list" });
    const malo = await rpc(fuente, "mc_live_claveinvalida123456", { jsonrpc: "2.0", id: 1, method: "tools/list" });
    const baja = await rpc(fuente, revocada.token, { jsonrpc: "2.0", id: 1, method: "tools/list" });
    assert.equal(sin.status, 401);
    assert.equal(malo.status, 401);
    assert.equal(baja.status, 401);
  });

  it("completa initialize, tools/list y tools/call", async () => {
    const inicio = await rpc(fuente, clave.token, {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "0" } },
    });
    assert.equal(inicio.status, 200);
    const cuerpoInicio = await leerJson(inicio);
    assert.equal((cuerpoInicio.result as { serverInfo?: { name?: string } } | undefined)?.serverInfo?.name, "mi-campana");

    const lista = await rpc(fuente, clave.token, { jsonrpc: "2.0", id: 2, method: "tools/list" });
    assert.equal(lista.status, 200);
    const cuerpoLista = await leerJson(lista);
    const tools = ((cuerpoLista.result as { tools?: { name: string }[] } | undefined)?.tools ?? []).map((tool) => tool.name);
    assert.deepEqual(tools.sort(), [...HERRAMIENTAS_MCP].sort());
    assert.equal(tools.includes("create_cost"), false);

    const llamada = await rpc(fuente, clave.token, {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "get_campaign_summary", arguments: { campaign_id: CAMPANA } },
    });
    assert.equal(llamada.status, 200);
    const cuerpoLlamada = await leerJson(llamada);
    const texto = ((cuerpoLlamada.result as { content?: { text?: string }[] } | undefined)?.content ?? [])[0]?.text ?? "";
    const resumen = JSON.parse(texto) as { rt54: { resultadoOperativo: number } };
    const tablero = tableroCampana(carga.lotes, carga.comercial);
    assert.equal(resumen.rt54.resultadoOperativo, tablero.numeros.resultado);
  });

  it("no entrega una campaña si la clave no es la del dueño", async () => {
    const otra = generarClaveMcp();
    const respuesta = await rpc(fuente, otra.token, {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "get_campaign", arguments: { campaign_id: CAMPANA } },
    });
    assert.equal(respuesta.status, 401);
  });
});

describe("consistencia con el motor", () => {
  it("el resumen MCP coincide con RT 54 y comercialización", () => {
    const carga = cargaFixture();
    const resumen = resumenCampanaMcp(carga);
    const tablero = tableroCampana(carga.lotes, carga.comercial);
    const filas = armarEstadoResultados({
      ingresos: tablero.numeros.ingresos!,
      directos: tablero.numeros.directos!,
      alquiler: tablero.numeros.alquiler!,
      comercializacion: tablero.numeros.comercializacion!,
      indirectos: tablero.numeros.indirectos!,
      hectareas: tablero.numeros.hectareas!,
    });
    assert.ok(resumen.rt54);
    assert.equal(resumen.rt54?.ingresos, tablero.numeros.ingresos);
    assert.equal(resumen.rt54?.resultadoOperativo, tablero.numeros.resultado);
    assert.equal(resumen.rt54?.resultadoBruto, tablero.numeros.margen);
    assert.equal(resumen.rt54?.filas[0]?.usd, filas[0]?.usd);
    assert.ok(resumen.comercializacion && "desvio" in resumen.comercializacion);
    const posiciones = posicionesCampana(carga.lotes, carga.ventas, carga.tasaGeneral);
    if ("posicion" in resumen.comercializacion && resumen.comercializacion.posicion) {
      assert.equal(resumen.comercializacion.posicion.desvioUsd, resumenPosicion(posiciones).desvioUsd);
    }
  });

  it("la simulación MCP usa el mismo motor que el simulador", () => {
    const carga = cargaFixture();
    const mcp = simularEscenarioMcp(carga, { modo: "posicion_actual", rindePct: -10, precioPct: 5, costosPct: 0 });
    const motor = simularCampana(carga.lotes, { rindePct: -10, precioPct: 5, costosPct: 0 }, carga.comercial, "posicion");
    assert.equal("totales" in mcp ? mcp.totales?.resultado : null, motor.totales.resultado);
    assert.equal("simulado" in mcp ? mcp.simulado?.resultadoOperativo : null, motor.totales.resultado);
    assert.ok("estimado" in mcp && mcp.estimado);
    assert.ok("diferencia" in mcp && mcp.diferencia);
  });
});

describe("migración MCP", () => {
  it("guarda solo el hash, fuerza RLS y no acepta user_id desde el RPC", () => {
    const sql = readFileSync(join(process.cwd(), "supabase/migrations/20261224190000_mcp_api_tokens.sql"), "utf8");
    assert.match(sql, /token_hash text not null unique/);
    assert.match(sql, /force row level security/);
    assert.match(sql, /security definer/);
    assert.match(sql, /mcp_usuario_token\(p_token_hash\)/);
    assert.equal(sql.includes("p_user_id"), false);
    const ruta = readFileSync(join(process.cwd(), "src/app/api/mcp/route.ts"), "utf8");
    const datos = readFileSync(join(process.cwd(), "src/lib/mi-campana/mcp-datos.ts"), "utf8");
    assert.match(ruta, /manejarPedidoMcp/);
    assert.match(datos, /NEXT_PUBLIC_SUPABASE_ANON_KEY|crearClienteAnonimo/);
    assert.equal(datos.includes(["SERVICE", "ROLE"].join("_")), false);
  });
});
