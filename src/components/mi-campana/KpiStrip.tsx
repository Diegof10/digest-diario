export default function KpiStrip({ items }: { items: { etiqueta: string; valor: string; detalle?: string }[] }) {
  return (
    <div className="mc-kpis">
      {items.map((item) => (
        <article key={item.etiqueta} className="mc-kpi">
          <span>{item.etiqueta}</span>
          <strong className="mc-num">{item.valor}</strong>
          {item.detalle ? <em className="mc-num">{item.detalle}</em> : null}
        </article>
      ))}
    </div>
  );
}
