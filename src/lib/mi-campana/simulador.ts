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

export function simularCampana(lotes: LoteSimulable[], ajuste: AjusteEscenario) {
  const originales = lotes.map((lote) => ({
    rinde: lote.rindeQqHa,
    precio: lote.precio,
    directos: lote.directos.map((partida) => partida.importe),
  }));
  const calculo = armarResultados(lotes.map((lote) => aplicarAjuste(lote, ajuste)));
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

export function compararEscenarios(lotes: LoteSimulable[], simulado: AjusteEscenario): ComparacionEscenario[] {
  const escenarios: EscenarioNombrado[] = [
    ...ESCENARIOS_FIJOS,
    { clave: "simulado", nombre: "Simulado", ajuste: simulado },
  ];
  const base = simularCampana(lotes, AJUSTE_BASE);
  return escenarios.map((escenario) => {
    const calculo = escenario.clave === "base" ? base : simularCampana(lotes, escenario.ajuste);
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
