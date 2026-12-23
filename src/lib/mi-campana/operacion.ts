import { asignarCosto } from "@/lib/economics/costs";
import { convertARSToUSD, valorizarAlquilerQq } from "@/lib/economics/conversions";
import {
  calcularEstructura,
  claveCultivo,
  desgloseFlete,
  type CultivoClave,
  type LineaEstructura,
  type TramoFlete,
} from "@/lib/mi-campana/estructura";
import { calculateBreakEvenYield } from "@/lib/economics/break-even";
import { equilibrioDelPlan, resultadoDePlan } from "@/lib/economics/scenarios";
import {
  type MetodoAsignacion,
  type Moneda,
  type TasaCambio,
  FUENTE_A3500,
  ErrorEconomico,
} from "@/lib/economics/types";

export type Aviso = { nivel: "aviso"; texto: string };

function numero(raw: string): number | null {
  const limpio = raw.trim().replace(",", ".");
  if (!limpio) return null;
  const valor = Number(limpio);
  return Number.isFinite(valor) ? valor : null;
}

function fechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const utc = new Date(Date.UTC(anio, mes - 1, dia));
  return utc.getUTCFullYear() === anio && utc.getUTCMonth() === mes - 1 && utc.getUTCDate() === dia;
}

export function validarCultivo(input: {
  loteId: string;
  cultivoId: string;
  rinde: string;
  precio: string;
  moneda: string;
}): { ok: true; valor: { loteId: string; cultivoId: string; rinde: number; precio: number; moneda: Moneda } } | { ok: false; mensaje: string } {
  if (!input.loteId) return { ok: false, mensaje: "Elegí un lote." };
  if (!input.cultivoId) return { ok: false, mensaje: "Elegí un cultivo. Cada lote lleva uno solo." };
  const rinde = numero(input.rinde);
  const precio = numero(input.precio);
  if (rinde == null || rinde <= 0) return { ok: false, mensaje: "El rinde esperado tiene que ser mayor que cero." };
  if (precio == null || precio <= 0) return { ok: false, mensaje: "El precio por tonelada tiene que ser mayor que cero." };
  if (input.moneda !== "ARS" && input.moneda !== "USD") return { ok: false, mensaje: "La moneda tiene que ser ARS o USD." };
  return { ok: true, valor: { loteId: input.loteId, cultivoId: input.cultivoId, rinde, precio, moneda: input.moneda } };
}

export function hectareasCultivos(
  lotes: { id: string; hectareas: number | null; cultivo: string | null }[],
): { total: number; asignadas: number; porCultivo: { cultivo: string; hectareas: number }[] } {
  const total = lotes.reduce((suma, lote) => suma + (lote.hectareas ?? 0), 0);
  const grupos = new Map<string, number>();
  for (const lote of lotes) {
    if (!lote.cultivo || lote.hectareas == null) continue;
    grupos.set(lote.cultivo, (grupos.get(lote.cultivo) ?? 0) + lote.hectareas);
  }
  const porCultivo = [...grupos.entries()].map(([cultivo, hectareas]) => ({ cultivo, hectareas }));
  const asignadas = porCultivo.reduce((suma, fila) => suma + fila.hectareas, 0);
  return { total, asignadas, porCultivo };
}

export type ClaseCostoForm = "direct" | "indirect";
export type MetodoForm = "direct" | "per_hectare" | "per_production" | "manual_percent";

const METODO: Record<MetodoForm, MetodoAsignacion> = {
  direct: "directa",
  per_hectare: "por_hectareas",
  per_production: "por_produccion",
  manual_percent: "porcentaje_manual",
};

export type DestinoCosto = { id: string; hectareas: number; produccionQq?: number; porcentaje?: number };

export function validarCosto(input: {
  clase: string;
  descripcion: string;
  importe: string;
  moneda: string;
  unidad: string;
  metodo: string;
  hectareasImputadas: string;
  destinos: DestinoCosto[];
  fechaTasa: string;
  tasa: string;
}): { ok: true; valor: CostoValido } | { ok: false; mensaje: string } {
  if (input.clase !== "direct" && input.clase !== "indirect") {
    return { ok: false, mensaje: "El costo tiene que ser directo o indirecto. El alquiler en qq no se carga como un importe genérico." };
  }
  const descripcion = input.descripcion.trim();
  if (!descripcion) return { ok: false, mensaje: "La descripción es obligatoria." };
  const importe = numero(input.importe);
  if (importe == null || importe <= 0) return { ok: false, mensaje: "El importe tiene que ser mayor que cero." };
  if (input.moneda !== "ARS" && input.moneda !== "USD") return { ok: false, mensaje: "La moneda tiene que ser ARS o USD." };
  if (input.unidad !== "per_ha" && input.unidad !== "total") return { ok: false, mensaje: "Elegí si el importe es por hectárea o total." };
  if (input.destinos.length === 0) return { ok: false, mensaje: "Elegí al menos un lote." };
  if (input.destinos.some((destino) => !(destino.hectareas > 0))) {
    return { ok: false, mensaje: "Cada lote elegido tiene que tener hectáreas." };
  }
  const metodo: MetodoForm = input.clase === "direct" ? "direct" : (input.metodo as MetodoForm) || "per_hectare";
  if (!METODO[metodo]) return { ok: false, mensaje: "Elegí el método de asignación." };
  if (metodo === "direct" && input.destinos.length !== 1) {
    return { ok: false, mensaje: "Un costo directo va a un solo lote." };
  }
  let tasa: TasaCambio | null = null;
  if (input.moneda === "ARS") {
    const valor = numero(input.tasa);
    if (!fechaValida(input.fechaTasa) || valor == null || valor <= 0) {
      return { ok: false, mensaje: "Para pesos hace falta la cotización BCRA A3500 de una fecha: pesos por dólar." };
    }
    tasa = { tasa: valor, fecha: input.fechaTasa, unidad: "ARS/USD", fuente: FUENTE_A3500 };
  }
  let hectareasImputadas: number | null = null;
  let baseProduccion: number | undefined;
  if (input.clase === "indirect" && metodo !== "direct") {
    const base = numero(input.hectareasImputadas);
    if (base == null || base <= 0) {
      return { ok: false, mensaje: metodo === "per_production" ? "Indicá la producción imputada en quintales." : "Indicá la superficie sobre la que se reparte. No se usa sola la de toda la campaña." };
    }
    if (metodo === "per_production") baseProduccion = base;
    else hectareasImputadas = base;
  }
  if (input.clase === "indirect") {
    hectareasImputadas = hectareasImputadas ?? input.destinos.reduce((suma, destino) => suma + destino.hectareas, 0);
  }
  try {
    const original = input.clase === "direct" && input.unidad === "per_ha" ? importe * input.destinos[0].hectareas : importe;
    const asignacion = asignarCosto({
      importeOriginal: original,
      moneda: input.moneda,
      metodo: METODO[metodo],
      baseHectareas: metodo === "per_hectare" ? hectareasImputadas ?? undefined : undefined,
      baseProduccionQq: baseProduccion,
      destinos: input.destinos.map((destino) => ({
        id: destino.id,
        hectareas: destino.hectareas,
        produccionQq: destino.produccionQq,
        porcentaje: destino.porcentaje,
        importe: metodo === "direct" ? original : undefined,
      })),
    });
    return {
      ok: true,
      valor: {
        clase: input.clase,
        descripcion,
        importe,
        moneda: input.moneda,
        unidad: input.unidad,
        metodo,
        hectareasImputadas,
        tasa,
        asignacion,
      },
    };
  } catch (error) {
    const mensaje = error instanceof ErrorEconomico ? error.message : "No se pudo repartir el costo.";
    return { ok: false, mensaje };
  }
}

export type CostoValido = {
  clase: ClaseCostoForm;
  descripcion: string;
  importe: number;
  moneda: Moneda;
  unidad: "per_ha" | "total";
  metodo: MetodoForm;
  hectareasImputadas: number | null;
  tasa: TasaCambio | null;
  asignacion: ReturnType<typeof asignarCosto>;
};

export type LoteResultado = {
  id: string;
  nombre: string;
  campo: string;
  hectareas: number | null;
  cropId?: string | null;
  cultivo: string | null;
  tenencia: "own" | "rented";
  rindeQqHa: number | null;
  precio: number | null;
  monedaPrecio: Moneda | null;
  tasaPrecio: TasaCambio | null;
  directos: { importe: number; moneda: Moneda; unidad: "per_ha" | "total"; tasa: number | null; fecha: string | null }[];
  indirectos: { importe: number; moneda: Moneda; tasa: number | null; fecha: string | null }[];
  comercializacionPorHa?: number;
  alquiler: {
    unidad: "per_ha" | "per_qq_ha" | "total" | null;
    importe: number | null;
    moneda: Moneda | null;
    qqHa: number | null;
    precio: number | null;
    monedaPrecio: Moneda | null;
    fecha: string | null;
    grano: string | null;
    tasa: TasaCambio | null;
  } | null;
};

export type FilaResultado = {
  id: string;
  nombre: string;
  campo: string;
  cultivo: string;
  hectareas: number;
  ingreso: number;
  directos: number;
  comercializacion: number;
  ingresoNeto: number;
  alquiler: number;
  indirectos: number;
  margenBruto: number;
  margenNetoAlquiler: number;
  resultado: number;
  rindeDirecto: number;
  rindeTotal: number;
};

export function armarResultados(lotes: LoteResultado[]): { filas: FilaResultado[]; avisos: string[]; porCultivo: { cultivo: string; hectareas: number; resultado: number }[] } {
  const avisos: string[] = [];
  const filas: FilaResultado[] = [];
  for (const lote of lotes) {
    if (lote.hectareas == null || lote.hectareas <= 0) {
      avisos.push(`${lote.nombre}: falta la superficie.`);
      continue;
    }
    if (!lote.cultivo || lote.rindeQqHa == null || lote.precio == null || !lote.monedaPrecio) {
      avisos.push(`${lote.nombre}: falta el cultivo, el rinde o el precio.`);
      continue;
    }
    const precioUsd = aUsd(lote.precio, lote.monedaPrecio, lote.tasaPrecio);
    if (precioUsd == null) {
      avisos.push(`${lote.nombre}: el precio en pesos no tiene cotización A3500.`);
      continue;
    }
    const directos = sumarUsd(
      lote.directos.map((partida) => ({
        ...partida,
        importe: partida.unidad === "per_ha" ? partida.importe * (lote.hectareas ?? 0) : partida.importe,
        porHa: false,
      })),
    );
    const indirectos = sumarUsd(lote.indirectos.map((partida) => ({ ...partida, porHa: false })));
    if (directos.falta || indirectos.falta) {
      avisos.push(`${lote.nombre}: hay un costo en pesos sin cotización A3500.`);
      continue;
    }
    const alquilerHa = alquilerPorHa(lote);
    if (alquilerHa.aviso) avisos.push(`${lote.nombre}: ${alquilerHa.aviso}`);
    if (alquilerHa.usdHa == null) continue;
    try {
      const comercializacion = (lote.comercializacionPorHa ?? 0) * lote.hectareas;
      const plan = {
        hectareas: lote.hectareas,
        rindeQqHa: lote.rindeQqHa,
        precioUsdT: precioUsd,
        directosPorHa: directos.usd / lote.hectareas,
        alquilerPorHa: alquilerHa.usdHa,
        indirectosPorHa: indirectos.usd / lote.hectareas,
        comercializacionPorHa: lote.comercializacionPorHa ?? 0,
      };
      const resultado = resultadoDePlan(plan);
      const directo = equilibrioDelPlan(
        { ...plan, directosPorHa: plan.directosPorHa + (plan.comercializacionPorHa ?? 0) },
        "directos",
      );
      const costoTotalPorHa =
        plan.directosPorHa + (lote.comercializacionPorHa ?? 0) + plan.alquilerPorHa + plan.indirectosPorHa;
      const rindeTotal = calculateBreakEvenYield(plan.directosPorHa, costoTotalPorHa, precioUsd, "totales");
      filas.push({
        id: lote.id,
        nombre: lote.nombre,
        campo: lote.campo,
        cultivo: lote.cultivo,
        hectareas: lote.hectareas,
        ingreso: resultado.ingresoTotal,
        directos: directos.usd,
        comercializacion,
        ingresoNeto: resultado.ingresoTotal - comercializacion,
        alquiler: resultado.alquiler,
        indirectos: resultado.indirectos,
        margenBruto: resultado.margenBruto,
        margenNetoAlquiler: resultado.margenBruto - resultado.alquiler,
        resultado: resultado.resultadoOperativo,
        rindeDirecto: directo.rindeQqHa,
        rindeTotal,
      });
    } catch (error) {
      avisos.push(`${lote.nombre}: ${error instanceof Error ? error.message : "no se pudo calcular."}`);
    }
  }
  const grupos = new Map<string, { hectareas: number; resultado: number }>();
  for (const fila of filas) {
    const actual = grupos.get(fila.cultivo) ?? { hectareas: 0, resultado: 0 };
    actual.hectareas += fila.hectareas;
    actual.resultado += fila.resultado;
    grupos.set(fila.cultivo, actual);
  }
  return {
    filas,
    avisos,
    porCultivo: [...grupos.entries()].map(([cultivo, valor]) => ({ cultivo, ...valor })),
  };
}

function aUsd(importe: number, moneda: Moneda, tasa: TasaCambio | null): number | null {
  if (moneda === "USD") return importe;
  if (!tasa || !(tasa.tasa > 0)) return null;
  try {
    return convertARSToUSD(importe, tasa);
  } catch {
    return null;
  }
}

function sumarUsd(partidas: { importe: number; moneda: Moneda; tasa: number | null; fecha: string | null; porHa: boolean }[]): { usd: number; falta: boolean } {
  let usd = 0;
  for (const partida of partidas) {
    const tasa = partida.tasa && partida.fecha ? { tasa: partida.tasa, fecha: partida.fecha, unidad: "ARS/USD" as const, fuente: FUENTE_A3500 } : null;
    const base = partida.moneda === "USD" ? partida.importe : aUsd(partida.importe, "ARS", tasa);
    if (base == null) return { usd: 0, falta: true };
    usd += base;
  }
  return { usd, falta: false };
}

function alquilerPorHa(lote: LoteResultado): { usdHa: number | null; aviso?: string } {
  if (lote.tenencia === "own" || !lote.alquiler || !lote.alquiler.unidad) return { usdHa: 0 };
  const alquiler = lote.alquiler;
  if (alquiler.unidad === "per_qq_ha") {
    if (!alquiler.grano || alquiler.qqHa == null || alquiler.precio == null || !alquiler.monedaPrecio || !alquiler.fecha) {
      return { usdHa: null, aviso: "el alquiler en qq/ha está incompleto. No se convierte con una cotización genérica." };
    }
    try {
      const usdHa = valorizarAlquilerQq({
        grano: alquiler.grano,
        cantidadQqHa: alquiler.qqHa,
        precioUsado: alquiler.precio,
        moneda: alquiler.monedaPrecio,
        fecha: alquiler.fecha,
        tasa: alquiler.monedaPrecio === "ARS" ? alquiler.tasa ?? undefined : undefined,
      });
      return { usdHa };
    } catch {
      return { usdHa: null, aviso: "el alquiler en qq/ha necesita el precio usado y, si está en pesos, la cotización A3500 de esa fecha." };
    }
  }
  if (alquiler.importe == null || !alquiler.moneda) {
    return { usdHa: null, aviso: "falta el importe del alquiler." };
  }
  const usd = aUsd(alquiler.importe, alquiler.moneda, alquiler.tasa);
  if (usd == null) return { usdHa: null, aviso: "el alquiler en pesos no tiene cotización A3500." };
  if (alquiler.unidad === "total") return { usdHa: usd / (lote.hectareas || 1) };
  return { usdHa: usd };
}

export type TarjetasCostos = {
  directosUsd: number;
  alquilerUsd: number;
  indirectosUsd: number;
  hectareas: number;
};

export function totalesTarjetasCostos(input: {
  lotes: {
    id?: string;
    hectareas: number | null;
    tenencia: "own" | "rented";
    cultivo: string | null;
    rindeQqHa: number | null;
    precio: number | null;
    monedaPrecio: Moneda | null;
    alquiler: LoteResultado["alquiler"];
  }[];
  costos: {
    clase: "direct" | "indirect";
    importe: number;
    moneda: Moneda;
    unidad: "per_ha" | "total";
    tasa: number | null;
    fechaTasa: string | null;
    hectareas: number | null;
  }[];
  estructuras: {
    loteId?: string | null;
    cultivo: CultivoClave;
    lineas: LineaEstructura[];
    km: number;
    largo: number;
    tc: number;
    tramos: TramoFlete[];
    cortoArsTn?: number | null;
  }[];
  tasaA3500: TasaCambio | null;
}): TarjetasCostos {
  let directosUsd = 0;
  let alquilerUsd = 0;
  let indirectosUsd = 0;
  let hectareas = 0;
  const usaEstructura = input.estructuras.some((item) => item.lineas.length > 0);
  for (const costo of input.costos) {
    if (costo.clase === "direct" && usaEstructura) continue;
    const tasa = costo.tasa && costo.fechaTasa ? { tasa: costo.tasa, fecha: costo.fechaTasa, unidad: "ARS/USD" as const, fuente: FUENTE_A3500 } : input.tasaA3500;
    const base = aUsd(costo.importe, costo.moneda, costo.moneda === "ARS" ? tasa : null);
    if (base == null) continue;
    const total = costo.unidad === "per_ha" ? base * Math.max(0, costo.hectareas ?? 0) : base;
    if (costo.clase === "direct") directosUsd += total;
    else indirectosUsd += total;
  }
  for (const lote of input.lotes) {
    const ha = lote.hectareas != null && lote.hectareas > 0 ? lote.hectareas : 0;
    hectareas += ha;
    if (ha > 0 && lote.tenencia === "rented" && lote.alquiler) {
      const porHa = alquilerPorHa({ ...lote, id: "", nombre: "", campo: "", directos: [], indirectos: [], hectareas: ha, tasaPrecio: null });
      if (porHa.usdHa != null) alquilerUsd += porHa.usdHa * ha;
    }
    const clave = lote.cultivo ? claveCultivo(lote.cultivo) : null;
    const estructura =
      (lote.id ? input.estructuras.find((item) => item.loteId === lote.id) : undefined) ??
      (clave ? input.estructuras.find((item) => (item.loteId == null || item.loteId === "") && item.cultivo === clave) : undefined);
    if (!estructura || ha <= 0) continue;
    const precioUsdT = precioToneladaUsd(lote.precio, lote.monedaPrecio, input.tasaA3500);
    const rinde = lote.rindeQqHa ?? 0;
    const flete = rinde > 0 ? desgloseFlete({ km: estructura.km, tramos: estructura.tramos, largoArsTn: estructura.largo, tc: estructura.tc, rindeQq: rinde, cortoArsTn: estructura.cortoArsTn }) : null;
    const calculo = calcularEstructura({
      lineas: estructura.lineas,
      rindeQq: rinde,
      precioQq: precioUsdT == null ? 0 : precioUsdT / 10,
      fleteUsdHa: flete?.usdHa ?? 0,
    });
    directosUsd += calculo.directosHa * ha;
  }
  return { directosUsd, alquilerUsd, indirectosUsd, hectareas };
}

function precioToneladaUsd(precio: number | null, moneda: Moneda | null, tasa: TasaCambio | null): number | null {
  if (precio == null || !moneda) return null;
  return aUsd(precio, moneda, tasa);
}

export function textoTarjetaUsd(total: number, hectareas: number): { valor: string; detalle: string } {
  const numero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 });
  return {
    valor: `USD ${numero.format(total)}`,
    detalle: hectareas > 0 ? `${numero.format(total / hectareas)} USD/ha` : "s/d",
  };
}
