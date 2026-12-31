"use client";

import { useState } from "react";
import {
  ETIQUETA_SISTEMA,
  ETIQUETA_TIPO_FINANCIAMIENTO,
  SISTEMAS_PAGO,
  TIPOS_FINANCIAMIENTO,
  type Financiamiento,
  type SistemaPago,
  type TipoFinanciamiento,
} from "@/lib/mi-campana/finanzas";
import { guardarFinanciamiento } from "@/lib/mi-campana/acciones-finanzas";
import Formulario from "./Formulario";

export default function FinanciamientoForm({
  campanaId,
  credito,
  hoy,
}: {
  campanaId: string;
  credito?: Financiamiento | null;
  hoy: string;
}) {
  const [tipo, setTipo] = useState<TipoFinanciamiento>(credito?.tipo ?? "prestamo_bancario");
  const [moneda, setMoneda] = useState<"USD" | "ARS">(credito?.moneda ?? "USD");
  const [sistema, setSistema] = useState<SistemaPago>(credito?.sistemaPago ?? "bullet");
  return (
    <Formulario accion={guardarFinanciamiento} boton={credito ? "Guardar crédito" : "Registrar crédito"}>
      <input type="hidden" name="campanaId" value={campanaId} />
      {credito ? <input type="hidden" name="creditoId" value={credito.id} /> : null}
      <label className="mc-label" htmlFor="credito-tipo">
        Tipo
      </label>
      <select id="credito-tipo" className="mc-input" name="tipo" value={tipo} onChange={(evento) => setTipo(evento.target.value as TipoFinanciamiento)}>
        {TIPOS_FINANCIAMIENTO.map((item) => (
          <option key={item} value={item}>
            {ETIQUETA_TIPO_FINANCIAMIENTO[item]}
          </option>
        ))}
      </select>
      <label className="mc-label" htmlFor="credito-nombre">
        Nombre
      </label>
      <input id="credito-nombre" className="mc-input" name="nombre" defaultValue={credito?.nombre ?? ""} required />
      <div className="mc-venta-cantidad">
        <div>
          <label className="mc-label" htmlFor="credito-monto">
            Monto
          </label>
          <input id="credito-monto" className="mc-input" name="monto" inputMode="decimal" defaultValue={credito ? String(credito.monto) : ""} required />
        </div>
        <div>
          <label className="mc-label" htmlFor="credito-moneda">
            Moneda
          </label>
          <select id="credito-moneda" className="mc-input" name="moneda" value={moneda} onChange={(evento) => setMoneda(evento.target.value === "ARS" ? "ARS" : "USD")}>
            <option value="USD">USD</option>
            <option value="ARS">ARS</option>
          </select>
        </div>
      </div>
      <label className="mc-label" htmlFor="credito-tna">
        TNA %
      </label>
      <input id="credito-tna" className="mc-input" name="tna" inputMode="decimal" defaultValue={credito ? String(credito.tna) : "0"} required />
      <label className="mc-label" htmlFor="credito-desembolso">
        Fecha de desembolso
      </label>
      <input id="credito-desembolso" className="mc-input" type="date" name="fechaDesembolso" defaultValue={credito?.fechaDesembolso ?? hoy} required />
      <label className="mc-label" htmlFor="credito-vencimiento">
        Fecha de vencimiento
      </label>
      <input id="credito-vencimiento" className="mc-input" type="date" name="fechaVencimiento" defaultValue={credito?.fechaVencimiento ?? ""} required />
      <label className="mc-label" htmlFor="credito-sistema">
        Sistema de pago
      </label>
      <select id="credito-sistema" className="mc-input" name="sistemaPago" value={sistema} onChange={(evento) => setSistema(evento.target.value === "frances" ? "frances" : "bullet")}>
        {SISTEMAS_PAGO.map((item) => (
          <option key={item} value={item}>
            {ETIQUETA_SISTEMA[item]}
          </option>
        ))}
      </select>
      <p className="mc-note">Bullet: capital e intereses al vencimiento. Francés: cuota mensual constante desde el mes siguiente al desembolso. TNA nominal anual, tasa mensual = TNA/12.</p>
      <label className="mc-label" htmlFor="credito-notas">
        Notas
      </label>
      <textarea id="credito-notas" className="mc-input" name="notas" rows={3} defaultValue={credito?.notas ?? ""} />
    </Formulario>
  );
}
