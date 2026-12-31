"use client";

import { useState } from "react";
import {
  FICHA_VARIANTE,
  etiquetaMesNumero,
  tooltipVentana,
  variantesParaCultivo,
  type VarianteCultivo,
  type VentanaCultivo,
} from "@/lib/mi-campana/finanzas";
import { guardarVentanaCultivo } from "@/lib/mi-campana/acciones-finanzas";
import Formulario from "./Formulario";

const MESES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export default function VentanaCultivoForm({ campanaId, ventana }: { campanaId: string; ventana: VentanaCultivo }) {
  const opciones = variantesParaCultivo(ventana.nombre);
  const [variante, setVariante] = useState<VarianteCultivo>(ventana.variante);
  const [siembra, setSiembra] = useState(ventana.mesSiembra);
  const [cosecha, setCosecha] = useState(ventana.mesCosecha);
  return (
    <Formulario accion={guardarVentanaCultivo} boton="Guardar ventana">
      <input type="hidden" name="campanaId" value={campanaId} />
      <input type="hidden" name="cropId" value={ventana.cropId} />
      <p className="mc-note" title={tooltipVentana(variante)}>
        {tooltipVentana(variante)} Los lotes de {ventana.nombre} heredan esta ventana.
      </p>
      {opciones.length > 1 ? (
        <>
          <label className="mc-label" htmlFor="ventana-tipo">
            Tipo
          </label>
          <select
            id="ventana-tipo"
            className="mc-input"
            name="variante"
            value={variante}
            onChange={(evento) => {
              const siguiente = evento.target.value as VarianteCultivo;
              setVariante(siguiente);
              setSiembra(FICHA_VARIANTE[siguiente].siembra);
              setCosecha(FICHA_VARIANTE[siguiente].cosecha);
            }}
          >
            {opciones.map((item) => (
              <option key={item} value={item}>
                {FICHA_VARIANTE[item].etiqueta}
              </option>
            ))}
          </select>
        </>
      ) : (
        <input type="hidden" name="variante" value={variante} />
      )}
      <label className="mc-label" htmlFor="ventana-siembra">
        Mes de siembra
      </label>
      <select id="ventana-siembra" className="mc-input" name="mesSiembra" value={siembra} onChange={(evento) => setSiembra(Number(evento.target.value))}>
        {MESES.map((mes) => (
          <option key={mes} value={mes}>
            {etiquetaMesNumero(mes)}
          </option>
        ))}
      </select>
      <label className="mc-label" htmlFor="ventana-cosecha">
        Mes de cosecha
      </label>
      <select id="ventana-cosecha" className="mc-input" name="mesCosecha" value={cosecha} onChange={(evento) => setCosecha(Number(evento.target.value))}>
        {MESES.map((mes) => (
          <option key={mes} value={mes}>
            {etiquetaMesNumero(mes)}
          </option>
        ))}
      </select>
    </Formulario>
  );
}
