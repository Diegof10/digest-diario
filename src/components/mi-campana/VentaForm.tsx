"use client";

import { useMemo, useState } from "react";
import {
  cantidadATn,
  ETIQUETA_MODALIDAD,
  formatoQq,
  formatoTn,
  formatoUsd,
  MODALIDADES,
  qqDesdeTn,
  type ModalidadVenta,
  type PosicionCultivo,
  type VentaGrano,
} from "@/lib/mi-campana/comercializacion";
import { editarVenta, fijarPrecioVenta, registrarVenta } from "@/lib/mi-campana/acciones-comercializacion";
import Formulario from "./Formulario";

export default function VentaForm({
  campanaId,
  posiciones,
  venta,
  cultivoInicial,
  modo,
  tasa,
  hoy,
}: {
  campanaId: string;
  posiciones: PosicionCultivo[];
  venta?: VentaGrano | null;
  cultivoInicial?: string | null;
  modo: "alta" | "edicion" | "fijar";
  tasa: number | null;
  hoy: string;
}) {
  const inicial = venta?.cropId ?? cultivoInicial ?? posiciones[0]?.cropId ?? "";
  const [cropId, setCropId] = useState(inicial);
  const [unidad, setUnidad] = useState<"tn" | "qq">("qq");
  const [cantidad, setCantidad] = useState(venta ? String(qqDesdeTn(venta.quantityTn)) : "");
  const [modalidad, setModalidad] = useState<ModalidadVenta>(venta?.modality ?? "disponible");
  const [moneda, setMoneda] = useState<"USD" | "ARS">(venta?.currency ?? "USD");
  const [precio, setPrecio] = useState(venta?.unitPrice == null ? "" : String(venta.unitPrice));
  const posicion = posiciones.find((fila) => fila.cropId === cropId) ?? null;
  const saldoTn = useMemo(() => {
    if (!posicion) return 0;
    if (venta && venta.cropId === cropId) return posicion.remanenteTn + venta.quantityTn;
    return posicion.remanenteTn;
  }, [posicion, venta, cropId]);
  const cantidadNumero = Number(cantidad.trim().replace(",", "."));
  const tn = Number.isFinite(cantidadNumero) && cantidadNumero > 0 ? cantidadATn(cantidadNumero, unidad) : null;
  const precioNumero = Number(precio.trim().replace(",", "."));
  const precioUsd =
    Number.isFinite(precioNumero) && precio.trim()
      ? moneda === "USD"
        ? precioNumero
        : tasa && tasa > 0
          ? precioNumero / tasa
          : null
      : null;

  if (modo === "fijar" && venta) {
    return (
      <Formulario accion={fijarPrecioVenta} boton="Fijar precio">
        <input type="hidden" name="campanaId" value={campanaId} />
        <input type="hidden" name="ventaId" value={venta.id} />
        <p className="mc-note">
          {formatoTn(venta.quantityTn)} tn · {formatoQq(qqDesdeTn(venta.quantityTn))} qq a fijar. Mientras no haya precio, se valúan a mercado.
        </p>
        <label className="mc-label" htmlFor="fijar-moneda">
          Moneda
        </label>
        <select id="fijar-moneda" className="mc-input" name="currency" value={moneda} onChange={(evento) => setMoneda(evento.target.value === "ARS" ? "ARS" : "USD")}>
          <option value="USD">USD/tn</option>
          <option value="ARS">ARS/tn</option>
        </select>
        <label className="mc-label" htmlFor="fijar-precio">
          Precio
        </label>
        <input id="fijar-precio" className="mc-input" name="unitPrice" inputMode="decimal" value={precio} onChange={(evento) => setPrecio(evento.target.value)} required />
        {precioUsd != null ? <p className="mc-note">Equivale a USD {formatoUsd(precioUsd)}/tn.</p> : moneda === "ARS" ? <p className="mc-note">Hace falta la cotización A3500 para pasar pesos a dólares.</p> : null}
        <label className="mc-label" htmlFor="fijar-fecha">
          Fecha de fijación
        </label>
        <input id="fijar-fecha" className="mc-input" type="date" name="fixedAt" defaultValue={hoy} required />
      </Formulario>
    );
  }

  return (
    <Formulario accion={modo === "edicion" ? editarVenta : registrarVenta} boton={modo === "edicion" ? "Guardar venta" : "Registrar venta"}>
      <input type="hidden" name="campanaId" value={campanaId} />
      {venta ? <input type="hidden" name="ventaId" value={venta.id} /> : null}
      <label className="mc-label" htmlFor="venta-cultivo">
        Cultivo
      </label>
      <select id="venta-cultivo" className="mc-input" name="cropId" value={cropId} onChange={(evento) => setCropId(evento.target.value)} required>
        {posiciones.map((fila) => (
          <option key={fila.cropId} value={fila.cropId}>
            {fila.cultivo}
          </option>
        ))}
      </select>
      <p className="mc-note">
        Quedan {formatoQq(qqDesdeTn(saldoTn))} qq / {formatoTn(saldoTn)} tn
      </p>
      <div className="mc-venta-cantidad">
        <div>
          <label className="mc-label" htmlFor="venta-cantidad">
            Cantidad
          </label>
          <input id="venta-cantidad" className="mc-input" name="cantidad" inputMode="decimal" value={cantidad} onChange={(evento) => setCantidad(evento.target.value)} required />
        </div>
        <div>
          <label className="mc-label" htmlFor="venta-unidad">
            Unidad
          </label>
          <select id="venta-unidad" className="mc-input" name="unidad" value={unidad} onChange={(evento) => setUnidad(evento.target.value === "tn" ? "tn" : "qq")}>
            <option value="qq">qq</option>
            <option value="tn">tn</option>
          </select>
        </div>
      </div>
      {tn != null ? (
        <p className="mc-note">
          {formatoTn(tn)} tn = {formatoQq(qqDesdeTn(tn))} qq
        </p>
      ) : null}
      <label className="mc-label" htmlFor="venta-modalidad">
        Modalidad
      </label>
      <select id="venta-modalidad" className="mc-input" name="modality" value={modalidad} onChange={(evento) => setModalidad(evento.target.value as ModalidadVenta)}>
        {MODALIDADES.map((item) => (
          <option key={item} value={item}>
            {ETIQUETA_MODALIDAD[item]}
          </option>
        ))}
      </select>
      <div className="mc-venta-cantidad">
        <div>
          <label className="mc-label" htmlFor="venta-moneda">
            Moneda
          </label>
          <select id="venta-moneda" className="mc-input" name="currency" value={moneda} onChange={(evento) => setMoneda(evento.target.value === "ARS" ? "ARS" : "USD")}>
            <option value="USD">USD/tn</option>
            <option value="ARS">ARS/tn</option>
          </select>
        </div>
        <div>
          <label className="mc-label" htmlFor="venta-precio">
            Precio {modalidad === "a_fijar" ? "(opcional)" : ""}
          </label>
          <input id="venta-precio" className="mc-input" name="unitPrice" inputMode="decimal" value={precio} onChange={(evento) => setPrecio(evento.target.value)} required={modalidad !== "a_fijar"} />
        </div>
      </div>
      {precioUsd != null ? <p className="mc-note">Equivale a USD {formatoUsd(precioUsd)}/tn.</p> : null}
      {modalidad === "a_fijar" && !precio.trim() ? <p className="mc-note">Sin precio, esta venta descuenta stock y se valúa a mercado hasta fijarla.</p> : null}
      <label className="mc-label" htmlFor="venta-fecha">
        Fecha
      </label>
      <input id="venta-fecha" className="mc-input" type="date" name="saleDate" defaultValue={venta?.saleDate ?? hoy} required />
      <label className="mc-label" htmlFor="venta-cobro">
        Fecha de cobro (opcional)
      </label>
      <input id="venta-cobro" className="mc-input" type="date" name="collectionDate" defaultValue={venta?.collectionDate ?? ""} />
      <p className="mc-note">Si no hay fecha de cobro, la caja usa la fecha de la venta. El Estimado no cambia.</p>
      <label className="mc-label" htmlFor="venta-contra">
        Contraparte
      </label>
      <input id="venta-contra" className="mc-input" name="counterparty" defaultValue={venta?.counterparty ?? ""} placeholder="Cooperativa, acopio o corredor" />
      <label className="mc-label" htmlFor="venta-notas">
        Notas
      </label>
      <textarea id="venta-notas" className="mc-input" name="notes" rows={3} defaultValue={venta?.notes ?? ""} />
    </Formulario>
  );
}
