import { NextRequest, NextResponse } from "next/server";
import { armarCurva, curvaTienePrecios } from "@/lib/curva";
import { writeCurvaCron } from "@/lib/curva-blob";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";
export const maxDuration = 60;

/**
 * Lun–vie 11:30 ART (después de la pizarra), 19:45 ART (después de Chicago y de A3)
 * y 20:45 ART de reintento si A3 todavía no había publicado.
 * Guarda la curva en Blob. Protegido con CRON_SECRET, igual que el resto.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization") || "";
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
  }
  const started = Date.now();
  try {
    const curva = await armarCurva();
    const ok = curvaTienePrecios(curva);
    await writeCurvaCron({ at: new Date().toISOString(), ok, ms: Date.now() - started, error: ok ? null : "sin precios" }).catch(
      () => undefined,
    );
    return NextResponse.json({
      ok,
      cron: true,
      ranAt: new Date().toISOString(),
      armadoEn: curva.armadoEn,
      ms: Date.now() - started,
      errores: curva.errores,
      granos: Object.fromEntries(
        (["maiz", "soja", "trigo"] as const).map((g) => [
          g,
          {
            pizarra: curva.granos[g].pizarra?.fecha ?? null,
            ajustes: curva.granos[g].ajustesFecha,
            contratos: curva.granos[g].contratos.length,
            fob: curva.granos[g].fob?.valor ?? null,
            fas: curva.granos[g].fas?.valor ?? null,
          },
        ]),
      ),
    });
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    await writeCurvaCron({ at: new Date().toISOString(), ok: false, ms: Date.now() - started, error }).catch(() => undefined);
    return NextResponse.json({ ok: false, error, ms: Date.now() - started }, { status: 500 });
  }
}
