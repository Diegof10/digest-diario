import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import ExcelJS from "exceljs";
import { TRAMOS_FLETE_CORTO } from "./estructura";
import type { DatosExportacion } from "./exportar-datos";
import {
  generarExcelCampana,
  HOJA_COMERCIAL,
  HOJA_ESTRUCTURA,
  HOJA_INDIRECTOS,
  HOJA_LOTES,
  HOJA_PARAMETROS,
  HOJA_RESUMEN,
  totalesMotor,
} from "./exportar-excel";

function fixture(): DatosExportacion {
  return {
    campana: {
      id: "11111111-1111-4111-8111-111111111111",
      nombre: "2027 trigo",
      inicio: "2026-05-01",
      fin: "2027-04-30",
      moneda: "USD",
      estado: "active",
    },
    tasa: { tasa: 1450, fecha: "2026-12-18", unidad: "ARS/USD", fuente: "BCRA A3500 · tipo de cambio de referencia" },
    lotes: [
      {
        id: "lote-1",
        nombre: "Lote 1",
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
        nombre: "Lote 2",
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
    ],
    estructuras: [
      {
        cultivo: "maiz",
        km: 15,
        largo: 29925,
        tc: 1450,
        cortoArsTn: 8769.59,
        tramos: TRAMOS_FLETE_CORTO,
        lineas: [
          {
            clave: "maiz-1-Semilla",
            grupo: "direct",
            clasificacion: "semilla",
            nombre: "Semilla",
            modo: "quantity",
            unidad: "bolsa",
            dosis: 1,
            costoUnitario: 80,
            porcentaje: null,
            orden: 1,
          },
          {
            clave: "maiz-2-Seguro",
            grupo: "direct",
            clasificacion: "seguro",
            nombre: "Seguro",
            modo: "insured_percent",
            unidad: "%",
            dosis: null,
            costoUnitario: null,
            porcentaje: 2.8,
            orden: 2,
          },
          {
            clave: "maiz-3-Flete",
            grupo: "commercial",
            clasificacion: "flete",
            nombre: "Flete",
            modo: "freight",
            unidad: "tn",
            dosis: null,
            costoUnitario: null,
            porcentaje: null,
            orden: 3,
          },
          {
            clave: "maiz-4-Comision",
            grupo: "commercial",
            clasificacion: "gastos",
            nombre: "Comisión",
            modo: "income_percent",
            unidad: "%",
            dosis: null,
            costoUnitario: null,
            porcentaje: 2,
            orden: 4,
          },
        ],
      },
    ],
    indirectos: [
      {
        id: "ind-1",
        descripcion: "Honorarios a contadores",
        importe: 145000,
        moneda: "ARS",
        metodo: "per_hectare",
        hectareasImputadas: 150,
        tasa: 1450,
        fechaTasa: "2026-12-18",
        asignaciones: [
          { loteId: "lote-1", hectareas: 100, porcentaje: null, produccionQq: null },
          { loteId: "lote-2", hectareas: 50, porcentaje: null, produccionQq: null },
        ],
      },
    ],
    exportadoEn: new Date("2026-12-22T13:00:00.000Z"),
  };
}

function formulaDe(celda: ExcelJS.Cell): string {
  const valor = celda.value;
  if (valor && typeof valor === "object" && "formula" in valor) return String(valor.formula);
  return "";
}

describe("exportación de campaña a Excel", () => {
  it("arma las hojas y deja fórmulas vivas en las celdas calculadas", async () => {
    const datos = fixture();
    const buffer = await generarExcelCampana(datos);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(buffer as unknown as ArrayBuffer);
    assert.deepEqual(
      libro.worksheets.map((hoja) => hoja.name),
      [HOJA_PARAMETROS, HOJA_LOTES, HOJA_ESTRUCTURA, HOJA_COMERCIAL, HOJA_INDIRECTOS, HOJA_RESUMEN],
    );
    const generador = readFileSync(join(process.cwd(), "src/lib/mi-campana/exportar-excel.ts"), "utf8");
    assert.match(generador, /fullCalcOnLoad = true/);

    const lotes = libro.getWorksheet(HOJA_LOTES)!;
    assert.equal(lotes.getCell("A3").value, "Lote 1");
    assert.match(formulaDe(lotes.getCell("I3")), /H3\/10/);
    assert.match(formulaDe(lotes.getCell("M3")), /I3\*L3/);
    assert.equal(lotes.getCell("N3").value, null);
    assert.equal(lotes.getCell("N4").value, 10);
    assert.match(formulaDe(lotes.getCell("U4")), /per_qq_ha/);
    assert.match(formulaDe(lotes.getCell("D5")), /^SUM\(/);

    const resumen = libro.getWorksheet(HOJA_RESUMEN)!;
    assert.match(formulaDe(resumen.getCell("B4")), /Lotes y Producción/);
    assert.match(formulaDe(resumen.getCell("B16")), /Lotes y Producción/);
    assert.match(formulaDe(resumen.getCell("B18")), /B16-B17/);
    assert.match(formulaDe(resumen.getCell("B20")), /B18-B19/);
    assert.match(formulaDe(resumen.getCell("B22")), /B20-B21/);
    assert.match(formulaDe(resumen.getCell("B24")), /B22-B23/);
    assert.match(String(resumen.getCell("A26").value), /no es caja/);

    const estructura = libro.getWorksheet(HOJA_ESTRUCTURA)!;
    assert.match(formulaDe(estructura.getCell("H3")), /E3\*F3/);
    assert.match(formulaDe(estructura.getCell("I3")), /SUMIF/);
    assert.match(formulaDe(estructura.getCell("I4")), /SUMIF/);

    const comercial = libro.getWorksheet(HOJA_COMERCIAL)!;
    assert.match(formulaDe(comercial.getCell("G3")), /D3\/F3/);
    assert.match(formulaDe(comercial.getCell("I3")), /G3\*H3/);

    const indirectos = libro.getWorksheet(HOJA_INDIRECTOS)!;
    assert.match(formulaDe(indirectos.getCell("E3")), /C3\/D3/);
    assert.match(formulaDe(indirectos.getCell("I4")), /E3/);
  });

  it("la cascada del motor cierra ingreso, alquiler e indirectos del fixture", () => {
    const calculo = totalesMotor(fixture());
    assert.equal(calculo.avisos.length, 0);
    const ingreso = calculo.filas.reduce((suma, fila) => suma + fila.ingreso, 0);
    const comercial = calculo.filas.reduce((suma, fila) => suma + fila.comercializacion, 0);
    const directos = calculo.filas.reduce((suma, fila) => suma + fila.directos, 0);
    const alquiler = calculo.filas.reduce((suma, fila) => suma + fila.alquiler, 0);
    const indirectos = calculo.filas.reduce((suma, fila) => suma + fila.indirectos, 0);
    const resultado = calculo.filas.reduce((suma, fila) => suma + fila.resultado, 0);
    assert.equal(ingreso, 300000);
    assert.equal(alquiler, 10000);
    assert.ok(comercial > 0);
    assert.ok(directos > 0);
    assert.equal(Math.round(indirectos), 100);
    assert.equal(Math.round(resultado), Math.round(ingreso - comercial - directos - alquiler - indirectos));
  });

  it("el endpoint exige sesión y no usa la service role", () => {
    const ruta = readFileSync(join(process.cwd(), "src/app/api/mi-campana/[id]/exportar-excel/route.ts"), "utf8");
    assert.match(ruta, /asegurarPerfil/);
    assert.match(ruta, /status: 401/);
    assert.match(ruta, /status: 404/);
    assert.match(ruta, /spreadsheetml.sheet/);
    assert.equal(ruta.includes("SERVICE_ROLE"), false);
    const proxy = readFileSync(join(process.cwd(), "src/proxy.ts"), "utf8");
    assert.match(proxy, /\/api\/mi-campana\/:path\*/);
  });
});
