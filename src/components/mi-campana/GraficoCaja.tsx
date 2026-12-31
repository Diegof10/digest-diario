import { presentar } from "@/lib/economics/conversions";
import type { FilaCaja } from "@/lib/mi-campana/finanzas";

export default function GraficoCaja({ filas }: { filas: FilaCaja[] }) {
  if (filas.length === 0) return <p className="mc-empty">No hay meses para graficar.</p>;
  const ancho = 720;
  const alto = 240;
  const margen = { izq: 48, der: 16, arriba: 16, abajo: 36 };
  const internoAncho = ancho - margen.izq - margen.der;
  const internoAlto = alto - margen.arriba - margen.abajo;
  const flujos = filas.map((fila) => fila.flujoNeto);
  const saldos = filas.map((fila) => fila.saldoAcumulado);
  const min = Math.min(0, ...flujos, ...saldos);
  const max = Math.max(0, ...flujos, ...saldos);
  const rango = max - min || 1;
  const x = (indice: number) => margen.izq + (indice + 0.5) * (internoAncho / filas.length);
  const y = (valor: number) => margen.arriba + ((max - valor) / rango) * internoAlto;
  const cero = y(0);
  const barra = Math.max(6, (internoAncho / filas.length) * 0.45);
  const linea = filas.map((fila, indice) => `${x(indice)},${y(fila.saldoAcumulado)}`).join(" ");
  return (
    <div className="mc-caja-grafico">
      <svg viewBox={`0 0 ${ancho} ${alto}`} role="img" aria-label="Flujo neto mensual y saldo acumulado">
        <line x1={margen.izq} x2={ancho - margen.der} y1={cero} y2={cero} className="mc-caja-eje" />
        {filas.map((fila, indice) => {
          const altoBarra = Math.abs(y(fila.flujoNeto) - cero);
          const yBarra = fila.flujoNeto >= 0 ? y(fila.flujoNeto) : cero;
          return (
            <g key={fila.mes}>
              <rect
                x={x(indice) - barra / 2}
                y={yBarra}
                width={barra}
                height={Math.max(1, altoBarra)}
                className={fila.flujoNeto < 0 ? "mc-caja-barra neg" : "mc-caja-barra"}
              >
                <title>{`${fila.etiqueta}: flujo ${presentar(fila.flujoNeto, 0)} · saldo ${presentar(fila.saldoAcumulado, 0)}`}</title>
              </rect>
              <text x={x(indice)} y={alto - 12} textAnchor="middle" className="mc-caja-mes">
                {fila.etiqueta.slice(0, 3)}
              </text>
            </g>
          );
        })}
        <polyline points={linea} className="mc-caja-linea" fill="none" />
        {filas.map((fila, indice) => (
          <circle key={`${fila.mes}-saldo`} cx={x(indice)} cy={y(fila.saldoAcumulado)} r="3" className="mc-caja-punto" />
        ))}
      </svg>
      <p className="mc-note">Barras: flujo neto del mes. Línea: saldo acumulado.</p>
    </div>
  );
}
