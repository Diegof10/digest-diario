import Link from "next/link";
import { X_HANDLE, X_PROFILE_URL } from "@/lib/digest";
import type { Tema } from "@/lib/tema";

function hrefDe(path: string, tema: Tema, km: number | null) {
  const q = new URLSearchParams();
  if (km != null) q.set("km", String(km));
  if (tema === "b") q.set("tema", "b");
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}

export default function SiteHeader({
  fechaCorta,
  fechaLabel,
  vista,
  tema,
  km = null,
}: {
  fechaCorta: string;
  fechaLabel: string;
  vista: "resumen" | "curva" | "campana";
  tema: Tema;
  km?: number | null;
}) {
  const tab = (id: "resumen" | "curva" | "campana", label: string, href: string) => {
    const activo = vista === id;
    return (
      <Link
        href={href}
        aria-current={activo ? "page" : undefined}
        className={`rounded-sm px-2.5 py-1 text-[11px] font-semibold tracking-wide ${
          activo ? "bg-[#1f4a32] text-white" : "nav-tab hover:bg-[#0b1f3a]/5"
        }`}
      >
        {label}
      </Link>
    );
  };

  return (
    <>
      <header className="mb-2 flex items-center justify-between gap-3 rounded-sm bg-[#0b1f3a] px-3 py-2.5 text-white sm:px-4">
        <div className="flex items-center gap-2.5">
          <span aria-hidden className="inline-flex h-5 w-5 items-center justify-center">
            <span className="relative flex h-4 w-3.5">
              <span className="absolute left-0 top-0 h-4 w-1.5 rounded-full bg-[#c9a227]" />
              <span className="absolute left-1 top-0 h-4 w-1.5 rounded-full bg-[#e67e22] opacity-90" />
              <span className="absolute left-2 top-0 h-4 w-1.5 rounded-full bg-[#1f6b3a] opacity-90" />
            </span>
          </span>
          <div>
            <h1 className="text-sm font-bold tracking-[0.14em] sm:text-base">RESUMEN AGRARIO</h1>
            <a
              href={X_PROFILE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium tracking-normal text-white/75 hover:text-white"
            >
              <svg viewBox="0 0 24 24" aria-hidden className="h-3 w-3 fill-current">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.727-8.835L1.254 2.25H8.08l4.253 5.622L18.244 2.25zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77z" />
              </svg>
              {X_HANDLE}
            </a>
          </div>
        </div>
        <div className="text-right">
          <div className="text-sm font-semibold tabular-nums">{fechaCorta}</div>
          <div className="hidden text-[10px] opacity-70 sm:block">{fechaLabel}</div>
        </div>
      </header>
      <nav aria-label="Secciones" className="mb-3 flex flex-wrap gap-1">
        {tab("resumen", "Resumen Agropecuario", hrefDe("/", tema, km))}
        {tab("curva", "Curva de Precios", hrefDe("/curva", tema, km))}
        {tab("campana", "Mi Campaña", hrefDe("/mi-campana", tema, km))}
        <Link
          href="/mi-campana/comercializacion"
          className="nav-tab rounded-sm px-2.5 py-1 text-[11px] font-semibold tracking-wide hover:bg-[#0b1f3a]/5"
        >
          Comercialización
        </Link>
        <Link
          href="/mi-campana/finanzas"
          className="nav-tab rounded-sm px-2.5 py-1 text-[11px] font-semibold tracking-wide hover:bg-[#0b1f3a]/5"
        >
          Finanzas
        </Link>
      </nav>
    </>
  );
}
