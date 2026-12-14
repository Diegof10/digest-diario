import { cache } from "react";
import { getCatac } from "@/lib/catac";
import { climaVivoParaHome, getClimaVivo, mergeClimaPersistido } from "@/lib/clima-vivo";
import { assembleDigest } from "@/lib/digest";
import { readHomeBlob, writeHomeBlob, type HomeBlobFile } from "@/lib/digest-blob";
import { getFiscal } from "@/lib/fiscal";
import { getHacienda } from "@/lib/hacienda";
import { buildLecturaCards } from "@/lib/lectura-cards";
import { loadResumenMatutino } from "@/lib/resumen-matutino";
import { getClima } from "@/lib/clima";
import { curatedInsumoSlots } from "@/lib/insumos";
import { applyClima, applyNoticias } from "@/lib/mercado";
import { buildValorFromItems, combinarNoticias, getNoticias, type NoticiasFile } from "@/lib/noticias";
import type { CostoInsumoSlot, DigestSnapshot } from "@/lib/types";

const ms = (iso: string | null | undefined) => (iso ? Date.parse(iso) || 0 : 0);

/**
 * Por bloque: si el archivo del repo (rutina 06:38) es más nuevo que lo guardado
 * por el cron, gana el repo. Si no, queda lo guardado. Nada consulta fuentes externas.
 */
async function conRepoMasNuevo(saved: DigestSnapshot): Promise<DigestSnapshot> {
  let mercado = saved.mercado;
  const [noticias, clima] = await Promise.all([
    getNoticias().catch(() => null),
    getClima().catch(() => null),
  ]);
  // Noticias: getNoticias() ya combina el snapshot curado del repo con el Blob del cron
  // (manda el curado si está fresco), así que se usa siempre que esté ok. Comparar por
  // asOf dejaba en la home lo que guardó el cron del digest (noticias del RSS).
  if (noticias?.ok) {
    mercado = applyNoticias(mercado, noticias);
  } else if (mercado.noticias?.ok) {
    // Lo guardado por el cron del digest pasa igual por el filtro de eventos.
    const guardadas = mercado.noticias;
    const filtrado = combinarNoticias(null, { ...guardadas, items: guardadas.items ?? [] } as unknown as NoticiasFile);
    const items = filtrado?.items ?? [];
    if (items.length !== (guardadas.items ?? []).length) {
      mercado = items.length
        ? applyNoticias(mercado, { ...guardadas, items, valor: buildValorFromItems(items) })
        : { ...mercado, noticias: { ...guardadas, ok: false, items: [], valor: null } };
    }
  }
  // Por país: alcanza con que un boletín curado (AR/BR/US) sea más nuevo que el guardado.
  const savedBase = new Map((mercado.clima?.entries ?? []).map((e) => [e.country, ms(e.fechaIso)]));
  const algunoMasNuevo = (clima?.entries ?? []).some(
    (e) => ms(e.fechaIso) > (savedBase.get(e.country) ?? 0),
  );
  if (clima?.ok && algunoMasNuevo) {
    mercado = applyClima(mercado, clima);
  }
  const repoSlots = new Map(curatedInsumoSlots().map((s) => [s.id, s]));
  const insumos: CostoInsumoSlot[] = (saved.insumos ?? []).map((s) => {
    const r = repoSlots.get(s.id);
    return r && r.fechaIso && ms(r.fechaIso) > ms(s.fechaIso ?? null) ? r : s;
  });
  for (const [id, r] of repoSlots) {
    if (!insumos.some((s) => s.id === id) && r.valor) insumos.push(r);
  }
  return { ...saved, mercado, insumos };
}

/**
 * La home lee el último resumen que guardó el cron (Blob `digest/latest.json`).
 * No consulta Chicago, BCRA, pizarras ni el resto de las fuentes en cada visita.
 * Clima ahora es la excepción: si el snapshot no está vigente se reconsulta Open-Meteo.
 * Un digest que guardó "sin dato" no deja el bloque congelado.
 * Si todavía no hay blob (local, o el cron no corrió), arma en vivo una vez.
 */

async function armarHome(km: number, conCos: boolean, fresh = false) {
  const [digest, climaVivo, cos, hacienda] = await Promise.all([
    assembleDigest({ km, fresh }),
    getClimaVivo({ bypassCache: fresh }),
    conCos || fresh ? loadResumenMatutino() : Promise.resolve(null),
    getHacienda(),
  ]);
  const lecturaCards = await buildLecturaCards(digest.mercado, digest.fiscal, climaVivo);
  return { digest, climaVivo, cos, hacienda, lecturaCards };
}

export type HomeData = Awaited<ReturnType<typeof armarHome>> & {
  origen: "blob" | "vivo";
};

function fileDe(data: Awaited<ReturnType<typeof armarHome>>, km: number): HomeBlobFile {
  return {
    savedAt: new Date().toISOString(),
    km,
    digest: data.digest,
    climaVivo: data.climaVivo,
    hacienda: data.hacienda,
    lecturaCards: data.lecturaCards,
  };
}

/** Lo usa el cron: arma fresco y deja el resumen en Blob para las visitas. */
export async function captureHome(km: number) {
  const [prev, data] = await Promise.all([
    readHomeBlob(true).catch(() => null),
    armarHome(km, true, true),
  ]);
  const climaVivo = mergeClimaPersistido(prev?.climaVivo ?? null, data.climaVivo);
  const lecturaCards =
    climaVivo === data.climaVivo
      ? data.lecturaCards
      : await buildLecturaCards(data.digest.mercado, data.digest.fiscal, climaVivo);
  const merged = { ...data, climaVivo, lecturaCards };
  const file = fileDe(merged, km);
  const blob = await writeHomeBlob(file);
  return { data: merged, blob, file };
}

async function desdeBlob(saved: HomeBlobFile, km: number, conCos: boolean): Promise<HomeData> {
  // El fiscal vive en su propio blob (otro cron). Releerlo no pega al Boletín:
  // así un ok:false de las 08:00 se ve aunque el resumen sea el de las 07:00.
  const [catac, fiscal, climaVivo] = await Promise.all([
    saved.km === km ? Promise.resolve(saved.digest.catac) : getCatac(km),
    getFiscal(),
    climaVivoParaHome(saved.climaVivo),
  ]);
  const base = await conRepoMasNuevo(saved.digest);
  const digest = { ...base, catac, fiscal };
  const [cos, lecturaCards] = await Promise.all([
    conCos ? loadResumenMatutino() : Promise.resolve(null),
    buildLecturaCards(digest.mercado, fiscal, climaVivo),
  ]);
  return {
    digest,
    climaVivo,
    cos,
    hacienda: saved.hacienda,
    lecturaCards,
    origen: "blob",
  };
}

/** Deduplicado por request (la cinta y el cuerpo comparten la misma promesa). */
export const getHomeData = cache(async (km: number, conCos: boolean): Promise<HomeData> => {
  const saved = await readHomeBlob().catch(() => null);
  if (saved?.digest) return desdeBlob(saved, km, conCos);
  const live = await armarHome(km, conCos, false);
  return { ...live, origen: "vivo" };
});
