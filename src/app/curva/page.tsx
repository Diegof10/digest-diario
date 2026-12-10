import type { Metadata } from "next";
import CurvaPase from "@/components/CurvaPase";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { cordobaParts, PIE_DHF } from "@/lib/digest";
import { cargarCurva } from "@/lib/curva";
import { parseTema } from "@/lib/tema";

export const metadata: Metadata = {
  title: "Curva de precios y pase · Resumen agrario",
  description: "Curva de futuros de maíz, soja y trigo, pizarra Rosario y pase. Fuentes oficiales, con fecha.",
};

export const maxDuration = 60;
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

export default async function CurvaPage({
  searchParams,
}: {
  searchParams: Promise<{ tema?: string; km?: string }>;
}) {
  const sp = await searchParams;
  const tema = parseTema(sp.tema);
  const km = sp.km != null && sp.km !== "" && Number.isFinite(Number(sp.km)) ? Number(sp.km) : null;
  const { fechaCorta, label: fechaLabel } = cordobaParts();
  const curva = await cargarCurva();

  return (
    <div data-tema={tema} className="tema-root">
      <main className="mx-auto w-full min-w-0 max-w-5xl px-2 py-3 sm:px-4 sm:py-5">
        <SiteHeader fechaCorta={fechaCorta} fechaLabel={fechaLabel} vista="curva" tema={tema} km={km} />
        <CurvaPase curva={curva} />
        <SiteFooter pie={PIE_DHF} />
      </main>
    </div>
  );
}
