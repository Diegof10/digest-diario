/**
 * Cuentas y lecturas de la curva. No consulta la red.
 * La tasa anual y el ejemplo del pase salen de acá, así la pantalla y los tests usan la misma fórmula.
 */

import { inflateSync } from "node:zlib";
import { dmyToIso, diasCorridos } from "@/lib/habiles";
import type { GranoCurva, MesContrato } from "@/lib/curva-tipos";

export const MESES: MesContrato[] = [
  "ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC",
];

const MES_NRO: Record<MesContrato, number> = {
  ENE: 1, FEB: 2, MAR: 3, ABR: 4, MAY: 5, JUN: 6,
  JUL: 7, AGO: 8, SEP: 9, OCT: 10, NOV: 11, DIC: 12,
};

/**
 * Centavos por bushel de Chicago → dólares por tonelada.
 * Es el factor físico del bushel (maíz 56 lb, soja y trigo 60 lb), el mismo que usa el tablero.
 * Chicago no publica dólares por tonelada: la conversión se muestra aparte.
 */
export const FACTOR_CENTAVOS_A_USD_T: Record<GranoCurva, number> = {
  maiz: 0.393682,
  soja: 0.367437,
  trigo: 0.367437,
};

const MES_EN: Record<string, MesContrato> = {
  Jan: "ENE", Feb: "FEB", Mar: "MAR", Apr: "ABR", May: "MAY", Jun: "JUN",
  Jul: "JUL", Aug: "AGO", Sep: "SEP", Oct: "OCT", Nov: "NOV", Dec: "DIC",
};

const PREFIJO: Record<GranoCurva, string> = { maiz: "MAI", soja: "SOJ", trigo: "TRI" };

export function numAr(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const t = raw.trim().replace(/[^\d.,-]/g, "");
  if (!t || t === "-" || t === "," || t === ".") return null;
  let n: number;
  if (t.includes(",")) n = Number(t.replace(/\./g, "").replace(",", "."));
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) n = Number(t.replace(/\./g, ""));
  else n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Precio de acopio escrito por la persona. Vacío = usar la pizarra. */
export function parseAcopio(raw: string): number | null {
  const t = raw.trim();
  if (!t) return null;
  return numAr(t);
}

export function usdPorTonelada(ars: number, mayorista: number): number | null {
  if (!(ars > 0) || !(mayorista > 0)) return null;
  return Math.round((ars / mayorista) * 100) / 100;
}

export function usdTDesdeCentavos(grano: GranoCurva, centavos: number): number | null {
  if (!(centavos > 0)) return null;
  return Math.round(centavos * FACTOR_CENTAVOS_A_USD_T[grano] * 100) / 100;
}

export function sumarDias(iso: string, dias: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + dias);
  return dt.toISOString().slice(0, 10);
}

/** Misma fecha del año anterior. El 29 de febrero cae en el 28. */
export function restarAnio(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y - 1, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) dt.setUTCDate(0);
  return dt.toISOString().slice(0, 10);
}

export function diasEntre(desde: string, hasta: string): number | null {
  return diasCorridos(desde, hasta);
}

/**
 * Fecha publicada más cercana al objetivo.
 * Si hay dos a la misma distancia, queda la anterior.
 * Más allá de `maxDias` no se usa: no es "el mismo día".
 */
export function fechaMasCercana(objetivo: string, fechas: string[], maxDias = 7): string | null {
  let best: string | null = null;
  let bestAbs = maxDias + 1;
  for (const f of fechas) {
    const delta = diasEntre(objetivo, f);
    if (delta == null) continue;
    const abs = Math.abs(delta);
    if (abs < bestAbs || (abs === bestAbs && best != null && f < best)) {
      best = f;
      bestAbs = abs;
    }
  }
  return best;
}

/* ------------------------------ feriados ------------------------------ */

/** Domingo de Pascua (algoritmo gregoriano). */
export function pascua(anio: number): string {
  const a = anio % 19;
  const b = Math.floor(anio / 100);
  const c = anio % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

function isoDe(anio: number, mes: number, dia: number): string {
  return `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

/**
 * Feriados trasladables (ley 27.399): martes o miércoles → lunes anterior;
 * jueves o viernes → lunes siguiente. Sábado y domingo no mueven un día hábil.
 */
export function trasladar(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const wd = dt.getUTCDay();
  if (wd === 2 || wd === 3) dt.setUTCDate(dt.getUTCDate() - (wd - 1));
  else if (wd === 4 || wd === 5) dt.setUTCDate(dt.getUTCDate() + (8 - wd));
  return dt.toISOString().slice(0, 10);
}

const feriadosMemo = new Map<number, Set<string>>();

/**
 * Feriados nacionales. No incluye feriados puente (se decretan cada año)
 * ni un cierre extraordinario del mercado.
 */
export function feriadosNacionales(anio: number): Set<string> {
  const ya = feriadosMemo.get(anio);
  if (ya) return ya;
  const pas = pascua(anio);
  const set = new Set<string>([
    isoDe(anio, 1, 1),
    sumarDias(pas, -48),
    sumarDias(pas, -47),
    sumarDias(pas, -2),
    isoDe(anio, 3, 24),
    isoDe(anio, 4, 2),
    isoDe(anio, 5, 1),
    isoDe(anio, 5, 25),
    isoDe(anio, 6, 20),
    isoDe(anio, 7, 9),
    isoDe(anio, 12, 8),
    isoDe(anio, 12, 25),
    trasladar(isoDe(anio, 6, 17)),
    trasladar(isoDe(anio, 8, 17)),
    trasladar(isoDe(anio, 10, 12)),
    trasladar(isoDe(anio, 11, 20)),
  ]);
  feriadosMemo.set(anio, set);
  return set;
}

export function esFeriado(iso: string): boolean {
  const anio = Number(iso.slice(0, 4));
  return feriadosNacionales(anio).has(iso);
}

function esRueda(iso: string): boolean {
  const [y, m, d] = iso.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (wd === 0 || wd === 6) return false;
  return !esFeriado(iso);
}

/**
 * Último día de negociación de soja, maíz y trigo Rosario en dólares.
 * Reglamento: la última rueda previa a las últimas cinco ruedas del mes de entrega.
 * Una rueda es un día de semana que no es feriado nacional.
 */
export function vencimientoContrato(anio: number, mes: number): string | null {
  if (mes < 1 || mes > 12) return null;
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const ruedas: string[] = [];
  for (let dia = 1; dia <= ultimo; dia++) {
    const iso = isoDe(anio, mes, dia);
    if (esRueda(iso)) ruedas.push(iso);
  }
  if (ruedas.length < 6) return null;
  return ruedas[ruedas.length - 6];
}

export function vencimientoDe(anio: number, mes: MesContrato): string | null {
  return vencimientoContrato(anio, MES_NRO[mes]);
}

/* -------------------------------- tasa -------------------------------- */

/** (precio / referencia − 1). null si no se puede dividir. */
export function diferenciaRatio(precio: number, referencia: number): number | null {
  if (!(precio > 0) || !(referencia > 0)) return null;
  return precio / referencia - 1;
}

/**
 * Tasa nominal anual del pase, en tanto por uno.
 * (precio / referencia − 1) × (365 / días corridos).
 * Sin días por delante no se anualiza.
 */
export function tasaAnual(precio: number, referencia: number, dias: number): number | null {
  const dif = diferenciaRatio(precio, referencia);
  if (dif == null || !(dias > 0)) return null;
  return dif * (365 / dias);
}

export interface PaseEntre {
  /** Posición menos base, en US$/t */
  paseUsdT: number;
  dias: number;
  /** Tanto por uno. null si no hay días por delante. */
  tasa: number | null;
  /** Almacenaje sobre el precio de la base, prorrateado por días/30, en US$/t */
  almacenajeUsdT: number;
  /** Pase menos almacenaje, en US$/t */
  netoUsdT: number;
}

/**
 * Pase entre una base (disponible o una posición) y una posición posterior.
 * El almacenaje es un porcentaje por mes sobre el precio de la base, en proporción a los días/30.
 */
export function paseEntre(
  precioBase: number,
  precioPosicion: number,
  dias: number,
  almacenajePctMes: number,
): PaseEntre | null {
  if (!(precioBase > 0) || !(precioPosicion > 0) || !(dias > 0)) return null;
  if (!Number.isFinite(almacenajePctMes) || almacenajePctMes < 0) return null;
  const paseUsdT = precioPosicion - precioBase;
  const almacenajeUsdT = precioBase * (almacenajePctMes / 100) * (dias / 30);
  return {
    paseUsdT,
    dias,
    tasa: tasaAnual(precioPosicion, precioBase, dias),
    almacenajeUsdT,
    netoUsdT: paseUsdT - almacenajeUsdT,
  };
}

export interface EjemploPase {
  toneladas: number;
  valorHoy: number;
  valorPosicion: number;
  diferencia: number;
  dias: number;
  almacenaje: number;
  resultado: number;
  oportunidad: number | null;
}

/**
 * Venta de N toneladas a una posición, contra venderlas hoy.
 * El almacenaje es un porcentaje por mes sobre el valor de hoy, prorrateado por días/30.
 * El costo de oportunidad usa la tasa anual cargada y un año de 365 días.
 * Todo en dólares. No descuenta comisiones ni impuestos.
 */
export function ejemploPase(opts: {
  disponibleUsd: number;
  ajusteUsd: number;
  dias: number;
  almacenajePctMes: number;
  tasaAnualPct: number | null;
  toneladas?: number;
}): EjemploPase | null {
  const toneladas = opts.toneladas ?? 100;
  if (!(opts.disponibleUsd > 0) || !(opts.ajusteUsd > 0) || !(opts.dias > 0) || !(toneladas > 0)) return null;
  if (!Number.isFinite(opts.almacenajePctMes) || opts.almacenajePctMes < 0) return null;
  const valorHoy = opts.disponibleUsd * toneladas;
  const valorPosicion = opts.ajusteUsd * toneladas;
  const diferencia = valorPosicion - valorHoy;
  const almacenaje = valorHoy * (opts.almacenajePctMes / 100) * (opts.dias / 30);
  const oportunidad =
    opts.tasaAnualPct != null && Number.isFinite(opts.tasaAnualPct)
      ? valorHoy * (opts.tasaAnualPct / 100) * (opts.dias / 365)
      : null;
  return {
    toneladas,
    valorHoy,
    valorPosicion,
    diferencia,
    dias: opts.dias,
    almacenaje,
    resultado: diferencia - almacenaje,
    oportunidad,
  };
}

/* ------------------------------- parsers ------------------------------ */

export interface FilaA3 {
  fecha: string;
  simbolo: string;
  ajuste: number;
  grano: GranoCurva;
  mes: MesContrato;
  anio: number;
}

const SIMBOLO = /^(SOJ|MAI|TRI)\.ROS\/(ENE|FEB|MAR|ABR|MAY|JUN|JUL|AGO|SEP|OCT|NOV|DIC)(\d{2})$/;

/** Futuros Rosario en dólares. Deja afuera el disponible, los minis y los contratos en pesos. */
export function filasA3(rows: Array<{ dateTime?: string; symbol?: string; settlement?: number | null; product?: string | null }>): FilaA3[] {
  const out: FilaA3[] = [];
  for (const r of rows) {
    const simbolo = r.symbol ?? "";
    const m = simbolo.match(SIMBOLO);
    if (!m) continue;
    if (/disponible|mini|\bpesos\b/i.test(r.product ?? "")) continue;
    const ajuste = r.settlement;
    if (ajuste == null || !Number.isFinite(ajuste) || ajuste <= 0) continue;
    const fecha = (r.dateTime ?? "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) continue;
    const grano = (Object.keys(PREFIJO) as GranoCurva[]).find((g) => PREFIJO[g] === m[1]);
    if (!grano) continue;
    out.push({
      fecha,
      simbolo,
      ajuste,
      grano,
      mes: m[2] as MesContrato,
      anio: 2000 + Number(m[3]),
    });
  }
  return out.sort((a, b) => a.anio - b.anio || MES_NRO[a.mes] - MES_NRO[b.mes] || a.simbolo.localeCompare(b.simbolo));
}

export function claveMes(anio: number, mes: MesContrato): string {
  return `${anio}-${mes}`;
}

export interface LiquidacionChicago {
  grano: GranoCurva;
  mes: MesContrato;
  anio: number;
  centavos: number;
  etiqueta: string;
}

/**
 * Liquidaciones CBOT que el USDA imprime en el bloque "Futures Settlements".
 * Se queda con Chicago (CBOT) y descarta Kansas y Minneapolis.
 */
export function liquidacionesCbot(textos: string[]): { fecha: string | null; filas: LiquidacionChicago[] } {
  const granoDe: Record<string, GranoCurva> = { Corn: "maiz", Soybeans: "soja", Wheat: "trigo" };
  let bolsa = "";
  let producto = "";
  const filas: LiquidacionChicago[] = [];
  const precio = /^([\d.]+)\s*\(([A-Za-z]{3})\s+(\d{2})\)$/;
  for (const raw of textos) {
    const t = raw.trim();
    if (t === "CBOT" || t === "KCBT" || t === "MGE") {
      bolsa = t;
      producto = "";
      continue;
    }
    if (t === "Corn" || t === "Soybeans" || t === "Wheat" || t === "White Oats") {
      producto = t;
      continue;
    }
    const grano = granoDe[producto];
    if (bolsa !== "CBOT" || !grano) continue;
    const m = t.match(precio);
    if (!m) continue;
    const centavos = Number(m[1]);
    const mes = MES_EN[m[2]];
    if (!mes || !Number.isFinite(centavos) || centavos <= 0) continue;
    const anio = 2000 + Number(m[3]);
    filas.push({
      grano,
      mes,
      anio,
      centavos,
      etiqueta: `${mes}${String(anio).slice(2)}`,
    });
  }
  const blob = textos.join(" ");
  const fm = blob.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s*(\d{4})/);
  const mesN: Record<string, number> = {
    January: 1, February: 2, March: 3, April: 4, May: 5, June: 6,
    July: 7, August: 8, September: 9, October: 10, November: 11, December: 12,
  };
  const fecha = fm ? isoDe(Number(fm[3]), mesN[fm[1]], Number(fm[2])) : null;
  return { fecha, filas };
}

function celdasDe(tr: string): string[] {
  const celdas: string[] = [];
  const re = /<td\b[^>]*>([\s\S]*?)<\/td>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tr)) !== null) {
    const txt = m[1]
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/\s+/g, " ")
      .trim();
    celdas.push(txt);
  }
  return celdas;
}

/** FAS teórico spot (primera columna, puerto SAGyP) de la planilla de la Bolsa de Rosario. */
export function parseBcrFas(html: string): { fecha: string; spot: Partial<Record<GranoCurva, number>> } | null {
  const filas = html.split(/<tr\b/i).map((tr) => celdasDe(tr)).filter((c) => c.length > 0);
  let fecha: string | null = null;
  for (const celdas of filas.slice(0, 8)) {
    for (const c of celdas) {
      fecha = dmyToIso(c.match(/\d{1,2}\/\d{1,2}\/\d{4}/)?.[0]);
      if (fecha) break;
    }
    if (fecha) break;
  }
  if (!fecha) return null;
  let grano: GranoCurva | null = null;
  const spot: Partial<Record<GranoCurva, number>> = {};
  for (const celdas of filas) {
    const joined = celdas.join(" ");
    if (/Industria Aceitera/i.test(joined)) break;
    if (/Ma[ií]z\s*\/\s*Corn/i.test(joined)) grano = "maiz";
    else if (/Soja\s*\/\s*Soybeans/i.test(joined)) grano = "soja";
    else if (/Trigo\s*\/\s*Wheat/i.test(joined)) grano = "trigo";
    if (!grano || spot[grano] != null) continue;
    if (!/FAS Te[oó]rico/i.test(celdas[0] ?? joined)) continue;
    for (const c of celdas.slice(1)) {
      const n = numAr(c);
      if (n != null && n > 0) {
        spot[grano] = n;
        break;
      }
    }
  }
  if (Object.keys(spot).length === 0) return null;
  return { fecha, spot };
}

/** Historial de la consulta de pizarra de la Cámara (una fila por día). */
export function parseCacConsulta(html: string): Array<{ fecha: string; ars: number; estimativo: boolean }> {
  const out: Array<{ fecha: string; ars: number; estimativo: boolean }> = [];
  const re =
    /<td class="text-center">\s*(\d{2}\/\d{2}\/\d{4})\s*<\/td>\s*<td class="estimative">([\s\S]*?)<\/td>\s*<td class="text-center">([\s\S]*?)<\/td>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const fecha = dmyToIso(m[1]);
    const priceTxt = m[3].replace(/<[^>]+>/g, " ");
    if (!fecha) continue;
    if (/S\/C/i.test(priceTxt) && !/\$/.test(priceTxt)) continue;
    const ars = numAr(priceTxt);
    if (ars == null || ars <= 0) continue;
    out.push({ fecha, ars, estimativo: /\(E\)/i.test(m[2]) || /\(E\)/i.test(priceTxt) });
  }
  return out.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export function parseCacPizarra(
  html: string,
): { fecha: string; granos: Partial<Record<GranoCurva, { ars: number; estimativo: boolean }>> } | null {
  const fm = html.match(/Precios Pizarra del d[ií]a\s*(\d{2}\/\d{2}\/\d{4})/i);
  const fecha = dmyToIso(fm?.[1]);
  if (!fecha) return null;
  const granos: Partial<Record<GranoCurva, { ars: number; estimativo: boolean }>> = {};
  for (const g of ["soja", "maiz", "trigo"] as const) {
    const re = new RegExp(`class="board board-${g}[^"]*"([\\s\\S]*?)<div class="bottom"`, "i");
    const bm = html.match(re);
    if (!bm) continue;
    const price = bm[1].match(/<div class="price">([\s\S]*?)<\/div>/i)?.[1] ?? "";
    const txt = price.replace(/<[^>]+>/g, " ");
    const estimativo = /\(E\)/i.test(txt);
    const ars = numAr(txt.replace(/S\/C/gi, ""));
    if (ars == null || ars <= 0) continue;
    granos[g] = { ars, estimativo };
  }
  if (Object.keys(granos).length === 0) return null;
  return { fecha, granos };
}

/** Textos literales de un PDF (el informe del USDA viene así). */
export function textosDePdf(buf: Buffer): string[] {
  const out: string[] = [];
  const marker = Buffer.from("stream");
  let i = 0;
  while (i < buf.length) {
    const j = buf.indexOf(marker, i);
    if (j < 0) break;
    let start = j + marker.length;
    if (buf[start] === 0x0d && buf[start + 1] === 0x0a) start += 2;
    else if (buf[start] === 0x0a) start += 1;
    else {
      i = j + marker.length;
      continue;
    }
    const end = buf.indexOf("endstream", start);
    if (end < 0) break;
    let dataEnd = end;
    if (buf[dataEnd - 1] === 0x0a) dataEnd -= 1;
    if (buf[dataEnd - 1] === 0x0d) dataEnd -= 1;
    let dec: Buffer | null = null;
    try {
      dec = inflateSync(buf.subarray(start, dataEnd));
    } catch {
      dec = null;
    }
    if (dec) {
      const s = dec.toString("latin1");
      const re = /\((?:\\.|[^\\)])*\)/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(s)) !== null) {
        out.push(
          m[0]
            .slice(1, -1)
            .replace(/\\n/g, " ")
            .replace(/\\r/g, " ")
            .replace(/\\\(/g, "(")
            .replace(/\\\)/g, ")")
            .replace(/\\\\/g, "\\"),
        );
      }
    }
    i = end + "endstream".length;
  }
  return out;
}
