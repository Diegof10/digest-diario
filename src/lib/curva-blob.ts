import { get, put } from "@vercel/blob";
import type { CurvaSnapshot } from "@/lib/curva-tipos";
import { blobConfigured } from "@/lib/serie-blob";

/** Última curva armada. La pestaña la usa si las fuentes no responden. */
export const CURVA_BLOB_PATH = "curva/latest.json";

type Access = "private" | "public";

export async function readCurvaBlob(): Promise<CurvaSnapshot | null> {
  if (!blobConfigured()) return null;
  for (const access of ["private", "public"] as const) {
    try {
      const res = await get(CURVA_BLOB_PATH, { access, useCache: false });
      if (!res || res.statusCode !== 200) continue;
      const file = JSON.parse(await new Response(res.stream).text()) as CurvaSnapshot;
      if (!file?.granos || !file.armadoEn) continue;
      return file;
    } catch {
      /* el otro modo de acceso */
    }
  }
  return null;
}

export async function writeCurvaBlob(
  snap: CurvaSnapshot,
): Promise<{ written: boolean; error: string | null }> {
  if (!blobConfigured()) return { written: false, error: "blob no configurado" };
  let last: string | null = null;
  for (const access of ["private", "public"] as Access[]) {
    try {
      await put(CURVA_BLOB_PATH, JSON.stringify(snap), {
        access,
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: "application/json",
        cacheControlMaxAge: 60,
      });
      return { written: true, error: null };
    } catch (err) {
      last = err instanceof Error ? err.message : String(err);
    }
  }
  return { written: false, error: last };
}
