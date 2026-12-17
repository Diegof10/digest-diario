export default function KpiStrip({ items }: { items: { etiqueta: string; valor: string }[] }) {
  return (
    <div className="mc-kpis">
      {items.map((item) => (
        <article key={item.etiqueta} className="mc-kpi">
          <span>{item.etiqueta}</span>
          <strong className="mc-num">{item.valor}</strong>
        </article>
      ))}
    </div>
  );
}
