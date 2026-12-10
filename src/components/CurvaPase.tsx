"use client";

import { useState } from "react";
import {
  diferenciaRatio,
  diasEntre,
  ejemploPase,
  parseAcopio,
  tasaAnual,
  usdPorTonelada,
} from "@/lib/curva-calc";
import { isoToDmy } from "@/lib/habiles";
import {
  GRANOS_CURVA,
  NOMBRE_GRANO,
  type ContratoCurva,
  type CurvaSnapshot,
  type DatoPrecio,
  type GranoCurva,
} from "@/lib/curva-tipos";

const COLOR: Record<GranoCurva, string> = {
  maiz: "#e67e22",
  soja: "#1f6b3a",
  trigo: "#c9a227",
};

function num(n: number, dec: number) {
  return n.toLocaleString("es-AR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
}

function pct(ratio: number, dec = 2) {
  const signo = ratio > 0 ? "+" : "";
  return `${signo}${num(ratio * 100, dec)}%`;
}

function fechaCorta(iso: string | null | undefined) {
  return iso ? isoToDmy(iso) : "sin fecha";
}

function Tarjeta({
  titulo,
  valor,
  unidad,
  detalle,
}: {
  titulo: string;
  valor: string;
  unidad?: string;
  detalle: string;
}) {
  return (
    <div className="min-w-[9.2rem] flex-1 rounded-sm bg-white/10 px-2.5 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-white/70">{titulo}</div>
      <div className="mt-0.5 flex items-baseline gap-1">
        <span className="text-lg font-bold tabular-nums leading-none">{valor}</span>
        {unidad ? <span className="text-[10px] text-white/70">{unidad}</span> : null}
      </div>
      <div className="mt-1 text-[10px] leading-snug text-white/75">{detalle}</div>
    </div>
  );
}

function precioDe(d: DatoPrecio | null, dec: number, prefijo = "") {
  if (!d) return { valor: "sin dato", detalle: "la fuente no publicó este número" };
  return {
    valor: `${prefijo}${num(d.valor, dec)}`,
    detalle: `${fechaCorta(d.fecha)} · ${d.fuente}${d.nota ? ` · ${d.nota}` : ""}`,
  };
}

interface PuntoGrafico {
  etiqueta: string;
  este: number | null;
  anterior: number | null;
}

function Grafico({ puntos, color }: { puntos: PuntoGrafico[]; color: string }) {
  const valores = puntos.flatMap((p) => [p.este, p.anterior]).filter((n): n is number => n != null);
  if (valores.length < 2) {
    return <p className="px-3 py-6 text-[12px] opacity-60">Sin suficientes precios para dibujar la curva.</p>;
  }
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const pad = Math.max((max - min) * 0.14, 1);
  const y0 = min - pad;
  const y1 = max + pad;
  const W = 680;
  const H = 280;
  const L = 52;
  const R = 36;
  const T = 14;
  const B = 32;
  const iw = W - L - R;
  const ih = H - T - B;
  const x = (i: number) => L + (i / (puntos.length - 1)) * iw;
  const y = (v: number) => T + ((y1 - v) / (y1 - y0)) * ih;
  const base = T + ih;

  function tramos(clave: "este" | "anterior") {
    const segs: Array<Array<{ x: number; y: number }>> = [];
    let actual: Array<{ x: number; y: number }> | null = null;
    puntos.forEach((p, i) => {
      const v = p[clave];
      if (v == null) {
        actual = null;
        return;
      }
      const pt = { x: x(i), y: y(v) };
      if (!actual) {
        actual = [pt];
        segs.push(actual);
      } else actual.push(pt);
    });
    return segs;
  }

  const linea = (pts: Array<{ x: number; y: number }>) => pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const ticks = [0, 1, 2, 3].map((i) => y0 + ((y1 - y0) * i) / 3);

  return (
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Curva de precios de este año y de hace un año" className="h-auto w-full min-w-[40rem] lg:min-w-0">
      {ticks.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="currentColor" strokeOpacity="0.12" />
          <text x={L - 6} y={y(v) + 3} textAnchor="end" fontSize="10" fill="currentColor" opacity="0.55">
            {num(v, max - min < 40 ? 1 : 0)}
          </text>
        </g>
      ))}
      {tramos("este").map((pts, i) => (
        <polygon
          key={`a${i}`}
          fill={color}
          opacity="0.18"
          points={`${linea(pts)} ${pts[pts.length - 1].x.toFixed(1)},${base} ${pts[0].x.toFixed(1)},${base}`}
        />
      ))}
      {tramos("anterior").map((pts, i) => (
        <polyline key={`p${i}`} fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.6" strokeDasharray="4 4" points={linea(pts)} />
      ))}
      {tramos("este").map((pts, i) => (
        <polyline key={`e${i}`} fill="none" stroke={color} strokeWidth="2.4" points={linea(pts)} />
      ))}
      {puntos.map((p, i) =>
        p.este == null ? null : <circle key={p.etiqueta} cx={x(i)} cy={y(p.este)} r="3" fill={color} />,
      )}
      {puntos.map((p, i) => (
        <text key={`t${p.etiqueta}`} x={x(i)} y={H - 10} textAnchor="middle" fontSize="9" fill="currentColor" opacity="0.7">
          {p.etiqueta === "Disponible" ? "Disp." : p.etiqueta}
        </text>
      ))}
    </svg>
  );
}

export default function CurvaPase({ curva }: { curva: CurvaSnapshot }) {
  const [grano, setGrano] = useState<GranoCurva>("maiz");
  const [acopioTxt, setAcopioTxt] = useState<Record<GranoCurva, string>>({ maiz: "", soja: "", trigo: "" });
  const [referencia, setReferencia] = useState<Record<GranoCurva, string>>({ maiz: "disp", soja: "disp", trigo: "disp" });
  const [posicion, setPosicion] = useState<Record<GranoCurva, string>>({ maiz: "", soja: "", trigo: "" });
  const [almacenajeTxt, setAlmacenajeTxt] = useState("0,8");
  const [tasaTxt, setTasaTxt] = useState(curva.tasaDolar ? num(curva.tasaDolar.tnaPct, 2) : "");

  const datos = curva.granos[grano];
  const acopio = parseAcopio(acopioTxt[grano]);
  const acopioInvalido = acopioTxt[grano].trim() !== "" && acopio == null;
  const disponibleUsd =
    acopio != null && datos.mayorista ? usdPorTonelada(acopio, datos.mayorista.valor) : datos.disponibleUsd;
  const usandoAcopio = acopio != null && disponibleUsd != null;

  const refId = referencia[grano];
  const refContrato = datos.contratos.find((c) => c.simbolo === refId) ?? null;
  const refPrecio = refId === "disp" ? disponibleUsd : refContrato?.ajusteUsd ?? null;
  const refDesde = refId === "disp" ? datos.pizarra?.fecha ?? datos.ajustesFecha : refContrato?.vencimiento ?? null;

  const posId = posicion[grano] || datos.contratos[0]?.simbolo || "";
  const pos = datos.contratos.find((c) => c.simbolo === posId) ?? null;
  const almacenaje = parseAcopio(almacenajeTxt);
  const tasa = tasaTxt.trim() === "" ? null : parseAcopio(tasaTxt);
  const diasEjemplo = pos?.vencimiento && datos.pizarra?.fecha ? diasEntre(datos.pizarra.fecha, pos.vencimiento) : null;
  const ejemplo =
    pos && disponibleUsd != null && diasEjemplo != null && diasEjemplo > 0 && almacenaje != null
      ? ejemploPase({
          disponibleUsd,
          ajusteUsd: pos.ajusteUsd,
          dias: diasEjemplo,
          almacenajePctMes: almacenaje,
          tasaAnualPct: tasa,
        })
      : null;

  const puntos: PuntoGrafico[] = [
    { etiqueta: "Disponible", este: disponibleUsd, anterior: datos.anteriorDisponibleUsd },
    ...datos.contratos.map((c, i) => ({
      etiqueta: c.etiqueta,
      este: c.ajusteUsd,
      anterior: datos.anterior[i]?.ajusteUsd ?? null,
    })),
  ];

  const dolares = usandoAcopio
    ? {
        valor: num(disponibleUsd!, 2),
        detalle: `precio de acopio ÷ mayorista del ${fechaCorta(datos.mayorista?.fecha)}`,
      }
    : datos.disponibleUsd != null && datos.pizarra && datos.mayorista
      ? {
          valor: num(datos.disponibleUsd, 2),
          detalle: `pizarra del ${fechaCorta(datos.pizarra.fecha)} ÷ mayorista del ${fechaCorta(datos.mayorista.fecha)}`,
        }
      : { valor: "sin dato", detalle: "faltan la pizarra o el mayorista del mismo día" };

  const anio = datos.pizarraAnterior;
  const anioTarjeta = anio?.usdT != null
    ? {
        valor: num(anio.usdT, 2),
        detalle: `${fechaCorta(anio.fecha)} · ${num(anio.valor, 0)} $/t ÷ mayorista ${anio.mayorista ? num(anio.mayorista.valor, 2) : "sin dato"}${anio.nota ? ` · ${anio.nota}` : ""}`,
      }
    : { valor: "sin dato", detalle: anio ? `hay pizarra del ${fechaCorta(anio.fecha)} pero no el mayorista de ese día` : "sin pizarra de hace un año" };

  const pizarra = precioDe(datos.pizarra, 0, "$");
  const fob = precioDe(datos.fob, datos.fob && datos.fob.valor % 1 === 0 ? 0 : 2);
  const fas = precioDe(datos.fas, 2);
  const mayorista = precioDe(datos.mayorista, 2);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold tracking-wide text-[#0b1f3a]">Curva de precios y pase</h2>
        <div role="radiogroup" aria-label="Grano" className="flex gap-1">
          {GRANOS_CURVA.map((g) => {
            const activo = g === grano;
            return (
              <button
                key={g}
                type="button"
                role="radio"
                aria-checked={activo}
                onClick={() => setGrano(g)}
                className="rounded-sm border px-3 py-1 text-[12px] font-bold"
                style={
                  activo
                    ? { background: COLOR[g], borderColor: COLOR[g], color: "#fff" }
                    : { borderColor: COLOR[g], color: COLOR[g], background: "transparent" }
                }
              >
                {NOMBRE_GRANO[g]}
              </button>
            );
          })}
        </div>
      </div>

      {curva.origen === "guardado" ? (
        <p className="mb-2 rounded-sm bg-amber-100 px-2 py-1 text-[11px] text-amber-900">
          Se muestra el último guardado porque ahora no se pudieron leer las fuentes. Cada número conserva la fecha de su publicación.
        </p>
      ) : null}

      <section className="rounded-sm bg-[#1f4a32] p-2.5 text-white sm:p-3">
        <div className="flex flex-wrap gap-2">
          <Tarjeta
            titulo="Pizarra Rosario"
            valor={pizarra.valor}
            unidad={datos.pizarra ? "$/t" : undefined}
            detalle={`${pizarra.detalle}${datos.pizarraEstimativa ? " · estimativo de la Cámara" : ""}`}
          />
          <Tarjeta titulo={usandoAcopio ? "Acopio en dólares" : "Disponible en dólares"} valor={dolares.valor} unidad={dolares.valor === "sin dato" ? undefined : "US$/t"} detalle={dolares.detalle} />
          <Tarjeta titulo="FOB oficial" valor={fob.valor} unidad={datos.fob ? "US$/t" : undefined} detalle={fob.detalle} />
          <Tarjeta titulo="FAS teórico" valor={fas.valor} unidad={datos.fas ? "US$/t" : undefined} detalle={fas.detalle} />
          <Tarjeta titulo="Dólar mayorista" valor={mayorista.valor} unidad={datos.mayorista ? "$/US$" : undefined} detalle={mayorista.detalle} />
          <Tarjeta titulo="Pizarra de hace un año" valor={anioTarjeta.valor} unidad={anio?.usdT != null ? "US$/t" : undefined} detalle={anioTarjeta.detalle} />
          <div className="min-w-[9.2rem] flex-1 rounded-sm bg-white/10 px-2.5 py-2">
            <label htmlFor="acopio" className="text-[10px] font-semibold uppercase tracking-wide text-white/70">
              Precio de acopio
            </label>
            <div className="mt-1 flex items-baseline gap-1">
              <input
                id="acopio"
                inputMode="decimal"
                value={acopioTxt[grano]}
                placeholder={datos.pizarra ? String(Math.round(datos.pizarra.valor)) : ""}
                onChange={(e) => setAcopioTxt((s) => ({ ...s, [grano]: e.target.value }))}
                className="w-full rounded-sm bg-white px-1.5 py-1 text-base font-bold tabular-nums text-[#0b1f3a] outline-none"
              />
              <span className="text-[10px] text-white/70">$/t</span>
            </div>
            <p className="mt-1 text-[10px] leading-snug text-white/75">
              {acopioInvalido
                ? "Ese número no se entiende. Mientras tanto se usa la pizarra."
                : usandoAcopio
                  ? "Estás usando este precio como disponible. Borralo para volver a la pizarra."
                  : "Vacío: se usa la pizarra. Si cargás un precio, la curva y la tabla toman ese disponible."}
            </p>
          </div>
        </div>
      </section>

      <div className="mt-3 grid min-w-0 gap-3">
        <section className="digest-panel min-w-0">
          <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="digest-panel-title mb-0">Curva de precios · {NOMBRE_GRANO[grano]}</h3>
            <div className="flex gap-3 text-[10px]">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-0.5 w-4" style={{ background: COLOR[grano] }} />
                Este año{datos.ajustesFecha ? ` · ${fechaCorta(datos.ajustesFecha)}` : ""}
              </span>
              <span className="inline-flex items-center gap-1 opacity-70">
                <span className="inline-block h-0 w-4 border-t border-dashed border-current" />
                Hace un año{datos.anteriorFecha ? ` · ${fechaCorta(datos.anteriorFecha)}` : ""}
              </span>
            </div>
          </div>
          <p className="mb-1 text-[10px] opacity-60 lg:hidden">Deslizá el gráfico para ver todas las posiciones.</p>
          <div className="max-w-full overflow-x-auto">
            <Grafico puntos={puntos} color={COLOR[grano]} />
          </div>
          <p className="mt-1 text-[10px] leading-snug opacity-60">
            La línea llena son los ajustes de A3 en dólares por tonelada
            {datos.ajustesFecha ? ` del ${fechaCorta(datos.ajustesFecha)}` : ""}. La punteada es la misma posición un año antes
            {datos.anteriorFecha ? ` (${fechaCorta(datos.anteriorFecha)})` : ""}. El disponible es la pizarra pasada a dólares
            {usandoAcopio ? ", reemplazada por el precio de acopio" : ""}. Si un mes no cotizó, la línea se corta: no se inventa el punto.
          </p>
        </section>

        <section className="digest-panel min-w-0">
          <h3 className="digest-panel-title">Contratos</h3>
          <div className="mb-2">
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide opacity-60">La tasa se calcula contra</div>
            <div className="flex gap-1 overflow-x-auto pb-1">
              <button
                type="button"
                aria-pressed={refId === "disp"}
                onClick={() => setReferencia((s) => ({ ...s, [grano]: "disp" }))}
                className={`shrink-0 rounded-sm px-2 py-1 text-[11px] font-semibold ${refId === "disp" ? "bg-[#1f4a32] text-white" : "ring-1 ring-current/20"}`}
              >
                Disponible
              </button>
              {datos.contratos.map((c) => (
                <button
                  key={c.simbolo}
                  type="button"
                  aria-pressed={refId === c.simbolo}
                  onClick={() => setReferencia((s) => ({ ...s, [grano]: c.simbolo }))}
                  className={`shrink-0 rounded-sm px-2 py-1 text-[11px] font-semibold ${refId === c.simbolo ? "bg-[#1f4a32] text-white" : "ring-1 ring-current/20"}`}
                >
                  {c.etiqueta}
                </button>
              ))}
            </div>
          </div>
          <p className="mb-1 text-[10px] opacity-60 lg:hidden">Deslizá la tabla para ver Chicago.</p>
          <div className="max-w-full overflow-x-auto">
            <table className="w-full min-w-[40rem] border-collapse text-left text-[12px] lg:min-w-0">
              <caption className="sr-only">
                Ajustes de {NOMBRE_GRANO[grano]}, diferencia contra la referencia, tasa anual del pase y Chicago
              </caption>
              <thead>
                <tr className="border-b text-[10px] uppercase tracking-wide opacity-60">
                  <th className="py-1 pr-2 font-semibold">Contrato</th>
                  <th className="py-1 pr-2 font-semibold">Ajuste</th>
                  <th className="py-1 pr-2 font-semibold">Diferencia</th>
                  <th className="py-1 pr-2 font-semibold">Tasa anual</th>
                  <th className="py-1 pr-2 font-semibold">Chicago</th>
                  <th className="py-1 font-semibold">Contra Chicago</th>
                </tr>
              </thead>
              <tbody>
                {datos.contratos.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-3 text-[11px] opacity-60">
                      Sin ajustes de A3 para este grano.
                    </td>
                  </tr>
                ) : (
                  datos.contratos.map((c) => (
                    <Fila key={c.simbolo} c={c} refPrecio={refPrecio} refDesde={refDesde} />
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[10px] leading-snug opacity-60">
            La diferencia es el ajuste contra la referencia elegida. La tasa anual lleva esa diferencia a un año de 365 días,
            con los días corridos hasta el vencimiento
            {refId === "disp" ? " de cada posición" : " entre las dos posiciones"}.
            {datos.contratos[0]?.vencimiento
              ? ` ${datos.contratos[0].etiqueta} vence el ${fechaCorta(datos.contratos[0].vencimiento)}.`
              : ""}
            {" "}Chicago es la liquidación del CBOT del mismo mes, en centavos por bushel, pasada a dólares por tonelada.
            Si ese mes no existe en Chicago, queda en blanco.
          </p>
        </section>
      </div>

      <section className="digest-panel mt-3">
        <h3 className="digest-panel-title">Ejemplo del pase</h3>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="posicion" className="text-[10px] font-semibold uppercase tracking-wide opacity-60">
              Vendiendo a
            </label>
            <select
              id="posicion"
              value={posId}
              onChange={(e) => setPosicion((s) => ({ ...s, [grano]: e.target.value }))}
              className="mt-1 w-full rounded-sm border border-black/15 bg-transparent px-2 py-1.5 text-sm"
            >
              {datos.contratos.length === 0 ? <option value="">Sin posiciones</option> : null}
              {datos.contratos.map((c) => (
                <option key={c.simbolo} value={c.simbolo}>
                  {c.simbolo} · {num(c.ajusteUsd, 2)} US$/t
                </option>
              ))}
            </select>
            <label htmlFor="almacenaje" className="mt-2 block text-[10px] font-semibold uppercase tracking-wide opacity-60">
              Almacenaje, % por mes
            </label>
            <input
              id="almacenaje"
              inputMode="decimal"
              value={almacenajeTxt}
              onChange={(e) => setAlmacenajeTxt(e.target.value)}
              className="mt-1 w-28 rounded-sm border border-black/15 bg-transparent px-2 py-1 text-sm tabular-nums"
            />
            {ejemplo && pos ? (
              <div className="mt-2 space-y-1 text-[12px] leading-snug">
                <p>
                  Si vendés 100 toneladas a {pos.etiqueta} en vez de venderlas hoy, en {ejemplo.dias} días
                  {pos.vencimiento ? ` (vence el ${fechaCorta(pos.vencimiento)})` : ""}:
                </p>
                <p>Hoy cobrás <strong className="tabular-nums">US$ {num(ejemplo.valorHoy, 0)}</strong>.</p>
                <p>En el vencimiento cobrás <strong className="tabular-nums">US$ {num(ejemplo.valorPosicion, 0)}</strong>.</p>
                <p>
                  Diferencia de precio: <strong className="tabular-nums">US$ {num(ejemplo.diferencia, 0)}</strong>.
                </p>
                <p>
                  Almacenaje ({num(almacenaje ?? 0, 2)}% por mes, prorrateado por días):{" "}
                  <strong className="tabular-nums">US$ {num(ejemplo.almacenaje, 0)}</strong>.
                </p>
                <p>
                  Después del almacenaje quedan <strong className="tabular-nums">US$ {num(ejemplo.resultado, 0)}</strong> por esas 100 toneladas.
                </p>
              </div>
            ) : (
              <p className="mt-2 text-[12px] opacity-60">
                {acopioInvalido
                  ? "El precio de acopio no es un número."
                  : "Falta el disponible, el vencimiento o un almacenaje válido para armar el ejemplo."}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="tasa" className="text-[10px] font-semibold uppercase tracking-wide opacity-60">
              Tasa en dólares, % anual
            </label>
            <input
              id="tasa"
              inputMode="decimal"
              value={tasaTxt}
              onChange={(e) => setTasaTxt(e.target.value)}
              className="mt-1 w-28 rounded-sm border border-black/15 bg-transparent px-2 py-1 text-sm tabular-nums"
            />
            <p className="mt-1 text-[10px] leading-snug opacity-60">
              {curva.tasaDolar
                ? `Para arrancar está cargada la tasa de plazo fijo en dólares a 30 días del BCRA: ${num(curva.tasaDolar.tnaPct, 2)}% anual, del ${fechaCorta(curva.tasaDolar.fecha)}. Podés cambiarla.`
                : "El BCRA no publicó la tasa de plazo fijo en dólares. Cargá la tasa que quieras usar."}
            </p>
            {ejemplo?.oportunidad != null ? (
              <p className="mt-2 text-[12px] leading-snug">
                Si en vez de dejar el grano guardado pusieras los dólares de hoy a esa tasa, en los mismos {ejemplo.dias} días ganarías{" "}
                <strong className="tabular-nums">US$ {num(ejemplo.oportunidad, 0)}</strong>.
                {ejemplo.resultado > ejemplo.oportunidad
                  ? " El pase, después del almacenaje, deja más que esa tasa."
                  : " Esa tasa deja más que el pase después del almacenaje."}
              </p>
            ) : (
              <p className="mt-2 text-[12px] opacity-60">Sin una tasa no se calcula el costo de oportunidad.</p>
            )}
            <p className="mt-2 text-[10px] leading-snug opacity-60">
              Es una cuenta para mirar el pase. No descuenta comisiones ni impuestos, y no es una orden de venta.
            </p>
          </div>
        </div>
      </section>

      <details className="mt-3 text-[11px] leading-snug opacity-70">
        <summary className="cursor-pointer font-semibold">De dónde sale cada número</summary>
        <ul className="mt-1 list-disc space-y-1 pl-4">
          <li>Pizarra: {curva.fuentes.pizarra}. El disponible en dólares usa el mayorista del mismo día.</li>
          <li>Dólar mayorista: {curva.fuentes.mayorista}.</li>
          <li>FOB: {curva.fuentes.fob}.</li>
          <li>FAS teórico: {curva.fuentes.fas}. Es el embarque spot. Si la planilla no trae el número, se muestra «sin dato».</li>
          <li>Ajustes: {curva.fuentes.ajustes}.</li>
          <li>Chicago: {curva.fuentes.chicago}. Maíz: centavos × 0,393682. Soja y trigo: centavos × 0,367437.</li>
          <li>Vencimiento: {curva.fuentes.vencimiento}</li>
          {curva.tasaDolar ? <li>Tasa de referencia: {curva.tasaDolar.fuente}, {fechaCorta(curva.tasaDolar.fecha)}.</li> : null}
        </ul>
        {datos.errores.length > 0 || curva.errores.length > 0 ? (
          <p className="mt-2">
            No se pudo leer: {[...curva.errores, ...datos.errores].join(" · ")}
          </p>
        ) : null}
      </details>
    </div>
  );
}

function Fila({
  c,
  refPrecio,
  refDesde,
}: {
  c: ContratoCurva;
  refPrecio: number | null;
  refDesde: string | null;
}) {
  const dif = refPrecio != null ? diferenciaRatio(c.ajusteUsd, refPrecio) : null;
  const dias = refDesde && c.vencimiento ? diasEntre(refDesde, c.vencimiento) : null;
  const tasa = dif != null && dias != null ? tasaAnual(c.ajusteUsd, refPrecio!, dias) : null;
  const contra = c.chicago ? diferenciaRatio(c.ajusteUsd, c.chicago.usdT) : null;
  const tono = (v: number | null) => (v == null ? "" : v > 0 ? "text-emerald-700" : v < 0 ? "text-red-700" : "");

  return (
    <tr className="border-b border-black/5 align-top">
      <td className="py-1.5 pr-2">
        <div className="font-semibold">{c.simbolo}</div>
        <div className="text-[10px] opacity-50">{fechaCorta(c.fecha)}</div>
      </td>
      <td className="py-1.5 pr-2 tabular-nums font-semibold">{num(c.ajusteUsd, 2)}</td>
      <td className={`py-1.5 pr-2 tabular-nums font-semibold ${tono(dif)}`}>{dif == null ? "sin dato" : pct(dif)}</td>
      <td className={`py-1.5 pr-2 tabular-nums ${tono(tasa)}`}>
        <div className="font-semibold">{tasa == null ? "—" : pct(tasa, 1)}</div>
        <div className="text-[10px] font-normal opacity-50">
          {c.vencimiento ? `vence ${fechaCorta(c.vencimiento)}` : "sin vencimiento"}
          {dias != null && dias > 0 ? ` · ${dias} días` : ""}
        </div>
      </td>
      <td className="py-1.5 pr-2 tabular-nums">
        {c.chicago ? (
          <>
            <div className="font-semibold">{num(c.chicago.usdT, 2)}</div>
            <div className="text-[10px] opacity-50">
              {num(c.chicago.centavos, 2)} ¢/bu · {fechaCorta(c.chicago.fecha)}
            </div>
          </>
        ) : (
          <span className="text-[11px] opacity-50">sin contrato</span>
        )}
      </td>
      <td className={`py-1.5 tabular-nums font-semibold ${tono(contra)}`}>{contra == null ? "—" : pct(contra)}</td>
    </tr>
  );
}
