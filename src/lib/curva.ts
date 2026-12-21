import { a3500Vigente, fetchA3500, FUENTE_A3500 } from "@/lib/bcra";
import {
  blobVigente,
  claveMes,
  fechaMasCercana,
  filasA3,
  liquidacionesCbot,
  parseBcrFas,
  parseCacConsulta,
  parseCacPizarra,
  restarAnio,
  sumarDias,
  textosDePdf,
  usdPorTonelada,
  usdTDesdeCentavos,
  vencimientoDe,
  type FilaA3,
} from "@/lib/curva-calc";
import { debeRefrescarAjustesA3, elegirFasCurva, FUENTE_FAS_BCR, FUENTE_FAS_MAGYP } from "@/lib/curva-actualizacion";
import { readCurvaBlob, writeCurvaBlob } from "@/lib/curva-blob";
import {
  GRANOS_CURVA,
  type ContratoCurva,
  type CurvaSnapshot,
  type DatoPrecio,
  type GranoCurva,
  type GranoCurvaDatos,
  type PuntoAnterior,
} from "@/lib/curva-tipos";
import { getFobFas, MAGYP_PRECIOS_URL } from "@/lib/fob-fas";
import { hoyArtIso } from "@/lib/habiles";
import { A3_CLOSING_URL, MATBA_FUENTE } from "@/lib/matba";

const UA =
  "Mozilla/5.0 (compatible; digest-diario/0.3; +https://github.com/Diegof10/digest-diario) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

const CAC_URL = "https://www.cac.bcr.com.ar/es/precios-de-pizarra";
const CAC_CONSULTA = "https://www.cac.bcr.com.ar/es/precios-de-pizarra/consultas";
const CAC_PRODUCTO: Record<GranoCurva, string> = { soja: "13", maiz: "3", trigo: "8" };
const BCR_FAS_URL = "https://www.bcr.com.ar/es/mercados/mercado-de-granos/cotizaciones/cotizaciones-locales-1";
const USDA_INFORMES = [
  "https://www.ams.usda.gov/mnreports/ams_3223.pdf",
  "https://www.ams.usda.gov/mnreports/ams_3049.pdf",
];
const USDA_VISTA = "https://mymarketnews.ams.usda.gov/viewReport/3223";
const UA_NAVEGADOR =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";
const FUENTE_PIZARRA = "Cámara Arbitral de Cereales de Rosario";
const FUENTE_FOB = "Secretaría de Agricultura, FOB oficial";
const FUENTE_FAS = FUENTE_FAS_BCR;
const FUENTE_CHICAGO = "USDA, liquidación del CBOT";
const FUENTE_VENCIMIENTO =
  "Reglamento de los futuros de soja, maíz y trigo en dólares de A3: última rueda previa a las últimas cinco ruedas del mes. No incluye feriados puente ni cierres extraordinarios.";

export const FUENTES_CURVA: CurvaSnapshot["fuentes"] = {
  pizarra: FUENTE_PIZARRA,
  mayorista: FUENTE_A3500,
  fob: FUENTE_FOB,
  fas: FUENTE_FAS,
  ajustes: MATBA_FUENTE,
  chicago: FUENTE_CHICAGO,
  vencimiento: FUENTE_VENCIMIENTO,
};

function vacio(grano: GranoCurva): GranoCurvaDatos {
  return {
    grano,
    pizarra: null,
    pizarraEstimativa: false,
    mayorista: null,
    disponibleUsd: null,
    fob: null,
    fas: null,
    pizarraAnterior: null,
    ajustesFecha: null,
    contratos: [],
    anterior: [],
    anteriorFecha: null,
    anteriorDisponibleUsd: null,
    errores: [],
  };
}

async function texto(url: string, ms = 12_000): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "text/html,application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(ms),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function a3Rango(desde: string, hasta: string): Promise<FilaA3[]> {
  const todas: Array<{ dateTime?: string; symbol?: string; settlement?: number | null; product?: string | null }> = [];
  for (let page = 1; page <= 3; page++) {
    const q = new URLSearchParams({
      segment: "Agropecuario",
      type: "FUT",
      excludeEmptyVol: "false",
      from: desde,
      to: hasta,
      page: String(page),
      pageSize: "2000",
      sortDir: "ASC",
      market: "ROFX",
    });
    const res = await fetch(`${A3_CLOSING_URL}?${q}`, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`A3 HTTP ${res.status}`);
    const j = (await res.json()) as { data?: typeof todas; totalEntries?: number };
    const data = Array.isArray(j.data) ? j.data : [];
    todas.push(...data);
    if (todas.length >= (j.totalEntries ?? data.length) || data.length < 2000) break;
  }
  return filasA3(todas);
}

function porFecha(filas: FilaA3[]): Map<string, FilaA3[]> {
  const map = new Map<string, FilaA3[]>();
  for (const f of filas) {
    const arr = map.get(f.fecha) ?? [];
    arr.push(f);
    map.set(f.fecha, arr);
  }
  return map;
}

function dato(valor: number, fecha: string, fuente: string, url: string, nota: string | null = null): DatoPrecio {
  return { valor, fecha, fuente, url, nota };
}

export interface LecturaChicago {
  filas: ReturnType<typeof liquidacionesCbot>["filas"];
  fecha: string | null;
  error: string | null;
}

/** Baja el informe del USDA. Prueba más de una dirección: desde Vercel la primera a veces responde 403. */
export async function leerChicago(): Promise<LecturaChicago> {
  const intentos: string[] = [];
  for (const url of USDA_INFORMES) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": UA_NAVEGADOR,
          Accept: "application/pdf,application/octet-stream,*/*",
          "Accept-Language": "en-US,en;q=0.9",
          Referer: "https://www.ams.usda.gov/",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) {
        intentos.push(`${new URL(url).pathname} HTTP ${res.status}`);
        continue;
      }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 1000) {
        intentos.push(`${new URL(url).pathname} archivo vacío`);
        continue;
      }
      const leido = liquidacionesCbot(textosDePdf(buf));
      if (leido.filas.length === 0) {
        intentos.push(`${new URL(url).pathname} sin liquidaciones`);
        continue;
      }
      return { filas: leido.filas, fecha: leido.fecha, error: null };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      intentos.push(msg.includes("Timeout") || msg.includes("timeout") ? "tiempo agotado" : msg);
    }
  }
  return { filas: [], fecha: null, error: intentos[0] ?? "sin respuesta del USDA" };
}

export function aplicarChicago(snap: CurvaSnapshot, lectura: LecturaChicago): CurvaSnapshot {
  const errores = snap.errores.filter((e) => !e.startsWith("Chicago:"));
  if (lectura.error || lectura.filas.length === 0) {
    const error = lectura.error ?? "el informe no trae liquidaciones";
    return {
      ...snap,
      chicagoError: error,
      errores: [...errores, `Chicago: ${error}`],
      granos: Object.fromEntries(
        GRANOS_CURVA.map((g) => [
          g,
          {
            ...snap.granos[g],
            contratos: snap.granos[g].contratos.map((c) => ({ ...c, chicago: null })),
          },
        ]),
      ) as CurvaSnapshot["granos"],
    };
  }
  const granos = Object.fromEntries(
    GRANOS_CURVA.map((g) => {
      const bloque = snap.granos[g];
      return [
        g,
        {
          ...bloque,
          contratos: bloque.contratos.map((c) => {
            const chi = lectura.filas.find((f) => f.grano === g && f.mes === c.mes && f.anio === c.anio);
            const usd = chi ? usdTDesdeCentavos(g, chi.centavos) : null;
            return {
              ...c,
              chicago:
                chi && usd != null && lectura.fecha
                  ? { centavos: chi.centavos, usdT: usd, etiqueta: chi.etiqueta, fecha: lectura.fecha }
                  : null,
            };
          }),
        },
      ];
    }),
  ) as CurvaSnapshot["granos"];
  return { ...snap, chicagoError: null, errores, granos };
}

function chicagoPendiente(snap: CurvaSnapshot): boolean {
  if (snap.chicagoError) return true;
  if (snap.errores.some((e) => e.startsWith("Chicago:"))) return true;
  const conDatos = GRANOS_CURVA.some((g) => snap.granos[g].contratos.some((c) => c.chicago));
  const conContratos = GRANOS_CURVA.some((g) => snap.granos[g].contratos.length > 0);
  return conContratos && !conDatos;
}

function mayoristaExacto(
  serie: Array<{ valor: number; fecha: string }>,
  fecha: string,
): DatoPrecio | null {
  const hit = serie.find((c) => c.fecha === fecha);
  if (!hit) return null;
  return dato(hit.valor, hit.fecha, FUENTE_A3500, "https://www.bcra.gob.ar/", null);
}

/**
 * Arma la curva con las fuentes oficiales.
 * Si una fuente no responde, ese casillero queda vacío: no se completa con otro número.
 */
export async function armarCurva(ahora = new Date()): Promise<CurvaSnapshot> {
  const hoy = hoyArtIso(ahora);
  const errores: string[] = [];
  const granos = Object.fromEntries(GRANOS_CURVA.map((g) => [g, vacio(g)])) as Record<GranoCurva, GranoCurvaDatos>;

  const anioObjetivo = restarAnio(hoy);
  const consultas = GRANOS_CURVA.flatMap((g) => {
    const reciente = new URLSearchParams({
      product: CAC_PRODUCTO[g],
      type: "any",
      date_start: sumarDias(hoy, -12),
      date_end: hoy,
      period: "day",
    });
    const vieja = new URLSearchParams({
      product: CAC_PRODUCTO[g],
      type: "any",
      date_start: sumarDias(anioObjetivo, -8),
      date_end: sumarDias(anioObjetivo, 4),
      period: "day",
    });
    return [
      texto(`${CAC_CONSULTA}?${reciente}`).then(
        (html) => ({ g, cual: "hoy" as const, filas: parseCacConsulta(html) }),
        (err: unknown) => ({ g, cual: "hoy" as const, filas: [], error: err instanceof Error ? err.message : String(err) }),
      ),
      texto(`${CAC_CONSULTA}?${vieja}`).then(
        (html) => ({ g, cual: "anio" as const, filas: parseCacConsulta(html) }),
        (err: unknown) => ({ g, cual: "anio" as const, filas: [], error: err instanceof Error ? err.message : String(err) }),
      ),
    ];
  });

  const [pizarraHtml, fob, bcrHtml, a3Reciente, a3Anio, chicagoBuf, fxHoy, fxAnio, ...consultasOk] =
    await Promise.all([
      texto(CAC_URL).catch((err: unknown) => {
        errores.push(`Pizarra: ${err instanceof Error ? err.message : String(err)}`);
        return "";
      }),
      getFobFas({ now: ahora }).catch((err: unknown) => {
        errores.push(`FOB: ${err instanceof Error ? err.message : String(err)}`);
        return null;
      }),
      texto(BCR_FAS_URL).catch((err: unknown) => {
        errores.push(`FAS teórico: ${err instanceof Error ? err.message : String(err)}`);
        return "";
      }),
      a3Rango(sumarDias(hoy, -12), hoy).catch((err: unknown) => {
        errores.push(`Ajustes de A3: ${err instanceof Error ? err.message : String(err)}`);
        return [] as FilaA3[];
      }),
      a3Rango(sumarDias(anioObjetivo, -8), sumarDias(anioObjetivo, 6)).catch((err: unknown) => {
        errores.push(`Ajustes de hace un año: ${err instanceof Error ? err.message : String(err)}`);
        return [] as FilaA3[];
      }),
      leerChicago(),
      fetchA3500({ desde: sumarDias(hoy, -20), hasta: hoy }).catch((err: unknown) => {
        errores.push(`Dólar mayorista: ${err instanceof Error ? err.message : String(err)}`);
        return [];
      }),
      fetchA3500({ desde: sumarDias(anioObjetivo, -15), hasta: sumarDias(anioObjetivo, 8) }).catch((err: unknown) => {
        errores.push(`Dólar mayorista de hace un año: ${err instanceof Error ? err.message : String(err)}`);
        return [];
      }),
      ...consultas,
    ]);

  const tablero = pizarraHtml ? parseCacPizarra(pizarraHtml) : null;
  const fas = bcrHtml ? parseBcrFas(bcrHtml) : null;
  if (bcrHtml && !fas) errores.push("FAS teórico: la planilla de la Bolsa no trae un número legible.");
  const avisosFas: string[] = [];
  let usoFasMagyp = false;

  const chicagoFecha = chicagoBuf.fecha;
  const chicagoFilas = chicagoBuf.filas;
  const chicagoError = chicagoBuf.error;
  if (chicagoError) errores.push(`Chicago: ${chicagoError}`);

  const sesiones = porFecha(a3Reciente);
  const ajustesFecha = [...sesiones.keys()].sort().at(-1) ?? null;
  const delDia = ajustesFecha ? sesiones.get(ajustesFecha) ?? [] : [];

  const sesionesAnio = porFecha(a3Anio);
  const anteriorFecha = ajustesFecha
    ? fechaMasCercana(restarAnio(ajustesFecha), [...sesionesAnio.keys()])
    : null;
  const delAnio = anteriorFecha ? sesionesAnio.get(anteriorFecha) ?? [] : [];

  for (const g of GRANOS_CURVA) {
    const bloque = granos[g];
    const consultaHoy = consultasOk.find((c) => c.g === g && c.cual === "hoy");
    const consultaAnio = consultasOk.find((c) => c.g === g && c.cual === "anio");
    if (consultaHoy && "error" in consultaHoy && consultaHoy.error) {
      bloque.errores.push(`Historial de pizarra: ${consultaHoy.error}`);
    }
    if (consultaAnio && "error" in consultaAnio && consultaAnio.error) {
      bloque.errores.push(`Pizarra de hace un año: ${consultaAnio.error}`);
    }

    const delTablero = tablero?.granos[g];
    const reciente = consultaHoy?.filas.at(-1);
    if (delTablero && (!reciente || tablero!.fecha >= reciente.fecha)) {
      bloque.pizarra = dato(delTablero.ars, tablero!.fecha, FUENTE_PIZARRA, CAC_URL, null);
      bloque.pizarraEstimativa = delTablero.estimativo;
    } else if (reciente) {
      bloque.pizarra = dato(reciente.ars, reciente.fecha, FUENTE_PIZARRA, CAC_URL, null);
      bloque.pizarraEstimativa = reciente.estimativo;
    } else {
      bloque.errores.push("Sin pizarra de la Cámara.");
    }

    if (bloque.pizarra) {
      bloque.mayorista = mayoristaExacto(fxHoy, bloque.pizarra.fecha);
      if (!bloque.mayorista) {
        bloque.errores.push(`Sin dólar mayorista del ${bloque.pizarra.fecha}.`);
      } else {
        bloque.disponibleUsd = usdPorTonelada(bloque.pizarra.valor, bloque.mayorista.valor);
      }
      const objetivo = restarAnio(bloque.pizarra.fecha);
      const fechaCerca = fechaMasCercana(objetivo, (consultaAnio?.filas ?? []).map((f) => f.fecha));
      const fila = consultaAnio?.filas.find((f) => f.fecha === fechaCerca);
      if (fila) {
        const tc = mayoristaExacto(fxAnio, fila.fecha);
        const usdT = tc ? usdPorTonelada(fila.ars, tc.valor) : null;
        if (!tc) bloque.errores.push(`Sin dólar mayorista del ${fila.fecha} para la pizarra de hace un año.`);
        bloque.pizarraAnterior = {
          ...dato(fila.ars, fila.fecha, FUENTE_PIZARRA, CAC_URL, fechaCerca === objetivo ? null : "día hábil más cercano"),
          usdT,
          mayorista: tc,
        };
      } else {
        bloque.errores.push("Sin pizarra de hace un año.");
      }
    }

    const fobItem = fob?.items.find((i) => i.grano === g);
    if (fob?.fecha && fobItem?.fobUsd != null) {
      bloque.fob = dato(fobItem.fobUsd, fob.fecha, FUENTE_FOB, MAGYP_PRECIOS_URL, null);
    } else if (!bloque.errores.some((e) => e.startsWith("FOB"))) {
      bloque.errores.push(fob?.error ? `FOB: ${fob.error}` : "Sin FOB oficial.");
    }

    const fasSpot = fas?.spot[g] ?? null;
    const magypFas = fob?.items.find((i) => i.grano === g)?.fasArs ?? null;
    const mayoristaFas =
      fob?.fecha != null
        ? (fxHoy.find((c) => c.fecha === fob.fecha) ?? a3500Vigente(fxHoy, fob.fecha))
        : null;
    const elegido = elegirFasCurva({
      hoy,
      bcrFecha: fas?.fecha ?? null,
      bcrValor: fasSpot,
      magypFecha: fob?.fecha ?? null,
      magypFasArs: magypFas,
      mayorista: mayoristaFas ? { valor: mayoristaFas.valor, fecha: mayoristaFas.fecha } : null,
    });
    bloque.fas = elegido.dato;
    if (elegido.usoMagyp) usoFasMagyp = true;
    if (elegido.aviso && !avisosFas.includes(elegido.aviso)) avisosFas.push(elegido.aviso);
    if (!elegido.dato) {
      bloque.errores.push(fas ? "La planilla de FAS teórico no trae el spot de este grano." : "Sin FAS teórico.");
    }

    bloque.ajustesFecha = ajustesFecha;
    const propios = delDia.filter((f) => f.grano === g);
    const vistos = new Set<string>();
    for (const f of propios) {
      if (vistos.has(f.simbolo)) continue;
      vistos.add(f.simbolo);
      const chi = chicagoFilas.find((c) => c.grano === g && c.mes === f.mes && c.anio === f.anio);
      const usdChi = chi && chicagoFecha ? usdTDesdeCentavos(g, chi.centavos) : null;
      const contrato: ContratoCurva = {
        simbolo: f.simbolo,
        grano: g,
        mes: f.mes,
        anio: f.anio,
        etiqueta: `${f.mes}${String(f.anio).slice(2)}`,
        ajusteUsd: f.ajuste,
        fecha: f.fecha,
        vencimiento: vencimientoDe(f.anio, f.mes),
        chicago:
          chi && usdChi != null && chicagoFecha
            ? { centavos: chi.centavos, usdT: usdChi, etiqueta: chi.etiqueta, fecha: chicagoFecha }
            : null,
      };
      bloque.contratos.push(contrato);
    }
    if (ajustesFecha && propios.length === 0) bloque.errores.push("A3 no publicó ajustes de este grano en la última rueda.");
    if (!ajustesFecha) bloque.errores.push("Sin ajustes de A3.");

    bloque.anteriorFecha = anteriorFecha;
    const mapaAnio = new Map<string, FilaA3>();
    for (const f of delAnio.filter((x) => x.grano === g)) mapaAnio.set(claveMes(f.anio, f.mes), f);
    bloque.anterior = bloque.contratos.map((c): PuntoAnterior | null => {
      const prev = mapaAnio.get(claveMes(c.anio - 1, c.mes));
      if (!prev) return null;
      return { etiqueta: `${prev.mes}${String(prev.anio).slice(2)}`, ajusteUsd: prev.ajuste, fecha: prev.fecha };
    });
    bloque.anteriorDisponibleUsd = bloque.pizarraAnterior?.usdT ?? null;
    if (ajustesFecha && !anteriorFecha) bloque.errores.push("Sin curva de A3 de hace un año.");
  }

  if (chicagoFecha && ajustesFecha && chicagoFecha !== ajustesFecha) {
    errores.push(`La liquidación de Chicago es del ${chicagoFecha} y los ajustes locales son del ${ajustesFecha}.`);
  }

  const snap: CurvaSnapshot = {
    armadoEn: ahora.toISOString(),
    origen: "vivo",
    granos,
    fuentes: { ...FUENTES_CURVA, fas: usoFasMagyp ? FUENTE_FAS_MAGYP : FUENTE_FAS },
    errores,
    chicagoError,
    ultimoIntentoEn: ahora.toISOString(),
    fasAviso: avisosFas[0] ?? null,
  };

  if (curvaTienePrecios(snap)) await writeCurvaBlob(snap).catch(() => undefined);
  return snap;
}

export function curvaTienePrecios(snap: CurvaSnapshot): boolean {
  return GRANOS_CURVA.some((g) => snap.granos[g].pizarra != null || snap.granos[g].contratos.length > 0);
}

/**
 * Cada visita lee el último archivo guardado (el cron lo reescribe).
 * Si ese archivo no existe o tiene más de 18 horas, se vuelven a consultar las fuentes
 * y se guarda el resultado. No hay una copia congelada en el build.
 */
function ajustesGuardados(snap: CurvaSnapshot): string | null {
  const fechas = GRANOS_CURVA.map((g) => snap.granos[g].ajustesFecha).filter((f): f is string => Boolean(f));
  return fechas.sort().at(-1) ?? null;
}

async function marcarIntento(guardado: CurvaSnapshot | null, ahora: Date): Promise<void> {
  if (!guardado) return;
  await writeCurvaBlob({ ...guardado, ultimoIntentoEn: ahora.toISOString() }).catch(() => undefined);
}

export async function cargarCurva(ahora = new Date()): Promise<CurvaSnapshot> {
  const guardado = await readCurvaBlob().catch(() => null);
  const refrescarA3 =
    Boolean(guardado && curvaTienePrecios(guardado)) &&
    debeRefrescarAjustesA3({
      ahora,
      ajustesFecha: guardado ? ajustesGuardados(guardado) : null,
      ultimoIntentoEn: guardado?.ultimoIntentoEn ?? guardado?.armadoEn ?? null,
    });
  if (refrescarA3) await marcarIntento(guardado, ahora);
  if (
    !refrescarA3 &&
    guardado &&
    curvaTienePrecios(guardado) &&
    blobVigente(guardado.armadoEn, ahora.getTime()) &&
    !chicagoPendiente(guardado)
  ) {
    return { ...guardado, origen: "guardado", chicagoError: guardado.chicagoError ?? null, fasAviso: guardado.fasAviso ?? null };
  }
  if (
    !refrescarA3 &&
    guardado &&
    curvaTienePrecios(guardado) &&
    blobVigente(guardado.armadoEn, ahora.getTime()) &&
    chicagoPendiente(guardado)
  ) {
    const lectura = await leerChicago();
    const completo = aplicarChicago({ ...guardado, origen: "guardado" }, lectura);
    if (!lectura.error) await writeCurvaBlob(completo).catch(() => undefined);
    return completo;
  }
  try {
    const vivo = await armarCurva();
    if (curvaTienePrecios(vivo)) return vivo;
    if (guardado && curvaTienePrecios(guardado)) {
      return {
        ...guardado,
        origen: "guardado",
        errores: [
          ...guardado.errores,
          "Se muestra el último guardado porque ahora no se pudieron leer las fuentes.",
        ],
      };
    }
    return vivo;
  } catch (err) {
    if (guardado && curvaTienePrecios(guardado)) {
      return {
        ...guardado,
        origen: "guardado",
        errores: [
          ...guardado.errores,
          "Se muestra el último guardado porque ahora no se pudieron leer las fuentes.",
        ],
      };
    }
    const detalle = err instanceof Error ? err.message : "sin precios";
    const granos = Object.fromEntries(GRANOS_CURVA.map((g) => [g, vacio(g)])) as CurvaSnapshot["granos"];
    return {
      armadoEn: new Date().toISOString(),
      origen: "vivo",
      granos,
      fuentes: FUENTES_CURVA,
      errores: [detalle],
      chicagoError: detalle,
    };
  }
}

export { USDA_VISTA };
