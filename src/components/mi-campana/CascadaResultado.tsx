export type PasoCascada = {
  etiqueta: string;
  valor: string;
  detalle: string;
  color: string;
  izquierda: number;
  ancho: number;
  resultado?: boolean;
};

export const NOTA_EBITDA =
  "Resultado operativo: EBITDA operativo económico, antes de amortizaciones, intereses, resultados financieros e impuesto a las Ganancias. No es flujo de caja.";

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
      <p className="mc-note" style={{ padding: "0 14px 12px" }}>{NOTA_EBITDA}</p>
    </section>
  );
}

export function armarPasosCascada(input: {
  ingresos: number | null;
  comercializacion: number | null;
  ingresoNeto: number | null;
  directos: number | null;
  margen: number | null;
  alquiler: number | null;
  margenNetoAlquiler: number | null;
  indirectos: number | null;
  resultado: number | null;
  ingresosHa: string;
  comercializacionHa: string;
  ingresoNetoHa: string;
  directosHa: string;
  margenHa: string;
  alquilerHa: string;
  margenNetoAlquilerHa: string;
  indirectosHa: string;
  resultadoHa: string;
  formato: (valor: number) => string;
}): PasoCascada[] {
  const { ingresos, comercializacion, ingresoNeto, directos, margen, alquiler, margenNetoAlquiler, indirectos, resultado } = input;
  if (
    ingresos == null ||
    comercializacion == null ||
    ingresoNeto == null ||
    directos == null ||
    margen == null ||
    alquiler == null ||
    margenNetoAlquiler == null ||
    indirectos == null ||
    resultado == null ||
    ingresos === 0
  ) {
    return [];
  }
  const pct = (valor: number) => (Math.abs(valor) / Math.abs(ingresos)) * 100;
  const menos = (valor: number) => `−USD ${input.formato(valor)}`;
  const mas = (valor: number) => `USD ${input.formato(valor)}`;
  return [
    { etiqueta: "Ingresos", valor: mas(ingresos), detalle: input.ingresosHa, color: "#60A5FA", izquierda: 0, ancho: 100, resultado: true },
    { etiqueta: "Flete y comercialización", valor: menos(comercializacion), detalle: input.comercializacionHa, color: "#FB923C", izquierda: pct(ingresoNeto), ancho: pct(comercializacion) },
    { etiqueta: "Ingreso neto (VNR)", valor: mas(ingresoNeto), detalle: input.ingresoNetoHa, color: "#38BDF8", izquierda: 0, ancho: pct(ingresoNeto), resultado: true },
    { etiqueta: "Costos directos", valor: menos(directos), detalle: input.directosHa, color: "#F59E0B", izquierda: pct(margen), ancho: pct(directos) },
    { etiqueta: "Margen bruto (antes de alquiler)", valor: mas(margen), detalle: input.margenHa, color: "#22C55E", izquierda: 0, ancho: pct(margen), resultado: true },
    { etiqueta: "Alquiler", valor: menos(alquiler), detalle: input.alquilerHa, color: "#A78BFA", izquierda: pct(margenNetoAlquiler), ancho: pct(alquiler) },
    { etiqueta: "Margen bruto neto de alquiler", valor: mas(margenNetoAlquiler), detalle: input.margenNetoAlquilerHa, color: "#4ADE80", izquierda: 0, ancho: pct(margenNetoAlquiler), resultado: true },
    { etiqueta: "Indirectos", valor: menos(indirectos), detalle: input.indirectosHa, color: "#F472B6", izquierda: pct(resultado), ancho: pct(indirectos) },
    { etiqueta: "Resultado operativo (EBITDA)", valor: mas(resultado), detalle: input.resultadoHa, color: "#4ADE80", izquierda: 0, ancho: pct(resultado), resultado: true },
  ];
}
