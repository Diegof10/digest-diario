export function Icono({ d, size = 16 }: { d: string | readonly string[]; size?: number }) {
  const paths = Array.isArray(d) ? d : [d];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {paths.map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  );
}

export const ICONO = {
  resumen: ["M3 10.5 12 3l9 7.5", "M5 9.5V20h14V9.5"],
  campanas: ["M4 6h16", "M4 12h16", "M4 18h10"],
  campos: ["M9 4 3 6.5v14L9 18l6 2.5 6-2.5v-14L15 6.5 9 4z", "M9 4v14", "M15 6.5v14"],
  cultivos: ["M5 19c0-8 5-13 14-14 0 9-5 14-14 14z", "M5 19c3-4 6-7 10-9"],
  costos: ["M5 6c0 1.7 3.1 3 7 3s7-1.3 7-3-3.1-3-7-3-7 1.3-7 3z", "M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6", "M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"],
  comercializacion: ["M4 7h11l5 5-5 5H4z", "M8 12h6"],
  resultados: ["M4 20V10", "M10 20V4", "M16 20v-7", "M22 20H2"],
  simulador: ["M4 7h9", "M17 7h3", "M4 17h3", "M11 17h9", "M15 7a2 2 0 1 0 0.01 0", "M9 17a2 2 0 1 0 0.01 0"],
  mas: ["M4 7h16", "M4 12h16", "M4 17h16"],
  tendencia: ["M3 17 9 11l4 4 8-8", "M15 7h6v6"],
  billetera: ["M3 7a2 2 0 0 1 2-2h13v4", "M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z", "M16 14h2"],
  recibo: ["M6 3h12v18l-3-2-3 2-3-2-3 2z", "M9 8h6", "M9 12h6"],
  semilla: ["M12 21V11", "M12 11c0-4 3-7 7-7 0 4-3 7-7 7z", "M12 14c0-3-2.5-5.5-6-5.5 0 3 2.5 5.5 6 5.5z"],
  gota: ["M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"],
  matraz: ["M9 3h6", "M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5-9V3", "M7.5 15h9"],
  tractor: ["M7 17a3 3 0 1 0 0 .01", "M18 18a2 2 0 1 0 0 .01", "M4 14V8h6l3 6h5v4", "M10 8V5"],
  escudo: ["M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z", "M9 12l2 2 4-4"],
  camion: ["M3 6h11v10H3z", "M14 9h4l3 3v4h-7", "M7 18a2 2 0 1 0 0 .01", "M17 18a2 2 0 1 0 0 .01"],
  llave: ["M8 14a4 4 0 1 0 0 .01", "M11 11l9-9", "M17 5l2 2", "M14 8l2 2"],
  calendario: ["M3 5h18v16H3z", "M3 10h18", "M8 3v4", "M16 3v4"],
  hectareas: ["M4 20V10", "M10 20V4", "M16 20v-7", "M22 20H2"],
} as const;

export type NombreIcono = keyof typeof ICONO;
