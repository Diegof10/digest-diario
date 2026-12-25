import type { ClimaEntry, ClimaSnapshot, EtiquetaDato } from "@/lib/types";
import { hoyArtIso, marcaAntiguedad, UMBRAL_CLIMA_BASE_DIAS } from "@/lib/habiles";
import { readClimaBlob, type ClimaBlobFile } from "@/lib/clima-cron";

/**
 * Boletines oficiales curados a mano (SMN trimestral, INMET mensual, USDM/CPC).
 * Al actualizar un bullet, actualizar también CURADO_ISO / INMET_CURADO.
 * Lo diario (pronóstico 7 días, USDM semanal) lo trae el cron /api/cron/clima.
 */
const CLIMA_HECHO: Omit<ClimaEntry, "etiqueta">[] = [
  {
    country: "AR",
    countryLabel: "Argentina",
    bullet:
      "Trimestre dic–feb: lluvias superiores a lo normal en el Litoral, Formosa, Chaco, este de Salta, Santiago del Estero, este de San Luis, La Pampa y oeste de BA; normales o superiores en gran parte de Cuyo, centro-este de BA y este de Patagonia; inferiores en gran parte del NOA y sur de Patagonia, con tormentas localmente más intensas en centro y noreste; temps inferiores a lo normal en La Pampa, oeste de BA, Córdoba, este de San Luis, centro-sur de Santa Fe y Entre Ríos, sin descartar períodos cortos muy cálidos (SMN 27/11).",
    fuente: "SMN Pronóstico Climático Trimestral dic 2026–feb 2027",
    fecha: "27/11/2026",
    url: "https://www.smn.gob.ar/boletines/pron%C3%B3stico-clim%C3%A1tico-trimestral-diciembre-enero-febrero-202627",
    secondaryUrl: "https://www.smn.gob.ar/sites/default/files/pronostico_climatico_trimestral_122026.pdf",
    secondaryNote: "Informe SMN elaborado el 27/11/2026 (PDF completo)",
  },
  {
    country: "BR",
    countryLabel: "Brasil",
    bullet:
      "Trimestre dic–feb: lluvias sobre la media en todo el Sul (más de +100 mm en centro, oeste y norte de RS, oeste de SC y sudoeste de PR) y en todo el Sudeste; cerca o sobre la media en MS, DF y Goiás (hasta +200 mm en sudoeste de MS y sur de GO); bajo la media en gran parte de MT (hasta −200 mm en el norte), del Norte y del Nordeste (hasta −200 mm en Maranhão, Piauí y oeste de Ceará); temps sobre la media en casi todo el país (hasta +3 °C en norte de MT, Maranhão y Piauí) y bajo la media en gran parte de RS. Suelo con más de 70% de agua disponible en todo el Sul todo el trimestre (favorable a soja y maíz, con más presión de enfermedades fúngicas y roya asiática); en el oeste de PR las lluvias de enero pueden demorar la cosecha de soja temprana y la siembra de maíz safrinha; en MATOPIBA (sur de Maranhão y sudoeste de Piauí) estrés hídrico en diciembre con riesgo de aborto de flores y vainas (INMET 11/12).",
    fuente: "INMET Boletim Agroclimatológico Mensal dezembro/2026 (DJF)",
    fecha: "11/12/2026",
    url: "https://portal.inmet.gov.br/noticias/boletim-agroclimatol%C3%B3gico-mensal-dezembro-2026",
    secondaryUrl:
      "https://portal.inmet.gov.br/uploads/boletinsAgroclimatologicos/BOLETIM_AGRO_Dezembro_2026.pdf",
    secondaryNote: "Boletim publicado 11/12/2026 13h53 (PDF completo)",
  },
  {
    country: "US",
    countryLabel: "Estados Unidos",
    bullet:
      "Mapa USDM 22/12 (publicado 24/12): semana del 15 al 21/12 más seca de lo normal en el centro y sur tras dos meses de mejoras impulsadas por El Niño fuerte; mejoras leves en Nueva Inglaterra, suroeste de Florida, oeste de Oregón y Washington, Idaho y sector adyacente de Montana; empeora en el noreste de Texas (expansión de D2 y D3) y leve ampliación de D1 en el sur de Míchigan; persiste sequía D2–D4 en Arkansas y bajo valle del Mississippi (lluvias de 120 días por debajo del 50% de lo normal) y preocupación por falta de nieve en Planicies del Norte (6 a 10 °F sobre lo normal desde el 22/10). 27,2% del país total en sequía moderada o peor (27,3% la semana previa; 32,4% en EE.UU. contiguo vs 32,7%). CPC SDO (emitido 17/12, válido hasta 31/03/2027): El Niño fuerte sostiene mejora y remoción en el Sudeste (>50% de prob. de lluvias sobre lo normal en EFM), costa Este, bajo Mississippi, sur de las Planicies y Sudoeste; persistencia en alto Mississippi y norte/centro de las Planicies; empeoramiento en norte de Idaho y oeste de Montana.",
    fuente: "US Drought Monitor · NOAA CPC Seasonal Drought Outlook",
    fecha: "22–24/12/2026",
    url: "https://droughtmonitor.unl.edu/Summary.aspx",
    secondaryUrl:
      "https://www.cpc.ncep.noaa.gov/products/expert_assessment/sdo_summary.php",
    secondaryNote: "CPC Seasonal Drought Outlook emitido 17/12 (válido hasta 31/03/2027; próximo 21/01/2027)",
  },
];

const CURADO_ISO: Record<ClimaEntry["country"], string> = {
  AR: "2026-11-27",
  BR: "2026-12-11",
  /** Publicación del mapa (el mapa en sí es del 15/12; la antigüedad mira esa fecha). */
  US: "2026-12-24",
};
/** Fecha del dato de base que se muestra (no la de la corrida del cron). USDM = fecha del mapa. */
const BASE_ISO: Record<ClimaEntry["country"], string> = {
  AR: "2026-11-27",
  BR: "2026-12-11",
  US: "2026-12-22",
};
/** Mes (portugués) del boletín INMET curado arriba */
const INMET_CURADO = "dezembro/2026";

const OPEN_METEO_URL = "https://open-meteo.com/";
const USDM_URL = "https://droughtmonitor.unl.edu/";
/** Más de esto sin corrida OK del cron → "último valor guardado". */
const HORAS_VIGENTE = 30;

function hhmm(iso: string): string {
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Argentina/Cordoba",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return `${g("day")}/${g("month")} ${g("hour").replace(/^24$/, "00")}:${g("minute")}`;
}

function diasEntre(aIso: string, bIso: string): number {
  return Math.round((Date.parse(`${bIso}T12:00:00Z`) - Date.parse(`${aIso}T12:00:00Z`)) / 86400_000);
}

async function cargarBlob(): Promise<ClimaBlobFile | null> {
  try {
    return await readClimaBlob();
  } catch {
    return null;
  }
}

/**
 * Clima AR/BR/US = texto curado de los boletines oficiales (CLIMA_HECHO, a mano)
 * + capa automática del cron /api/cron/clima (Blob `clima/latest.json`):
 * pronóstico 7 días por zona (Open-Meteo), USDM semanal y aviso de boletín INMET nuevo.
 * La etiqueta refleja la última corrida OK del cron, no un "ping" a las fuentes.
 * `opts.blob` (pruebas): usar ese archivo en vez de leer Blob.
 */
export async function getClima(opts: { blob?: ClimaBlobFile | null; now?: Date } = {}): Promise<ClimaSnapshot> {
  const now = opts.now ?? new Date();
  const blob = opts.blob !== undefined ? opts.blob : await cargarBlob();
  const hoy = hoyArtIso(now);
  const actualizadoAt = blob?.actualizadoAt ?? null;
  const horas = actualizadoAt ? Math.max(0, (now.getTime() - Date.parse(actualizadoAt)) / 3600_000) : null;
  const vigente = horas != null && horas <= HORAS_VIGENTE;
  const etiqueta: EtiquetaDato = vigente ? "HECHO" : "ÚLTIMO_GUARDADO";

  const entries: ClimaEntry[] = CLIMA_HECHO.map((e) => {
    const pr = blob?.pronostico?.[e.country];
    const fechaIso = BASE_ISO[e.country];
    const out: ClimaEntry = {
      ...e,
      etiqueta,
      fechaIso,
      antiguedad: marcaAntiguedad(fechaIso, UMBRAL_CLIMA_BASE_DIAS, hoy),
      pronostico: pr
        ? { texto: pr.texto, fuente: "Open-Meteo (modelo)", url: OPEN_METEO_URL, at: pr.at, desde: pr.desde, hasta: pr.hasta }
        : null,
      dato: null,
      aviso: null,
    };
    if (e.country === "US" && blob?.usdm) {
      out.dato = { texto: blob.usdm.texto, fuente: "US Drought Monitor", url: USDM_URL, fecha: blob.usdm.mapDate };
    }
    if (e.country === "BR" && blob?.inmet?.publicado && blob.inmet.mes !== INMET_CURADO) {
      out.aviso = { texto: `INMET publicó el boletim agroclimatológico de ${blob.inmet.mes}; el resumen de arriba es de ${INMET_CURADO}.`, url: blob.inmet.url };
    }
    if (e.country === "AR" && diasEntre(CURADO_ISO.AR, hoy) > 35) {
      out.aviso = { texto: "El trimestral SMN de arriba tiene más de un mes; probablemente ya hay uno nuevo.", url: e.url };
    }
    return out;
  });

  const corrida = blob?.ultimaCorrida ?? null;
  const note = actualizadoAt
    ? vigente
      ? `Pronóstico 7 días y USDM automáticos (act. ${hhmm(actualizadoAt)} ART) · boletines SMN 27/11 · INMET 11/12 · USDM 22–24/12 curados.`
      : `último valor guardado — sin actualización automática desde ${hhmm(actualizadoAt)} ART; boletines curados SMN 27/11 · INMET 11/12 · USDM 22–24/12.`
    : "último valor guardado — la actualización automática todavía no corrió; boletines curados SMN 27/11 · INMET 11/12 · USDM 22–24/12 · CPC 17/12";

  return {
    ok: true,
    entries,
    note,
    fetchedAt: now.toISOString(),
    fuente: vigente ? "live" : "snapshot",
    etiqueta,
    actualizadoAt,
    horasSinActualizar: horas == null ? null : Math.round(horas * 10) / 10,
    cronAt: corrida?.at ?? null,
    cronOk: corrida ? corrida.ok : null,
    cronErrores: corrida?.errores ?? [],
  };
}

/** Short one-line summary for MercadoRow.valor */
export function climaResumen(clima: ClimaSnapshot): string {
  return clima.entries
    .map((e) => {
      const pr = e.pronostico?.texto.match(/lluvia prom\. ([\d.,]+) mm.*?máx\. prom\. ([\d.,-]+) °C/);
      return pr
        ? `${e.country}: lluvia 7 días ${pr[1]} mm, máx. ${pr[2]} °C${/helada/i.test(e.pronostico!.texto) ? ", riesgo de helada" : ""}`
        : `${e.country}: ${e.bullet.replace(/\.$/, "")}`;
    })
    .join(" · ");
}

export function climaFuenteLabel(clima: ClimaSnapshot): string {
  if (clima.etiqueta === "ÚLTIMO_GUARDADO") {
    return "último valor guardado · SMN/INMET/USDM";
  }
  return "Open-Meteo (modelo) · USDM · SMN/INMET/CPC";
}

export function climaFechaLabel(clima: ClimaSnapshot): string {
  const base = clima.entries.map((e) => `${e.country} ${e.fecha}`).join(" · ");
  return clima.actualizadoAt ? `pronóstico ${hhmm(clima.actualizadoAt)} · ${base}` : base;
}
