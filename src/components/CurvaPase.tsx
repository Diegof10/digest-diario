"use client";

import { useState } from "react";
import {
  diferenciaRatio,
  diasEntre,
  parseAcopio,
  paseEntre,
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

/** Trazo del gráfico: más claro que el botón, para que se lea sobre el fondo oscuro. */
const COLOR_LINEA: Record<GranoCurva, string> = {
  maiz: "#f39a45",
  soja: "#5dce7a",
  trigo: "#e4c56a",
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

function fechaHoraArt(iso: string) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "sin hora";
  const fecha = new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Cordoba",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(t));
  const hora = new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Cordoba",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(t));
  return `${fecha} ${hora} (hora de Córdoba)`;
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
  const pad = Math.max((max - min) * 0.22, 2);
  const y0 = min - pad;
  const y1 = max + pad;
  const W = 680;
  const H = 320;
  const L = 52;
  const R = 36;
  const T = 28;
  const B = 36;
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
  const etiquetas: Array<{ i: number; x: number; y: number; texto: string; arriba: boolean }> = [];
  puntos.forEach((p, i) => {
    if (p.este == null) return;
    const cx = x(i);
    const cy = y(p.este);
    const texto = num(p.este, 1);
    const preferida = i % 2 === 0 ? cy - 14 : cy + 14;
    const alternativa = i % 2 === 0 ? cy + 14 : cy - 14;
    const choca = (yy: number) => etiquetas.some((e) => Math.abs(e.x - cx) < 34 && Math.abs(e.y - yy) < 12);
    const entra = (yy: number) => yy > T + 4 && yy < base - 4 && !choca(yy);
    const ly = entra(preferida) ? preferida : entra(alternativa) ? alternativa : null;
    if (ly == null) return;
    etiquetas.push({ i, x: cx, y: ly, texto, arriba: ly < cy });
  });

  return (
    <div className="relative min-w-[40rem] lg:min-w-0">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Curva de precios de este año y de hace un año" className="h-auto w-full">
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
        p.este == null ? null : <circle key={`c${p.etiqueta}`} cx={x(i)} cy={y(p.este)} r="3.2" fill={color} />,
      )}
      {puntos.map((p, i) => (
        <text key={`t${p.etiqueta}`} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.75">
          {p.etiqueta === "Disponible" ? "Disp." : p.etiqueta}
        </text>
      ))}
    </svg>
      {etiquetas.map((e) => (
        <span
          key={`v${e.i}`}
          className="etiqueta-curva pointer-events-none absolute whitespace-nowrap"
          style={{
            left: `${(e.x / W) * 100}%`,
            top: `${(e.y / H) * 100}%`,
            transform: e.arriba ? "translate(-50%, -100%)" : "translate(-50%, 0)",
          }}
        >
          {e.texto}
        </span>
      ))}
    </div>
  );
}

export default function CurvaPase({ curva }: { curva: CurvaSnapshot }) {
  const [grano, setGrano] = useState<GranoCurva>("maiz");
  const [acopioTxt, setAcopioTxt] = useState<Record<GranoCurva, string>>({ maiz: "", soja: "", trigo: "" });
  const [referencia, setReferencia] = useState<Record<GranoCurva, string>>({ maiz: "disp", soja: "disp", trigo: "disp" });
  const [posicion, setPosicion] = useState<Record<GranoCurva, string>>({ maiz: "", soja: "", trigo: "" });
  const datos = curva.granos[grano];
  const fechaChicago = datos.contratos.find((c) => c.chicago)?.chicago?.fecha ?? null;
  const motivoChicago = datos.contratos.some((c) => c.chicago)
    ? null
    : curva.chicagoError
      ?? curva.errores.find((e) => e.startsWith("Chicago:"))?.replace(/^Chicago:\s*/, "")
      ?? (datos.contratos.length > 0 ? "sin respuesta del USDA" : null);
  const acopio = parseAcopio(acopioTxt[grano]);
  const acopioInvalido = acopioTxt[grano].trim() !== "" && acopio == null;
  const disponibleUsd =
    acopio != null && datos.mayorista ? usdPorTonelada(acopio, datos.mayorista.valor) : datos.disponibleUsd;
  const usandoAcopio = acopio != null && disponibleUsd != null;

  const refId = datos.contratos.some((c) => c.simbolo === referencia[grano]) ? referencia[grano] : "disp";
  const refContrato = datos.contratos.find((c) => c.simbolo === refId) ?? null;
  const baseEsDisponible = refId === "disp";
  const refPrecio = baseEsDisponible ? disponibleUsd : refContrato?.ajusteUsd ?? null;
  const refDesde = baseEsDisponible ? datos.pizarra?.fecha ?? datos.ajustesFecha : refContrato?.vencimiento ?? null;
  const baseIdx = baseEsDisponible ? -1 : datos.contratos.findIndex((c) => c.simbolo === refId);
  const posteriores = datos.contratos.filter((_, i) => i > baseIdx);

  const posId = posteriores.some((c) => c.simbolo === posicion[grano]) ? posicion[grano] : posteriores[0]?.simbolo ?? "";
  const pos = posteriores.find((c) => c.simbolo === posId) ?? null;
  const diasEjemplo = pos?.vencimiento && refDesde ? diasEntre(refDesde, pos.vencimiento) : null;
  const paseEjemplo =
    pos && refPrecio != null && diasEjemplo != null ? paseEntre(refPrecio, pos.ajusteUsd, diasEjemplo) : null;
  const nombreBase = baseEsDisponible ? (usandoAcopio ? "el precio de acopio" : "el disponible") : refContrato?.etiqueta ?? "la base";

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

      <p className="mb-3 rounded-sm border border-[#0b1f3a]/15 px-3 py-2 text-[12px] leading-snug">
        <span className="font-medium">Última actualización: {fechaHoraArt(curva.armadoEn)}</span>
        <span className="mt-1 block text-[11px] opacity-75">
          Pizarra {fechaCorta(datos.pizarra?.fecha)} · Ajustes de A3 {fechaCorta(datos.ajustesFecha)} · Chicago {fechaChicago ? fechaCorta(fechaChicago) : `sin dato${motivoChicago ? ` (${motivoChicago})` : ""}`} · FOB {fechaCorta(datos.fob?.fecha)} · FAS {fechaCorta(datos.fas?.fecha)} · Mayorista {fechaCorta(datos.mayorista?.fecha)}. Esas fuentes publican el día del dato, no una hora.
        </span>
      </p>
      {curva.errores.some((e) => e.startsWith("Se muestra el último guardado")) ? (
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
                <span className="inline-block h-0.5 w-4" style={{ background: COLOR_LINEA[grano] }} />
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
            <Grafico puntos={puntos} color={COLOR_LINEA[grano]} />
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
            <label htmlFor="mes-base" className="mb-1 block text-[10px] font-semibold uppercase tracking-wide opacity-60">
              Mes base
            </label>
            <select
              id="mes-base"
              value={refId}
              onChange={(e) => setReferencia((s) => ({ ...s, [grano]: e.target.value }))}
              className="campo-select mt-1 w-full max-w-sm px-2 py-2 text-sm"
            >
              <option value="disp">
                Disponible{refId === "disp" && refPrecio != null ? ` · ${num(refPrecio, 2)} US$/t` : disponibleUsd != null ? ` · ${num(disponibleUsd, 2)} US$/t` : ""}
              </option>
              {datos.contratos.map((c) => (
                <option key={c.simbolo} value={c.simbolo}>
                  {c.etiqueta} · {num(c.ajusteUsd, 2)} US$/t
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] leading-snug">
              {refPrecio == null
                ? "Sin precio de base."
                : baseEsDisponible
                  ? `Base: ${usandoAcopio ? "precio de acopio" : "disponible"} · ${num(refPrecio, 2)} US$/t · desde el ${fechaCorta(refDesde)}.`
                  : `Base: ${refContrato?.etiqueta} · ${num(refPrecio, 2)} US$/t · vence el ${fechaCorta(refContrato?.vencimiento)}. El precio de acopio no cambia esta base.`}
            </p>
          </div>
          <p className="mb-1 text-[10px] opacity-60 lg:hidden">Deslizá la tabla para ver Chicago.</p>
          <div className="max-w-full overflow-x-auto">
            <table className="w-full min-w-[46rem] border-collapse text-left text-[12px] lg:min-w-0">
              <caption className="sr-only">
                Pase de {NOMBRE_GRANO[grano]} contra {nombreBase}, días, tasa anual y resultado en 100 toneladas
              </caption>
              <thead>
                <tr className="border-b text-[10px] uppercase tracking-wide opacity-60">
                  <th className="py-1 pr-2 font-semibold">Contrato</th>
                  <th className="py-1 pr-2 font-semibold">Ajuste</th>
                  <th className="py-1 pr-2 font-semibold">Pase<span className="block font-normal normal-case tracking-normal">US$/t</span></th>
                  <th className="py-1 pr-2 font-semibold">Días</th>
                  <th className="py-1 pr-2 font-semibold">Tasa anual</th>
                  <th className="py-1 pr-2 font-semibold">En 100 t<span className="block font-normal normal-case tracking-normal">US$</span></th>
                  <th className="py-1 pr-2 font-semibold">Chicago</th>
                  <th className="py-1 font-semibold">Contra Chicago</th>
                </tr>
              </thead>
              <tbody>
                {datos.contratos.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-3 text-[11px] opacity-60">
                      Sin ajustes de A3 para este grano.
                    </td>
                  </tr>
                ) : posteriores.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-3 text-[11px] opacity-60">
                      No hay posiciones posteriores a la base.
                    </td>
                  </tr>
                ) : (
                  posteriores.map((c) => (
                    <Fila key={c.simbolo} c={c} refPrecio={refPrecio} refDesde={refDesde} motivoChicago={motivoChicago} />
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[10px] leading-snug opacity-60">
            La tabla muestra solo las posiciones posteriores a la base. El pase es la diferencia de ajuste, en dólares por tonelada.
            La tasa anual la lleva a un año de 365 días, con los días corridos
            {baseEsDisponible ? " desde la fecha del disponible hasta cada vencimiento" : " entre el vencimiento de la base y el de cada posición"}.
            En 100 toneladas el resultado es ese pase multiplicado por 100.
            Chicago es la liquidación del CBOT del mismo mes. Si ese mes no existe, queda en blanco.
          </p>
        </section>
      </div>

      <section className="digest-panel mt-3">
        <h3 className="digest-panel-title">Ejemplo del pase</h3>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="posicion" className="text-[10px] font-semibold uppercase tracking-wide opacity-60">
              Comparar la base contra
            </label>
            <select
              id="posicion"
              value={posId}
              onChange={(e) => setPosicion((s) => ({ ...s, [grano]: e.target.value }))}
              className="campo-select mt-1 w-full px-2 py-2 text-sm"
            >
              {posteriores.length === 0 ? <option value="">Sin posiciones posteriores</option> : null}
              {posteriores.map((c) => (
                <option key={c.simbolo} value={c.simbolo}>
                  {c.etiqueta} · {num(c.ajusteUsd, 2)} US$/t
                </option>
              ))}
            </select>
            {paseEjemplo && pos && refPrecio != null ? (
              <div className="mt-2 space-y-1 text-[12px] leading-snug">
                <p>
                  {baseEsDisponible
                    ? `Del ${usandoAcopio ? "precio de acopio" : "disponible"} (${num(refPrecio, 2)} US$/t)`
                    : `De ${refContrato?.etiqueta} (${num(refPrecio, 2)} US$/t, vence el ${fechaCorta(refContrato?.vencimiento)})`}
                  {" "}a {pos.etiqueta} ({num(pos.ajusteUsd, 2)} US$/t, vence el {fechaCorta(pos.vencimiento)}):
                </p>
                <p>
                  Pase: <strong className="tabular-nums">{num(paseEjemplo.paseUsdT, 2)} US$/t</strong>.
                </p>
                <p>
                  Días: <strong className="tabular-nums">{paseEjemplo.dias}</strong>.
                </p>
                <p>
                  Tasa anual: <strong className="tabular-nums">{paseEjemplo.tasa == null ? "sin dato" : pct(paseEjemplo.tasa, 1)}</strong> sobre 365 días.
                </p>
                <p>
                  En 100 toneladas: <strong className="tabular-nums">US$ {num(paseEjemplo.resultado100t, 0)}</strong>.
                </p>
              </div>
            ) : (
              <p className="mt-2 text-[12px] opacity-60">
                {posteriores.length === 0
                  ? "Elegí una base que tenga posiciones posteriores."
                  : "Falta el precio de la base o el vencimiento."}
              </p>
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
  motivoChicago,
}: {
  c: ContratoCurva;
  refPrecio: number | null;
  refDesde: string | null;
  motivoChicago: string | null;
}) {
  const dias = refDesde && c.vencimiento ? diasEntre(refDesde, c.vencimiento) : null;
  const pase = refPrecio != null && dias != null ? paseEntre(refPrecio, c.ajusteUsd, dias) : null;
  const contra = c.chicago ? diferenciaRatio(c.ajusteUsd, c.chicago.usdT) : null;
  const tono = (v: number | null) => (v == null ? "" : v > 0 ? "text-emerald-700" : v < 0 ? "text-red-700" : "");

  return (
    <tr className="border-b border-black/5 align-top">
      <td className="py-1.5 pr-2">
        <div className="font-semibold">{c.simbolo}</div>
        <div className="text-[10px] opacity-50">{fechaCorta(c.fecha)}</div>
      </td>
      <td className="py-1.5 pr-2 tabular-nums font-semibold">{num(c.ajusteUsd, 2)}</td>
      <td className={`py-1.5 pr-2 tabular-nums ${tono(pase?.paseUsdT ?? null)}`}>
        <div className="font-semibold">{pase ? `${num(pase.paseUsdT, 2)}` : "—"}</div>
        <div className="text-[10px] font-normal opacity-60">{pase?.tasa == null ? "" : pct(pase.paseUsdT / (refPrecio ?? 1), 2)}</div>
      </td>
      <td className="py-1.5 pr-2 tabular-nums">{pase ? pase.dias : "—"}</td>
      <td className={`py-1.5 pr-2 tabular-nums ${tono(pase?.tasa ?? null)}`}>
        <div className="font-semibold">{pase?.tasa == null ? "—" : pct(pase.tasa, 1)}</div>
        <div className="text-[10px] font-normal opacity-50">
          {c.vencimiento ? `vence ${fechaCorta(c.vencimiento)}` : "sin vencimiento"}
        </div>
      </td>
      <td className={`py-1.5 pr-2 tabular-nums font-semibold ${tono(pase?.resultado100t ?? null)}`}>
        {pase ? num(pase.resultado100t, 0) : "—"}
      </td>
      <td className="py-1.5 pr-2 tabular-nums">
        {c.chicago ? (
          <>
            <div className="font-semibold">{num(c.chicago.usdT, 2)}</div>
            <div className="text-[10px] opacity-50">
              {num(c.chicago.centavos, 2)} ¢/bu · {fechaCorta(c.chicago.fecha)}
            </div>
          </>
        ) : motivoChicago ? (
          <>
            <div className="font-semibold">sin dato</div>
            <div className="max-w-[9rem] text-[10px] leading-snug opacity-60">{motivoChicago}</div>
          </>
        ) : (
          <span className="text-[11px] opacity-50">sin contrato</span>
        )}
      </td>
      <td className={`py-1.5 tabular-nums font-semibold ${tono(contra)}`}>{contra == null ? "—" : pct(contra)}</td>
    </tr>
  );
}
