"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { editarCosto, guardarCosto } from "@/lib/mi-campana/acciones";
import type { CultivoClave, TramoFlete } from "@/lib/mi-campana/estructura";
import { lotesParaImpuestoInmobiliario, modelosIndirectosPendientes, type ModeloIndirecto } from "@/lib/mi-campana/indirectos-modelo";
import { formatoHa } from "@/lib/mi-campana/presentacion";
import AccionesFila from "./AccionesFila";
import Drawer from "./Drawer";
import Formulario from "./Formulario";
import KpiStrip from "./KpiStrip";
import TablaCampana from "./TablaCampana";
import VistaEstructura, { type LineaGuardada } from "./VistaEstructura";

type Lote = { id: string; farmId: string; nombre: string; campo: string; hectareas: number | null; tenencia: string; produccionQq: number | null; alquiler: string };
type Costo = { id: string; clase: string; descripcion: string; importe: number; moneda: string; unidad: string; metodo: string };

export default function VistaCostos({
  campanaId,
  cerrada = false,
  costos,
  lotes,
  contratos,
  tarjetas,
  estructura,
}: {
  campanaId: string;
  cerrada?: boolean;
  costos: Costo[];
  lotes: Lote[];
  contratos: { nombre: string; detalle: string }[];
  estructura: {
    cultivoInicial: CultivoClave;
    lineas: LineaGuardada[];
    tramos: TramoFlete[];
    km: number;
    largo: number;
    tc: number;
    cortoManual: number | null;
    fletes: Record<CultivoClave, { km: number; largo: number; tc: number; cortoManual: number | null }>;
  };
  tarjetas: {
    directos: string;
    directosHa: string;
    alquileres: string;
    alquileresHa: string;
    indirectos: string;
    indirectosHa: string;
  };
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [clase, setClase] = useState<"direct" | "rent" | "indirect">("direct");
  const [cerrado, setCerrado] = useState(false);
  const panelIndirecto = params.get("panel") === "indirecto" || params.get("panel") === "costo";
  const abierto = !cerrado && panelIndirecto;
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [editando, setEditando] = useState<Costo | null>(null);
  const [modelo, setModelo] = useState<ModeloIndirecto | null>(null);
  const indirectos = costos.filter((costo) => costo.clase === "indirect");
  const modelosPendientes = modelosIndirectosPendientes(indirectos.map((costo) => costo.descripcion));
  const claseActiva = abierto ? "indirect" : clase;
  const produccion = useMemo(() => lotes.reduce((suma, lote) => suma + (lote.produccionQq ?? 0), 0), [lotes]);
  return (
    <>
      <KpiStrip
        items={[
          { etiqueta: "Directos", valor: tarjetas.directos, detalle: tarjetas.directosHa, icono: "costos" },
          { etiqueta: "Alquileres", valor: tarjetas.alquileres, detalle: tarjetas.alquileresHa, icono: "llave" },
          { etiqueta: "Indirectos", valor: tarjetas.indirectos, detalle: tarjetas.indirectosHa, icono: "recibo" },
          { etiqueta: "Producción", valor: `${formatoHa(produccion)} qq`, icono: "cultivos" },
        ]}
      />
      <div className="mc-tabs mc-tabs-3" role="tablist" aria-label="Tipo de costo">
        <button type="button" role="tab" aria-selected={claseActiva === "direct"} onClick={() => { setCerrado(true); setClase("direct"); if (panelIndirecto) router.replace(pathname); }}>
          Directos
        </button>
        <button type="button" role="tab" aria-selected={claseActiva === "rent"} onClick={() => { setCerrado(true); setClase("rent"); if (panelIndirecto) router.replace(pathname); }}>
          Alquiler
        </button>
        <button type="button" role="tab" aria-selected={claseActiva === "indirect"} onClick={() => setClase("indirect")}>
          Indirectos
        </button>
      </div>
      {claseActiva === "direct" ? (
        <VistaEstructura
          campanaId={campanaId}
          cultivoInicial={estructura.cultivoInicial}
          lineas={estructura.lineas}
          tramos={estructura.tramos}
          km={estructura.km}
          largo={estructura.largo}
          tc={estructura.tc}
          cortoManual={estructura.cortoManual}
          fletes={estructura.fletes}
          cerrada={cerrada}
        />
      ) : claseActiva === "rent" ? (
        <section className="mc-panel">
          <div className="mc-panel-head">
            <h2>Alquiler de los lotes</h2>
          </div>
          <p className="mc-note" style={{ padding: "0 14px" }}>
            El alquiler en qq/ha queda en el contrato del lote, con grano, cantidad, fecha y precio usado. No se pasa a dinero con una cotización genérica.
          </p>
          {contratos.length === 0 ? (
            <p className="mc-empty">No hay lotes alquilados.</p>
          ) : (
            <TablaCampana>
            <table className="mc-table">
              <thead>
                <tr>
                  <th>Lote</th>
                  <th>Contrato</th>
                </tr>
              </thead>
              <tbody>
                {contratos.map((fila) => (
                  <tr key={fila.nombre}>
                    <td>{fila.nombre}</td>
                    <td>{fila.detalle}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </TablaCampana>
          )}
        </section>
      ) : (
      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>Costos indirectos</h2>
          {cerrada ? null : (
          <button
            type="button"
            className="mc-btn mc-btn-primary"
            onClick={() => {
              setModelo(null);
              setElegidos([]);
              setCerrado(false);
              router.replace(`${pathname}?panel=indirecto`);
            }}
          >
            + Costo indirecto
          </button>
          )}
        </div>
        {modelosPendientes.length > 0 && !cerrada ? (
          <div style={{ display: "grid", gap: 8, padding: "0 14px 12px" }}>
            <p className="mc-note">Modelos sugeridos, sin importe. Cargar abre el formulario; no se guarda nada hasta que confirmes.</p>
            {modelosPendientes.map((item) => (
              <div key={item.descripcion} className="mc-item">
                <div className="mc-item-main">
                  <div className="mc-item-name">{item.descripcion}</div>
                  <div className="mc-item-meta"><span>{item.nota}</span></div>
                </div>
                <button
                  type="button"
                  className="mc-btn"
                  onClick={() => {
                    setModelo(item);
                    setElegidos(item.descripcion === "Impuestos inmobiliarios" ? lotesParaImpuestoInmobiliario(lotes) : []);
                    setCerrado(false);
                    router.replace(`${pathname}?panel=indirecto`);
                  }}
                >
                  Cargar
                </button>
              </div>
            ))}
          </div>
        ) : null}
        {indirectos.length === 0 ? (
          <p className="mc-empty">Todavía no hay costos indirectos.</p>
        ) : (
          <TablaCampana>
          <table className="mc-table">
            <thead>
              <tr>
                <th>Descripción</th>
                <th>Método</th>
                <th className="num">Importe</th>
                <th className="num">Moneda</th>
                <th className="num">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {indirectos.map((costo) => (
                <tr key={costo.id}>
                  <td>{costo.descripcion}</td>
                  <td>{etiquetaMetodo(costo.metodo)}</td>
                  <td className="num">{formatoHa(costo.importe)}</td>
                  <td className="num">{costo.moneda}{costo.unidad === "per_ha" ? " / ha" : ""}</td>
                  <td>
                    <AccionesFila onEditar={cerrada ? undefined : () => setEditando(costo)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </TablaCampana>
        )}
      </section>
      )}
      <Drawer abierto={editando != null} titulo="Modificar costo" onCerrar={() => setEditando(null)}>
        {editando ? (
          <Formulario accion={editarCosto} boton="Guardar cambios">
            <input type="hidden" name="campanaId" value={campanaId} />
            <input type="hidden" name="costoId" value={editando.id} />
            <label>
              Descripción
              <input name="descripcion" defaultValue={editando.descripcion} />
            </label>
            <label>
              Importe
              <input name="importe" defaultValue={String(editando.importe)} />
            </label>
          </Formulario>
        ) : null}
      </Drawer>
      <Drawer
        abierto={abierto}
        titulo="Nuevo costo indirecto"
        onCerrar={() => {
          setCerrado(true);
          setModelo(null);
          router.replace(pathname);
        }}
      >
        <Formulario key={modelo?.descripcion ?? "nuevo"} accion={guardarCosto} boton="Guardar costo">
          <input type="hidden" name="campanaId" value={campanaId} />
          <input type="hidden" name="clase" value="indirect" />
          <label>
            Descripción
            <input name="descripcion" defaultValue={modelo?.descripcion ?? ""} />
          </label>
          <label>
            Categoría
            <select name="categoria" defaultValue={modelo?.categoria ?? "administracion"}>
              <option value="administracion">Administración</option>
              <option value="seguros">Seguros</option>
              <option value="otros">Otros</option>
            </select>
          </label>
          <label>
            Importe
            <input name="importe" inputMode="decimal" />
          </label>
          <label>
            Moneda
            <select name="moneda" defaultValue="USD">
              <option value="USD">USD</option>
              <option value="ARS">ARS</option>
            </select>
          </label>
          <input type="hidden" name="unidad" value="total" />
          <label>
            Método
            <select name="metodo" defaultValue="per_hectare">
              <option value="per_hectare">Por hectáreas</option>
              <option value="direct">Asignación directa</option>
              <option value="per_production">Por producción</option>
              <option value="manual_percent">Porcentaje manual</option>
            </select>
          </label>
          <label>
            Base imputada (ha o qq, según el método)
            <input name="hectareasImputadas" inputMode="decimal" />
          </label>
          <fieldset className="mc-form">
            <legend className="mc-label">Lotes</legend>
            {lotes.map((lote) => (
              <label key={lote.id}>
                <input
                  type="checkbox"
                  name="destino"
                  value={lote.id}
                  checked={elegidos.includes(lote.id)}
                  onChange={(evento) =>
                    setElegidos((actual) => (evento.target.checked ? [...actual, lote.id] : actual.filter((id) => id !== lote.id)))
                  }
                />{" "}
                {lote.campo} · {lote.nombre} ({lote.hectareas ?? "s/d"} ha)
                <input type="hidden" name={`farm-${lote.id}`} value={lote.farmId} />
                <input type="hidden" name={`ha-${lote.id}`} value={lote.hectareas ?? ""} />
                <input type="hidden" name={`qq-${lote.id}`} value={lote.produccionQq ?? ""} />
                <input name={`pct-${lote.id}`} inputMode="decimal" placeholder="% manual" />
              </label>
            ))}
          </fieldset>
          <label>
            Fecha A3500 (solo si el importe está en pesos)
            <input name="fechaTasa" type="date" />
          </label>
          <label>
            Pesos por dólar
            <input name="tasa" inputMode="decimal" />
          </label>
        </Formulario>
      </Drawer>
    </>
  );
}

function etiquetaMetodo(metodo: string) {
  if (metodo === "per_hectare") return "Por hectáreas";
  if (metodo === "per_production") return "Por producción";
  if (metodo === "manual_percent") return "Porcentaje";
  return "Directa";
}
