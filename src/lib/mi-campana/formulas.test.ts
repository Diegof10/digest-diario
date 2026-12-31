import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { convertARSToUSD } from "@/lib/economics/conversions";
import { FUENTE_A3500 } from "@/lib/economics/types";
import { asignarCosto } from "@/lib/economics/costs";
import { armarCargaCampana, campanaDesdeFila, type CargaCampana } from "./armar-carga";
import { posicionCultivo, resumenPosicion } from "./comercializacion";
import { calculateBreakEvenPrice, calculateBreakEvenYield } from "@/lib/economics/break-even";
import { costoSeguroHa, desgloseFlete, plantilla } from "./estructura";
import { validarVenta } from "./comercializacion";
import { totalesMotor } from "./exportar-excel";
import { armarInformePdf } from "./exportar-pdf";
import { matrizSensibilidad, PASOS_SENSIBILIDAD } from "./simulador";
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
    assert.equal(resumen.rt54?.resultadoOperativo, pantalla.find((fila) => fila.concepto === "(=) Resultado operativo")?.usd);
    assert.equal(pantalla.at(-1)?.concepto, "(=) Resultado antes de impuestos");
    assert.equal(resumen.rt54?.resultadoFinanciero, 0);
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
    assert.equal(posicion.precioPromedioPonderadoUsdTn, 350);
    assert.equal(posicion.remanenteTn, 200);
    assert.equal(posicion.ingresoProyectadoUsd, 70000 + 200 * 350);
    assert.equal(posicion.desvioUsd, posicion.ingresoProyectadoUsd! - posicion.ingresoEstimadoUsd!);
  });

  it("el promedio ponderado usa solo ventas cerradas y el proyectado usa toda la producción", () => {
    const posicion = posicionCultivo({
      cropId: SOJA,
      cultivo: "Soja",
      tasa: null,
      lotes: [
        {
          id: LOTE,
          cropId: SOJA,
          cultivo: "Soja",
          hectareas: 500,
          rindeQqHa: 35,
          precio: 327,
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
          quantityTn: 10,
          currency: "USD",
          unitPrice: 385,
          fixedAt: null,
          counterparty: null,
          notes: null,
        },
        {
          id: "v2",
          cropId: SOJA,
          saleDate: "2026-12-21",
          modality: "forward",
          quantityTn: 20,
          currency: "USD",
          unitPrice: 325,
          fixedAt: null,
          counterparty: null,
          notes: null,
        },
      ],
    });
    assert.equal(posicion.produccionTn, 1750);
    assert.equal(posicion.remanenteTn, 1720);
    assert.equal(posicion.precioPromedioPonderadoUsdTn, 345);
    assert.equal(posicion.precioPromedioPonderadoUsdTn, (10 * 385 + 20 * 325) / 30);
    assert.ok(Math.abs((posicion.precioProyectadoUsdTn ?? 0) - 327.3085714286) < 1e-6);
    assert.equal(posicion.ingresoProyectadoUsd, 10 * 385 + 20 * 325 + 1720 * 327);
    const resumen = resumenPosicion([posicion]);
    assert.equal(resumen.precioPromedioPonderadoUsdTn, 345);
    assert.ok(Math.abs((resumen.precioProyectadoUsdTn ?? 0) - 327.3085714286) < 1e-6);

    const sinCierre = posicionCultivo({
      cropId: SOJA,
      cultivo: "Soja",
      tasa: null,
      lotes: [{ id: LOTE, cropId: SOJA, cultivo: "Soja", hectareas: 500, rindeQqHa: 35, precio: 327, monedaPrecio: "USD", tasaPrecio: null }],
      ventas: [],
    });
    assert.equal(sinCierre.precioPromedioPonderadoUsdTn, null);
  });

  it("el margen de las tarjetas es resultado operativo sobre ingreso bruto", () => {
    const carga = cargaDonMateo();
    const tablero = tableroCampana(carga.lotes, carga.comercial);
    assert.equal(tablero.resultadoPct, (tablero.numeros.resultado! / tablero.numeros.ingresos!) * 100);
    assert.equal(tablero.numeros.hectareas, 500);
  });

  it("producción, rubros, suma de lotes y cultivos, e indiferencia cierran con cuentas a mano", () => {
    const lote = (id: string, cultivo: string, ha: number, rinde: number, precio: number, directoHa: number): LoteSimulable => ({
      id,
      planId: id,
      nombre: id,
      campo: "don mateo",
      hectareas: ha,
      cultivo,
      tenencia: "own",
      rindeQqHa: rinde,
      precio,
      monedaPrecio: "USD",
      tasaPrecio: null,
      directos: [{ importe: directoHa, moneda: "USD", unidad: "per_ha", tasa: null, fecha: null }],
      indirectos: [],
      comercializacionPorHa: 10,
      alquiler: null,
      estructura: null,
    });
    const calculo = armarResultados([lote("a", "Soja", 100, 40, 350, 400), lote("b", "Maíz", 50, 80, 180, 300)]);
    assert.equal(calculo.filas[0].ingreso, 100 * 4 * 350);
    assert.equal(calculo.filas[1].ingreso, 50 * 8 * 180);
    const total = calculo.filas.reduce((suma, fila) => suma + fila.resultado, 0);
    const porCultivo = calculo.porCultivo.reduce((suma, fila) => suma + fila.resultado, 0);
    assert.equal(porCultivo, total);
    assert.equal(total, calculo.filas[0].resultado + calculo.filas[1].resultado);

    const soja = calculo.filas[0];
    const rinde = calculateBreakEvenYield(400 + 10, 400 + 10, 350, "directos");
    assert.ok(Math.abs(soja.rindeDirecto - rinde) < 1e-9);
    const enEquilibrio = armarResultados([{ ...lote("a", "Soja", 100, rinde, 350, 400) }]);
    assert.ok(Math.abs(enEquilibrio.filas[0].margenBruto) < 1e-6);
    const precio = calculateBreakEvenPrice(410, 4);
    const precioCero = armarResultados([{ ...lote("a", "Soja", 100, 40, precio, 400) }]);
    assert.ok(Math.abs(precioCero.filas[0].margenBruto) < 1e-6);
  });

  it("al simular rinde, seguro, flete y comercialización en % se mueven y el fijo por ha no", () => {
    const lineas = [
      { clave: "fijo", grupo: "direct" as const, clasificacion: "labores" as const, nombre: "Labores", modo: "quantity" as const, unidad: "ha", dosis: 1, costoUnitario: 100, porcentaje: null, orden: 1 },
      { clave: "seguro", grupo: "direct" as const, clasificacion: "seguro" as const, nombre: "Seguro", modo: "insured_percent" as const, unidad: "%", dosis: null, costoUnitario: null, porcentaje: 3.9, orden: 2 },
      { clave: "com", grupo: "commercial" as const, clasificacion: "gastos" as const, nombre: "Comisión", modo: "income_percent" as const, unidad: "%", dosis: null, costoUnitario: null, porcentaje: 2, orden: 3 },
      { clave: "flete", grupo: "commercial" as const, clasificacion: "flete" as const, nombre: "Flete", modo: "freight" as const, unidad: "tn", dosis: null, costoUnitario: null, porcentaje: null, orden: 4 },
    ];
    const lote: LoteSimulable = {
      id: "l1",
      planId: "p1",
      nombre: "don mateo",
      campo: "don mateo",
      hectareas: 500,
      cultivo: "Soja",
      tenencia: "own",
      rindeQqHa: 35,
      precio: 327,
      monedaPrecio: "USD",
      tasaPrecio: null,
      directos: [],
      indirectos: [],
      estructura: { cultivo: "soja", lineas, km: 15, largo: 29925, tc: 1618, tramos: [], cortoArsTn: 8769.59 },
      alquiler: null,
    };
    const base = simularCampana([lote], { rindePct: 0, precioPct: 0, costosPct: 0 });
    const baja = simularCampana([lote], { rindePct: -10, precioPct: 0, costosPct: 0 });
    const carga = cargaDonMateo();
    carga.lotes[0] = lote;
    const chat = simularEscenarioMcp(carga, { rindePct: -10 });
    assert.equal(base.filas[0].directos, baja.filas[0].directos - (baja.filas[0].directos - base.filas[0].directos));
    const seguroBase = 500 * 35 * 32.7 * 0.039;
    const seguroBaja = 500 * 31.5 * 32.7 * 0.039;
    assert.ok(Math.abs(base.filas[0].directos - (500 * 100 + seguroBase)) < 1e-6);
    assert.ok(Math.abs(baja.filas[0].directos - (500 * 100 + seguroBaja)) < 1e-6);
    assert.ok(Math.abs(baja.filas[0].comercializacion - base.filas[0].comercializacion * 0.9) < 1e-6);
    assert.ok(Math.abs((chat.simulado?.gastosComercializacion ?? 0) - baja.filas[0].comercializacion) < 1e-6);
    assert.ok(Math.abs((chat.simulado?.resultadoOperativo ?? 0) - baja.filas[0].resultado) < 1e-6);
    assert.ok(Math.abs((chat.estimado?.gastosComercializacion ?? 0) - base.filas[0].comercializacion) < 1e-6);

    const fijo: LoteSimulable = { ...lote, estructura: null, comercializacionPorHa: 59018.88 / 500, directos: [{ importe: 100, moneda: "USD", unidad: "per_ha", tasa: null, fecha: null }] };
    const fijoBaja = simularCampana([fijo], { rindePct: -10, precioPct: 0, costosPct: 0 });
    assert.equal(fijoBaja.filas[0].comercializacion, 59018.88);
    assert.equal(fijoBaja.filas[0].directos, 50000);
  });

  it("el simulador 9x9 en estimado y en posición usa el mismo motor", () => {
    const carga = cargaDonMateo();
    const estimado = matrizSensibilidad(carga.lotes, { modo: "estimado" });
    assert.equal(estimado.celdas.length, 9);
    assert.equal(estimado.celdas.flat().length, 81);
    assert.deepEqual([...PASOS_SENSIBILIDAD], [-20, -15, -10, -5, 0, 5, 10, 15, 20]);
    const centro = simularCampana(carga.lotes, { rindePct: 0, precioPct: 0, costosPct: 0 }, carga.comercial, "estimado");
    assert.equal(estimado.base.resultado, centro.totales.resultado);
    const ventas = {
      ventas: [{ id: "v1", cropId: SOJA, saleDate: "2026-12-20", modality: "disponible" as const, quantityTn: 100, currency: "USD" as const, unitPrice: 300, fixedAt: null, counterparty: null, notes: null }],
      tasa: null,
      lotesCampana: carga.lotes,
    };
    const posicion = matrizSensibilidad(carga.lotes, { modo: "posicion", comercial: ventas });
    const centroPosicion = simularCampana(carga.lotes, { rindePct: 0, precioPct: 0, costosPct: 0 }, ventas, "posicion");
    assert.equal(posicion.celdas.flat().length, 81);
    assert.equal(posicion.base.resultado, centroPosicion.totales.resultado);
    assert.notEqual(posicion.base.resultado, estimado.base.resultado);
  });

  it("disponible, forward, a fijar y canje respetan precio y saldo", () => {
    const base = {
      cropId: SOJA,
      cultivosPermitidos: [SOJA],
      saleDate: "2026-12-20",
      cantidad: "10",
      unidad: "tn" as const,
      currency: "USD",
      counterparty: "",
      notes: "",
      saldoTn: 100,
      tasa: null,
    };
    assert.equal(validarVenta({ ...base, modality: "disponible", unitPrice: "320" }).ok, true);
    assert.equal(validarVenta({ ...base, modality: "forward", unitPrice: "330" }).ok, true);
    assert.equal(validarVenta({ ...base, modality: "canje", unitPrice: "310" }).ok, true);
    assert.equal(validarVenta({ ...base, modality: "a_fijar", unitPrice: "" }).ok, true);
    assert.equal(validarVenta({ ...base, modality: "disponible", unitPrice: "" }).ok, false);
    assert.equal(validarVenta({ ...base, modality: "disponible", unitPrice: "320", cantidad: "120" }).ok, false);
  });

  it("Excel y PDF repiten el resultado de la UI y el precio cero no divide", () => {
    const datos = {
      campana: { id: CAMPANA, nombre: "don mateo", inicio: "2026-07-01", fin: "2027-06-30", moneda: "USD", estado: "active" as const },
      tasa: null,
      lotes: [{
        id: LOTE,
        nombre: "don mateo",
        campo: "don mateo",
        cropId: SOJA,
        cultivo: "Soja",
        cultivoClave: "soja" as const,
        hectareas: 100,
        tenencia: "own" as const,
        rindeQqHa: 40,
        precio: 350,
        monedaPrecio: "USD" as const,
        alquilerUnidad: null,
        alquilerImporte: null,
        alquilerMoneda: null,
        alquilerQqHa: null,
        alquilerPrecio: null,
        alquilerMonedaPrecio: null,
        alquilerFecha: null,
        alquilerTasa: null,
      }],
      estructuras: [{
        loteId: LOTE,
        loteNombre: "don mateo",
        campo: "don mateo",
        cultivo: "soja" as const,
        lineas: plantilla("soja").filter((linea) => linea.modo !== "freight"),
        km: 15,
        largo: 0,
        tc: 1000,
        cortoArsTn: null,
        tramos: [],
      }],
      indirectos: [],
      exportadoEn: new Date("2026-12-29T00:00:00.000Z"),
    };
    const motor = totalesMotor(datos);
    const informe = armarInformePdf(datos);
    const ui = motor.filas.reduce((suma, fila) => suma + fila.resultado, 0);
    assert.equal(informe.resultado, ui);
    assert.equal(informe.ingresos, motor.filas.reduce((suma, fila) => suma + fila.ingreso, 0));
    assert.equal(informe.estadoResultados.at(-1)?.usd, ui);
    assert.throws(() => calculateBreakEvenYield(100, 100, 0, "totales"));
    assert.throws(() => calculateBreakEvenPrice(100, 0));
  });
});
