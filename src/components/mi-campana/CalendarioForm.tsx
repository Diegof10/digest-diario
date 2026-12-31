"use client";

import { etiquetaMes, type CalendarioRubro, type RubroCaja } from "@/lib/mi-campana/finanzas";
import { guardarCalendario } from "@/lib/mi-campana/acciones-finanzas";
import Formulario from "./Formulario";

export default function CalendarioForm({
  campanaId,
  rubro,
  meses,
  calendario,
}: {
  campanaId: string;
  rubro: RubroCaja;
  meses: string[];
  calendario: CalendarioRubro;
}) {
  return (
    <Formulario accion={guardarCalendario} boton="Guardar calendario">
      <input type="hidden" name="campanaId" value={campanaId} />
      <input type="hidden" name="rubro" value={rubro} />
      <p className="mc-note">Los porcentajes de este rubro tienen que sumar 100.</p>
      <div className="mc-cal-grid">
        {meses.map((mes) => (
          <label key={mes} className="mc-cal-mes">
            <span>{etiquetaMes(mes)}</span>
            <input className="mc-input" name={`mes-${mes}`} inputMode="decimal" defaultValue={String(Number((calendario[mes] ?? 0).toFixed(2)))} />
          </label>
        ))}
      </div>
    </Formulario>
  );
}
