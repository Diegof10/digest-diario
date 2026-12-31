import { convertARSToUSD } from "@/lib/economics/conversions";
import type { Moneda, TasaCambio } from "@/lib/economics/types";
import {
  posicionesCampana,
  precioVentaUsdTn,
  type PosicionCultivo,
  type VentaGrano,
} from "@/lib/mi-campana/comercializacion";
import type { CargaCampana } from "@/lib/mi-campana/armar-carga";

import { tableroCampana } from "@/lib/mi-campana/resumen";

export const RUBROS_CAJA = ["directos", "comercializacion", "alquileres", "indirectos"] as const;
export type RubroCaja = (typeof RUBROS_CAJA)[number];

export const ETIQUETA_RUBRO: Record<RubroCaja, string> = {
  directos: "Directos",
  comercializacion: "Comercialización",
  alquileres: "Alquileres",
  indirectos: "Indirectos",
};

export const TIPOS_FINANCIAMIENTO = ["prestamo_bancario", "tarjeta_agro", "canje", "otro"] as const;
export type TipoFinanciamiento = (typeof TIPOS_FINANCIAMIENTO)[number];

export const ETIQUETA_TIPO_FINANCIAMIENTO: Record<TipoFinanciamiento, string> = {
  prestamo_bancario: "Préstamo bancario",
  tarjeta_agro: "Tarjeta agro",
  canje: "Canje",
  otro: "Otro",
};

export const SISTEMAS_PAGO = ["bullet", "frances"] as const;
export type SistemaPago = (typeof SISTEMAS_PAGO)[number];

export const ETIQUETA_SISTEMA: Record<SistemaPago, string> = {
  bullet: "Bullet al vencimiento",
  frances: "Francés",
};

export const NOTA_CALENDARIO =
  "Defaults por cultivo y rubro, ciclo típico argentino. Directos: semilla, fertilizante y labores al inicio; cosecha al final. Comercialización: flete y gastos cerca de la cosecha. Alquiler: 50 % al inicio del ciclo y 50 % en cosecha (qq/ha suele liquidarse contra precio de cosecha; el contrato manda). Indirectos: parejo en cada mes de la campaña. Si hay varios cultivos, se pondera por el costo de ese rubro. Los % de cada rubro tienen que sumar 100.";

export const NOTA_CAJA =
  "El flujo usa el Estimado de costos. Las ventas no modifican el Estimado: entran en la fecha de cobro, o en la fecha de la venta si no hay cobro. El stock no vendido entra al precio de proyección en el mes de cobro estimado.";

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export type CultivoCaja = "soja" | "maiz" | "trigo" | "otro";

export type CalendarioRubro = Record<string, number>;

export type Financiamiento = {
  id: string;
  tipo: TipoFinanciamiento;
  nombre: string;
  monto: number;
  moneda: Moneda;
  tna: number;
  fechaDesembolso: string;
  fechaVencimiento: string;
  sistemaPago: SistemaPago;
  notas: string | null;
};

export type CuotaFinanciamiento = {
  mes: string;
  capital: number;
  interes: number;
  cuota: number;
  saldo: number;
};

export type FilaCaja = {
  mes: string;
  etiqueta: string;
  ingresosVentas: number;
  ingresosStock: number;
  ingresosFinanciamiento: number;
  ingresos: number;
  directos: number;
  comercializacion: number;
  alquileres: number;
  indirectos: number;
  egresosOperativos: number;
  pagosFinanciamiento: number;
  intereses: number;
  egresos: number;
  flujoNeto: number;
  saldoAcumulado: number;
};

export type KpisFinanzas = {
  picoNecesidadUsd: number;
  picoNecesidadMes: string | null;
  mesCritico: string | null;
  costoFinancieroUsd: number;
  costoFinancieroUsdHa: number | null;
  saldoFinalUsd: number;
};

export type FlujoCaja = {
  meses: string[];
  filas: FilaCaja[];
  calendarios: Record<RubroCaja, CalendarioRubro>;
  mesCobroStock: string;
  mesCosecha: string;
  kpis: KpisFinanzas;
  resultadoFinancieroUsd: number;
  avisos: string[];
  costos: Record<RubroCaja, number>;
  hectareas: number;
};

export type AjusteCaja = {
  calendarios?: Partial<Record<RubroCaja, CalendarioRubro>> | null;
  mesCobroStock?: string | null;
};

const CICLO: Record<
  CultivoCaja,
  { siembra: number; cosecha: number; directos: Record<number, number>; comercializacion: Record<number, number> }
> = {
  soja: {
    siembra: 11,
    cosecha: 4,
    directos: { 9: 10, 10: 20, 11: 25, 12: 10, 1: 5, 2: 5, 3: 10, 4: 10, 5: 5 },
    comercializacion: { 4: 40, 5: 50, 6: 10 },
  },
  maiz: {
    siembra: 9,
    cosecha: 4,
    directos: { 8: 10, 9: 20, 10: 25, 11: 15, 12: 5, 1: 5, 2: 5, 3: 10, 4: 5 },
    comercializacion: { 3: 30, 4: 50, 5: 20 },
  },
  trigo: {
    siembra: 6,
    cosecha: 12,
    directos: { 5: 10, 6: 20, 7: 20, 8: 15, 9: 10, 10: 5, 11: 10, 12: 10 },
    comercializacion: { 12: 40, 1: 50, 2: 10 },
  },
  otro: {
    siembra: 10,
    cosecha: 4,
    directos: { 9: 15, 10: 20, 11: 20, 12: 10, 1: 5, 2: 5, 3: 10, 4: 10, 5: 5 },
    comercializacion: { 4: 40, 5: 45, 6: 15 },
  },
};

function numero(raw: string): number | null {
  const limpio = raw.trim().replace(",", ".");
  if (!limpio) return null;
  const valor = Number(limpio);
  return Number.isFinite(valor) ? valor : null;
}

export function fechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const utc = new Date(Date.UTC(anio, mes - 1, dia));
  return utc.getUTCFullYear() === anio && utc.getUTCMonth() === mes - 1 && utc.getUTCDate() === dia;
}

export function mesDeFecha(fecha: string): string | null {
  if (!fechaValida(fecha) && !/^\d{4}-\d{2}$/.test(fecha)) return null;
  return fecha.slice(0, 7);
}

export function etiquetaMes(mes: string): string {
  const [anio, numeroMes] = mes.split("-").map(Number);
  if (!anio || !numeroMes || numeroMes < 1 || numeroMes > 12) return mes;
  return `${MESES_CORTOS[numeroMes - 1]} ${anio}`;
}

export function mesesEntre(inicio: string, fin: string): string[] {
  const desde = mesDeFecha(inicio);
  const hasta = mesDeFecha(fin);
  if (!desde || !hasta || desde > hasta) return [];
  const salida: string[] = [];
  let [anio, mes] = desde.split("-").map(Number);
  const [anioFin, mesFin] = hasta.split("-").map(Number);
  while (anio < anioFin || (anio === anioFin && mes <= mesFin)) {
    salida.push(`${anio}-${String(mes).padStart(2, "0")}`);
    mes += 1;
    if (mes > 12) {
      mes = 1;
      anio += 1;
    }
  }
  return salida;
}

export function sumarMeses(mes: string, cantidad: number): string {
  const [anio, numeroMes] = mes.split("-").map(Number);
  const total = anio * 12 + (numeroMes - 1) + cantidad;
  const anioNuevo = Math.floor(total / 12);
  const mesNuevo = (total % 12) + 1;
  return `${anioNuevo}-${String(mesNuevo).padStart(2, "0")}`;
}

export function mesesEntreFechas(desde: string, hasta: string): number {
  if (!fechaValida(desde) || !fechaValida(hasta) || hasta < desde) return 0;
  const [a1, m1] = desde.split("-").map(Number);
  const [a2, m2] = hasta.split("-").map(Number);
  const meses = (a2 - a1) * 12 + (m2 - m1);
  return Math.max(1, meses);
}

export function cultivoCaja(nombre: string | null | undefined): CultivoCaja {
  const limpio = (nombre ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (limpio.includes("soja")) return "soja";
  if (limpio.includes("maiz")) return "maiz";
  if (limpio.includes("trigo")) return "trigo";
  return "otro";
}

function mesCalendarioEnCampana(mesNumero: number, meses: string[]): string | null {
  const candidatos = meses.filter((mes) => Number(mes.slice(5, 7)) === mesNumero);
  return candidatos[0] ?? null;
}

function mesMasCercano(mesNumero: number, meses: string[]): string {
  if (meses.length === 0) return "";
  let mejor = meses[0];
  let distancia = 99;
  for (const mes of meses) {
    const actual = Number(mes.slice(5, 7));
    const delta = Math.min(Math.abs(actual - mesNumero), 12 - Math.abs(actual - mesNumero));
    if (delta < distancia) {
      distancia = delta;
      mejor = mes;
    }
  }
  return mejor;
}

function normalizarCalendario(bruto: Record<string, number>, meses: string[]): CalendarioRubro {
  const filtrado: CalendarioRubro = {};
  for (const mes of meses) filtrado[mes] = 0;
  for (const [mes, valor] of Object.entries(bruto)) {
    if (!(mes in filtrado) || !Number.isFinite(valor) || valor < 0) continue;
    filtrado[mes] += valor;
  }
  const suma = meses.reduce((total, mes) => total + filtrado[mes], 0);
  if (!(suma > 0)) {
    if (meses.length === 0) return {};
    const parejo = 100 / meses.length;
    for (const mes of meses) filtrado[mes] = parejo;
    filtrado[meses[meses.length - 1]] = 100 - parejo * (meses.length - 1);
    return filtrado;
  }
  for (const mes of meses) filtrado[mes] = (filtrado[mes] / suma) * 100;
  const redondeado: CalendarioRubro = {};
  let acumulado = 0;
  meses.forEach((mes, indice) => {
    if (indice === meses.length - 1) {
      redondeado[mes] = Number((100 - acumulado).toFixed(4));
    } else {
      redondeado[mes] = Number(filtrado[mes].toFixed(4));
      acumulado += redondeado[mes];
    }
  });
  return redondeado;
}

function calendarioPorMesNumero(pesos: Record<number, number>, meses: string[]): CalendarioRubro {
  const bruto: Record<string, number> = {};
  for (const mes of meses) bruto[mes] = 0;
  for (const [clave, valor] of Object.entries(pesos)) {
    const mesNumero = Number(clave);
    const destino = mesCalendarioEnCampana(mesNumero, meses) ?? mesMasCercano(mesNumero, meses);
    if (!destino) continue;
    bruto[destino] = (bruto[destino] ?? 0) + valor;
  }
  return normalizarCalendario(bruto, meses);
}

function calendarioParejo(meses: string[]): CalendarioRubro {
  return normalizarCalendario(Object.fromEntries(meses.map((mes) => [mes, 1])), meses);
}

function calendarioAlquiler(cultivo: CultivoCaja, meses: string[]): CalendarioRubro {
  const ciclo = CICLO[cultivo];
  const siembra = mesCalendarioEnCampana(ciclo.siembra, meses) ?? mesMasCercano(ciclo.siembra, meses);
  const cosecha = mesCalendarioEnCampana(ciclo.cosecha, meses) ?? mesMasCercano(ciclo.cosecha, meses);
  const bruto: Record<string, number> = {};
  for (const mes of meses) bruto[mes] = 0;
  if (siembra) bruto[siembra] += 50;
  if (cosecha) bruto[cosecha] += 50;
  return normalizarCalendario(bruto, meses);
}

export function calendarioDefaultCultivo(cultivo: CultivoCaja, rubro: RubroCaja, meses: string[]): CalendarioRubro {
  if (meses.length === 0) return {};
  if (rubro === "indirectos") return calendarioParejo(meses);
  if (rubro === "alquileres") return calendarioAlquiler(cultivo, meses);
  if (rubro === "comercializacion") return calendarioPorMesNumero(CICLO[cultivo].comercializacion, meses);
  return calendarioPorMesNumero(CICLO[cultivo].directos, meses);
}

export function mezclarCalendarios(
  partes: { peso: number; calendario: CalendarioRubro }[],
  meses: string[],
): CalendarioRubro {
  const pesoTotal = partes.reduce((suma, parte) => suma + Math.max(0, parte.peso), 0);
  if (!(pesoTotal > 0) || partes.length === 0) {
    return calendarioParejo(meses);
  }
  const bruto: Record<string, number> = {};
  for (const mes of meses) bruto[mes] = 0;
  for (const parte of partes) {
    const peso = Math.max(0, parte.peso) / pesoTotal;
    for (const mes of meses) bruto[mes] += (parte.calendario[mes] ?? 0) * peso;
  }
  return normalizarCalendario(bruto, meses);
}

export function validarCalendario(calendario: CalendarioRubro, meses: string[]): { ok: true } | { ok: false; mensaje: string } {
  if (meses.length === 0) return { ok: false, mensaje: "La campaña no tiene meses para armar el calendario." };
  let suma = 0;
  for (const mes of meses) {
    const valor = calendario[mes];
    if (valor == null || !Number.isFinite(valor) || valor < 0) {
      return { ok: false, mensaje: "Cada mes del calendario tiene que ser un porcentaje mayor o igual a cero." };
    }
    suma += valor;
  }
  if (Math.abs(suma - 100) > 0.05) {
    return { ok: false, mensaje: `Los porcentajes del rubro tienen que sumar 100 %. Ahora suman ${suma.toFixed(2)} %.` };
  }
  return { ok: true };
}

export function mesesCampana(inicio: string | null, fin: string | null): string[] {
  if (inicio && fin) {
    const meses = mesesEntre(inicio, fin);
    if (meses.length > 0) return meses;
  }
  return mesesEntre("2026-07-01", "2027-06-30");
}

export function mesCosechaCampana(cultivos: string[], meses: string[]): string {
  if (meses.length === 0) return "";
  const cosechas = (cultivos.length > 0 ? cultivos : ["otro"]).map((nombre) => CICLO[cultivoCaja(nombre)].cosecha);
  const candidatos = cosechas
    .map((mesNumero) => mesCalendarioEnCampana(mesNumero, meses) ?? mesMasCercano(mesNumero, meses))
    .filter(Boolean);
  return candidatos.sort().at(-1) ?? meses[meses.length - 1];
}

export function mesCobroStockDefault(cultivos: string[], meses: string[]): string {
  const cosecha = mesCosechaCampana(cultivos, meses);
  if (!cosecha) return "";
  const siguiente = sumarMeses(cosecha, 1);
  if (meses.includes(siguiente)) return siguiente;
  return meses.includes(cosecha) ? cosecha : meses[meses.length - 1];
}

export function montoUsd(monto: number, moneda: Moneda, tasa: TasaCambio | null): number | null {
  if (!Number.isFinite(monto)) return null;
  if (moneda === "USD") return monto;
  if (!tasa || !(tasa.tasa > 0)) return null;
  try {
    return convertARSToUSD(monto, tasa);
  } catch {
    return null;
  }
}

export function tasaMensual(tna: number): number {
  if (!Number.isFinite(tna) || tna <= 0) return 0;
  return tna / 100 / 12;
}

export function interesBullet(principal: number, tna: number, meses: number): number {
  if (!(principal > 0) || !(meses > 0) || !Number.isFinite(principal) || !Number.isFinite(tna)) return 0;
  return principal * (Math.max(0, tna) / 100) * (meses / 12);
}

export function cuotaFrances(principal: number, tna: number, meses: number): number | null {
  if (!(principal > 0) || !(meses > 0) || !Number.isFinite(principal) || !Number.isFinite(tna) || tna < 0) return null;
  const i = tasaMensual(tna);
  if (i === 0) return principal / meses;
  const factor = (1 + i) ** meses;
  const denominador = factor - 1;
  if (!(denominador > 0)) return null;
  return (principal * i * factor) / denominador;
}

export function cronogramaFinanciamiento(credito: Financiamiento, tasa: TasaCambio | null): {
  principalUsd: number | null;
  cuotas: CuotaFinanciamiento[];
  interesTotalUsd: number;
  aviso: string | null;
} {
  const principalUsd = montoUsd(credito.monto, credito.moneda, tasa);
  if (principalUsd == null) {
    return { principalUsd: null, cuotas: [], interesTotalUsd: 0, aviso: `El crédito ${credito.nombre} está en pesos y la campaña no tiene A3500.` };
  }
  const n = mesesEntreFechas(credito.fechaDesembolso, credito.fechaVencimiento);
  if (!(n > 0) || !(principalUsd > 0)) {
    return { principalUsd, cuotas: [], interesTotalUsd: 0, aviso: `El crédito ${credito.nombre} no tiene un plazo válido.` };
  }
  const mesDesembolso = mesDeFecha(credito.fechaDesembolso)!;
  if (credito.sistemaPago === "bullet") {
    const interes = interesBullet(principalUsd, credito.tna, n);
    const mes = mesDeFecha(credito.fechaVencimiento)!;
    return {
      principalUsd,
      cuotas: [{ mes, capital: principalUsd, interes, cuota: principalUsd + interes, saldo: 0 }],
      interesTotalUsd: interes,
      aviso: null,
    };
  }
  const cuota = cuotaFrances(principalUsd, credito.tna, n);
  if (cuota == null) {
    return { principalUsd, cuotas: [], interesTotalUsd: 0, aviso: `No se pudo armar el sistema francés de ${credito.nombre}.` };
  }
  const i = tasaMensual(credito.tna);
  const cuotas: CuotaFinanciamiento[] = [];
  let saldo = principalUsd;
  let interesTotal = 0;
  for (let k = 1; k <= n; k += 1) {
    const interes = saldo * i;
    const capital = k === n ? saldo : Math.min(saldo, cuota - interes);
    const pago = capital + interes;
    saldo = Math.max(0, saldo - capital);
    interesTotal += interes;
    cuotas.push({
      mes: sumarMeses(mesDesembolso, k),
      capital,
      interes,
      cuota: pago,
      saldo,
    });
  }
  return { principalUsd, cuotas, interesTotalUsd: interesTotal, aviso: null };
}

export function fechaCobroVenta(venta: Pick<VentaGrano, "saleDate" | "collectionDate">): string {
  return venta.collectionDate && fechaValida(venta.collectionDate) ? venta.collectionDate : venta.saleDate;
}

function ingresoVentaUsd(venta: VentaGrano, posicion: PosicionCultivo | undefined, tasa: TasaCambio | null): number {
  const precioCerrado = precioVentaUsdTn(venta, tasa);
  if (precioCerrado != null) return venta.quantityTn * precioCerrado;
  const mercado = posicion?.precioMercadoUsdTn;
  if (mercado != null) return venta.quantityTn * mercado;
  return 0;
}

function calendarioEfectivo(
  rubro: RubroCaja,
  meses: string[],
  guardado: CalendarioRubro | undefined,
  cultivos: { nombre: string; peso: number }[],
): CalendarioRubro {
  if (guardado && validarCalendario(guardado, meses).ok) return normalizarCalendario(guardado, meses);
  const partes = (cultivos.length > 0 ? cultivos : [{ nombre: "otro", peso: 1 }]).map((cultivo) => ({
    peso: cultivo.peso,
    calendario: calendarioDefaultCultivo(cultivoCaja(cultivo.nombre), rubro, meses),
  }));
  if (rubro === "indirectos") return calendarioParejo(meses);
  return mezclarCalendarios(partes, meses);
}

export function armarFlujoCaja(input: {
  inicio: string | null;
  fin: string | null;
  hectareas: number;
  costos: Record<RubroCaja, number>;
  cultivos: { nombre: string; peso: number }[];
  ventas: VentaGrano[];
  posiciones: PosicionCultivo[];
  tasa: TasaCambio | null;
  financiamientos: Financiamiento[];
  ajuste?: AjusteCaja | null;
}): FlujoCaja {
  const avisos: string[] = [];
  const mesesBase = mesesCampana(input.inicio, input.fin);
  const nombresCultivo = input.cultivos.map((cultivo) => cultivo.nombre);
  const mesCosecha = mesCosechaCampana(nombresCultivo, mesesBase);
  const mesCobroPedido = input.ajuste?.mesCobroStock && /^\d{4}-\d{2}$/.test(input.ajuste.mesCobroStock) ? input.ajuste.mesCobroStock : null;
  const mesCobroStock = mesCobroPedido ?? mesCobroStockDefault(nombresCultivo, mesesBase);
  const extras = [
    mesCobroStock,
    ...input.ventas.map((venta) => mesDeFecha(fechaCobroVenta(venta))).filter((mes): mes is string => Boolean(mes)),
    ...input.financiamientos.flatMap((credito) => [mesDeFecha(credito.fechaDesembolso), mesDeFecha(credito.fechaVencimiento)]),
  ].filter((mes): mes is string => Boolean(mes));
  const minimo = [mesesBase[0], ...extras].filter(Boolean).sort()[0] ?? mesesBase[0];
  const maximo = [mesesBase[mesesBase.length - 1], ...extras].filter(Boolean).sort().at(-1) ?? mesesBase[mesesBase.length - 1];
  const meses = mesesEntre(`${minimo}-01`, `${maximo}-01`);
  const completar = (calendario: CalendarioRubro): CalendarioRubro => {
    const salida: CalendarioRubro = {};
    for (const mes of meses) salida[mes] = calendario[mes] ?? 0;
    return salida;
  };
  const calendarios = {
    directos: completar(calendarioEfectivo("directos", mesesBase, input.ajuste?.calendarios?.directos, input.cultivos)),
    comercializacion: completar(calendarioEfectivo("comercializacion", mesesBase, input.ajuste?.calendarios?.comercializacion, input.cultivos)),
    alquileres: completar(calendarioEfectivo("alquileres", mesesBase, input.ajuste?.calendarios?.alquileres, input.cultivos)),
    indirectos: completar(calendarioEfectivo("indirectos", mesesBase, input.ajuste?.calendarios?.indirectos, input.cultivos)),
  } satisfies Record<RubroCaja, CalendarioRubro>;

  const posicionPorCultivo = new Map(input.posiciones.map((fila) => [fila.cropId, fila]));
  const ventasPorMes = new Map<string, number>();
  for (const venta of input.ventas) {
    const mes = mesDeFecha(fechaCobroVenta(venta));
    if (!mes) continue;
    const ingreso = ingresoVentaUsd(venta, posicionPorCultivo.get(venta.cropId), input.tasa);
    if (venta.currency === "ARS" && venta.unitPrice != null && (!input.tasa || !(input.tasa.tasa > 0))) {
      avisos.push("Hay ventas en pesos y la campaña no tiene A3500: esas ventas no entran a caja.");
    }
    ventasPorMes.set(mes, (ventasPorMes.get(mes) ?? 0) + ingreso);
  }

  let stockUsd = 0;
  for (const posicion of input.posiciones) {
    if (!(posicion.remanenteTn > 0)) continue;
    const precio = posicion.precioProyectadoUsdTn ?? posicion.precioMercadoUsdTn;
    if (precio == null) {
      avisos.push(`El stock de ${posicion.cultivo} no tiene precio de proyección.`);
      continue;
    }
    stockUsd += posicion.remanenteTn * precio;
  }

  const cronogramas = input.financiamientos.map((credito) => ({ credito, plan: cronogramaFinanciamiento(credito, input.tasa) }));
  for (const item of cronogramas) {
    if (item.plan.aviso) avisos.push(item.plan.aviso);
  }
  const resultadoFinancieroUsd = cronogramas.reduce((suma, item) => suma + item.plan.interesTotalUsd, 0);

  const filas: FilaCaja[] = [];
  let saldo = 0;
  for (const mes of meses) {
    const ingresosVentas = ventasPorMes.get(mes) ?? 0;
    const ingresosStock = mes === mesCobroStock ? stockUsd : 0;
    let ingresosFinanciamiento = 0;
    let pagosFinanciamiento = 0;
    let intereses = 0;
    for (const item of cronogramas) {
      if (item.plan.principalUsd == null) continue;
      if (mesDeFecha(item.credito.fechaDesembolso) === mes) ingresosFinanciamiento += item.plan.principalUsd;
      for (const cuota of item.plan.cuotas) {
        if (cuota.mes !== mes) continue;
        pagosFinanciamiento += cuota.cuota;
        intereses += cuota.interes;
      }
    }
    const directos = (input.costos.directos * (calendarios.directos[mes] ?? 0)) / 100;
    const comercializacion = (input.costos.comercializacion * (calendarios.comercializacion[mes] ?? 0)) / 100;
    const alquileres = (input.costos.alquileres * (calendarios.alquileres[mes] ?? 0)) / 100;
    const indirectos = (input.costos.indirectos * (calendarios.indirectos[mes] ?? 0)) / 100;
    const ingresos = ingresosVentas + ingresosStock + ingresosFinanciamiento;
    const egresosOperativos = directos + comercializacion + alquileres + indirectos;
    const egresos = egresosOperativos + pagosFinanciamiento;
    const flujoNeto = ingresos - egresos;
    saldo += flujoNeto;
    filas.push({
      mes,
      etiqueta: etiquetaMes(mes),
      ingresosVentas,
      ingresosStock,
      ingresosFinanciamiento,
      ingresos,
      directos,
      comercializacion,
      alquileres,
      indirectos,
      egresosOperativos,
      pagosFinanciamiento,
      intereses,
      egresos,
      flujoNeto,
      saldoAcumulado: saldo,
    });
  }

  const peor = filas.reduce<FilaCaja | null>((actual, fila) => {
    if (!actual || fila.saldoAcumulado < actual.saldoAcumulado) return fila;
    return actual;
  }, null);
  const picoNecesidadUsd = peor && peor.saldoAcumulado < 0 ? -peor.saldoAcumulado : 0;
  const hectareas = input.hectareas;
  return {
    meses,
    filas,
    calendarios,
    mesCobroStock,
    mesCosecha,
    kpis: {
      picoNecesidadUsd,
      picoNecesidadMes: picoNecesidadUsd > 0 ? peor?.mes ?? null : null,
      mesCritico: peor?.mes ?? null,
      costoFinancieroUsd: resultadoFinancieroUsd,
      costoFinancieroUsdHa: hectareas > 0 ? resultadoFinancieroUsd / hectareas : null,
      saldoFinalUsd: filas.at(-1)?.saldoAcumulado ?? 0,
    },
    resultadoFinancieroUsd,
    avisos: [...new Set(avisos)],
    costos: input.costos,
    hectareas,
  };
}

export function flujoDeCarga(carga: CargaCampana): FlujoCaja {
  const tablero = tableroCampana(carga.lotes, carga.comercial);
  const posiciones = posicionesCampana(carga.comercial.lotesCampana ?? carga.lotes, carga.ventas, carga.tasaGeneral);
  const porCultivo = new Map<string, { nombre: string; peso: number }>();
  for (const lote of carga.lotes) {
    if (!lote.cultivo) continue;
    const actual = porCultivo.get(lote.cultivo) ?? { nombre: lote.cultivo, peso: 0 };
    actual.peso += lote.hectareas ?? 0;
    porCultivo.set(lote.cultivo, actual);
  }
  return armarFlujoCaja({
    inicio: carga.campana.inicio,
    fin: carga.campana.fin,
    hectareas: tablero.numeros.hectareas ?? 0,
    costos: {
      directos: tablero.numeros.directos ?? 0,
      comercializacion: tablero.numeros.comercializacion ?? 0,
      alquileres: tablero.numeros.alquiler ?? 0,
      indirectos: tablero.numeros.indirectos ?? 0,
    },
    cultivos: [...porCultivo.values()],
    ventas: carga.ventas,
    posiciones,
    tasa: carga.tasaGeneral,
    financiamientos: carga.financiamientos ?? [],
    ajuste: carga.caja ?? null,
  });
}

export function esRubroCaja(valor: string): valor is RubroCaja {
  return (RUBROS_CAJA as readonly string[]).includes(valor);
}

export function esTipoFinanciamiento(valor: string): valor is TipoFinanciamiento {
  return (TIPOS_FINANCIAMIENTO as readonly string[]).includes(valor);
}

export function esSistemaPago(valor: string): valor is SistemaPago {
  return (SISTEMAS_PAGO as readonly string[]).includes(valor);
}

export function validarFinanciamiento(input: {
  tipo: string;
  nombre: string;
  monto: string;
  moneda: string;
  tna: string;
  fechaDesembolso: string;
  fechaVencimiento: string;
  sistemaPago: string;
  notas: string;
  tasa: TasaCambio | null;
}): { ok: true; valor: Omit<Financiamiento, "id"> } | { ok: false; mensaje: string } {
  if (!esTipoFinanciamiento(input.tipo)) return { ok: false, mensaje: "Elegí el tipo: préstamo bancario, tarjeta agro, canje u otro." };
  const nombre = input.nombre.trim();
  if (!nombre) return { ok: false, mensaje: "Poné un nombre para reconocer el crédito." };
  const monto = numero(input.monto);
  if (monto == null || !(monto > 0)) return { ok: false, mensaje: "El monto tiene que ser mayor que cero." };
  if (input.moneda !== "USD" && input.moneda !== "ARS") return { ok: false, mensaje: "La moneda tiene que ser USD o ARS." };
  const tna = numero(input.tna);
  if (tna == null || tna < 0) return { ok: false, mensaje: "La TNA tiene que ser un número mayor o igual a cero." };
  if (!fechaValida(input.fechaDesembolso)) return { ok: false, mensaje: "La fecha de desembolso no es válida." };
  if (!fechaValida(input.fechaVencimiento)) return { ok: false, mensaje: "La fecha de vencimiento no es válida." };
  if (input.fechaVencimiento < input.fechaDesembolso) return { ok: false, mensaje: "El vencimiento no puede ser anterior al desembolso." };
  if (!esSistemaPago(input.sistemaPago)) return { ok: false, mensaje: "Elegí bullet al vencimiento o sistema francés." };
  if (input.moneda === "ARS" && (!input.tasa || !(input.tasa.tasa > 0))) {
    return { ok: false, mensaje: "Para un crédito en pesos hace falta la cotización A3500 de la campaña." };
  }
  return {
    ok: true,
    valor: {
      tipo: input.tipo,
      nombre,
      monto,
      moneda: input.moneda,
      tna,
      fechaDesembolso: input.fechaDesembolso,
      fechaVencimiento: input.fechaVencimiento,
      sistemaPago: input.sistemaPago,
      notas: input.notas.trim() || null,
    },
  };
}

export function financiamientoDesdeFila(fila: {
  id: string;
  kind: string;
  name: string;
  amount: number | string;
  currency: string;
  tna: number | string;
  disbursement_date: string;
  maturity_date: string;
  payment_system: string;
  notes: string | null;
}): Financiamiento | null {
  if (!esTipoFinanciamiento(fila.kind) || !esSistemaPago(fila.payment_system)) return null;
  if (fila.currency !== "USD" && fila.currency !== "ARS") return null;
  return {
    id: fila.id,
    tipo: fila.kind,
    nombre: fila.name,
    monto: Number(fila.amount),
    moneda: fila.currency,
    tna: Number(fila.tna),
    fechaDesembolso: fila.disbursement_date,
    fechaVencimiento: fila.maturity_date,
    sistemaPago: fila.payment_system,
    notas: fila.notes,
  };
}

export function calendarioDesdeFilas(
  filas: { rubro: string; months: unknown }[] | null | undefined,
): Partial<Record<RubroCaja, CalendarioRubro>> {
  const salida: Partial<Record<RubroCaja, CalendarioRubro>> = {};
  for (const fila of filas ?? []) {
    if (!esRubroCaja(fila.rubro) || !fila.months || typeof fila.months !== "object") continue;
    const meses: CalendarioRubro = {};
    for (const [mes, valor] of Object.entries(fila.months as Record<string, unknown>)) {
      const numeroMes = Number(valor);
      if (/^\d{4}-\d{2}$/.test(mes) && Number.isFinite(numeroMes)) meses[mes] = numeroMes;
    }
    salida[fila.rubro] = meses;
  }
  return salida;
}
