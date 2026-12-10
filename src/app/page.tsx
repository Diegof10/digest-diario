import ClimaVivo from "@/components/ClimaVivo";
import CostsBlock from "@/components/CostsBlock";
import FiscalBlock from "@/components/FiscalBlock";
import MarketBoard from "@/components/MarketBoard";
import MorningBrief from "@/components/MorningBrief";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { parseTema } from "@/lib/tema";
import { buildTicker } from "@/lib/ticker";
import Ticker from "@/components/ui/Ticker";
import { cordobaParts, DEFAULT_KM } from "@/lib/digest";
import { getHomeData } from "@/lib/home-data";

// El HTML sale completo: el resumen es el último guardado por el cron (Blob).
// Clima ahora se resuelve aparte y no reutiliza un "sin dato" congelado.
export const maxDuration = 30;

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ km?: string; tema?: string }>;
}) {
  const sp = await searchParams;
  const kmRaw = sp.km;
  const kmExplicito =
    kmRaw != null && kmRaw !== "" && Number.isFinite(Number(kmRaw)) ? Number(kmRaw) : null;
  const km = kmExplicito ?? DEFAULT_KM;

  const tema = parseTema(sp.tema);
  const { fechaCorta, label: fechaLabel } = cordobaParts();
  const { digest, climaVivo, cos, hacienda, lecturaCards } = await getHomeData(km, tema !== "base");
  const ticker = tema !== "base"
    ? buildTicker(digest.mercado, cos ? { fecha: cos.fecha, lineas: cos.lineas } : null)
    : null;

  return (
    <div data-tema={tema} className="tema-root">
    {ticker ? <Ticker items={ticker} /> : null}
    <main className="mx-auto w-full min-w-0 max-w-5xl px-2 py-3 sm:px-4 sm:py-5">
      <SiteHeader fechaCorta={fechaCorta} fechaLabel={fechaLabel} vista="resumen" tema={tema} km={kmExplicito} />

      <ClimaVivo clima={climaVivo} tema={tema} />

      <MarketBoard mercado={digest.mercado} tema={tema} hacienda={hacienda} />

      <div className="mt-3">
        <CostsBlock catac={digest.catac} insumos={digest.insumos} km={km} />
      </div>

      <div className="mt-3">
        <FiscalBlock fiscal={digest.fiscal} />
      </div>

      <div className="mt-3">
        <MorningBrief lines={digest.resumenMatutino} tema={tema} cards={lecturaCards} />
      </div>

      <SiteFooter pie={digest.pie} />
    </main>
    </div>
  );
}
