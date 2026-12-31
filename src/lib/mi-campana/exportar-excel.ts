import ExcelJS from "exceljs";
import { ETIQUETA_CLASIFICACION, REFERENCIA, tarifaCortoUsada, type CultivoClave } from "@/lib/mi-campana/estructura";
import { aplicarPrecioProyectado, campanaTieneVentas } from "@/lib/mi-campana/comercializacion";
import { cronogramaFinanciamiento } from "@/lib/mi-campana/finanzas";
import type { DatosExportacion } from "@/lib/mi-campana/exportar-datos";
import { armarResultados } from "@/lib/mi-campana/operacion";
import { aplicarEstructuraLote, type LoteSimulable } from "@/lib/mi-campana/simulador";

const VERDE = "FF14532D";
const PIZARRA = "FF1E293B";
const BLANCO = "FFFFFFFF";
const ZEBRA = "FFF8FAFC";
const SUB = "FFF1F5F9";
const CLAVE = "FFDCFCE7";
const FUENTE = "Calibri";

const HOJA_RESUMEN = "Resumen y Resultado";
const HOJA_LOTES = "Lotes y Producción";
const HOJA_ESTRUCTURA = "Estructura de Costos";
const HOJA_COMERCIAL = "Comercialización y Fletes";
const HOJA_INDIRECTOS = "Costos Indirectos";
const HOJA_PARAMETROS = "Parámetros";
const HOJA_POSICION = "Posición comercial";

/** Cita siempre el nombre real de la hoja: espacios, tildes y apóstrofos. */
export function sheetRef(nombreHoja: string, celdaORango: string): string {
  return `'${nombreHoja.replace(/'/g, "''")}'!${celdaORango}`;
}

function estiloBase(celda: ExcelJS.Cell) {
  celda.font = { name: FUENTE, size: 10, color: { argb: PIZARRA } };
  celda.alignment = { vertical: "middle", wrapText: true };
}

function encabezado(fila: ExcelJS.Row, color = VERDE) {
  fila.height = 22;
  fila.eachCell((celda) => {
    celda.font = { name: FUENTE, size: 10, bold: true, color: { argb: BLANCO } };
    celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: color } };
    celda.alignment = { vertical: "middle", wrapText: true };
  });
}

function formula(celda: ExcelJS.Cell, expresion: string, formato?: string) {
  celda.value = { formula: expresion };
  if (formato) celda.numFmt = formato;
  estiloBase(celda);
}

function valor(celda: ExcelJS.Cell, dato: string | number | null, formato?: string) {
  celda.value = dato == null || dato === "" ? null : dato;
  if (formato) celda.numFmt = formato;
  estiloBase(celda);
}

function prepararHoja(hoja: ExcelJS.Worksheet, anchos: number[]) {
  hoja.views = [{ state: "frozen", ySplit: 2 }];
  hoja.pageSetup = {
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    paperSize: 9,
  };
  hoja.properties.defaultRowHeight = 18;
  anchos.forEach((ancho, i) => {
    hoja.getColumn(i + 1).width = ancho;
  });
}

function horaArt(fecha: Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Cordoba",
    dateStyle: "short",
    timeStyle: "short",
  }).format(fecha);
}

function estadoTexto(estado: DatosExportacion["campana"]["estado"]) {
  if (estado === "closed") return "Cerrada";
  if (estado === "active") return "Activa";
  return "Borrador";
}

function nombreCultivo(clave: CultivoClave): string {
  return REFERENCIA[clave].nombre.replace(" Enlist", "");
}

export async function generarExcelCampana(datos: DatosExportacion): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  libro.creator = "Mi Campaña";
  libro.created = datos.exportadoEn;
  libro.calcProperties.fullCalcOnLoad = true;

  const parametros = libro.addWorksheet(HOJA_PARAMETROS);
  const lotes = libro.addWorksheet(HOJA_LOTES);
  const estructura = libro.addWorksheet(HOJA_ESTRUCTURA);
  const comercial = libro.addWorksheet(HOJA_COMERCIAL);
  const indirectos = libro.addWorksheet(HOJA_INDIRECTOS);
  const resumen = libro.addWorksheet(HOJA_RESUMEN);
  const posicion = campanaTieneVentas(datos.ventas) ? libro.addWorksheet(HOJA_POSICION) : null;

  armarParametros(parametros, datos);
  const rangoLotes = armarLotes(lotes, datos);
  const refsEstructura = armarEstructura(estructura, datos, rangoLotes);
  const refsComercial = armarComercial(comercial, datos, rangoLotes);
  const refsIndirectos = armarIndirectos(indirectos, datos, rangoLotes);
  const refsPosicion = posicion ? armarPosicion(posicion, datos, rangoLotes) : null;
  armarResumen(resumen, datos, rangoLotes, refsEstructura, refsComercial, refsIndirectos, refsPosicion);

  const buffer = await libro.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

function armarParametros(hoja: ExcelJS.Worksheet, datos: DatosExportacion) {
  prepararHoja(hoja, [36, 28, 42]);
  hoja.getCell("A1").value = "Parámetros de la campaña";
  hoja.getCell("A1").font = { name: FUENTE, size: 14, bold: true, color: { argb: VERDE } };
  hoja.getRow(2).values = ["Dato", "Valor", "Nota"];
  encabezado(hoja.getRow(2), PIZARRA);
  valor(hoja.getCell("A3"), "Campaña");
  valor(hoja.getCell("B3"), datos.campana.nombre);
  valor(hoja.getCell("A4"), "Inicio");
  valor(hoja.getCell("B4"), datos.campana.inicio);
  valor(hoja.getCell("A5"), "Fin");
  valor(hoja.getCell("B5"), datos.campana.fin);
  valor(hoja.getCell("A6"), "Estado");
  valor(hoja.getCell("B6"), estadoTexto(datos.campana.estado));
  valor(hoja.getCell("A7"), "Moneda base");
  valor(hoja.getCell("B7"), datos.campana.moneda);
  valor(hoja.getCell("A8"), "A3500 (ARS/USD)");
  valor(hoja.getCell("B8"), datos.tasa?.tasa ?? null, "#,##0.00");
  valor(hoja.getCell("C8"), datos.tasa ? `${datos.tasa.fuente} · ${datos.tasa.fecha}` : "Sin cotización guardada");
  valor(hoja.getCell("A9"), "Exportado");
  valor(hoja.getCell("B9"), horaArt(datos.exportadoEn));
  valor(hoja.getCell("C9"), "Hora de Argentina");
}

type RangoLotes = { primera: number; ultima: number; total: number };

function armarLotes(hoja: ExcelJS.Worksheet, datos: DatosExportacion): RangoLotes {
  prepararHoja(hoja, [22, 18, 14, 10, 12, 12, 12, 12, 12, 12, 10, 12, 16, 12, 12, 12, 12, 14, 14, 12, 16]);
  hoja.getCell("A1").value = "Lotes y producción";
  hoja.getCell("A1").font = { name: FUENTE, size: 14, bold: true, color: { argb: VERDE } };
  const headers = [
    "Lote",
    "Campo",
    "Cultivo",
    "Ha",
    "Tenencia",
    "Rinde qq/ha",
    "Rinde tn/ha",
    "Prod. qq",
    "Prod. tn",
    "Precio",
    "Moneda",
    "Precio USD/t",
    "Ingreso USD",
    "Alquiler qq/ha",
    "Precio alquiler",
    "Moneda precio",
    "A3500 alquiler",
    "Unidad alquiler",
    "Importe alquiler",
    "Moneda importe",
    "Costo alquiler USD",
  ];
  hoja.getRow(2).values = headers;
  encabezado(hoja.getRow(2));

  const primera = 3;
  datos.lotes.forEach((lote, i) => {
    const fila = primera + i;
    const row = hoja.getRow(fila);
    if (i % 2 === 1) row.eachCell({ includeEmpty: true }, (celda) => {
      celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
    });
    valor(hoja.getCell(`A${fila}`), lote.nombre);
    valor(hoja.getCell(`B${fila}`), lote.campo);
    valor(hoja.getCell(`C${fila}`), lote.cultivoClave ? nombreCultivo(lote.cultivoClave) : lote.cultivo);
    valor(hoja.getCell(`D${fila}`), lote.hectareas, "#,##0.00");
    valor(hoja.getCell(`E${fila}`), lote.tenencia === "rented" ? "Alquilado" : "Propio");
    valor(hoja.getCell(`F${fila}`), lote.rindeQqHa, "#,##0.00");
    formula(hoja.getCell(`G${fila}`), `IF(F${fila}="","",IFERROR(F${fila}/10,0))`, "#,##0.00");
    formula(hoja.getCell(`H${fila}`), `IF(OR(D${fila}="",F${fila}=""),"",D${fila}*F${fila})`, "#,##0.00");
    formula(hoja.getCell(`I${fila}`), `IF(H${fila}="","",IFERROR(H${fila}/10,0))`, "#,##0.00");
    valor(hoja.getCell(`J${fila}`), lote.precio, "#,##0.00");
    valor(hoja.getCell(`K${fila}`), lote.monedaPrecio);
    const a3500 = sheetRef(HOJA_PARAMETROS, "$B$8");
    formula(
      hoja.getCell(`L${fila}`),
      `IF(J${fila}="","",IF(K${fila}="USD",J${fila},IF(OR(${a3500}="",${a3500}=0),"",IFERROR(J${fila}/${a3500},0))))`,
      '"USD "#,##0.00',
    );
    formula(hoja.getCell(`M${fila}`), `IF(OR(I${fila}="",L${fila}=""),"",I${fila}*L${fila})`, '"USD "#,##0.00');
    valor(hoja.getCell(`N${fila}`), lote.tenencia === "rented" ? lote.alquilerQqHa : null, "#,##0.00");
    valor(hoja.getCell(`O${fila}`), lote.tenencia === "rented" ? lote.alquilerPrecio : null, "#,##0.00");
    valor(hoja.getCell(`P${fila}`), lote.tenencia === "rented" ? lote.alquilerMonedaPrecio : null);
    valor(hoja.getCell(`Q${fila}`), lote.tenencia === "rented" ? lote.alquilerTasa : null, "#,##0.00");
    valor(hoja.getCell(`R${fila}`), lote.tenencia === "rented" ? lote.alquilerUnidad : null);
    valor(hoja.getCell(`S${fila}`), lote.tenencia === "rented" ? lote.alquilerImporte : null, "#,##0.00");
    valor(hoja.getCell(`T${fila}`), lote.tenencia === "rented" ? lote.alquilerMoneda : null);
    formula(hoja.getCell(`U${fila}`), formulaAlquiler(fila), '"USD "#,##0.00');
    row.height = 18;
  });

  const ultima = datos.lotes.length === 0 ? primera : primera + datos.lotes.length - 1;
  const total = ultima + 1;
  valor(hoja.getCell(`A${total}`), "Total");
  hoja.getCell(`A${total}`).font = { name: FUENTE, size: 10, bold: true };
  if (datos.lotes.length === 0) {
    valor(hoja.getCell(`D${total}`), 0, "#,##0.00");
    valor(hoja.getCell(`I${total}`), 0, "#,##0.00");
    valor(hoja.getCell(`M${total}`), 0, '"USD "#,##0.00');
    valor(hoja.getCell(`U${total}`), 0, '"USD "#,##0.00');
  } else {
    formula(hoja.getCell(`D${total}`), `SUM(D${primera}:D${ultima})`, "#,##0.00");
    formula(hoja.getCell(`H${total}`), `SUM(H${primera}:H${ultima})`, "#,##0.00");
    formula(hoja.getCell(`I${total}`), `SUM(I${primera}:I${ultima})`, "#,##0.00");
    formula(hoja.getCell(`M${total}`), `SUM(M${primera}:M${ultima})`, '"USD "#,##0.00');
    formula(hoja.getCell(`U${total}`), `SUM(U${primera}:U${ultima})`, '"USD "#,##0.00');
    formula(hoja.getCell(`F${total}`), `IF(D${total}=0,"",IFERROR(H${total}/D${total},0))`, "#,##0.00");
    formula(hoja.getCell(`L${total}`), `IF(I${total}=0,"",IFERROR(M${total}/I${total},0))`, '"USD "#,##0.00');
  }
  hoja.getRow(total).eachCell((celda) => {
    celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: SUB } };
    celda.font = { name: FUENTE, size: 10, bold: true };
  });
  return { primera, ultima, total };
}

function formulaAlquiler(fila: number): string {
  const aUsd = (moneda: string, importe: string) =>
    `IF(${moneda}="USD",${importe},IF(OR(Q${fila}="",Q${fila}=0),"",IFERROR(${importe}/Q${fila},0)))`;
  return [
    `IF(E${fila}="Propio",0,`,
    `IF(R${fila}="per_qq_ha",IF(OR(N${fila}="",O${fila}="",D${fila}=""),"",IFERROR(N${fila}*D${fila}*${aUsd(`P${fila}`, `O${fila}`)}/10,0)),`,
    `IF(R${fila}="per_ha",IF(OR(S${fila}="",D${fila}=""),"",IFERROR(D${fila}*${aUsd(`T${fila}`, `S${fila}`)},0)),`,
    `IF(R${fila}="total",IF(S${fila}="","",${aUsd(`T${fila}`, `S${fila}`)}),0))))`,
  ].join("");
}

type RefsHoja = { totalCelda: string };

function filaLoteExport(datos: DatosExportacion, loteId: string, rango: RangoLotes): number | null {
  const idx = datos.lotes.findIndex((lote) => lote.id === loteId);
  return idx >= 0 ? rango.primera + idx : null;
}

function armarEstructura(hoja: ExcelJS.Worksheet, datos: DatosExportacion, rango: RangoLotes): RefsHoja {
  prepararHoja(hoja, [22, 18, 14, 16, 28, 14, 12, 14, 14, 16, 16]);
  hoja.getCell("A1").value = "Estructura de costos directos por lote";
  hoja.getCell("A1").font = { name: FUENTE, size: 14, bold: true, color: { argb: VERDE } };
  hoja.getRow(2).values = ["Lote", "Campo", "Cultivo", "Rubro", "Ítem", "Modo", "Dosis", "Costo unit. USD", "%", "USD/ha", "Total USD"];
  encabezado(hoja.getRow(2));

  let fila = 3;
  const filasTotal: number[] = [];
  for (const estructura of datos.estructuras) {
    const directas = estructura.lineas.filter((linea) => linea.grupo === "direct");
    const inicio = fila;
    const filaLote = filaLoteExport(datos, estructura.loteId, rango);
    const haLote = filaLote ? sheetRef(HOJA_LOTES, `D${filaLote}`) : "0";
    const ingresoLote = filaLote ? sheetRef(HOJA_LOTES, `M${filaLote}`) : "0";
    for (const linea of directas) {
      valor(hoja.getCell(`A${fila}`), estructura.loteNombre);
      valor(hoja.getCell(`B${fila}`), estructura.campo);
      valor(hoja.getCell(`C${fila}`), nombreCultivo(estructura.cultivo));
      valor(hoja.getCell(`D${fila}`), ETIQUETA_CLASIFICACION[linea.clasificacion] ?? linea.clasificacion);
      valor(hoja.getCell(`E${fila}`), linea.nombre);
      valor(hoja.getCell(`F${fila}`), linea.modo);
      valor(hoja.getCell(`G${fila}`), linea.dosis, "#,##0.00");
      valor(hoja.getCell(`H${fila}`), linea.costoUnitario, '"USD "#,##0.00');
      valor(hoja.getCell(`I${fila}`), linea.porcentaje, "0.0%");
      if (linea.porcentaje != null) hoja.getCell(`I${fila}`).value = linea.porcentaje / 100;
      if (linea.modo === "quantity") {
        formula(hoja.getCell(`J${fila}`), `IF(OR(G${fila}="",H${fila}=""),"",G${fila}*H${fila})`, '"USD "#,##0.00');
        formula(hoja.getCell(`K${fila}`), `IF(J${fila}="","",J${fila}*${haLote})`, '"USD "#,##0.00');
      } else if (linea.modo === "income_percent" || linea.modo === "insured_percent") {
        formula(
          hoja.getCell(`J${fila}`),
          `IF(OR(I${fila}="",${haLote}="",${haLote}=0),"",I${fila}*IFERROR(${ingresoLote}/${haLote},0))`,
          '"USD "#,##0.00',
        );
        formula(hoja.getCell(`K${fila}`), `IF(I${fila}="","",I${fila}*${ingresoLote})`, '"USD "#,##0.00');
      } else {
        valor(hoja.getCell(`J${fila}`), null);
        valor(hoja.getCell(`K${fila}`), null);
      }
      fila += 1;
    }
    if (directas.length > 0) {
      valor(hoja.getCell(`E${fila}`), `Subtotal ${estructura.loteNombre}`);
      formula(hoja.getCell(`K${fila}`), `SUM(K${inicio}:K${fila - 1})`, '"USD "#,##0.00');
      hoja.getRow(fila).eachCell((celda) => {
        celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: SUB } };
        celda.font = { name: FUENTE, bold: true, size: 10 };
      });
      filasTotal.push(fila);
      fila += 1;
    }
  }
  valor(hoja.getCell(`E${fila}`), "Total directos");
  if (filasTotal.length === 0) valor(hoja.getCell(`K${fila}`), 0, '"USD "#,##0.00');
  else formula(hoja.getCell(`K${fila}`), filasTotal.map((n) => `K${n}`).join("+"), '"USD "#,##0.00');
  hoja.getRow(fila).eachCell((celda) => {
    celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLAVE } };
    celda.font = { name: FUENTE, bold: true, size: 10 };
  });
  return { totalCelda: sheetRef(HOJA_ESTRUCTURA, `K${fila}`) };
}

function armarComercial(hoja: ExcelJS.Worksheet, datos: DatosExportacion, rango: RangoLotes): RefsHoja {
  prepararHoja(hoja, [22, 14, 28, 12, 14, 14, 12, 14, 16, 16]);
  hoja.getCell("A1").value = "Comercialización y fletes por lote";
  hoja.getCell("A1").font = { name: FUENTE, size: 14, bold: true, color: { argb: VERDE } };
  hoja.getRow(2).values = ["Lote", "Cultivo", "Concepto", "Km corto", "Tarifa corto ARS/tn", "Flete largo ARS/tn", "A3500", "USD/tn", "Base", "Total USD"];
  encabezado(hoja.getRow(2));

  let fila = 3;
  const filasTotal: number[] = [];
  for (const estructura of datos.estructuras) {
    const tarifa = tarifaCortoUsada(estructura.km, estructura.tramos, estructura.cortoArsTn);
    const filaLote = filaLoteExport(datos, estructura.loteId, rango);
    const tnLote = filaLote ? sheetRef(HOJA_LOTES, `I${filaLote}`) : "0";
    const ingresoLote = filaLote ? sheetRef(HOJA_LOTES, `M${filaLote}`) : "0";
    valor(hoja.getCell(`A${fila}`), estructura.loteNombre);
    valor(hoja.getCell(`B${fila}`), nombreCultivo(estructura.cultivo));
    valor(hoja.getCell(`C${fila}`), "Flete corto");
    valor(hoja.getCell(`D${fila}`), estructura.km, "#,##0.00");
    valor(hoja.getCell(`E${fila}`), tarifa, "#,##0.00");
    valor(hoja.getCell(`G${fila}`), estructura.tc, "#,##0.00");
    formula(
      hoja.getCell(`H${fila}`),
      `IF(OR(E${fila}="",G${fila}="",G${fila}=0),"",IFERROR(E${fila}/G${fila},0))`,
      '"USD "#,##0.00',
    );
    formula(hoja.getCell(`I${fila}`), tnLote, "#,##0.00");
    formula(hoja.getCell(`J${fila}`), `IF(OR(H${fila}="",I${fila}=""),"",H${fila}*I${fila})`, '"USD "#,##0.00');
    filasTotal.push(fila);
    fila += 1;

    valor(hoja.getCell(`A${fila}`), estructura.loteNombre);
    valor(hoja.getCell(`B${fila}`), nombreCultivo(estructura.cultivo));
    valor(hoja.getCell(`C${fila}`), "Flete largo");
    valor(hoja.getCell(`F${fila}`), estructura.largo, "#,##0.00");
    valor(hoja.getCell(`G${fila}`), estructura.tc, "#,##0.00");
    formula(
      hoja.getCell(`H${fila}`),
      `IF(OR(F${fila}="",G${fila}="",G${fila}=0),"",IFERROR(F${fila}/G${fila},0))`,
      '"USD "#,##0.00',
    );
    formula(hoja.getCell(`I${fila}`), tnLote, "#,##0.00");
    formula(hoja.getCell(`J${fila}`), `IF(OR(H${fila}="",I${fila}=""),"",H${fila}*I${fila})`, '"USD "#,##0.00');
    filasTotal.push(fila);
    fila += 1;

    for (const linea of estructura.lineas.filter((item) => item.grupo === "commercial" && item.modo !== "freight")) {
      valor(hoja.getCell(`A${fila}`), estructura.loteNombre);
      valor(hoja.getCell(`B${fila}`), nombreCultivo(estructura.cultivo));
      valor(hoja.getCell(`C${fila}`), linea.nombre);
      if (linea.porcentaje != null) {
        hoja.getCell(`H${fila}`).value = linea.porcentaje / 100;
        hoja.getCell(`H${fila}`).numFmt = "0.0%";
      }
      formula(hoja.getCell(`I${fila}`), ingresoLote, '"USD "#,##0.00');
      formula(hoja.getCell(`J${fila}`), `IF(H${fila}="","",H${fila}*I${fila})`, '"USD "#,##0.00');
      valor(hoja.getCell(`K${fila}`), "pct");
      filasTotal.push(fila);
      fila += 1;
    }
  }
  valor(hoja.getCell(`C${fila}`), "Total comercialización");
  if (filasTotal.length === 0) valor(hoja.getCell(`J${fila}`), 0, '"USD "#,##0.00');
  else formula(hoja.getCell(`J${fila}`), filasTotal.map((n) => `J${n}`).join("+"), '"USD "#,##0.00');
  hoja.getRow(fila).eachCell((celda) => {
    celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLAVE } };
    celda.font = { name: FUENTE, bold: true, size: 10 };
  });
  return { totalCelda: sheetRef(HOJA_COMERCIAL, `J${fila}`) };
}

function armarIndirectos(hoja: ExcelJS.Worksheet, datos: DatosExportacion, rango: RangoLotes): RefsHoja {
  prepararHoja(hoja, [28, 10, 14, 12, 16, 16, 14, 14, 16]);
  hoja.getCell("A1").value = "Costos indirectos";
  hoja.getCell("A1").font = { name: FUENTE, size: 14, bold: true, color: { argb: VERDE } };
  hoja.getRow(2).values = ["Ítem", "Moneda", "Monto original", "A3500", "Monto USD", "Método", "Base ha", "Lote", "Asignado USD"];
  encabezado(hoja.getRow(2));

  let fila = 3;
  const filasAsignado: number[] = [];
  for (const costo of datos.indirectos) {
    const inicio = fila;
    valor(hoja.getCell(`A${fila}`), costo.descripcion);
    valor(hoja.getCell(`B${fila}`), costo.moneda);
    valor(hoja.getCell(`C${fila}`), costo.importe, "#,##0.00");
    valor(hoja.getCell(`D${fila}`), costo.moneda === "ARS" ? costo.tasa ?? datos.tasa?.tasa ?? null : null, "#,##0.00");
    formula(
      hoja.getCell(`E${fila}`),
      `IF(B${fila}="USD",C${fila},IF(OR(D${fila}="",D${fila}=0),"",IFERROR(C${fila}/D${fila},0)))`,
      '"USD "#,##0.00',
    );
    valor(hoja.getCell(`F${fila}`), costo.metodo);
    valor(hoja.getCell(`G${fila}`), costo.hectareasImputadas, "#,##0.00");
    fila += 1;
    for (const asignacion of costo.asignaciones) {
      const lote = datos.lotes.find((item) => item.id === asignacion.loteId);
      valor(hoja.getCell(`A${fila}`), costo.descripcion);
      valor(hoja.getCell(`H${fila}`), lote?.nombre ?? asignacion.loteId);
      const filaLote = datos.lotes.findIndex((item) => item.id === asignacion.loteId);
      const refHa = filaLote >= 0 ? sheetRef(HOJA_LOTES, `D${rango.primera + filaLote}`) : "0";
      const refQq = filaLote >= 0 ? sheetRef(HOJA_LOTES, `H${rango.primera + filaLote}`) : "0";
      if (costo.metodo === "manual_percent") {
        valor(hoja.getCell(`G${fila}`), asignacion.porcentaje, "0.0%");
        if (asignacion.porcentaje != null) hoja.getCell(`G${fila}`).value = asignacion.porcentaje / 100;
        formula(hoja.getCell(`I${fila}`), `IF(OR(E${inicio}="",G${fila}=""),"",E${inicio}*G${fila})`, '"USD "#,##0.00');
      } else if (costo.metodo === "per_production") {
        const sumaQq =
          costo.asignaciones
            .map((item) => {
              const idx = datos.lotes.findIndex((loteItem) => loteItem.id === item.loteId);
              return idx >= 0 ? sheetRef(HOJA_LOTES, `H${rango.primera + idx}`) : "0";
            })
            .join(",") || "0";
        formula(
          hoja.getCell(`I${fila}`),
          `IF(OR(E${inicio}="",${refQq}="",SUM(${sumaQq})=0),"",IFERROR(E${inicio}*${refQq}/SUM(${sumaQq}),0))`,
          '"USD "#,##0.00',
        );
      } else if (costo.metodo === "direct") {
        formula(hoja.getCell(`I${fila}`), `E${inicio}`, '"USD "#,##0.00');
      } else {
        formula(
          hoja.getCell(`I${fila}`),
          `IF(OR(E${inicio}="",G${inicio}="",G${inicio}=0,${refHa}=""),"",IFERROR(E${inicio}*${refHa}/G${inicio},0))`,
          '"USD "#,##0.00',
        );
      }
      filasAsignado.push(fila);
      fila += 1;
    }
  }
  valor(hoja.getCell(`A${fila}`), "Total indirectos asignados");
  if (filasAsignado.length === 0) valor(hoja.getCell(`I${fila}`), 0, '"USD "#,##0.00');
  else formula(hoja.getCell(`I${fila}`), `SUM(${filasAsignado.map((n) => `I${n}`).join(",")})`, '"USD "#,##0.00');
  hoja.getRow(fila).eachCell((celda) => {
    celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLAVE } };
    celda.font = { name: FUENTE, bold: true, size: 10 };
  });
  const totalAsignado = fila;
  fila += 1;
  valor(hoja.getCell(`A${fila}`), "Otros / no asignado");
  if (datos.indirectos.length === 0) {
    valor(hoja.getCell(`I${fila}`), 0, '"USD "#,##0.00');
  } else {
    const ultimaDato = Math.max(3, totalAsignado - 1);
    formula(
      hoja.getCell(`I${fila}`),
      `SUMIF(H3:H${ultimaDato},"",E3:E${ultimaDato})-I${totalAsignado}`,
      '"USD "#,##0.00',
    );
  }
  return { totalCelda: sheetRef(HOJA_INDIRECTOS, `I${totalAsignado}`) };
}

type RefsPosicion = { proyectadoCelda: string; estimadoCelda: string };

function nombreLoteCultivo(lote: DatosExportacion["lotes"][number]): string {
  return lote.cultivoClave ? nombreCultivo(lote.cultivoClave) : (lote.cultivo ?? "");
}

function armarPosicion(hoja: ExcelJS.Worksheet, datos: DatosExportacion, rango: RangoLotes): RefsPosicion {
  prepararHoja(hoja, [14, 16, 14, 12, 12, 14, 16, 12]);
  hoja.getCell("A1").value = "Ventas y posición comercial";
  hoja.getCell("A1").font = { name: FUENTE, size: 14, bold: true, color: { argb: VERDE } };
  hoja.getRow(2).values = ["Fecha", "Cultivo", "Modalidad", "tn", "Moneda", "Precio", "Precio USD/tn", "Cerrado"];
  encabezado(hoja.getRow(2));
  const ventas = datos.ventas ?? [];
  const nombres = new Map(datos.lotes.map((lote) => [lote.cropId ?? lote.cultivo ?? "", nombreLoteCultivo(lote)]));
  ventas.forEach((venta, i) => {
    const fila = 3 + i;
    valor(hoja.getCell(`A${fila}`), venta.saleDate);
    valor(hoja.getCell(`B${fila}`), nombres.get(venta.cropId) ?? venta.cropId);
    valor(hoja.getCell(`C${fila}`), venta.modality);
    valor(hoja.getCell(`D${fila}`), venta.quantityTn, "#,##0.00");
    valor(hoja.getCell(`E${fila}`), venta.currency);
    valor(hoja.getCell(`F${fila}`), venta.unitPrice, "#,##0.00");
    const a3500 = sheetRef(HOJA_PARAMETROS, "$B$8");
    formula(
      hoja.getCell(`G${fila}`),
      `IF(F${fila}="","",IF(E${fila}="USD",F${fila},IF(OR(${a3500}="",${a3500}=0),"",IFERROR(F${fila}/${a3500},0))))`,
      '"USD "#,##0.00',
    );
    valor(hoja.getCell(`H${fila}`), venta.unitPrice == null ? 0 : 1);
  });
  const ventaPrimera = 3;
  const ventaUltima = Math.max(3, 2 + ventas.length);
  const resumenFila = ventaUltima + 2;
  hoja.getCell(`A${resumenFila}`).value = "Posición por cultivo";
  hoja.getCell(`A${resumenFila}`).font = { name: FUENTE, size: 12, bold: true, color: { argb: VERDE } };
  const cab = resumenFila + 1;
  hoja.getRow(cab).values = [
    "Cultivo",
    "Prod. tn",
    "Precio estimado USD/tn",
    "Cerrado tn",
    "A fijar tn",
    "Disponible tn",
    "Realizado USD",
    "MtM USD",
    "Proyectado USD",
    "Estimado USD",
    "Desvío USD",
  ];
  encabezado(hoja.getRow(cab), PIZARRA);
  const cultivos = [...new Set(datos.lotes.map((lote) => nombreLoteCultivo(lote)).filter(Boolean))];
  const primera = cab + 1;
  cultivos.forEach((cultivo, i) => {
    const fila = primera + i;
    valor(hoja.getCell(`A${fila}`), cultivo);
    formula(
      hoja.getCell(`B${fila}`),
      `SUMIF(${sheetRef(HOJA_LOTES, `$C$3:$C$${rango.ultima}`)},A${fila},${sheetRef(HOJA_LOTES, `$I$3:$I$${rango.ultima}`)})`,
      "#,##0.00",
    );
    formula(
      hoja.getCell(`J${fila}`),
      `SUMIF(${sheetRef(HOJA_LOTES, `$C$3:$C$${rango.ultima}`)},A${fila},${sheetRef(HOJA_LOTES, `$M$3:$M$${rango.ultima}`)})`,
      '"USD "#,##0.00',
    );
    formula(hoja.getCell(`C${fila}`), `IF(B${fila}=0,"",IFERROR(J${fila}/B${fila},0))`, '"USD "#,##0.00');
    formula(
      hoja.getCell(`D${fila}`),
      `SUMIFS($D$${ventaPrimera}:$D$${ventaUltima},$B$${ventaPrimera}:$B$${ventaUltima},A${fila},$H$${ventaPrimera}:$H$${ventaUltima},1)`,
      "#,##0.00",
    );
    formula(
      hoja.getCell(`E${fila}`),
      `SUMIFS($D$${ventaPrimera}:$D$${ventaUltima},$B$${ventaPrimera}:$B$${ventaUltima},A${fila},$C$${ventaPrimera}:$C$${ventaUltima},"a_fijar",$H$${ventaPrimera}:$H$${ventaUltima},0)`,
      "#,##0.00",
    );
    formula(hoja.getCell(`F${fila}`), `MAX(0,B${fila}-D${fila}-E${fila})`, "#,##0.00");
    formula(
      hoja.getCell(`G${fila}`),
      `SUMPRODUCT(($B$${ventaPrimera}:$B$${ventaUltima}=A${fila})*($H$${ventaPrimera}:$H$${ventaUltima}=1)*($D$${ventaPrimera}:$D$${ventaUltima})*($G$${ventaPrimera}:$G$${ventaUltima}))`,
      '"USD "#,##0.00',
    );
    formula(hoja.getCell(`H${fila}`), `IF(C${fila}="","",(F${fila}+E${fila})*C${fila})`, '"USD "#,##0.00');
    formula(hoja.getCell(`I${fila}`), `IF(H${fila}="","",G${fila}+H${fila})`, '"USD "#,##0.00');
    formula(hoja.getCell(`K${fila}`), `IF(I${fila}="","",I${fila}-J${fila})`, '"USD "#,##0.00');
  });
  const ultima = cultivos.length === 0 ? primera : primera + cultivos.length - 1;
  const total = ultima + 1;
  valor(hoja.getCell(`A${total}`), "Total");
  formula(hoja.getCell(`B${total}`), `SUM(B${primera}:B${ultima})`, "#,##0.00");
  formula(hoja.getCell(`G${total}`), `SUM(G${primera}:G${ultima})`, '"USD "#,##0.00');
  formula(hoja.getCell(`H${total}`), `SUM(H${primera}:H${ultima})`, '"USD "#,##0.00');
  formula(hoja.getCell(`I${total}`), `SUM(I${primera}:I${ultima})`, '"USD "#,##0.00');
  formula(hoja.getCell(`J${total}`), `SUM(J${primera}:J${ultima})`, '"USD "#,##0.00');
  formula(hoja.getCell(`K${total}`), `I${total}-J${total}`, '"USD "#,##0.00');
  return {
    proyectadoCelda: sheetRef(HOJA_POSICION, `I${total}`),
    estimadoCelda: sheetRef(HOJA_POSICION, `J${total}`),
  };
}

function armarResumen(
  hoja: ExcelJS.Worksheet,
  datos: DatosExportacion,
  rango: RangoLotes,
  estructura: RefsHoja,
  comercial: RefsHoja,
  indirectos: RefsHoja,
  posicion: RefsPosicion | null,
) {
  prepararHoja(hoja, [42, 18, 16, 14, 16, 16, 16]);
  hoja.mergeCells("A1:D1");
  hoja.getCell("A1").value = "Mi Campaña · Resumen y resultado";
  hoja.getCell("A1").font = { name: FUENTE, size: 16, bold: true, color: { argb: BLANCO } };
  hoja.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: VERDE } };
  hoja.getRow(1).height = 26;

  valor(hoja.getCell("A2"), "Campaña");
  formula(hoja.getCell("B2"), sheetRef(HOJA_PARAMETROS, "B3"));
  valor(hoja.getCell("C2"), "Estado");
  formula(hoja.getCell("D2"), sheetRef(HOJA_PARAMETROS, "B6"));
  valor(hoja.getCell("A3"), "Ciclo");
  formula(hoja.getCell("B3"), `${sheetRef(HOJA_PARAMETROS, "B4")}&" al "&${sheetRef(HOJA_PARAMETROS, "B5")}`);
  valor(hoja.getCell("C3"), "A3500");
  formula(hoja.getCell("D3"), sheetRef(HOJA_PARAMETROS, "B8"), "#,##0.00");
  valor(hoja.getCell("A4"), "Superficie total (ha)");
  formula(hoja.getCell("B4"), sheetRef(HOJA_LOTES, `D${rango.total}`), "#,##0.00");
  valor(hoja.getCell("C4"), "Exportado");
  formula(hoja.getCell("D4"), sheetRef(HOJA_PARAMETROS, "B9"));

  hoja.getRow(6).values = ["KPI", "Total", "USD/ha"];
  encabezado(hoja.getRow(6), PIZARRA);
  const kpis: Array<[string, string, string]> = [
    ["Superficie total (ha)", "B4", ""],
    ["Producción total (tn)", sheetRef(HOJA_LOTES, `I${rango.total}`), ""],
    ["Ingresos por ventas / producción", sheetRef(HOJA_LOTES, `M${rango.total}`), "B4"],
    ["Costos de producción", "B17", "B4"],
    ["Resultado bruto", "B20", "B4"],
    ["Resultado operativo EBITDA", "B23", "B4"],
    ["Margen operativo %", "B23", ""],
  ];
  kpis.forEach((kpi, i) => {
    const fila = 7 + i;
    valor(hoja.getCell(`A${fila}`), kpi[0]);
    formula(hoja.getCell(`B${fila}`), kpi[1], kpi[0].includes("%") ? "0.0%" : kpi[0].includes("ha") || kpi[0].includes("tn") ? "#,##0.00" : '"USD "#,##0.00');
    if (kpi[2]) formula(hoja.getCell(`C${fila}`), `IF(${kpi[2]}=0,"",IFERROR(B${fila}/${kpi[2]},0))`, '"USD "#,##0.00');
  });

  hoja.getRow(15).values = ["Estado de resultados · RT 54", "USD", "USD/ha", "% s/ Ingresos"];
  encabezado(hoja.getRow(15));
  const filasCascada = [
    { fila: 16, nombre: "Ingresos por ventas / producción", formulaUsd: sheetRef(HOJA_LOTES, `M${rango.total}`) },
    { fila: 17, nombre: "(-) Costos de producción", formulaUsd: "B18+B19" },
    { fila: 18, nombre: "    Costos directos de producción", formulaUsd: estructura.totalCelda },
    { fila: 19, nombre: "    Alquileres / arrendamientos rurales", formulaUsd: sheetRef(HOJA_LOTES, `U${rango.total}`) },
    { fila: 20, nombre: "(=) Resultado bruto", formulaUsd: "B16-B17" },
    { fila: 21, nombre: "(-) Gastos de comercialización", formulaUsd: comercial.totalCelda },
    { fila: 22, nombre: "(-) Gastos de administración / estructura", formulaUsd: indirectos.totalCelda },
    { fila: 23, nombre: "(=) Resultado operativo", formulaUsd: "B20-B21-B22" },
    { fila: 24, nombre: "(-) Resultados financieros", formulaUsd: String((datos.financiamientos ?? []).reduce((suma, credito) => suma + cronogramaFinanciamiento(credito, datos.tasa).interesTotalUsd, 0)) },
    { fila: 25, nombre: "(=) Resultado antes de impuestos", formulaUsd: "B23-B24" },
  ];
  filasCascada.forEach((paso) => {
    valor(hoja.getCell(`A${paso.fila}`), paso.nombre);
    formula(hoja.getCell(`B${paso.fila}`), paso.formulaUsd, '"USD "#,##0.00');
    formula(hoja.getCell(`C${paso.fila}`), `IF($B$4=0,"",IFERROR(B${paso.fila}/$B$4,0))`, '"USD "#,##0.00');
    formula(hoja.getCell(`D${paso.fila}`), `IF($B$16=0,"",IFERROR(B${paso.fila}/$B$16,0))`, "0.0%");
    if (paso.nombre.startsWith("(=")) {
      hoja.getRow(paso.fila).eachCell((celda) => {
        celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLAVE } };
        celda.font = { name: FUENTE, bold: true, size: 10 };
      });
    }
  });

  // Fix KPI links now that cascade rows are known.
  formula(hoja.getCell("B9"), "B16", '"USD "#,##0.00');
  formula(hoja.getCell("C9"), 'IF(B4=0,"",IFERROR(B9/B4,0))', '"USD "#,##0.00');
  formula(hoja.getCell("B10"), "B17", '"USD "#,##0.00');
  formula(hoja.getCell("C10"), 'IF(B4=0,"",IFERROR(B10/B4,0))', '"USD "#,##0.00');
  formula(hoja.getCell("B11"), "B20", '"USD "#,##0.00');
  formula(hoja.getCell("C11"), 'IF(B4=0,"",IFERROR(B11/B4,0))', '"USD "#,##0.00');
  formula(hoja.getCell("B12"), "B23", '"USD "#,##0.00');
  formula(hoja.getCell("C12"), 'IF(B4=0,"",IFERROR(B12/B4,0))', '"USD "#,##0.00');
  formula(hoja.getCell("B13"), 'IF(B16=0,"",IFERROR(B23/B16,0))', "0.0%");

  hoja.getCell("A27").value =
    "Estructura basada en RT 54 (NUA FACPCE). El resultado operativo es EBITDA. Los resultados financieros son los intereses de créditos y canjes. El resultado antes de impuestos queda antes de resultados por tenencia e Impuesto a las Ganancias; no es caja.";
  hoja.getCell("A27").font = { name: FUENTE, size: 9, italic: true, color: { argb: PIZARRA } };
  hoja.mergeCells("A27:D27");
  if (posicion) {
    hoja.getCell("A28").value =
      "El Estimado usa el precio presupuestado. El Proyectado suma lo realizado y el saldo abierto a mercado.";
    hoja.getCell("A28").font = { name: FUENTE, size: 9, italic: true, color: { argb: PIZARRA } };
    hoja.mergeCells("A28:G28");
  }

  hoja.getRow(30).values = ["Cultivo", "Ha", "Ingreso USD"];
  encabezado(hoja.getRow(30), PIZARRA);
  const cultivos = [...new Set(datos.lotes.map((lote) => (lote.cultivoClave ? nombreCultivo(lote.cultivoClave) : lote.cultivo)).filter(Boolean))] as string[];
  cultivos.forEach((cultivo, i) => {
    const fila = 31 + i;
    valor(hoja.getCell(`A${fila}`), cultivo);
    formula(
      hoja.getCell(`B${fila}`),
      `SUMIF(${sheetRef(HOJA_LOTES, `$C$3:$C$${rango.ultima}`)},A${fila},${sheetRef(HOJA_LOTES, `$D$3:$D$${rango.ultima}`)})`,
      "#,##0.00",
    );
    formula(
      hoja.getCell(`C${fila}`),
      `SUMIF(${sheetRef(HOJA_LOTES, `$C$3:$C$${rango.ultima}`)},A${fila},${sheetRef(HOJA_LOTES, `$M$3:$M$${rango.ultima}`)})`,
      '"USD "#,##0.00',
    );
  });

  if (!posicion) return;
  const inicio = 31 + cultivos.length + 2;
  hoja.getCell(`A${inicio}`).value = "Estimado vs Proyectado (Real + MtM)";
  hoja.getCell(`A${inicio}`).font = { name: FUENTE, size: 12, bold: true, color: { argb: VERDE } };
  hoja.getRow(inicio + 1).values = ["Concepto", "Estimado USD", "Estimado USD/ha", "Proyectado USD", "Proyectado USD/ha", "Desvío USD", "Desvío %"];
  encabezado(hoja.getRow(inicio + 1), PIZARRA);
  const ratio = `IF(B16=0,1,IFERROR(${posicion.proyectadoCelda}/B16,1))`;
  const pctDirectos = `SUMIF(${sheetRef(HOJA_ESTRUCTURA, "$F:$F")},"income_percent",${sheetRef(HOJA_ESTRUCTURA, "$K:$K")})+SUMIF(${sheetRef(HOJA_ESTRUCTURA, "$F:$F")},"insured_percent",${sheetRef(HOJA_ESTRUCTURA, "$K:$K")})`;
  const pctComercial = `SUMIF(${sheetRef(HOJA_COMERCIAL, "$K:$K")},"pct",${sheetRef(HOJA_COMERCIAL, "$J:$J")})`;
  const filas = [
    { nombre: "Ingresos por ventas / producción", estimado: "B16", proyectado: posicion.proyectadoCelda },
    { nombre: "(-) Costos de producción", estimado: "B17", proyectado: `D${inicio + 4}+B19` },
    { nombre: "    Costos directos de producción", estimado: "B18", proyectado: `B18-(${pctDirectos})+(${pctDirectos})*(${ratio})` },
    { nombre: "    Alquileres / arrendamientos rurales", estimado: "B19", proyectado: "B19" },
    { nombre: "(=) Resultado bruto", estimado: "B20", proyectado: `D${inicio + 2}-D${inicio + 3}` },
    { nombre: "(-) Gastos de comercialización", estimado: "B21", proyectado: `B21-(${pctComercial})+(${pctComercial})*(${ratio})` },
    { nombre: "(-) Gastos de administración / estructura", estimado: "B22", proyectado: "B22" },
    { nombre: "(=) Resultado operativo", estimado: "B23", proyectado: `D${inicio + 6}-D${inicio + 7}-D${inicio + 8}` },
  ];
  filas.forEach((filaDef, i) => {
    const fila = inicio + 2 + i;
    valor(hoja.getCell(`A${fila}`), filaDef.nombre);
    formula(hoja.getCell(`B${fila}`), filaDef.estimado, '"USD "#,##0.00');
    formula(hoja.getCell(`C${fila}`), `IF($B$4=0,"",IFERROR(B${fila}/$B$4,0))`, '"USD "#,##0.00');
    formula(hoja.getCell(`D${fila}`), filaDef.proyectado, '"USD "#,##0.00');
    formula(hoja.getCell(`E${fila}`), `IF($B$4=0,"",IFERROR(D${fila}/$B$4,0))`, '"USD "#,##0.00');
    formula(hoja.getCell(`F${fila}`), `D${fila}-B${fila}`, '"USD "#,##0.00');
    formula(hoja.getCell(`G${fila}`), `IF(B${fila}=0,"",IFERROR(F${fila}/B${fila},0))`, "0.0%");
  });
}

export function lotesParaMotor(datos: DatosExportacion): LoteSimulable[] {
  return datos.lotes.map((lote) => {
    const estructura =
      datos.estructuras.find((item) => item.loteId === lote.id) ??
      (lote.cultivoClave ? datos.estructuras.find((item) => item.cultivo === lote.cultivoClave) : undefined);
    const base: LoteSimulable = {
      id: lote.id,
      nombre: lote.nombre,
      campo: lote.campo,
      hectareas: lote.hectareas,
      cropId: lote.cropId ?? lote.cultivo,
      cultivo: lote.cultivo,
      tenencia: lote.tenencia,
      rindeQqHa: lote.rindeQqHa,
      precio: lote.precio,
      monedaPrecio: lote.monedaPrecio,
      tasaPrecio: lote.monedaPrecio === "ARS" ? datos.tasa : null,
      directos: [],
      indirectos: [],
      alquiler:
        lote.tenencia === "rented"
          ? {
              unidad: lote.alquilerUnidad,
              importe: lote.alquilerImporte,
              moneda: lote.alquilerMoneda,
              qqHa: lote.alquilerQqHa,
              precio: lote.alquilerPrecio,
              monedaPrecio: lote.alquilerMonedaPrecio,
              fecha: lote.alquilerFecha,
              grano: lote.cultivo,
              tasa:
                lote.alquilerTasa && lote.alquilerFecha
                  ? { tasa: lote.alquilerTasa, fecha: lote.alquilerFecha, unidad: "ARS/USD", fuente: "BCRA A3500 · tipo de cambio de referencia" }
                  : null,
            }
          : null,
      planId: null,
      estructura: estructura
        ? {
            cultivo: estructura.cultivo,
            lineas: estructura.lineas,
            km: estructura.km,
            largo: estructura.largo,
            tc: estructura.tc,
            tramos: estructura.tramos,
            cortoArsTn: estructura.cortoArsTn,
          }
        : null,
    };
    const aplicado = aplicarEstructuraLote(base);
    const indirectosLote = datos.indirectos.flatMap((costo) => {
      const asignacion = costo.asignaciones.find((item) => item.loteId === lote.id);
      if (!asignacion) return [];
      const usd =
        costo.moneda === "USD"
          ? costo.importe
          : costo.tasa
            ? costo.importe / costo.tasa
            : datos.tasa
              ? costo.importe / datos.tasa.tasa
              : null;
      if (usd == null) return [];
      let parte = usd;
      if (costo.metodo === "per_hectare" && costo.hectareasImputadas && lote.hectareas) {
        parte = usd * (lote.hectareas / costo.hectareasImputadas);
      } else if (costo.metodo === "manual_percent" && asignacion.porcentaje != null) {
        parte = usd * (asignacion.porcentaje / 100);
      }
      return [{ importe: parte, moneda: "USD" as const, tasa: null, fecha: null }];
    });
    return { ...aplicado, indirectos: indirectosLote };
  });
}

export function totalesMotor(datos: DatosExportacion) {
  return armarResultados(lotesParaMotor(datos));
}

export function totalesProyectados(datos: DatosExportacion) {
  const mercado = lotesParaMotor(datos);
  const ventas = datos.ventas ?? [];
  if (ventas.length === 0) return armarResultados(mercado);
  const conPrecio = aplicarPrecioProyectado(mercado, { ventas, tasa: datos.tasa, lotesCampana: mercado });
  const usaRubros = conPrecio.some((lote) => (lote.estructura?.lineas.length ?? 0) > 0);
  return armarResultados(
    conPrecio.map((lote) => {
      const aplicado = aplicarEstructuraLote(usaRubros ? { ...lote, directos: [] } : lote);
      return { ...aplicado, indirectos: lote.indirectos };
    }),
  );
}

export { HOJA_RESUMEN, HOJA_LOTES, HOJA_ESTRUCTURA, HOJA_COMERCIAL, HOJA_INDIRECTOS, HOJA_PARAMETROS, HOJA_POSICION };
