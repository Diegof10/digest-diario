import { aplicarPrecioProyectado, type ContextoComercial } from "./comercializacion";
import { armarResultados, type FilaResultado, type LoteResultado } from "./operacion";
import {
  calcularEstructura,
  claveCultivo,
  desgloseFlete,
  type CultivoClave,
  type LineaEstructura,
  type TramoFlete,
} from "./estructura";

export type AjusteEscenario = {
  rindePct: number;
  precioPct: number;
  costosPct: number;
};

export type EscenarioNombrado = {
  clave: "pesimista" | "base" | "optimista" | "simulado";
  nombre: string;
  ajuste: AjusteEscenario;
};

export type EstructuraLote = {
  cultivo: CultivoClave;
  lineas: LineaEstructura[];
  km: number;
  largo: number;
  tc: number;
  tramos: TramoFlete[];
  cortoArsTn?: number | null;
};

export type LoteSimulable = LoteResultado & {
  planId: string | null;
  estructura: EstructuraLote | null;
};

export const AJUSTE_BASE: AjusteEscenario = { rindePct: 0, precioPct: 0, costosPct: 0 };
export const AJUSTE_PESIMISTA: AjusteEscenario = { rindePct: -10, precioPct: -10, costosPct: 10 };
export const AJUSTE_OPTIMISTA: AjusteEscenario = { rindePct: 10, precioPct: 10, costosPct: -10 };

export const ESCENARIOS_FIJOS: EscenarioNombrado[] = [
  { clave: "pesimista", nombre: "Pesimista", ajuste: AJUSTE_PESIMISTA },
  { clave: "base", nombre: "Base", ajuste: AJUSTE_BASE },
  { clave: "optimista", nombre: "Optimista", ajuste: AJUSTE_OPTIMISTA },
];

export type TotalesEscenario = {
  hectareas: number;
  ingreso: number;
  margenBruto: number;
  resultado: number;
  resultadoHa: number | null;
};

export type ComparacionEscenario = {
  clave: EscenarioNombrado["clave"];
  nombre: string;
  ajuste: AjusteEscenario;
  filas: FilaResultado[];
  avisos: string[];
  totales: TotalesEscenario;
  diferenciaAbsoluta: number;
  diferenciaPorcentual: number | null;
};

function factor(pct: number): number {
  return 1 + pct / 100;
}

function clonarLote(lote: LoteSimulable): LoteSimulable {
  return {
    ...lote,
    directos: lote.directos.map((partida) => ({ ...partida })),
    indirectos: lote.indirectos.map((partida) => ({ ...partida })),
    alquiler: lote.alquiler ? { ...lote.alquiler } : null,
    estructura: lote.estructura
      ? { ...lote.estructura, lineas: lote.estructura.lineas.map((linea) => ({ ...linea })), tramos: [...lote.estructura.tramos] }
      : null,
  };
}

export function aplicarEstructuraLote(lote: LoteSimulable): LoteSimulable {
  const estructura = lote.estructura;
  if (estructura?.lineas.length && (lote.rindeQqHa == null || lote.precio == null || !lote.monedaPrecio)) {
    return { ...lote, directos: [] };
  }
  if (!estructura || lote.rindeQqHa == null || lote.precio == null || !lote.monedaPrecio) return lote;
  const precioUsd = lote.monedaPrecio === "USD" ? lote.precio : lote.tasaPrecio ? lote.precio / lote.tasaPrecio.tasa : null;
  if (precioUsd == null) return estructura.lineas.length ? { ...lote, directos: [] } : lote;
  const flete = desgloseFlete({
    km: estructura.km,
    tramos: estructura.tramos,
    largoArsTn: estructura.largo,
    tc: estructura.tc,
    rindeQq: lote.rindeQqHa,
    cortoArsTn: estructura.cortoArsTn,
  });
  const calculo = calcularEstructura({
    lineas: estructura.lineas,
    rindeQq: lote.rindeQqHa,
    precioQq: precioUsd / 10,
    fleteUsdHa: flete?.usdHa ?? 0,
  });
  return {
    ...lote,
    comercializacionPorHa: calculo.comercialHa,
    // Si el lote tiene estructura por rubro, los directos salen solo de esas líneas.
    // Las filas viejas de costs direct no se suman ni quedan ocultas en el total.
    directos: [{ importe: calculo.directosHa, moneda: "USD", unidad: "per_ha", tasa: null, fecha: null }],
  };
}

export function aplicarAjuste(lote: LoteSimulable, ajuste: AjusteEscenario): LoteSimulable {
  const copia = clonarLote(lote);
  const rinde = factor(ajuste.rindePct);
  const precio = factor(ajuste.precioPct);
  const costos = factor(ajuste.costosPct);
  if (copia.rindeQqHa != null) copia.rindeQqHa = copia.rindeQqHa * rinde;
  if (copia.precio != null) copia.precio = copia.precio * precio;
  const baseAjuste = { ...copia, directos: lote.directos.map((partida) => ({ ...partida })) };
  const conEstructura = copia.estructura
    ? aplicarEstructuraLote({ ...baseAjuste, comercializacionPorHa: undefined })
    : { ...baseAjuste, comercializacionPorHa: lote.comercializacionPorHa };
  return {
    ...conEstructura,
    comercializacionPorHa: (conEstructura.comercializacionPorHa ?? 0) * costos,
    directos: conEstructura.directos.map((partida) => ({ ...partida, importe: partida.importe * costos })),
    indirectos: conEstructura.indirectos.map((partida) => ({ ...partida, importe: partida.importe * costos })),
    alquiler: conEstructura.alquiler
      ? {
          ...conEstructura.alquiler,
          importe: conEstructura.alquiler.importe == null ? null : conEstructura.alquiler.importe * costos,
          qqHa: conEstructura.alquiler.qqHa,
          precio:
            conEstructura.alquiler.unidad === "per_qq_ha" && conEstructura.alquiler.precio != null
              ? conEstructura.alquiler.precio * precio
              : conEstructura.alquiler.precio,
        }
      : null,
  };
}

export function totalesDeFilas(filas: FilaResultado[]): TotalesEscenario {
  const hectareas = filas.reduce((suma, fila) => suma + fila.hectareas, 0);
  const ingreso = filas.reduce((suma, fila) => suma + fila.ingreso, 0);
  const margenBruto = filas.reduce((suma, fila) => suma + fila.margenBruto, 0);
  const resultado = filas.reduce((suma, fila) => suma + fila.resultado, 0);
  return {
    hectareas,
    ingreso,
    margenBruto,
    resultado,
    resultadoHa: hectareas > 0 ? resultado / hectareas : null,
  };
}

export function compararConBase(base: TotalesEscenario, simulado: TotalesEscenario) {
  const diferenciaAbsoluta = simulado.resultado - base.resultado;
  const diferenciaPorcentual = base.resultado === 0 ? null : (diferenciaAbsoluta / Math.abs(base.resultado)) * 100;
  return { diferenciaAbsoluta, diferenciaPorcentual };
}

function escalarCostos(lote: LoteSimulable, costosPct: number): LoteSimulable {
  const costos = factor(costosPct);
  return {
    ...lote,
    comercializacionPorHa: (lote.comercializacionPorHa ?? 0) * costos,
    directos: lote.directos.map((partida) => ({ ...partida, importe: partida.importe * costos })),
    indirectos: lote.indirectos.map((partida) => ({ ...partida, importe: partida.importe * costos })),
    alquiler: lote.alquiler
      ? {
          ...lote.alquiler,
          importe: lote.alquiler.importe == null ? null : lote.alquiler.importe * costos,
        }
      : null,
  };
}

function simularLoteComercial(
  lote: LoteSimulable,
  ajuste: AjusteEscenario,
  precioUsd: number | null,
): LoteSimulable {
  const copia = clonarLote(lote);
  const rinde = factor(ajuste.rindePct);
  const precio = factor(ajuste.precioPct);
  if (copia.rindeQqHa != null) copia.rindeQqHa = copia.rindeQqHa * rinde;
  if (copia.precio != null) copia.precio = copia.precio * precio;
  const conAlquiler: LoteSimulable = {
    ...copia,
    directos: lote.directos.map((partida) => ({ ...partida })),
    alquiler: copia.alquiler
      ? {
          ...copia.alquiler,
          qqHa: copia.alquiler.qqHa,
          precio:
            copia.alquiler.unidad === "per_qq_ha" && copia.alquiler.precio != null
              ? copia.alquiler.precio * precio
              : copia.alquiler.precio,
        }
      : null,
  };
  const conPrecio =
    precioUsd == null
      ? conAlquiler
      : { ...conAlquiler, precio: precioUsd, monedaPrecio: "USD" as const, tasaPrecio: null };
  const baseAjuste = { ...conPrecio, directos: lote.directos.map((partida) => ({ ...partida })) };
  const conEstructura = conPrecio.estructura
    ? aplicarEstructuraLote({ ...baseAjuste, comercializacionPorHa: undefined })
    : { ...baseAjuste, comercializacionPorHa: lote.comercializacionPorHa };
  return escalarCostos(conEstructura, ajuste.costosPct);
}

export type ModoSimulacion = "estimado" | "posicion";

export function simularCampana(
  lotes: LoteSimulable[],
  ajuste: AjusteEscenario,
  comercial?: ContextoComercial | null,
  modo: ModoSimulacion = "estimado",
) {
  const originales = lotes.map((lote) => ({
    rinde: lote.rindeQqHa,
    precio: lote.precio,
    directos: lote.directos.map((partida) => partida.importe),
  }));
  const usaVentas = modo === "posicion" && Boolean(comercial && comercial.ventas.length > 0);
  const baseCampana = comercial?.lotesCampana ?? lotes;
  const ajustadosMercado = usaVentas ? baseCampana.map((lote) => aplicarAjuste(lote as LoteSimulable, ajuste)) : [];
  const conPrecio = usaVentas
    ? aplicarPrecioProyectado(
        lotes.map((lote) => {
          const copia = clonarLote(lote);
          if (copia.rindeQqHa != null) copia.rindeQqHa = copia.rindeQqHa * factor(ajuste.rindePct);
          if (copia.precio != null) copia.precio = copia.precio * factor(ajuste.precioPct);
          return copia;
        }),
        { ventas: comercial!.ventas, tasa: comercial!.tasa, lotesCampana: ajustadosMercado },
      )
    : null;
  const cultivosConVentas = new Set((comercial?.ventas ?? []).map((venta) => venta.cropId));
  const simulados = usaVentas
    ? lotes.map((lote, indice) => {
        const clave = lote.cropId ?? lote.cultivo;
        const precioCerrado = clave && cultivosConVentas.has(clave) ? (conPrecio?.[indice]?.precio ?? null) : null;
        return simularLoteComercial(lote, ajuste, precioCerrado);
      })
    : lotes.map((lote) => aplicarAjuste(lote, ajuste));
  const calculo = armarResultados(simulados);
  lotes.forEach((lote, indice) => {
    if (lote.rindeQqHa !== originales[indice].rinde || lote.precio !== originales[indice].precio) {
      throw new Error("La simulación modificó el plan original.");
    }
    lote.directos.forEach((partida, partidaIndice) => {
      if (partida.importe !== originales[indice].directos[partidaIndice]) {
        throw new Error("La simulación modificó un costo original.");
      }
    });
  });
  return { ...calculo, totales: totalesDeFilas(calculo.filas) };
}

export function compararEscenarios(
  lotes: LoteSimulable[],
  simulado: AjusteEscenario,
  comercial?: ContextoComercial | null,
  modo: ModoSimulacion = "estimado",
): ComparacionEscenario[] {
  const escenarios: EscenarioNombrado[] = [
    ...ESCENARIOS_FIJOS,
    { clave: "simulado", nombre: "Simulado", ajuste: simulado },
  ];
  const base = simularCampana(lotes, AJUSTE_BASE, comercial, modo);
  return escenarios.map((escenario) => {
    const calculo = escenario.clave === "base" ? base : simularCampana(lotes, escenario.ajuste, comercial, modo);
    const comparacion = compararConBase(base.totales, calculo.totales);
    return {
      clave: escenario.clave,
      nombre: escenario.nombre,
      ajuste: escenario.ajuste,
      filas: calculo.filas,
      avisos: calculo.avisos,
      totales: calculo.totales,
      ...comparacion,
    };
  });
}

export function validarAjuste(input: { rindePct: string; precioPct: string; costosPct: string }):
  | { ok: true; valor: AjusteEscenario }
  | { ok: false; mensaje: string } {
  const leer = (raw: string) => {
    const valor = Number(raw.trim().replace(",", "."));
    return Number.isFinite(valor) ? valor : null;
  };
  const rindePct = leer(input.rindePct);
  const precioPct = leer(input.precioPct);
  const costosPct = leer(input.costosPct);
  if (rindePct == null || precioPct == null || costosPct == null) {
    return { ok: false, mensaje: "Los cambios de rinde, precio y costos tienen que ser números." };
  }
  if (rindePct <= -100 || precioPct <= -100) {
    return { ok: false, mensaje: "El rinde y el precio simulados tienen que quedar mayores que cero." };
  }
  if (costosPct <= -100) {
    return { ok: false, mensaje: "Los costos simulados no pueden quedar negativos." };
  }
  return { ok: true, valor: { rindePct, precioPct, costosPct } };
}

export function validarEscenarioGuardado(input: {
  nombre: string;
  planId: string;
  rinde: string;
  precio: string;
  moneda: string;
}): { ok: true; valor: { nombre: string; planId: string; rinde: number; precio: number; moneda: "ARS" | "USD" } } | { ok: false; mensaje: string } {
  const nombre = input.nombre.trim();
  if (!nombre) return { ok: false, mensaje: "El nombre del escenario es obligatorio." };
  if (!input.planId) return { ok: false, mensaje: "Elegí el cultivo del escenario." };
  const rinde = Number(input.rinde.trim().replace(",", "."));
  const precio = Number(input.precio.trim().replace(",", "."));
  if (!Number.isFinite(rinde) || rinde <= 0) return { ok: false, mensaje: "El rinde del escenario tiene que ser mayor que cero." };
  if (!Number.isFinite(precio) || precio <= 0) return { ok: false, mensaje: "El precio del escenario tiene que ser mayor que cero." };
  if (input.moneda !== "ARS" && input.moneda !== "USD") return { ok: false, mensaje: "La moneda tiene que ser ARS o USD." };
  return { ok: true, valor: { nombre, planId: input.planId, rinde, precio, moneda: input.moneda } };
}

export function cultivoDeLote(nombre: string | null): CultivoClave | null {
  return nombre ? claveCultivo(nombre) : null;
}

export const PASOS_SENSIBILIDAD = [-20, -15, -10, -5, 0, 5, 10, 15, 20] as const;

export type MetricaSensibilidad = "resultado_ha" | "margen_ha" | "margen_pct";

export type AlcanceSimulacion =
  | { tipo: "campana" }
  | { tipo: "cultivo"; cultivo: string }
  | { tipo: "lote"; loteId: string };

export type CeldaSensibilidad = {
  rindePct: number;
  precioPct: number;
  valor: number | null;
  resultado: number;
  resultadoHa: number | null;
  margenBruto: number;
  margenHa: number | null;
  ingreso: number;
  hectareas: number;
  margenPct: number | null;
};

export type MatrizSensibilidad = {
  pasos: readonly number[];
  celdas: CeldaSensibilidad[][];
  base: CeldaSensibilidad;
  minimo: CeldaSensibilidad;
  maximo: CeldaSensibilidad;
  lectura: {
    deltaPrecioHa: number | null;
    deltaRindeHa: number | null;
    masMueve: "precio" | "rinde" | "igual" | null;
  };
};

export function margenOperativoPct(resultado: number, ingreso: number): number | null {
  return ingreso > 0 ? (resultado / ingreso) * 100 : null;
}

export function etiquetaAlcance(alcance: AlcanceSimulacion, lotes: LoteSimulable[]): string {
  if (alcance.tipo === "campana") return "Campaña completa";
  if (alcance.tipo === "cultivo") return `Cultivo: ${alcance.cultivo}`;
  const lote = lotes.find((item) => item.id === alcance.loteId);
  if (!lote) return "Lote";
  const campo = lote.campo.trim();
  return campo ? `Lote: ${lote.nombre} · ${campo}` : `Lote: ${lote.nombre}`;
}

export function filtrarLotes(lotes: LoteSimulable[], alcance: AlcanceSimulacion): LoteSimulable[] {
  if (alcance.tipo === "lote") return lotes.filter((lote) => lote.id === alcance.loteId);
  if (alcance.tipo === "cultivo") {
    return lotes.filter((lote) => (lote.cultivo ?? "") === alcance.cultivo || cultivoDeLote(lote.cultivo) === cultivoDeLote(alcance.cultivo));
  }
  return lotes;
}

function valorMetrica(celda: Omit<CeldaSensibilidad, "valor" | "rindePct" | "precioPct">, metrica: MetricaSensibilidad): number | null {
  if (metrica === "margen_pct") return celda.margenPct;
  if (metrica === "margen_ha") return celda.margenHa;
  return celda.resultadoHa;
}

function celdaDe(
  lotes: LoteSimulable[],
  rindePct: number,
  precioPct: number,
  costosPct: number,
  metrica: MetricaSensibilidad,
  comercial?: ContextoComercial | null,
  modo: ModoSimulacion = "estimado",
): CeldaSensibilidad {
  const calculo = simularCampana(lotes, { rindePct, precioPct, costosPct }, comercial, modo);
  const hectareas = calculo.totales.hectareas;
  const base = {
    resultado: calculo.totales.resultado,
    resultadoHa: calculo.totales.resultadoHa,
    margenBruto: calculo.totales.margenBruto,
    margenHa: hectareas > 0 ? calculo.totales.margenBruto / hectareas : null,
    ingreso: calculo.totales.ingreso,
    hectareas,
    margenPct: margenOperativoPct(calculo.totales.resultado, calculo.totales.ingreso),
  };
  return { rindePct, precioPct, valor: valorMetrica(base, metrica), ...base };
}

export function matrizSensibilidad(
  lotes: LoteSimulable[],
  opts: { costosPct?: number; metrica?: MetricaSensibilidad; alcance?: AlcanceSimulacion; comercial?: ContextoComercial | null; modo?: ModoSimulacion } = {},
): MatrizSensibilidad {
  const costosPct = opts.costosPct ?? 0;
  const metrica = opts.metrica ?? "resultado_ha";
  const alcance = opts.alcance ?? { tipo: "campana" };
  const filtrados = filtrarLotes(lotes, alcance);
  const comercial = opts.comercial ? { ...opts.comercial, lotesCampana: opts.comercial.lotesCampana ?? lotes } : null;
  const celdas = PASOS_SENSIBILIDAD.map((rindePct) =>
    PASOS_SENSIBILIDAD.map((precioPct) => celdaDe(filtrados, rindePct, precioPct, costosPct, metrica, comercial, opts.modo ?? "estimado")),
  );
  const planas = celdas.flat().filter((celda) => celda.valor != null);
  const base = celdas[4][4];
  const minimo = planas.reduce((peor, celda) => ((celda.valor ?? 0) < (peor.valor ?? 0) ? celda : peor), planas[0] ?? base);
  const maximo = planas.reduce((mejor, celda) => ((celda.valor ?? 0) > (mejor.valor ?? 0) ? celda : mejor), planas[0] ?? base);
  const precioMas = celdas[4][6];
  const rindeMas = celdas[6][4];
  const deltaPrecioHa =
    base.valor == null || precioMas.valor == null ? null : precioMas.valor - base.valor;
  const deltaRindeHa = base.valor == null || rindeMas.valor == null ? null : rindeMas.valor - base.valor;
  let masMueve: MatrizSensibilidad["lectura"]["masMueve"] = null;
  if (deltaPrecioHa != null && deltaRindeHa != null) {
    if (Math.abs(deltaPrecioHa) > Math.abs(deltaRindeHa)) masMueve = "precio";
    else if (Math.abs(deltaRindeHa) > Math.abs(deltaPrecioHa)) masMueve = "rinde";
    else masMueve = "igual";
  }
  return {
    pasos: PASOS_SENSIBILIDAD,
    celdas,
    base,
    minimo,
    maximo,
    lectura: { deltaPrecioHa, deltaRindeHa, masMueve },
  };
}

export function etiquetaPaso(pct: number): string {
  if (pct === 0) return "Base";
  return `${pct > 0 ? "+" : ""}${pct}%`;
}
