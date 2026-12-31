import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { PDFDocument } from "pdf-lib";
import { TRAMOS_FLETE_CORTO } from "./estructura";
import type { DatosExportacion } from "./exportar-datos";
import { armarInformePdf, generarPdfCampana } from "./exportar-pdf";

function fixture(): DatosExportacion {
  const lineasMaiz = [
    {
      clave: "maiz-1-Semilla",
      grupo: "direct" as const,
      clasificacion: "semilla" as const,
      nombre: "Semilla",
      modo: "quantity" as const,
      unidad: "bolsa",
      dosis: 1,
      costoUnitario: 80,
      porcentaje: null,
      orden: 1,
    },
    {
      clave: "maiz-2-Seguro",
      grupo: "direct" as const,
      clasificacion: "seguro" as const,
      nombre: "Seguro",
      modo: "insured_percent" as const,
      unidad: "%",
      dosis: null,
      costoUnitario: null,
      porcentaje: 2.8,
      orden: 2,
    },
    {
      clave: "maiz-3-Flete",
      grupo: "commercial" as const,
      clasificacion: "flete" as const,
      nombre: "Flete",
      modo: "freight" as const,
      unidad: "tn",
      dosis: null,
      costoUnitario: null,
      porcentaje: null,
      orden: 3,
    },
    {
      clave: "maiz-4-Comision",
      grupo: "commercial" as const,
      clasificacion: "gastos" as const,
      nombre: "Comisión",
      modo: "income_percent" as const,
      unidad: "%",
      dosis: null,
      costoUnitario: null,
      porcentaje: 2,
      orden: 4,
    },
  ];
  return {
    campana: {
      id: "11111111-1111-4111-8111-111111111111",
      nombre: "Campaña Maíz 2027",
      inicio: "2026-05-01",
      fin: "2027-04-30",
      moneda: "USD",
      estado: "active",
    },
    tasa: { tasa: 1450, fecha: "2026-12-18", unidad: "ARS/USD", fuente: "BCRA A3500 · tipo de cambio de referencia" },
    lotes: [
      {
        id: "lote-1",
        nombre: "Lote propio",
        campo: "La Esperanza",
        cultivo: "Maíz",
        cultivoClave: "maiz",
        hectareas: 100,
        tenencia: "own",
        rindeQqHa: 100,
        precio: 200,
        monedaPrecio: "USD",
        alquilerUnidad: null,
        alquilerImporte: null,
        alquilerMoneda: null,
        alquilerQqHa: null,
        alquilerPrecio: null,
        alquilerMonedaPrecio: null,
        alquilerFecha: null,
        alquilerTasa: null,
      },
      {
        id: "lote-2",
        nombre: "Lote alquilado",
        campo: "La Esperanza",
        cultivo: "Maíz",
        cultivoClave: "maiz",
        hectareas: 50,
        tenencia: "rented",
        rindeQqHa: 100,
        precio: 200,
        monedaPrecio: "USD",
        alquilerUnidad: "per_qq_ha",
        alquilerImporte: null,
        alquilerMoneda: null,
        alquilerQqHa: 10,
        alquilerPrecio: 200,
        alquilerMonedaPrecio: "USD",
        alquilerFecha: "2026-12-18",
        alquilerTasa: 1450,
      },
      {
        id: "lote-3",
        nombre: "Lote soja",
        campo: "Don Mateo",
        cultivo: "Soja",
        cultivoClave: "soja",
        hectareas: 80,
        tenencia: "own",
        rindeQqHa: 35,
        precio: 340,
        monedaPrecio: "USD",
        alquilerUnidad: null,
        alquilerImporte: null,
        alquilerMoneda: null,
        alquilerQqHa: null,
        alquilerPrecio: null,
        alquilerMonedaPrecio: null,
        alquilerFecha: null,
        alquilerTasa: null,
      },
    ],
    estructuras: [
      {
        loteId: "lote-1",
        loteNombre: "Lote propio",
        campo: "La Esperanza",
        cultivo: "maiz",
        km: 15,
        largo: 29925,
        tc: 1450,
        cortoArsTn: 8769.59,
        tramos: TRAMOS_FLETE_CORTO,
        lineas: lineasMaiz,
      },
      {
        loteId: "lote-2",
        loteNombre: "Lote alquilado",
        campo: "La Esperanza",
        cultivo: "maiz",
        km: 15,
        largo: 29925,
        tc: 1450,
        cortoArsTn: 8769.59,
        tramos: TRAMOS_FLETE_CORTO,
        lineas: lineasMaiz,
      },
      {
        loteId: "lote-3",
        loteNombre: "Lote soja",
        campo: "Don Mateo",
        cultivo: "soja",
        km: 20,
        largo: 29925,
        tc: 1450,
        cortoArsTn: 9824.8,
        tramos: TRAMOS_FLETE_CORTO,
        lineas: [
          {
            clave: "soja-1-Semilla",
            grupo: "direct",
            clasificacion: "semilla",
            nombre: "Semilla",
            modo: "quantity",
            unidad: "bolsa",
            dosis: 1.2,
            costoUnitario: 45,
            porcentaje: null,
            orden: 1,
          },
        ],
      },
    ],
    indirectos: [
      {
        id: "ind-1",
        descripcion: "Honorarios de administración",
        importe: 145000,
        moneda: "ARS",
        metodo: "per_hectare",
        hectareasImputadas: 230,
        tasa: 1450,
        fechaTasa: "2026-12-18",
        asignaciones: [
          { loteId: "lote-1", hectareas: 100, porcentaje: null, produccionQq: null },
          { loteId: "lote-2", hectareas: 50, porcentaje: null, produccionQq: null },
          { loteId: "lote-3", hectareas: 80, porcentaje: null, produccionQq: null },
        ],
      },
    ],
    exportadoEn: new Date("2026-12-23T15:00:00.000Z"),
  };
}

function textoPdf(buffer: Buffer): string {
  const dir = mkdtempSync(join(tmpdir(), "pdf-texto-"));
  const archivo = join(dir, "campana.pdf");
  writeFileSync(archivo, buffer);
  const corrida = spawnSync("pdftotext", ["-layout", archivo, "-"], { encoding: "utf8" });
  assert.equal(corrida.status, 0, corrida.stderr);
  return corrida.stdout;
}

describe("exportación de campaña a PDF", () => {
  it("arma un informe de dos páginas consistente con el motor", async () => {
    const datos = fixture();
    const informe = armarInformePdf(datos);
    assert.equal(informe.estado, "Abierta");
    assert.equal(informe.hectareas, 230);
    assert.equal(informe.cultivos.length, 2);
    assert.equal(informe.lotes.length, 3);
    assert.equal(informe.matriz.celdas.length, 9);
    assert.equal(informe.matriz.celdas[0].length, 9);
    assert.deepEqual(
      informe.estadoResultados.map((fila) => fila.concepto),
      [
        "Ingresos por ventas / producción",
        "(-) Costos de producción",
        "Costos directos de producción",
        "Alquileres / arrendamientos rurales",
        "(=) Resultado bruto",
        "(-) Gastos de comercialización",
        "(-) Gastos de administración / estructura",
        "(=) Resultado operativo",
        "(-) Resultados financieros",
        "(=) Resultado antes de impuestos",
      ],
    );
    const numeros = [
      informe.ingresos,
      informe.costoTotal,
      informe.resultado,
      informe.margenPct ?? 0,
      ...informe.estadoResultados.flatMap((fila) => [fila.usd, fila.usdHa ?? 0, fila.pct ?? 0]),
      ...informe.matriz.celdas.flat().map((celda) => celda.valor ?? 0),
    ];
    assert.equal(numeros.every((valor) => Number.isFinite(valor)), true);
    assert.ok((informe.estadoResultados[3].usd ?? 0) > 0);

    const buffer = await generarPdfCampana(datos);
    assert.equal(buffer.subarray(0, 5).toString("utf8"), "%PDF-");
    const libro = await PDFDocument.load(buffer);
    assert.equal(libro.getPageCount(), 2);

    const texto = textoPdf(buffer);
    for (const prohibido of ["NaN", "undefined", "null"]) {
      assert.equal(texto.includes(prohibido), false, `el PDF contiene ${prohibido}`);
    }
    for (const esperado of [
      "Campaña Maíz 2027",
      "comercialización",
      "administración",
      "Resultado operativo",
      "RT 54",
      "qq/ha",
      "%",
      "Página 1 de 2",
      "Página 2 de 2",
    ]) {
      assert.equal(texto.includes(esperado), true, `falta ${esperado}`);
    }
  });

  it("con ventas el PDF muestra Estimado y Proyectado sin NaN", async () => {
    const datos = fixture();
    datos.lotes = datos.lotes.map((lote) => ({ ...lote, cropId: lote.cultivoClave ?? lote.cultivo }));
    datos.ventas = [
      {
        id: "v1",
        cropId: "maiz",
        saleDate: "2026-12-20",
        modality: "disponible",
        quantityTn: 40,
        currency: "USD",
        unitPrice: 260,
        fixedAt: null,
        counterparty: null,
        notes: null,
      },
    ];
    const informe = armarInformePdf(datos);
    assert.ok(informe.comparacion);
    assert.equal(informe.ingresos, informe.comparacion?.estimadoIngresos);
    assert.notEqual(informe.comparacion?.proyectadoIngresos, informe.comparacion?.estimadoIngresos);
    const numeros = [
      informe.comparacion?.estimadoIngresos ?? NaN,
      informe.comparacion?.proyectadoIngresos ?? NaN,
      informe.comparacion?.desvioIngresos ?? NaN,
      informe.comparacion?.desvioResultado ?? NaN,
    ];
    assert.equal(numeros.every((valor) => Number.isFinite(valor)), true);
    const buffer = await generarPdfCampana(datos);
    const libro = await PDFDocument.load(buffer);
    assert.equal(libro.getPageCount(), 2);
    const texto = textoPdf(buffer);
    assert.equal(texto.includes("NaN"), false);
    assert.equal(texto.includes("Proyectado"), true);
    assert.equal(texto.includes("Estimado"), true);
  });

  it("el endpoint exige sesión y no usa la service role", () => {
    const ruta = readFileSync(join(process.cwd(), "src/app/api/mi-campana/[id]/exportar-pdf/route.ts"), "utf8");
    assert.match(ruta, /asegurarPerfil/);
    assert.match(ruta, /status: 401/);
    assert.match(ruta, /status: 404/);
    assert.match(ruta, /application\/pdf/);
    assert.match(ruta, /mi-campana-/);
    assert.equal(ruta.includes("SERVICE_ROLE"), false);
  });
});
