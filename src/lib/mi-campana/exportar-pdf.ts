import { readFileSync } from "node:fs";
import { join } from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { campanaTieneVentas, NOTA_ESTIMADO_INTACTO } from "@/lib/mi-campana/comercializacion";
import { armarEstadoResultados, margenOperativoPct, NOTA_RT54 } from "@/lib/mi-campana/estado-resultados";
import type { DatosExportacion } from "@/lib/mi-campana/exportar-datos";
import { lotesParaMotor, totalesMotor, totalesProyectados } from "@/lib/mi-campana/exportar-excel";
import { cronogramaFinanciamiento } from "@/lib/mi-campana/finanzas";
import { etiquetaPaso, matrizSensibilidad } from "@/lib/mi-campana/simulador";
import type { FilaResultado } from "@/lib/mi-campana/operacion";

const A4 = { ancho: 595.28, alto: 841.89 };
const MARGEN = 36;
const VERDE = rgb(0.08, 0.33, 0.18);
const SLATE = rgb(0.12, 0.16, 0.23);
const MUTED = rgb(0.39, 0.45, 0.55);
const LINEA = rgb(0.89, 0.91, 0.94);
const FONDO = rgb(1, 1, 1);
const KPI = rgb(0.96, 0.98, 0.97);
const SUB = rgb(0.93, 0.97, 0.94);
const POS = rgb(0.86, 0.95, 0.88);
const NEG = rgb(0.99, 0.89, 0.89);
const BASE = rgb(0.99, 0.95, 0.78);

export type InformePdf = {
  nombre: string;
  ciclo: string;
  estado: string;
  hectareas: number;
  a3500: number | null;
  exportado: string;
  ingresos: number;
  costoTotal: number;
  resultado: number;
  margenPct: number | null;
  estadoResultados: ReturnType<typeof armarEstadoResultados>;
  cultivos: Array<{
    cultivo: string;
    hectareas: number;
    rindeTnHa: number | null;
    ingresoHa: number;
    costoHa: number;
    resultadoHa: number;
    resultado: number;
    margenPct: number | null;
  }>;
  lotes: Array<{
    nombre: string;
    campo: string;
    cultivo: string;
    hectareas: number;
    resultado: number;
    margenPct: number | null;
  }>;
  matriz: ReturnType<typeof matrizSensibilidad>;
  avisos: string[];
  notaPrecio: string | null;
  comparacion: {
    estimadoIngresos: number;
    proyectadoIngresos: number;
    estimadoResultado: number;
    proyectadoResultado: number;
    desvioIngresos: number;
    desvioResultado: number;
    desvioPct: number | null;
  } | null;
};

function numero(valor: number, decimales = 2): string {
  return new Intl.NumberFormat("es-AR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(valor);
}

function fechaArt(fecha: Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Cordoba",
    dateStyle: "short",
    timeStyle: "short",
  }).format(fecha);
}

export function fechaArchivoArt(fecha: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Cordoba",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(fecha);
}

function estadoTexto(estado: DatosExportacion["campana"]["estado"]): string {
  return estado === "closed" ? "Cerrada" : "Abierta";
}

export function armarInformePdf(datos: DatosExportacion): InformePdf {
  const lotesMotor = lotesParaMotor(datos);
  const calculo = totalesMotor(datos);
  const hectareas = calculo.filas.reduce((suma, fila) => suma + fila.hectareas, 0);
  const ingresos = calculo.filas.reduce((suma, fila) => suma + fila.ingreso, 0);
  const directos = calculo.filas.reduce((suma, fila) => suma + fila.directos, 0);
  const comercializacion = calculo.filas.reduce((suma, fila) => suma + fila.comercializacion, 0);
  const alquiler = calculo.filas.reduce((suma, fila) => suma + fila.alquiler, 0);
  const indirectos = calculo.filas.reduce((suma, fila) => suma + fila.indirectos, 0);
  const resultado = calculo.filas.reduce((suma, fila) => suma + fila.resultado, 0);
  const costoTotal = directos + comercializacion + alquiler + indirectos;
  const porCultivo = new Map<string, FilaResultado[]>();
  for (const fila of calculo.filas) {
    porCultivo.set(fila.cultivo, [...(porCultivo.get(fila.cultivo) ?? []), fila]);
  }
  const cultivos = [...porCultivo.entries()].map(([cultivo, filas]) => {
    const ha = filas.reduce((suma, fila) => suma + fila.hectareas, 0);
    const ingreso = filas.reduce((suma, fila) => suma + fila.ingreso, 0);
    const costo = filas.reduce((suma, fila) => suma + fila.directos + fila.comercializacion + fila.alquiler + fila.indirectos, 0);
    const res = filas.reduce((suma, fila) => suma + fila.resultado, 0);
    const rindeQq = filas.reduce((suma, fila) => {
      const lote = lotesMotor.find((item) => item.id === fila.id);
      return suma + (lote?.rindeQqHa ?? 0) * fila.hectareas;
    }, 0);
    return {
      cultivo,
      hectareas: ha,
      rindeTnHa: ha > 0 ? rindeQq / ha / 10 : null,
      ingresoHa: ha > 0 ? ingreso / ha : 0,
      costoHa: ha > 0 ? costo / ha : 0,
      resultadoHa: ha > 0 ? res / ha : 0,
      resultado: res,
      margenPct: margenOperativoPct(res, ingreso),
    };
  });
  return {
    nombre: datos.campana.nombre,
    ciclo: `${datos.campana.inicio ?? "s/d"} al ${datos.campana.fin ?? "s/d"}`,
    estado: estadoTexto(datos.campana.estado),
    hectareas,
    a3500: datos.tasa?.tasa ?? null,
    exportado: fechaArt(datos.exportadoEn),
    ingresos,
    costoTotal,
    resultado,
    margenPct: margenOperativoPct(resultado, ingresos),
    estadoResultados: armarEstadoResultados({
      ingresos,
      directos,
      alquiler,
      comercializacion,
      indirectos,
      hectareas,
      resultadoFinanciero: (datos.financiamientos ?? []).reduce(
        (suma, credito) => suma + cronogramaFinanciamiento(credito, datos.tasa).interesTotalUsd,
        0,
      ),
    }),
    cultivos,
    lotes: calculo.filas.map((fila) => ({
      nombre: fila.nombre,
      campo: fila.campo,
      cultivo: fila.cultivo,
      hectareas: fila.hectareas,
      resultado: fila.resultado,
      margenPct: margenOperativoPct(fila.resultado, fila.ingreso),
    })),
    matriz: matrizSensibilidad(lotesMotor, {
      metrica: "resultado_ha",
      costosPct: 0,
      alcance: { tipo: "campana" },
    }),
    avisos: calculo.avisos,
    notaPrecio: campanaTieneVentas(datos.ventas) ? NOTA_ESTIMADO_INTACTO : null,
    comparacion: campanaTieneVentas(datos.ventas)
      ? (() => {
          const proyectado = totalesProyectados(datos);
          const proyectadoIngresos = proyectado.filas.reduce((suma, fila) => suma + fila.ingreso, 0);
          const proyectadoResultado = proyectado.filas.reduce((suma, fila) => suma + fila.resultado, 0);
          const desvioIngresos = proyectadoIngresos - ingresos;
          return {
            estimadoIngresos: ingresos,
            proyectadoIngresos,
            estimadoResultado: resultado,
            proyectadoResultado,
            desvioIngresos,
            desvioResultado: proyectadoResultado - resultado,
            desvioPct: ingresos === 0 ? null : desvioIngresos / ingresos,
          };
        })()
      : null,
  };
}

function fuente(nombre: "LiberationSans-Regular.ttf" | "LiberationSans-Bold.ttf"): Buffer {
  return readFileSync(join(process.cwd(), "src/lib/mi-campana/fonts", nombre));
}

function texto(pagina: PDFPage, valor: string, x: number, y: number, font: PDFFont, size: number, color = SLATE) {
  pagina.drawText(valor, { x, y, size, font, color });
}

function derecha(pagina: PDFPage, valor: string, xDerecha: number, y: number, font: PDFFont, size: number, color = SLATE) {
  const ancho = font.widthOfTextAtSize(valor, size);
  pagina.drawText(valor, { x: xDerecha - ancho, y, size, font, color });
}

function pie(pagina: PDFPage, font: PDFFont, paginaN: number) {
  texto(pagina, `Resumen Agrario · Mi Campaña · Página ${paginaN} de 2`, MARGEN, 22, font, 8, MUTED);
}

export async function generarPdfCampana(datos: DatosExportacion): Promise<Buffer> {
  const informe = armarInformePdf(datos);
  const libro = await PDFDocument.create();
  libro.registerFontkit(fontkit);
  const regular = await libro.embedFont(fuente("LiberationSans-Regular.ttf"), { subset: true });
  const bold = await libro.embedFont(fuente("LiberationSans-Bold.ttf"), { subset: true });
  const p1 = libro.addPage([A4.ancho, A4.alto]);
  const p2 = libro.addPage([A4.ancho, A4.alto]);
  p1.drawRectangle({ x: 0, y: 0, width: A4.ancho, height: A4.alto, color: FONDO });
  p2.drawRectangle({ x: 0, y: 0, width: A4.ancho, height: A4.alto, color: FONDO });

  p1.drawRectangle({ x: 0, y: A4.alto - 54, width: A4.ancho, height: 54, color: VERDE });
  texto(p1, "Resumen Agrario · Mi Campaña", MARGEN, A4.alto - 24, bold, 11, rgb(1, 1, 1));
  texto(p1, informe.nombre, MARGEN, A4.alto - 42, regular, 10, rgb(0.9, 0.96, 0.92));

  let y = A4.alto - 78;
  texto(p1, "Resumen ejecutivo", MARGEN, y, bold, 16, VERDE);
  y -= 18;
  texto(p1, `Ciclo ${informe.ciclo}  ·  ${informe.estado}  ·  ${numero(informe.hectareas)} ha`, MARGEN, y, regular, 9, MUTED);
  y -= 14;
  texto(
    p1,
    `A3500 ${informe.a3500 == null ? "s/d" : `${numero(informe.a3500)} ARS/USD`}  ·  Exportado ${informe.exportado} ART`,
    MARGEN,
    y,
    regular,
    9,
    MUTED,
  );

  y -= 28;
  const costosProduccion = informe.estadoResultados.find((fila) => fila.concepto === "(-) Costos de producción")?.usd ?? 0;
  const gastos =
    (informe.estadoResultados.find((fila) => fila.concepto === "(-) Gastos de comercialización")?.usd ?? 0) +
    (informe.estadoResultados.find((fila) => fila.concepto === "(-) Gastos de administración / estructura")?.usd ?? 0);
  const resultadoBruto = informe.estadoResultados.find((fila) => fila.concepto === "(=) Resultado bruto")?.usd ?? 0;
  const kpis = [
    { titulo: "Ingresos brutos", total: informe.ingresos },
    { titulo: "Costos de producción", total: costosProduccion, resta: true },
    { titulo: "Resultado bruto", total: resultadoBruto },
    { titulo: "Gastos", total: gastos, resta: true },
    { titulo: "Resultado operativo", total: informe.resultado },
  ];
  const anchoKpi = (A4.ancho - MARGEN * 2 - 24) / 5;
  kpis.forEach((kpi, i) => {
    const x = MARGEN + i * (anchoKpi + 6);
    p1.drawRectangle({ x, y: y - 42, width: anchoKpi, height: 54, color: KPI });
    texto(p1, kpi.titulo, x + 8, y, regular, 8, MUTED);
    const principal = `${kpi.resta ? "−" : ""}USD ${numero(kpi.total ?? 0)}`;
    texto(p1, principal, x + 8, y - 16, bold, 8, kpi.resta ? rgb(0.62, 0.16, 0.22) : SLATE);
    const debajo = informe.hectareas > 0 ? `${numero((kpi.total ?? 0) / informe.hectareas)} USD/ha` : "s/d";
    texto(p1, debajo, x + 8, y - 30, regular, 8, MUTED);
  });

  y -= 68;
  texto(p1, "Estado de resultados · RT 54 (NUA FACPCE)", MARGEN, y, bold, 12, VERDE);
  y -= 16;
  const cols = [MARGEN, 340, 430, 520];
  p1.drawRectangle({ x: MARGEN, y: y - 6, width: A4.ancho - MARGEN * 2, height: 18, color: SLATE });
  texto(p1, "Concepto", cols[0] + 6, y, bold, 8, rgb(1, 1, 1));
  derecha(p1, "USD total", cols[1] + 70, y, bold, 8, rgb(1, 1, 1));
  derecha(p1, "USD/ha", cols[2] + 70, y, bold, 8, rgb(1, 1, 1));
  derecha(p1, "% s/ ingreso", A4.ancho - MARGEN - 6, y, bold, 8, rgb(1, 1, 1));
  y -= 20;
  for (const fila of informe.estadoResultados) {
    if (fila.tipo === "subtotal") {
      p1.drawRectangle({ x: MARGEN, y: y - 5, width: A4.ancho - MARGEN * 2, height: 18, color: SUB });
    }
    const font = fila.tipo === "subtotal" ? bold : regular;
    const xConcepto = fila.nivel === 1 ? MARGEN + 16 : MARGEN + 6;
    texto(p1, fila.concepto, xConcepto, y, font, 8, fila.nivel === 1 ? MUTED : SLATE);
    const signo = fila.tipo === "resta" ? "−" : "";
    derecha(p1, `${signo}${numero(Math.abs(fila.usd))}`, cols[1] + 70, y, font, 8);
    derecha(p1, fila.usdHa == null ? "s/d" : numero(fila.usdHa), cols[2] + 70, y, font, 8);
    derecha(p1, fila.pct == null ? "s/d" : `${numero(fila.pct * 100, 1)} %`, A4.ancho - MARGEN - 6, y, font, 8);
    y -= 18;
  }
  y -= 8;
  const palabras = NOTA_RT54.split(" ");
  let linea = "";
  for (const palabra of palabras) {
    const siguiente = linea ? `${linea} ${palabra}` : palabra;
    if (regular.widthOfTextAtSize(siguiente, 7.5) > A4.ancho - MARGEN * 2) {
      texto(p1, linea, MARGEN, y, regular, 7.5, MUTED);
      y -= 11;
      linea = palabra;
    } else {
      linea = siguiente;
    }
  }
  if (linea) texto(p1, linea, MARGEN, y, regular, 7.5, MUTED);
  if (informe.notaPrecio) {
    y -= 12;
    texto(p1, informe.notaPrecio, MARGEN, y, regular, 7.5, MUTED);
  }
  pie(p1, regular, 1);

  y = A4.alto - 48;
  if (informe.comparacion) {
    texto(p2, "Estimado vs Proyectado (Real + MtM)", MARGEN, y, bold, 12, VERDE);
    y -= 16;
    const c = informe.comparacion;
    const filasCmp = [
      ["Ingresos", c.estimadoIngresos, c.proyectadoIngresos, c.desvioIngresos],
      ["Resultado operativo", c.estimadoResultado, c.proyectadoResultado, c.desvioResultado],
    ] as const;
    texto(p2, "Concepto", MARGEN, y, bold, 8, MUTED);
    derecha(p2, "Estimado", 280, y, bold, 8, MUTED);
    derecha(p2, "Proyectado", 400, y, bold, 8, MUTED);
    derecha(p2, "Desvío", A4.ancho - MARGEN, y, bold, 8, MUTED);
    y -= 14;
    for (const fila of filasCmp) {
      texto(p2, fila[0], MARGEN, y, regular, 8);
      derecha(p2, numero(fila[1]), 280, y, regular, 8);
      derecha(p2, numero(fila[2]), 400, y, regular, 8);
      derecha(p2, `${fila[3] > 0 ? "+" : ""}${numero(fila[3])}`, A4.ancho - MARGEN, y, regular, 8, fila[3] < 0 ? NEG : VERDE);
      y -= 13;
    }
    if (c.desvioPct != null) {
      texto(p2, `Desvío de ingresos ${c.desvioPct > 0 ? "+" : ""}${numero(c.desvioPct * 100, 1)} %`, MARGEN, y, regular, 8, MUTED);
      y -= 14;
    }
    y -= 8;
  }
  texto(p2, "Rentabilidad por cultivo", MARGEN, y, bold, 14, VERDE);
  y -= 18;
  p2.drawRectangle({ x: MARGEN, y: y - 6, width: A4.ancho - MARGEN * 2, height: 18, color: SLATE });
  const cab = ["Cultivo", "ha", "tn/ha", "Ing. USD/ha", "Costo USD/ha", "Res. USD/ha", "Resultado", "Margen"];
  const xs = [MARGEN + 4, 118, 158, 210, 278, 348, 430, 500];
  cab.forEach((etiqueta, i) => {
    if (i === 0) texto(p2, etiqueta, xs[i], y, bold, 7, rgb(1, 1, 1));
    else derecha(p2, etiqueta, xs[i] + 48, y, bold, 7, rgb(1, 1, 1));
  });
  y -= 18;
  if (informe.cultivos.length === 0) {
    texto(p2, "No hay cultivos con rinde y precio para calcular.", MARGEN, y, regular, 9, MUTED);
    y -= 16;
  }
  for (const fila of informe.cultivos) {
    texto(p2, fila.cultivo, xs[0], y, regular, 8);
    derecha(p2, numero(fila.hectareas), xs[1] + 48, y, regular, 8);
    derecha(p2, fila.rindeTnHa == null ? "s/d" : numero(fila.rindeTnHa), xs[2] + 48, y, regular, 8);
    derecha(p2, numero(fila.ingresoHa), xs[3] + 48, y, regular, 8);
    derecha(p2, numero(fila.costoHa), xs[4] + 48, y, regular, 8);
    derecha(p2, numero(fila.resultadoHa), xs[5] + 48, y, regular, 8);
    derecha(p2, numero(fila.resultado), xs[6] + 58, y, regular, 8);
    derecha(p2, fila.margenPct == null ? "s/d" : `${numero(fila.margenPct, 1)} %`, A4.ancho - MARGEN - 4, y, regular, 8);
    p2.drawLine({ start: { x: MARGEN, y: y - 4 }, end: { x: A4.ancho - MARGEN, y: y - 4 }, thickness: 0.4, color: LINEA });
    y -= 16;
  }

  if (informe.lotes.length > 0 && informe.lotes.length <= 8) {
    y -= 10;
    texto(p2, "Resumen por lote", MARGEN, y, bold, 11, VERDE);
    y -= 16;
    for (const lote of informe.lotes) {
      texto(p2, `${lote.campo} · ${lote.nombre} · ${lote.cultivo}`, MARGEN, y, regular, 8);
      derecha(p2, `${numero(lote.hectareas)} ha`, 400, y, regular, 8);
      derecha(p2, `USD ${numero(lote.resultado)}`, 490, y, regular, 8);
      derecha(p2, lote.margenPct == null ? "s/d" : `${numero(lote.margenPct, 1)} %`, A4.ancho - MARGEN, y, regular, 8);
      y -= 13;
    }
  }

  y -= 12;
  texto(p2, "Matriz de sensibilidad 9×9 · Resultado operativo USD/ha", MARGEN, y, bold, 12, VERDE);
  y -= 14;
  texto(p2, "Estimado (100% abierto). Rinde \\ Precio, de −20 % a +20 % en pasos de 5 %. Campaña completa.", MARGEN, y, regular, 8, MUTED);
  y -= 16;
  const pasos = informe.matriz.pasos;
  const celdaW = 52;
  const celdaH = 16;
  const origenX = MARGEN + 42;
  texto(p2, "Rinde \\ Precio", MARGEN, y, bold, 6.5, MUTED);
  pasos.forEach((paso, i) => {
    derecha(p2, etiquetaPaso(paso), origenX + i * celdaW + celdaW - 4, y, bold, 6.5, MUTED);
  });
  y -= 14;
  informe.matriz.celdas.forEach((fila) => {
    texto(p2, etiquetaPaso(fila[0].rindePct), MARGEN, y, bold, 6.5, MUTED);
    fila.forEach((celda, i) => {
      const x = origenX + i * celdaW;
      const base = celda.rindePct === 0 && celda.precioPct === 0;
      const color = base ? BASE : celda.valor != null && celda.valor < 0 ? NEG : POS;
      p2.drawRectangle({ x, y: y - 4, width: celdaW - 2, height: celdaH, color });
      if (base) {
        p2.drawRectangle({ x, y: y - 4, width: celdaW - 2, height: celdaH, borderColor: VERDE, borderWidth: 1 });
      }
      const valor = celda.valor == null ? "s/d" : numero(celda.valor, 0);
      derecha(p2, valor, x + celdaW - 6, y, base ? bold : regular, 6.5);
    });
    y -= celdaH;
  });
  y -= 10;
  texto(p2, "El alquiler pactado en qq/ha acompaña el precio simulado.", MARGEN, y, regular, 8, MUTED);
  pie(p2, regular, 2);

  const bytes = await libro.save();
  return Buffer.from(bytes);
}
