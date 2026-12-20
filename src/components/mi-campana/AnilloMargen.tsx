export default function AnilloMargen({ porcentaje, tamano = 62 }: { porcentaje: number | null; tamano?: number }) {
  const radio = (tamano - 8) / 2;
  const centro = tamano / 2;
  const circunferencia = 2 * Math.PI * radio;
  const avance = porcentaje == null ? 0 : Math.max(0, Math.min(100, porcentaje));
  const offset = circunferencia * (1 - avance / 100);
  const etiqueta = porcentaje == null ? "s/d" : `${Math.round(porcentaje)}%`;
  return (
    <svg className="mc-ring" width={tamano} height={tamano} viewBox={`0 0 ${tamano} ${tamano}`} aria-hidden="true">
      <circle cx={centro} cy={centro} r={radio} stroke="var(--mc-ring-track)" strokeWidth="6" fill="none" />
      <circle
        cx={centro}
        cy={centro}
        r={radio}
        stroke="var(--mc-accent-soft)"
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
        strokeDasharray={circunferencia}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${centro} ${centro})`}
      />
      <text x="50%" y="50%" dy=".35em" textAnchor="middle" fill="currentColor" fontSize={tamano * 0.22} fontWeight="650">
        {etiqueta}
      </text>
    </svg>
  );
}
