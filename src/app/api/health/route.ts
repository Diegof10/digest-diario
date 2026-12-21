import { NextResponse } from "next/server";
import vercelJson from "../../../../vercel.json";
import { resumenClimaVivo } from "@/lib/clima-vivo";
import { leerAlertas } from "@/lib/cron-alertas";
import { readHomeBlob } from "@/lib/digest-blob";
import { readNoticiasRun } from "@/lib/noticias-cron";
import { readFiscalBlob } from "@/lib/fiscal-cron";
import { readClimaBlob } from "@/lib/clima-cron";
import { readCurvaCron } from "@/lib/curva-blob";
import { blobConfigured, blobLastError, readCronLog, readSerie } from "@/lib/serie-blob";

export const dynamic = "force-dynamic";

export async function GET() {
  const [serie, cronRuns, noticiasCron, fiscalBlob, climaBlob, curvaCron, alertas, homeBlob] = await Promise.all([
    readSerie(true).catch(() => null),
    readCronLog().catch(() => []),
    readNoticiasRun().catch(() => null),
    readFiscalBlob().catch(() => null),
    readClimaBlob().catch(() => null),
    readCurvaCron().catch(() => null),
    leerAlertas().catch(() => []),
    readHomeBlob(true).catch(() => null),
  ]);
  const puntos = serie
    ? Object.fromEntries(
        Object.entries(serie.series).map(([k, g]) => [
          k,
          Object.fromEntries(
            Object.entries(g).map(([grano, fechas]) => {
              const fs = Object.keys(fechas).sort();
              return [grano, { n: fs.length, ultima: fs[fs.length - 1] ?? null }];
            }),
          ),
        ]),
      )
    : null;
  const severas = alertas.filter((a) => a.severo);
  return NextResponse.json({
    ok: severas.length === 0,
    app: "resumen-agrario",
    producto: "Resumen agrario",
    /** Crons con ok: false o blobWritten: false (severo) y notas no severas (serie sin cambios). */
    alertas,
    resumenGuardadoAt: homeBlob?.savedAt ?? null,
    crons: (vercelJson.crons ?? []).map((c) => `${c.schedule} → ${c.path}`),
    cronNote: "UTC: 0 10 * * * = 07:00 ART; 15 14 * * 1-5 = 11:15 ART; 30 21 * * 1-5 = 18:30 ART; fiscal 0 11 * * 1-5 = 08:00 ART; clima 50 9 * * * = 06:50 ART; curva 30 14 / 45 22 / 45 23 * * 1-5 = 11:30 / 19:45 / 20:45 ART",
    vercel: Boolean(process.env.VERCEL),
    cronSecretPresent: Boolean(process.env.CRON_SECRET),
    /** Últimas corridas autenticadas de /api/cron/digest (persistidas en Blob) */
    cronRuns: cronRuns.slice(0, 5).map((r) => ({
      at: r.at,
      ms: r.ms,
      userAgent: r.userAgent,
      ok: r.ok ?? null,
      blobWritten: r.blobWritten,
      seriesWritten: r.seriesWritten ?? null,
      seriesReason: r.seriesReason ?? null,
      granosOk: r.granosOk ?? null,
      climaVivoOk: r.climaVivoOk ?? null,
      climaVivoError: r.climaVivoError ?? null,
    })),
    /** Clima ahora guardado por el digest (no es la lectura en vivo de la home). */
    climaVivo: resumenClimaVivo(homeBlob?.climaVivo),
    /** Última corrida de /api/cron/noticias (ok o error) */
    noticiasCron,
    /** Última corrida de /api/cron/fiscal (BO/ARCA) y última revisión OK */
    fiscalCron: fiscalBlob
      ? { revisadoAt: fiscalBlob.revisadoAt, items: fiscalBlob.items.length, ultimaCorrida: fiscalBlob.ultimaCorrida }
      : null,
    /** Última corrida de /api/cron/clima (Open-Meteo / USDM / INMET) */
    climaCron: climaBlob ? { actualizadoAt: climaBlob.actualizadoAt, ultimaCorrida: climaBlob.ultimaCorrida } : null,
    /** Última corrida de /api/cron/curva (ok o error) */
    curvaCron,
    blob: {
      configured: blobConfigured(),
      storeIdPresent: Boolean(process.env.BLOB_STORE_ID),
      rwTokenPresent: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      serieUpdatedAt: serie?.updatedAt ?? null,
      puntos,
      lastError: blobLastError(),
    },
  });
}
