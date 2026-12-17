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
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-[#3d4f44]">Establecimiento</span>
        <select
          value={elegido}
          onChange={(evento) => setElegido(evento.target.value)}
          className="w-full rounded-md border border-[#d5e0d8] bg-white px-3 py-2"
        >
          {establecimientos.map((item) => (
            <option key={item.id} value={`${item.id}|${item.farmId}`}>
              {item.nombre}
            </option>
          ))}
        </select>
      </label>
      <Campo nombre="nombre" etiqueta="Nombre del lote" decimal={false} />
      <Campo nombre="hectareas" etiqueta="Hectáreas" />
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-[#3d4f44]">Tenencia</span>
        <select name="tenencia" defaultValue="own" className="w-full rounded-md border border-[#d5e0d8] bg-white px-3 py-2">
          <option value="own">Propio</option>
          <option value="rented">Alquilado</option>
        </select>
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-[#3d4f44]">Unidad del alquiler</span>
        <select name="unidad" className="w-full rounded-md border border-[#d5e0d8] bg-white px-3 py-2">
          <option value="">No aplica si es propio</option>
          <option value="per_ha">Por hectárea</option>
          <option value="total">Importe total</option>
          <option value="per_qq_ha">Quintales por hectárea</option>
        </select>
      </label>
      <Campo nombre="importe" etiqueta="Importe del alquiler" />
      <SelectMoneda nombre="moneda" etiqueta="Moneda del importe" />
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-[#3d4f44]">Grano de referencia</span>
        <select name="grano" className="w-full rounded-md border border-[#d5e0d8] bg-white px-3 py-2">
          <option value="">Elegir</option>
          {cultivos.map((cultivo) => (
            <option key={cultivo.id} value={cultivo.id}>
              {cultivo.nombre}
            </option>
          ))}
        </select>
      </label>
      <Campo nombre="cantidadQq" etiqueta="Cantidad pactada (qq/ha)" />
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-[#3d4f44]">Referencia de precio</span>
        <select name="referencia" className="w-full rounded-md border border-[#d5e0d8] bg-white px-3 py-2">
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
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-[#3d4f44]">{etiqueta}</span>
      <input
        name={nombre}
        type={tipo}
        inputMode={decimal && tipo === "text" ? "decimal" : undefined}
        className="w-full rounded-md border border-[#d5e0d8] px-3 py-2"
      />
    </label>
  );
}

function SelectMoneda({ nombre, etiqueta }: { nombre: string; etiqueta: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-[#3d4f44]">{etiqueta}</span>
      <select name={nombre} className="w-full rounded-md border border-[#d5e0d8] bg-white px-3 py-2">
        <option value="">Elegir</option>
        <option value="USD">USD</option>
        <option value="ARS">ARS</option>
      </select>
    </label>
  );
}
