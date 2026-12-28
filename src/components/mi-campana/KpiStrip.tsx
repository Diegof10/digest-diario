import type { ReactNode } from "react";
import AnilloMargen from "./AnilloMargen";
import { ICONO, Icono, type NombreIcono } from "./Iconos";

export type KpiItem = {
  etiqueta: string;
  valor: string;
  detalle?: string;
  icono?: NombreIcono;
  hero?: boolean;
  tono?: "resta";
  anillo?: number | null;
  barra?: number | null;
  extra?: ReactNode;
};

export default function KpiStrip({ items }: { items: KpiItem[] }) {
  const conHero = items.some((item) => item.hero);
  return (
    <div className={`mc-kpis${conHero ? " mc-kpis-hero" : ""}`}>
      {items.map((item) => (
        <article key={item.etiqueta} className={`mc-kpi${item.hero ? " hero" : ""}${item.tono === "resta" ? " resta" : ""}`}>
          <div className="mc-kpi-head">
            {item.icono ? (
              <span className="mc-kpi-icon">
                <Icono d={ICONO[item.icono]} size={item.hero ? 15 : 14} />
              </span>
            ) : null}
            <span className="mc-kpi-title">{item.etiqueta}</span>
            {item.hero && item.anillo != null ? <AnilloMargen porcentaje={item.anillo} /> : null}
          </div>
          <strong className="mc-num">
            {item.valor.startsWith("USD ") || item.valor.startsWith("−USD ") ? (
              <>
                <small>{item.valor.startsWith("−") ? "−USD" : "USD"}</small>
                {item.valor.replace("−", "").slice(4)}
              </>
            ) : (
              item.valor
            )}
          </strong>
          {item.detalle ? <em className="mc-num">{item.detalle}</em> : null}
          {item.barra != null ? (
            <div className="mc-kpi-bar" aria-hidden="true">
              <i style={{ width: `${Math.max(0, Math.min(100, item.barra))}%` }} />
            </div>
          ) : null}
          {item.extra}
        </article>
      ))}
    </div>
  );
}
