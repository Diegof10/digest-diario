import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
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
  HOJA_POSICION,
  HOJA_RESUMEN,
  sheetRef,
  totalesMotor,
} from "./exportar-excel";

function fixture(): DatosExportacion {
  const datos: DatosExportacion = {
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
        loteId: "lote-1",
        loteNombre: "Lote 1",
        campo: "La Esperanza",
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
  const base = datos.estructuras[0];
  datos.estructuras = [
    { ...base, loteId: "lote-1", loteNombre: "Lote 1", campo: "La Esperanza" },
    { ...base, loteId: "lote-2", loteNombre: "Lote 2", campo: "La Esperanza" },
  ];
  return datos;
}

function formulaDe(celda: ExcelJS.Cell): string {
  const valor = celda.value;
  if (valor && typeof valor === "object" && "formula" in valor) return String(valor.formula);
  return "";
}

function fixtureVacia(): DatosExportacion {
  return {
    campana: {
      id: "22222222-2222-4222-8222-222222222222",
      nombre: "Campaña vacía",
      inicio: "2026-05-01",
      fin: "2027-04-30",
      moneda: "USD",
      estado: "draft",
    },
    tasa: null,
    lotes: [],
    estructuras: [],
    indirectos: [],
    exportadoEn: new Date("2026-12-22T13:00:00.000Z"),
  };
}

function fixtureCompleta(): DatosExportacion {
  const base = fixture();
  return {
    ...base,
    lotes: [
      ...base.lotes,
      {
        id: "lote-3",
        nombre: "Lote 3",
        campo: "La Esperanza",
        cultivo: "Soja",
        cultivoClave: "soja",
        hectareas: 80,
        tenencia: "rented",
        rindeQqHa: 35,
        precio: 320000,
        monedaPrecio: "ARS",
        alquilerUnidad: "per_ha",
        alquilerImporte: 180000,
        alquilerMoneda: "ARS",
        alquilerQqHa: null,
        alquilerPrecio: null,
        alquilerMonedaPrecio: null,
        alquilerFecha: "2026-12-18",
        alquilerTasa: 1450,
      },
    ],
    estructuras: [
      ...base.estructuras,
      {
        loteId: "lote-3",
        loteNombre: "Lote 3",
        campo: "La Esperanza",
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
      ...base.indirectos,
      {
        id: "ind-2",
        descripcion: "Administración",
        importe: 2000,
        moneda: "USD",
        metodo: "manual_percent",
        hectareasImputadas: null,
        tasa: null,
        fechaTasa: null,
        asignaciones: [
          { loteId: "lote-1", hectareas: null, porcentaje: 60, produccionQq: null },
          { loteId: "lote-2", hectareas: null, porcentaje: 40, produccionQq: null },
        ],
      },
      {
        id: "ind-3",
        descripcion: "Seguro de granizo",
        importe: 900,
        moneda: "USD",
        metodo: "per_production",
        hectareasImputadas: null,
        tasa: null,
        fechaTasa: null,
        asignaciones: [
          { loteId: "lote-1", hectareas: null, porcentaje: null, produccionQq: 10000 },
          { loteId: "lote-3", hectareas: null, porcentaje: null, produccionQq: 2800 },
        ],
      },
    ],
  };
}

const ERRORES_EXCEL = ["#REF!", "#NAME?", "#VALUE!", "#N/A", "#DIV/0!", "#NULL!", "#NUM!"];
const REF_HOJA = /(?:'((?:[^']|'')+)'|([^\s!'()+\-*/,<>=&]+))!(\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?)/g;
const REF_LOCAL = /(?<![A-Z0-9_])(\$?[A-Z]{1,3}\$?\d+)(?::(\$?[A-Z]{1,3}\$?\d+))?/g;

function colNumero(letras: string): number {
  return letras.split("").reduce((n, letra) => n * 26 + (letra.charCodeAt(0) - 64), 0);
}

function parseCelda(ref: string): { col: number; row: number } {
  const match = /^\$?([A-Z]{1,3})\$?(\d+)$/.exec(ref);
  assert.ok(match, `referencia inválida: ${ref}`);
  return { col: colNumero(match[1]), row: Number(match[2]) };
}

function validarRango(ref: string, hoja: string) {
  const [inicio, fin] = ref.split(":");
  const a = parseCelda(inicio);
  assert.ok(a.col >= 1 && a.col <= 16384 && a.row >= 1 && a.row <= 1048576, `${hoja} ${ref} fuera de rango`);
  if (!fin) return;
  const b = parseCelda(fin);
  assert.ok(b.col >= 1 && b.col <= 16384 && b.row >= 1 && b.row <= 1048576, `${hoja} ${ref} fuera de rango`);
  assert.ok(a.row <= b.row && a.col <= b.col, `${hoja} rango invertido ${ref}`);
}

function formulasDe(libro: ExcelJS.Workbook): Array<{ hoja: string; celda: string; formula: string }> {
  const salida: Array<{ hoja: string; celda: string; formula: string }> = [];
  for (const hoja of libro.worksheets) {
    hoja.eachRow((row) => {
      row.eachCell((celda) => {
        const formula = formulaDe(celda);
        if (formula) salida.push({ hoja: hoja.name, celda: celda.address, formula });
      });
    });
  }
  return salida;
}

function auditarFormulas(libro: ExcelJS.Workbook) {
  const nombres = new Set(libro.worksheets.map((hoja) => hoja.name));
  const formulas = formulasDe(libro);
  assert.ok(formulas.length > 0, "el libro no tiene fórmulas");
  for (const item of formulas) {
    assert.equal(item.formula.includes("#REF!"), false, `${item.hoja}!${item.celda} contiene #REF!`);
    assert.equal(/\bParametros!/.test(item.formula), false, `${item.hoja}!${item.celda} apunta a Parametros sin tilde`);
    const sinCadenas = item.formula.replace(/"(?:[^"]|"")*"/g, '""');
    const hojasCitadas = [...sinCadenas.matchAll(REF_HOJA)];
    for (const match of hojasCitadas) {
      const citada = (match[1] ?? match[2] ?? "").replace(/''/g, "'");
      assert.ok(match[1], `${item.hoja}!${item.celda} cita ${citada} sin comillas simples`);
      assert.ok(nombres.has(citada), `${item.hoja}!${item.celda} referencia hoja inexistente "${citada}"`);
      validarRango(match[3], citada);
    }
    const locales = sinCadenas.replace(REF_HOJA, " ");
    for (const match of locales.matchAll(REF_LOCAL)) {
      validarRango(match[2] ? `${match[1]}:${match[2]}` : match[1], item.hoja);
    }
  }
  return formulas;
}

function resultadoCelda(celda: ExcelJS.Cell): unknown {
  const valor = celda.value;
  if (valor && typeof valor === "object" && "result" in valor) return valor.result;
  if (valor && typeof valor === "object" && "error" in valor) return valor.error;
  return valor;
}

function sofficeDisponible(): boolean {
  const r = spawnSync("soffice", ["--version"], { encoding: "utf8" });
  return r.status === 0;
}

async function recalcularConLibreOffice(buffer: Buffer): Promise<ExcelJS.Workbook> {
  const dir = mkdtempSync(join(tmpdir(), "xlsx-calc-"));
  const origen = join(dir, "campana.xlsx");
  const salida = join(dir, "out");
  mkdirSync(salida);
  writeFileSync(origen, buffer);
  const perfil = join(dir, "profile");
  const corrida = spawnSync(
    "soffice",
    [
      "--headless",
      "--norestore",
      "--nolockcheck",
      `-env:UserInstallation=file://${perfil}`,
      "--calc",
      "--convert-to",
      "xlsx",
      "--outdir",
      salida,
      origen,
    ],
    { encoding: "utf8" },
  );
  assert.equal(corrida.status, 0, corrida.stderr || corrida.stdout);
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(readFileSync(join(salida, "campana.xlsx")) as unknown as ArrayBuffer);
  return libro;
}

function assertSinErrores(libro: ExcelJS.Workbook) {
  for (const hoja of libro.worksheets) {
    hoja.eachRow((row) => {
      row.eachCell((celda) => {
        const valor = resultadoCelda(celda);
        const texto =
          typeof valor === "string"
            ? valor
            : valor && typeof valor === "object" && "error" in valor
              ? String((valor as { error: string }).error)
              : "";
        assert.equal(
          ERRORES_EXCEL.includes(texto),
          false,
          `${hoja.name}!${celda.address} quedó en ${texto} (${formulaDe(celda) || valor})`,
        );
      });
    });
  }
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
    assert.equal(formulaDe(resumen.getCell("B2")), sheetRef(HOJA_PARAMETROS, "B3"));
    assert.equal(formulaDe(resumen.getCell("D2")), sheetRef(HOJA_PARAMETROS, "B6"));
    assert.equal(formulaDe(resumen.getCell("B3")), `${sheetRef(HOJA_PARAMETROS, "B4")}&" al "&${sheetRef(HOJA_PARAMETROS, "B5")}`);
    assert.equal(formulaDe(resumen.getCell("D3")), sheetRef(HOJA_PARAMETROS, "B8"));
    assert.equal(formulaDe(resumen.getCell("D4")), sheetRef(HOJA_PARAMETROS, "B9"));
    assert.match(formulaDe(resumen.getCell("B4")), /Lotes y Producción/);
    assert.match(formulaDe(resumen.getCell("B16")), /Lotes y Producción/);
    assert.match(formulaDe(resumen.getCell("B17")), /B18\+B19/);
    assert.match(formulaDe(resumen.getCell("B20")), /B16-B17/);
    assert.match(formulaDe(resumen.getCell("B23")), /B20-B21-B22/);
    assert.match(String(resumen.getCell("A16").value), /Ingresos por ventas/);
    assert.match(String(resumen.getCell("A20").value), /Resultado bruto/);
    assert.match(String(resumen.getCell("A23").value), /Resultado operativo/);
    assert.match(String(resumen.getCell("A24").value), /Resultados financieros/);
    assert.match(String(resumen.getCell("A25").value), /Resultado antes de impuestos/);
    assert.match(String(resumen.getCell("A27").value), /RT 54/);
    assert.match(String(resumen.getCell("A27").value), /no es caja/);

    const estructura = libro.getWorksheet(HOJA_ESTRUCTURA)!;
    assert.match(formulaDe(estructura.getCell("J3")), /G3\*H3/);
    assert.match(formulaDe(estructura.getCell("K3")), /J3/);

    const comercial = libro.getWorksheet(HOJA_COMERCIAL)!;
    assert.match(formulaDe(comercial.getCell("H3")), /E3\/G3/);
    assert.match(formulaDe(comercial.getCell("J3")), /H3\*I3/);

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

  it("sheetRef cita siempre el nombre exacto de la hoja", () => {
    assert.equal(sheetRef("Parámetros", "B8"), "'Parámetros'!B8");
    assert.equal(sheetRef("Lotes y Producción", "$C$3:$C$4"), "'Lotes y Producción'!$C$3:$C$4");
    assert.equal(sheetRef("Hoja d'agua", "A1"), "'Hoja d''agua'!A1");
  });

  it("todas las fórmulas de una campaña completa citan hojas existentes y rangos válidos", async () => {
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load((await generarExcelCampana(fixtureCompleta())) as unknown as ArrayBuffer);
    const formulas = auditarFormulas(libro);
    assert.ok(formulas.some((item) => item.hoja === HOJA_RESUMEN && item.celda === "B2"));
    assert.ok(formulas.some((item) => item.formula.includes("'Parámetros'!$B$8")));
    assert.equal(
      formulas.some((item) => /\bParametros!/.test(item.formula)),
      false,
    );
  });

  it("todas las fórmulas de una campaña vacía citan hojas existentes y rangos válidos", async () => {
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load((await generarExcelCampana(fixtureVacia())) as unknown as ArrayBuffer);
    auditarFormulas(libro);
    const resumen = libro.getWorksheet(HOJA_RESUMEN)!;
    assert.equal(formulaDe(resumen.getCell("B2")), "'Parámetros'!B3");
    assert.equal(libro.getWorksheet(HOJA_INDIRECTOS)!.getCell("I4").value, 0);
  });

  it("con ventas el Estimado de lotes no cambia y la comparación usa fórmulas vivas", async () => {
    const datos = fixture();
    datos.lotes = datos.lotes.map((lote) => ({ ...lote, cropId: "maiz" }));
    datos.ventas = [
      {
        id: "v1",
        cropId: "maiz",
        saleDate: "2026-12-20",
        modality: "disponible",
        quantityTn: 50,
        currency: "USD",
        unitPrice: 240,
        fixedAt: null,
        counterparty: "Acopio",
        notes: null,
      },
    ];
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load((await generarExcelCampana(datos)) as unknown as ArrayBuffer);
    auditarFormulas(libro);
    const lotes = libro.getWorksheet(HOJA_LOTES)!;
    assert.equal(lotes.getCell("J3").value, 200);
    const posicion = libro.getWorksheet(HOJA_POSICION)!;
    assert.ok(posicion);
    assert.match(formulaDe(posicion.getCell("G3")), /F3/);
    assert.match(formulaDe(posicion.getCell("G3")), /Parámetros/);
    const resumen = libro.getWorksheet(HOJA_RESUMEN)!;
    assert.equal(formulaDe(resumen.getCell("B16")), sheetRef(HOJA_LOTES, "M5"));
    const textos: string[] = [];
    resumen.eachRow((fila) => {
      const valor = fila.getCell(1).value;
      if (typeof valor === "string") textos.push(valor);
    });
    assert.equal(textos.includes("Estimado vs Proyectado (Real + MtM)"), true);
  });

  it("LibreOffice recalcula campañas vacía y completa sin errores de Excel", async (t) => {
    if (!sofficeDisponible()) {
      t.skip("LibreOffice no está instalado");
      return;
    }
    const conVentas = fixture();
    conVentas.lotes = conVentas.lotes.map((lote) => ({ ...lote, cropId: "maiz" }));
    conVentas.ventas = [
      {
        id: "v1",
        cropId: "maiz",
        saleDate: "2026-12-20",
        modality: "disponible",
        quantityTn: 50,
        currency: "USD",
        unitPrice: 240,
        fixedAt: null,
        counterparty: null,
        notes: null,
      },
    ];
    for (const datos of [fixtureVacia(), fixture(), fixtureCompleta(), conVentas]) {
      const libro = await recalcularConLibreOffice(await generarExcelCampana(datos));
      assertSinErrores(libro);
      const resumen = libro.getWorksheet(HOJA_RESUMEN)!;
      assert.equal(resultadoCelda(resumen.getCell("B2")), datos.campana.nombre);
      assert.equal(resultadoCelda(resumen.getCell("D2")), datos.campana.estado === "closed" ? "Cerrada" : datos.campana.estado === "active" ? "Activa" : "Borrador");
      if (datos.tasa) assert.equal(Number(resultadoCelda(resumen.getCell("D3"))), datos.tasa.tasa);
    }
  });
});
