"use client";

import { useState } from "react";
import { crearLote, editarLote } from "@/lib/mi-campana/acciones";
import Formulario from "./Formulario";

export type LoteInicial = {
  loteId: string;
  fieldId: string;
  nombre: string;
  hectareas: string;
  tenencia: "own" | "rented";
  campaignFarmId: string;
  farmId: string;
  unidad: string;
  importe: string;
  moneda: string;
  grano: string;
  cantidadQq: string;
  referencia: string;
  fecha: string;
  precio: string;
  monedaPrecio: string;
};

export default function FieldForm({
  campanaId,
  establecimientos,
  cultivos,
  inicial,
  campoPreferido,
}: {
  campanaId: string;
  establecimientos: { id: string; farmId: string; nombre: string }[];
  cultivos: { id: string; nombre: string }[];
  inicial?: LoteInicial;
  campoPreferido?: string;
}) {
  const preferido = establecimientos.find((item) => item.id === campoPreferido) ?? establecimientos[0];
  const [elegido, setElegido] = useState(
    inicial ? `${inicial.campaignFarmId}|${inicial.farmId}` : preferido ? `${preferido.id}|${preferido.farmId}` : "",
  );
  const [tenencia, setTenencia] = useState<"own" | "rented">(inicial?.tenencia ?? "own");
  const [campaignFarmId, farmId] = elegido.split("|");
  return (
    <Formulario accion={inicial ? editarLote : crearLote} boton={inicial ? "Guardar lote" : "Agregar lote"}>
      <input type="hidden" name="campanaId" value={campanaId} />
      {inicial ? <input type="hidden" name="loteId" value={inicial.loteId} /> : null}
      {inicial ? <input type="hidden" name="fieldId" value={inicial.fieldId} /> : null}
      <input type="hidden" name="campaignFarmId" value={campaignFarmId ?? ""} />
      <input type="hidden" name="farmId" value={farmId ?? ""} />
      <label>
        Establecimiento
        <select value={elegido} onChange={(evento) => setElegido(evento.target.value)} disabled={Boolean(inicial)}>
          {establecimientos.map((item) => (
            <option key={item.id} value={`${item.id}|${item.farmId}`}>
              {item.nombre}
            </option>
          ))}
        </select>
      </label>
      <Campo nombre="nombre" etiqueta="Nombre del lote" decimal={false} valor={inicial?.nombre} />
      <Campo nombre="hectareas" etiqueta="Hectáreas" valor={inicial?.hectareas} />
      <label>
        Tenencia
        <select name="tenencia" value={tenencia} onChange={(evento) => setTenencia(evento.target.value as "own" | "rented")}>
          <option value="own">Propio</option>
          <option value="rented">Alquilado</option>
        </select>
      </label>
      {tenencia === "rented" ? (
        <>
          <label>
            Unidad del alquiler
            <select name="unidad" defaultValue={inicial?.unidad ?? ""}>
              <option value="">Elegir</option>
              <option value="per_ha">Importe por hectárea</option>
              <option value="total">Importe total</option>
              <option value="per_qq_ha">Quintales por hectárea</option>
            </select>
          </label>
          <Campo nombre="importe" etiqueta="Importe del alquiler" valor={inicial?.importe} />
          <SelectMoneda nombre="moneda" etiqueta="Moneda del importe" valor={inicial?.moneda} />
          <label>
            Grano de referencia
            <select name="grano" defaultValue={inicial?.grano ?? ""}>
              <option value="">Elegir</option>
              {cultivos.map((cultivo) => (
                <option key={cultivo.id} value={cultivo.id}>
                  {cultivo.nombre}
                </option>
              ))}
            </select>
          </label>
          <Campo nombre="cantidadQq" etiqueta="Alquiler pactado (qq/ha)" valor={inicial?.cantidadQq} />
          <label>
            Referencia de precio
            <select name="referencia" defaultValue={inicial?.referencia ?? ""}>
              <option value="">Elegir</option>
              <option value="quote_on_date">Cotización de una fecha</option>
              <option value="fixed_at_settlement">Valor fijado en la liquidación</option>
              <option value="estimated">Precio estimado</option>
            </select>
          </label>
          <Campo nombre="fecha" etiqueta="Fecha del precio" tipo="date" valor={inicial?.fecha} />
          <Campo nombre="precio" etiqueta="Precio usado" valor={inicial?.precio} />
          <SelectMoneda nombre="monedaPrecio" etiqueta="Moneda del precio" valor={inicial?.monedaPrecio} />
        </>
      ) : null}
    </Formulario>
  );
}

function Campo({
  nombre,
  etiqueta,
  tipo = "text",
  decimal = true,
  valor,
}: {
  nombre: string;
  etiqueta: string;
  tipo?: string;
  decimal?: boolean;
  valor?: string;
}) {
  return (
    <label>
      {etiqueta}
      <input name={nombre} type={tipo} defaultValue={valor} inputMode={decimal && tipo === "text" ? "decimal" : undefined} />
    </label>
  );
}

function SelectMoneda({ nombre, etiqueta, valor }: { nombre: string; etiqueta: string; valor?: string }) {
  return (
    <label>
      {etiqueta}
      <select name={nombre} defaultValue={valor ?? ""}>
        <option value="">Elegir</option>
        <option value="USD">USD</option>
        <option value="ARS">ARS</option>
      </select>
    </label>
  );
}
