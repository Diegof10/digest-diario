export type PasoCascada = {
  etiqueta: string;
  valor: string;
  detalle: string;
  color: string;
  izquierda: number;
  ancho: number;
  resultado?: boolean;
};

export default function CascadaResultado({ pasos, unidad = "USD · por hectárea a la derecha" }: { pasos: PasoCascada[]; unidad?: string }) {
  return (
    <section className="mc-panel">
      <div className="mc-panel-head">
        <h2>De ingresos a resultado operativo</h2>
        <span className="mc-panel-meta">{unidad}</span>
      </div>
      {pasos.length === 0 ? (
        <p className="mc-empty">Faltan datos para armar la cascada. Cuando haya ingresos y costos, acá se ve el paso a paso.</p>
      ) : (
        <div className="mc-cascada">
          {pasos.map((paso) => (
            <div key={paso.etiqueta} className={`mc-cascada-fila${paso.resultado ? " res" : ""}`}>
              <div className="mc-cascada-lb">
                <i style={{ background: paso.color }} />
                {paso.etiqueta}
              </div>
              <div className="mc-cascada-track">
                <span style={{ left: `${paso.izquierda}%`, width: `${Math.max(paso.ancho, 0)}%`, background: paso.color }} />
              </div>
              <div className="mc-cascada-amt mc-num">
                {paso.valor}
                <small>{paso.detalle}</small>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function armarPasosCascada(input: {
  ingresos: number | null;
  directos: number | null;
  margen: number | null;
  extras: number | null;
  resultado: number | null;
  ingresosHa: string;
  directosHa: string;
  margenHa: string;
  extrasHa: string;
  resultadoHa: string;
  formato: (valor: number) => string;
}): PasoCascada[] {
  const { ingresos, directos, margen, extras, resultado } = input;
  if (ingresos == null || directos == null || margen == null || extras == null || resultado == null || ingresos === 0) return [];
  const pct = (valor: number) => (Math.abs(valor) / Math.abs(ingresos)) * 100;
  return [
    { etiqueta: "Ingresos estimados", valor: `USD ${input.formato(ingresos)}`, detalle: input.ingresosHa, color: "#60A5FA", izquierda: 0, ancho: 100, resultado: true },
    { etiqueta: "Costos directos", valor: `−USD ${input.formato(directos)}`, detalle: input.directosHa, color: "#F59E0B", izquierda: pct(margen), ancho: pct(directos) },
    { etiqueta: "Margen bruto", valor: `USD ${input.formato(margen)}`, detalle: input.margenHa, color: "#22C55E", izquierda: 0, ancho: pct(margen), resultado: true },
    { etiqueta: "Comercialización, alquiler e indirectos", valor: `−USD ${input.formato(extras)}`, detalle: input.extrasHa, color: "#FB923C", izquierda: pct(resultado), ancho: pct(extras) },
    { etiqueta: "Resultado operativo", valor: `USD ${input.formato(resultado)}`, detalle: input.resultadoHa, color: "#4ADE80", izquierda: 0, ancho: pct(resultado), resultado: true },
  ];
}
