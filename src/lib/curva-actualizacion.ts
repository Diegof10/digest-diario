import { usdPorTonelada } from "@/lib/curva-calc";
import type { DatoPrecio } from "@/lib/curva-tipos";
import { habilesEntre, hoyArtIso } from "@/lib/habiles";

const TZ = "America/Argentina/Cordoba";

/** Espera mínima entre reconsultas post-19:00 si A3 todavía no publicó. */
export const COOLDOWN_CURVA_MS = 15 * 60 * 1000;

export const FUENTE_FAS_BCR = "Bolsa de Comercio de Rosario, FAS teórico de exportación";
export const FUENTE_FAS_MAGYP = "MAGyP, FAS teórico convertido a USD/t con BCRA A3500";
export const URL_FAS_BCR = "https://www.bcr.com.ar/es/mercados/mercado-de-granos/cotizaciones/cotizaciones-locales-1";
export const URL_FAS_MAGYP = "https://www.magyp.gob.ar/mercadosagropecuarios/precios.php";

export function horaArtHhmm(ahora = new Date()): string {
  const hhmm = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(ahora);
  return hhmm.replace(/^24/, "00");
}

export function esDiaHabilArt(ahora = new Date()): boolean {
  const dia = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short" }).format(ahora);
  return dia !== "Sat" && dia !== "Sun";
}

/**
 * Día hábil después de las 19:00 ART, con ajustes de A3 anteriores a hoy.
 * Si el último intento fue hace menos del cooldown, no se vuelve a consultar.
 */
export function debeRefrescarAjustesA3(opts: {
  ahora?: Date;
  ajustesFecha: string | null;
  ultimoIntentoEn: string | null;
}): boolean {
  const ahora = opts.ahora ?? new Date();
  if (!esDiaHabilArt(ahora)) return false;
  if (horaArtHhmm(ahora) < "19:00") return false;
  const hoy = hoyArtIso(ahora);
  if (opts.ajustesFecha && opts.ajustesFecha >= hoy) return false;
  if (opts.ultimoIntentoEn) {
    const t = Date.parse(opts.ultimoIntentoEn);
    if (Number.isFinite(t) && ahora.getTime() - t < COOLDOWN_CURVA_MS) return false;
  }
  return true;
}

export function fasBcrAtrasado(fechaBcr: string | null, fechaMagyp: string | null, hoy: string): boolean {
  if (!fechaBcr) return true;
  if (habilesEntre(fechaBcr, hoy) > 1) return true;
  if (fechaMagyp && habilesEntre(fechaBcr, fechaMagyp) > 1) return true;
  return false;
}

export interface FasElegido {
  dato: DatoPrecio | null;
  aviso: string | null;
  usoMagyp: boolean;
}

export function elegirFasCurva(opts: {
  hoy: string;
  bcrFecha: string | null;
  bcrValor: number | null;
  magypFecha: string | null;
  magypFasArs: number | null;
  mayorista: { valor: number; fecha: string } | null;
}): FasElegido {
  const bcr =
    opts.bcrFecha && opts.bcrValor != null
      ? {
          valor: opts.bcrValor,
          fecha: opts.bcrFecha,
          fuente: FUENTE_FAS_BCR,
          url: URL_FAS_BCR,
          nota: "embarque spot, puerto de la Secretaría",
        }
      : null;
  const atrasado = fasBcrAtrasado(opts.bcrFecha, opts.magypFecha, opts.hoy);
  if (bcr && !atrasado) return { dato: bcr, aviso: null, usoMagyp: false };

  const usd =
    opts.magypFasArs != null && opts.mayorista
      ? usdPorTonelada(opts.magypFasArs, opts.mayorista.valor)
      : null;
  if (opts.magypFecha && usd != null && opts.mayorista) {
    const notaMayorista =
      opts.mayorista.fecha === opts.magypFecha
        ? `ARS/t ÷ mayorista del ${opts.mayorista.fecha}`
        : `ARS/t ÷ mayorista del ${opts.mayorista.fecha}`;
    return {
      dato: {
        valor: usd,
        fecha: opts.magypFecha,
        fuente: FUENTE_FAS_MAGYP,
        url: URL_FAS_MAGYP,
        nota: notaMayorista,
      },
      aviso: bcr
        ? `La Bolsa de Comercio de Rosario no actualizó el FAS teórico (último dato ${bcr.fecha}). Se muestra el FAS de MAGyP del ${opts.magypFecha}, pasado a USD/t con el dólar mayorista.`
        : `No se pudo leer el FAS de la Bolsa de Comercio de Rosario. Se muestra el FAS de MAGyP del ${opts.magypFecha}, pasado a USD/t con el dólar mayorista.`,
      usoMagyp: true,
    };
  }

  if (bcr && atrasado) {
    return {
      dato: bcr,
      aviso: `El FAS teórico de la Bolsa de Comercio de Rosario está atrasado (último dato ${bcr.fecha}) y no hay un FAS de MAGyP convertible para usarlo de respaldo.`,
      usoMagyp: false,
    };
  }

  return {
    dato: null,
    aviso: "No hay FAS teórico de la Bolsa de Comercio de Rosario ni un respaldo convertible de MAGyP.",
    usoMagyp: false,
  };
}
