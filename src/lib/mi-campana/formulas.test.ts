import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { convertARSToUSD } from "@/lib/economics/conversions";
import { FUENTE_A3500 } from "@/lib/economics/types";
import { asignarCosto } from "@/lib/economics/costs";
import { armarCargaCampana, campanaDesdeFila, type CargaCampana } from "./armar-carga";
import { posicionCultivo } from "./comercializacion";
import { costoSeguroHa, desgloseFlete } from "./estructura";
import { armarEstadoResultados, rt54DeFilas } from "./estado-resultados";
import { resumenCampanaMcp, simularEscenarioMcp } from "./mcp-herramientas";
import { armarResultados } from "./operacion";
import { tableroCampana } from "./resumen";
import { lotesConEstructura } from "./cargar-campana";
import { simularCampana, type LoteSimulable } from "./simulador";

const CAMPANA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const SOJA = "11111111-1111-4111-8111-111111111111";
const LOTE = "22222222-2222-4222-8222-222222222222";

function cargaDonMateo(): CargaCampana {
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
      lotes: [
        {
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
        },
      ],
      cultivos: [{ id: SOJA, name: "Soja" }],
      planes: [
        {
          id: "plan-1",
          campaign_field_id: LOTE,
          crop_id: SOJA,
          expected_yield: 35,
          expected_price: 327,
          price_currency: "USD",
        },
      ],
      costos: [],
      asignaciones: [],
      tasas: [],
      lineasCosto: [
        {
          crop_key: "soja",
          campaign_field_id: LOTE,
          group_kind: "direct",
          classification: "labores",
          name: "Costos de producción",
          mode: "quantity",
          input_unit: "ha",
          dose_per_ha: 1,
          unit_cost_usd: 249737.75 / 500,
          percent_rate: null,
          sort_order: 1,
        },
        {
          crop_key: "soja",
          campaign_field_id: LOTE,
          group_kind: "commercial",
          classification: "gastos",
          name: "Comercialización",
          mode: "quantity",
          input_unit: "ha",
          dose_per_ha: 1,
          unit_cost_usd: 59018.88 / 500,
          percent_rate: null,
          sort_order: 2,
        },
      ],
      ajustesFlete: [],
      tramosFlete: [],
      ventasDb: [],
    },
  );
}

describe("caso don mateo y fórmulas de Mi Campaña", () => {
  it("el ingreso de 500 ha a 35 qq/ha y USD 327/tn es 572.250", () => {
    assert.equal(500 * (35 / 10) * 327, 572250);
  });

  it("la herramienta de resumen coincide con el estado RT 54 de la pantalla", () => {
    const carga = cargaDonMateo();
    const calculo = armarResultados(lotesConEstructura(carga.lotes));
    const fila = calculo.filas[0];
    assert.equal(fila.ingreso, 572250);
    assert.equal(fila.directos, 249737.75);
    const tablero = tableroCampana(carga.lotes, carga.comercial);
    const pantalla = armarEstadoResultados({
      ingresos: tablero.numeros.ingresos!,
      directos: tablero.numeros.directos!,
      alquiler: tablero.numeros.alquiler!,
      comercializacion: tablero.numeros.comercializacion!,
      indirectos: tablero.numeros.indirectos!,
      hectareas: tablero.numeros.hectareas!,
    });
    const resumen = resumenCampanaMcp(carga);
    assert.equal(resumen.rt54?.ingresos, 572250);
    assert.equal(resumen.rt54?.costosProduccion, 249737.75);
    assert.equal(resumen.rt54?.resultadoBruto, 322512.25);
    assert.equal(resumen.rt54?.gastosComercializacion, 59018.88);
    assert.equal(resumen.rt54?.resultadoOperativo, 263493.37);
    assert.equal(resumen.rt54?.resultadoOperativo, tablero.numeros.resultado);
    assert.equal(resumen.rt54?.resultadoOperativo, pantalla.at(-1)?.usd);
    assert.equal(resumen.rt54?.resultadoBruto, fila.ingreso - fila.directos - fila.alquiler);
    assert.notEqual(resumen.rt54?.resultadoBruto, fila.ingreso - fila.comercializacion - fila.directos);
  });

  it("si el rinde baja 10%, la simulación muestra estimado, simulado y diferencia con el mismo motor", () => {
    const carga = cargaDonMateo();
    const mcp = simularEscenarioMcp(carga, { rindePct: -10 });
    const estimado = simularCampana(carga.lotes, { rindePct: 0, precioPct: 0, costosPct: 0 });
    const simulado = simularCampana(carga.lotes, { rindePct: -10, precioPct: 0, costosPct: 0 });
    assert.equal(mcp.estimado?.ingresos, 572250);
    assert.equal(mcp.simulado?.ingresos, 515025);
    assert.equal(mcp.estimado?.resultadoOperativo, rt54DeFilas(estimado.filas)?.resultadoOperativo);
    assert.equal(mcp.simulado?.resultadoOperativo, rt54DeFilas(simulado.filas)?.resultadoOperativo);
    assert.equal(mcp.diferencia?.ingresos, 515025 - 572250);
    assert.equal(mcp.simulado?.resultadoBruto, mcp.simulado!.ingresos - mcp.simulado!.costosProduccion);
    assert.equal(
      mcp.simulado?.resultadoOperativo,
      mcp.simulado!.resultadoBruto - mcp.simulado!.gastosComercializacion - mcp.simulado!.gastosAdministracion,
    );
  });

  it("convierte quintales, pesos A3500, seguro y flete con cuentas a mano", () => {
    assert.equal((35 * 500) / 10, 1750);
    const tasa = { tasa: 1000, fecha: "2026-12-15", unidad: "ARS/USD" as const, fuente: FUENTE_A3500 };
    assert.equal(convertARSToUSD(327000, tasa), 327);
    assert.equal(costoSeguroHa(35, 32.7, 3.9), 35 * 32.7 * 0.039);
    const flete = desgloseFlete({ km: 15, largoArsTn: 29925, tc: 1618, rindeQq: 35 });
    assert.ok(flete);
    assert.ok(Math.abs(flete.usdHa - ((8769.59 + 29925) / 1618) * 3.5) < 1e-9);
  });

  it("el alquiler fijo no sigue al precio y el de qq/ha sí", () => {
    const base: LoteSimulable = {
      id: "l1",
      planId: "p1",
      nombre: "don mateo",
      campo: "don mateo",
      hectareas: 100,
      cultivo: "Soja",
      tenencia: "rented",
      rindeQqHa: 40,
      precio: 350,
      monedaPrecio: "USD",
      tasaPrecio: null,
      directos: [],
      indirectos: [],
      estructura: null,
      alquiler: {
        unidad: "per_ha",
        importe: 80,
        moneda: "USD",
        qqHa: null,
        precio: null,
        monedaPrecio: null,
        fecha: null,
        grano: null,
        tasa: null,
      },
    };
    const fijo = simularCampana([base], { rindePct: 0, precioPct: 10, costosPct: 0 });
    const quintales = simularCampana(
      [
        {
          ...base,
          alquiler: {
            unidad: "per_qq_ha",
            importe: null,
            moneda: null,
            qqHa: 10,
            precio: 350,
            monedaPrecio: "USD",
            fecha: "2026-12-18",
            grano: "Soja",
            tasa: null,
          },
        },
      ],
      { rindePct: 0, precioPct: 10, costosPct: 0 },
    );
    assert.equal(fijo.filas[0].alquiler, 8000);
    assert.equal(Math.round(quintales.filas[0].alquiler), 38500);
  });

  it("los cuatro repartos cierran y el remanente no se inventa", () => {
    const hectareas = asignarCosto({
      importeOriginal: 300,
      moneda: "USD",
      metodo: "por_hectareas",
      baseHectareas: 150,
      destinos: [
        { id: "a", hectareas: 100 },
        { id: "b", hectareas: 50 },
      ],
    });
    assert.equal(hectareas.asignado[0].importe, 200);
    assert.equal(hectareas.asignado[1].importe, 100);
    assert.equal(hectareas.otros, 0);

    const produccion = asignarCosto({
      importeOriginal: 300,
      moneda: "USD",
      metodo: "por_produccion",
      baseProduccionQq: 300,
      destinos: [
        { id: "a", produccionQq: 200 },
        { id: "b", produccionQq: 100 },
      ],
    });
    assert.equal(produccion.asignado[0].importe, 200);
    assert.equal(produccion.otros, 0);

    const porcentaje = asignarCosto({
      importeOriginal: 300,
      moneda: "USD",
      metodo: "porcentaje_manual",
      destinos: [
        { id: "a", porcentaje: 60 },
        { id: "b", porcentaje: 40 },
      ],
    });
    assert.equal(porcentaje.asignado[0].importe, 180);
    assert.equal(porcentaje.otros, 0);

    const directa = asignarCosto({
      importeOriginal: 300,
      moneda: "USD",
      metodo: "directa",
      destinos: [{ id: "a", importe: 300 }],
    });
    assert.equal(directa.asignado[0].importe, 300);

    const parcial = asignarCosto({
      importeOriginal: 300,
      moneda: "USD",
      metodo: "por_hectareas",
      baseHectareas: 150,
      destinos: [{ id: "a", hectareas: 100 }],
    });
    assert.equal(parcial.asignado[0].importe, 200);
    assert.equal(parcial.otros, 100);
  });

  it("las ventas no cambian el estimado y el precio ponderado usa toneladas cerradas", () => {
    const posicion = posicionCultivo({
      cropId: SOJA,
      cultivo: "Soja",
      tasa: null,
      lotes: [
        {
          id: LOTE,
          cropId: SOJA,
          cultivo: "Soja",
          hectareas: 100,
          rindeQqHa: 40,
          precio: 350,
          monedaPrecio: "USD",
          tasaPrecio: null,
        },
      ],
      ventas: [
        {
          id: "v1",
          cropId: SOJA,
          saleDate: "2026-12-20",
          modality: "disponible",
          quantityTn: 100,
          currency: "USD",
          unitPrice: 320,
          fixedAt: null,
          counterparty: null,
          notes: null,
        },
        {
          id: "v2",
          cropId: SOJA,
          saleDate: "2026-12-21",
          modality: "disponible",
          quantityTn: 100,
          currency: "USD",
          unitPrice: 380,
          fixedAt: null,
          counterparty: null,
          notes: null,
        },
      ],
    });
    assert.equal(posicion.produccionTn, 400);
    assert.equal(posicion.ingresoEstimadoUsd, 400 * 350);
    assert.equal(posicion.ingresoRealizadoUsd, 100 * 320 + 100 * 380);
    assert.equal(posicion.precioPromedioCerradoUsdTn, 350);
    assert.equal(posicion.remanenteTn, 200);
    assert.equal(posicion.ingresoProyectadoUsd, 70000 + 200 * 350);
    assert.equal(posicion.desvioUsd, posicion.ingresoProyectadoUsd! - posicion.ingresoEstimadoUsd!);
  });

  it("el margen de las tarjetas es resultado operativo sobre ingreso bruto", () => {
    const carga = cargaDonMateo();
    const tablero = tableroCampana(carga.lotes, carga.comercial);
    assert.equal(tablero.resultadoPct, (tablero.numeros.resultado! / tablero.numeros.ingresos!) * 100);
    assert.equal(tablero.numeros.hectareas, 500);
  });
});
