"use client";

import { useState } from "react";
import { crearLote } from "@/lib/mi-campana/acciones";
import Formulario from "./Formulario";

export default function FieldForm({
  campanaId,
  establecimientos,
  cultivos,
}: {
  campanaId: string;
  establecimientos: { id: string; farmId: string; nombre: string }[];
  cultivos: { id: string; nombre: string }[];
}) {
  const inicial = establecimientos[0];
  const [elegido, setElegido] = useState(inicial ? `${inicial.id}|${inicial.farmId}` : "");
  const [campaignFarmId, farmId] = elegido.split("|");
  return (
    <Formulario accion={crearLote} boton="Agregar lote">
      <input type="hidden" name="campanaId" value={campanaId} />
      <input type="hidden" name="campaignFarmId" value={campaignFarmId ?? ""} />
      <input type="hidden" name="farmId" value={farmId ?? ""} />
      <label>
        Establecimiento
        <select value={elegido} onChange={(evento) => setElegido(evento.target.value)}>
          {establecimientos.map((item) => (
            <option key={item.id} value={`${item.id}|${item.farmId}`}>
              {item.nombre}
            </option>
          ))}
        </select>
      </label>
      <Campo nombre="nombre" etiqueta="Nombre del lote" decimal={false} />
      <Campo nombre="hectareas" etiqueta="Hectáreas" />
      <label>
        Tenencia
        <select name="tenencia" defaultValue="own">
          <option value="own">Propio</option>
          <option value="rented">Alquilado</option>
        </select>
      </label>
      <label>
        Unidad del alquiler
        <select name="unidad">
          <option value="">No aplica si es propio</option>
          <option value="per_ha">Por hectárea</option>
          <option value="total">Importe total</option>
          <option value="per_qq_ha">Quintales por hectárea</option>
        </select>
      </label>
      <Campo nombre="importe" etiqueta="Importe del alquiler" />
      <SelectMoneda nombre="moneda" etiqueta="Moneda del importe" />
      <label>
        Grano de referencia
        <select name="grano">
          <option value="">Elegir</option>
          {cultivos.map((cultivo) => (
            <option key={cultivo.id} value={cultivo.id}>
              {cultivo.nombre}
            </option>
          ))}
        </select>
      </label>
      <Campo nombre="cantidadQq" etiqueta="Cantidad pactada (qq/ha)" />
      <label>
        Referencia de precio
        <select name="referencia">
          <option value="">Elegir</option>
          <option value="quote_on_date">Cotización de una fecha</option>
          <option value="fixed_at_settlement">Valor fijado en la liquidación</option>
          <option value="estimated">Precio estimado</option>
        </select>
      </label>
      <Campo nombre="fecha" etiqueta="Fecha del precio" tipo="date" />
      <Campo nombre="precio" etiqueta="Precio usado" />
      <SelectMoneda nombre="monedaPrecio" etiqueta="Moneda del precio" />
    </Formulario>
  );
}

function Campo({
  nombre,
  etiqueta,
  tipo = "text",
  decimal = true,
}: {
  nombre: string;
  etiqueta: string;
  tipo?: string;
  decimal?: boolean;
}) {
  return (
    <label>
      {etiqueta}
      <input name={nombre} type={tipo} inputMode={decimal && tipo === "text" ? "decimal" : undefined} />
    </label>
  );
}

function SelectMoneda({ nombre, etiqueta }: { nombre: string; etiqueta: string }) {
  return (
    <label>
      {etiqueta}
      <select name={nombre}>
        <option value="">Elegir</option>
        <option value="USD">USD</option>
        <option value="ARS">ARS</option>
      </select>
    </label>
  );
}
