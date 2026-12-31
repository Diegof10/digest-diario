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
  "Los pagos se anclan a la siembra y la cosecha de cada cultivo, no a un año fijo. Directos: desde el mes anterior a la siembra hasta el mes posterior a la cosecha. Comercialización y flete: cosecha, +1 y +2. Alquiler: 50 % en siembra y 50 % en cosecha. Indirectos: parejos en todo el horizonte. Si hay varios cultivos, se pondera por hectáreas. Los % de cada rubro tienen que sumar 100.";

export const NOTA_CAJA =
  "El flujo usa el Estimado de costos. Las ventas no modifican el Estimado: entran en la fecha de cobro, o en la fecha de la venta si no hay cobro. El stock no vendido entra al precio de proyección en el mes de cobro estimado.";

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export const VARIANTES_CULTIVO = [
  "soja_1",
  "soja_2",
  "maiz_temprano",
  "maiz_tardio",
  "girasol",
  "sorgo",
  "trigo",
  "cebada",
  "otro",
] as const;
export type VarianteCultivo = (typeof VARIANTES_CULTIVO)[number];

export type VentanaCultivo = {
  cropId: string;
  nombre: string;
  variante: VarianteCultivo;
  mesSiembra: number;
  mesCosecha: number;
};

export type HitosCultivo = VentanaCultivo & {
  siembra: string;
  cosecha: string;
  peso: number;
};

export const FICHA_VARIANTE: Record<
  VarianteCultivo,
  { etiqueta: string; siembra: number; cosecha: number; ventanaSiembra: string; ventanaCosecha: string; cosechaAConfirmar?: boolean }
> = {
  soja_1: { etiqueta: "Soja de 1ª", siembra: 10, cosecha: 4, ventanaSiembra: "sep–nov", ventanaCosecha: "mar–jun" },
  soja_2: { etiqueta: "Soja de 2ª", siembra: 12, cosecha: 5, ventanaSiembra: "nov–ene", ventanaCosecha: "abr–jul" },
  maiz_temprano: { etiqueta: "Maíz temprano", siembra: 9, cosecha: 4, ventanaSiembra: "sep–oct", ventanaCosecha: "mar–may" },
  maiz_tardio: { etiqueta: "Maíz tardío / de 2ª", siembra: 12, cosecha: 5, ventanaSiembra: "nov–dic", ventanaCosecha: "mar–may" },
  girasol: { etiqueta: "Girasol", siembra: 10, cosecha: 3, ventanaSiembra: "sep–dic", ventanaCosecha: "mar–may" },
  sorgo: { etiqueta: "Sorgo", siembra: 10, cosecha: 4, ventanaSiembra: "sep–nov", ventanaCosecha: "a confirmar", cosechaAConfirmar: true },
  trigo: { etiqueta: "Trigo", siembra: 6, cosecha: 12, ventanaSiembra: "otoño–invierno", ventanaCosecha: "nov–ene" },
  cebada: { etiqueta: "Cebada", siembra: 6, cosecha: 12, ventanaSiembra: "otoño–invierno", ventanaCosecha: "nov–ene" },
  otro: { etiqueta: "Otro", siembra: 10, cosecha: 4, ventanaSiembra: "según el cultivo", ventanaCosecha: "según el cultivo" },
};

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
  ventanas?: VentanaCultivo[] | null;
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

export function esVarianteCultivo(valor: string): valor is VarianteCultivo {
  return (VARIANTES_CULTIVO as readonly string[]).includes(valor);
}

export function variantePorNombre(nombre: string | null | undefined): VarianteCultivo {
  const limpio = (nombre ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (limpio.includes("soja") && (limpio.includes("2") || limpio.includes("segunda"))) return "soja_2";
  if (limpio.includes("soja")) return "soja_1";
  if (limpio.includes("maiz") && (limpio.includes("tard") || limpio.includes("2"))) return "maiz_tardio";
  if (limpio.includes("maiz")) return "maiz_temprano";
  if (limpio.includes("girasol")) return "girasol";
  if (limpio.includes("sorgo")) return "sorgo";
  if (limpio.includes("cebada")) return "cebada";
  if (limpio.includes("trigo")) return "trigo";
  return "otro";
}

export function variantesParaCultivo(nombre: string | null | undefined): VarianteCultivo[] {
  const base = variantePorNombre(nombre);
  if (base === "soja_1" || base === "soja_2") return ["soja_1", "soja_2"];
  if (base === "maiz_temprano" || base === "maiz_tardio") return ["maiz_temprano", "maiz_tardio"];
  return [base];
}

export function tooltipVentana(variante: VarianteCultivo): string {
  const ficha = FICHA_VARIANTE[variante];
  const cosecha = ficha.cosechaAConfirmar ? "cosecha a confirmar" : `cosecha ${ficha.ventanaCosecha}`;
  return `${ficha.etiqueta}: siembra ${ficha.ventanaSiembra} (default ${etiquetaMesNumero(ficha.siembra)}), ${cosecha} (default ${etiquetaMesNumero(ficha.cosecha)}).`;
}

export function etiquetaMesNumero(mes: number): string {
  return MESES_CORTOS[mes - 1] ?? String(mes);
}

export function ventanaDefault(cropId: string, nombre: string, guardada?: Partial<VentanaCultivo> | null): VentanaCultivo {
  const variante = guardada?.variante && esVarianteCultivo(guardada.variante) ? guardada.variante : variantePorNombre(nombre);
  const ficha = FICHA_VARIANTE[variante];
  const mesSiembra = guardada?.mesSiembra && guardada.mesSiembra >= 1 && guardada.mesSiembra <= 12 ? guardada.mesSiembra : ficha.siembra;
  const mesCosecha = guardada?.mesCosecha && guardada.mesCosecha >= 1 && guardada.mesCosecha <= 12 ? guardada.mesCosecha : ficha.cosecha;
  return { cropId, nombre, variante, mesSiembra, mesCosecha };
}

function indiceMes(mes: string): number {
  const [anio, numeroMes] = mes.split("-").map(Number);
  return anio * 12 + (numeroMes - 1);
}

export function anclarCiclo(
  mesSiembra: number,
  mesCosecha: number,
  inicio: string | null,
  fin: string | null,
): { siembra: string; cosecha: string } {
  const ref = mesDeFecha(inicio ?? "") ?? mesDeFecha(fin ?? "") ?? "2026-07";
  const anioRef = Number(ref.slice(0, 4));
  const campana = inicio && fin ? mesesEntre(inicio, fin) : [];
  let mejor: { siembra: string; cosecha: string; solape: number; distancia: number } | null = null;
  for (const anio of [anioRef - 1, anioRef, anioRef + 1]) {
    const siembra = `${anio}-${String(mesSiembra).padStart(2, "0")}`;
    const cosechaAnio = mesCosecha > mesSiembra ? anio : anio + 1;
    const cosecha = `${cosechaAnio}-${String(mesCosecha).padStart(2, "0")}`;
    const ciclo = mesesEntre(`${siembra}-01`, `${cosecha}-01`);
    const solape = campana.length === 0 ? ciclo.length : ciclo.filter((mes) => campana.includes(mes)).length;
    const distancia = Math.abs(indiceMes(siembra) - indiceMes(ref));
    if (!mejor || solape > mejor.solape || (solape === mejor.solape && distancia < mejor.distancia)) {
      mejor = { siembra, cosecha, solape, distancia };
    }
  }
  return { siembra: mejor!.siembra, cosecha: mejor!.cosecha };
}

function sumarPesos(destino: Record<string, number>, origen: Record<string, number>, peso: number) {
  for (const [mes, valor] of Object.entries(origen)) destino[mes] = (destino[mes] ?? 0) + valor * peso;
}

export function calendarioDirectosRelativo(siembra: string, cosecha: string): Record<string, number> {
  const pesos: Record<string, number> = {};
  const poner = (mes: string, valor: number) => {
    pesos[mes] = (pesos[mes] ?? 0) + valor;
  };
  poner(sumarMeses(siembra, -1), 10);
  poner(siembra, 25);
  poner(sumarMeses(siembra, 1), 20);
  const intermedios = mesesEntre(`${sumarMeses(siembra, 2)}-01`, `${sumarMeses(cosecha, -1)}-01`);
  if (intermedios.length === 0) poner(sumarMeses(siembra, 1), 20);
  else for (const mes of intermedios) poner(mes, 20 / intermedios.length);
  poner(cosecha, 20);
  poner(sumarMeses(cosecha, 1), 5);
  return pesos;
}

export function calendarioComercialRelativo(cosecha: string): Record<string, number> {
  return {
    [cosecha]: 40,
    [sumarMeses(cosecha, 1)]: 45,
    [sumarMeses(cosecha, 2)]: 15,
  };
}

export function calendarioAlquilerRelativo(siembra: string, cosecha: string): Record<string, number> {
  if (siembra === cosecha) return { [siembra]: 100 };
  return { [siembra]: 50, [cosecha]: 50 };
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

function calendarioParejo(meses: string[]): CalendarioRubro {
  return normalizarCalendario(Object.fromEntries(meses.map((mes) => [mes, 1])), meses);
}

export function hitosDeCultivos(
  cultivos: { cropId?: string; nombre: string; peso: number; ventana?: VentanaCultivo | null }[],
  inicio: string | null,
  fin: string | null,
): HitosCultivo[] {
  return cultivos.map((cultivo) => {
    const ventana = ventanaDefault(cultivo.cropId ?? cultivo.nombre, cultivo.nombre, cultivo.ventana);
    const ciclo = anclarCiclo(ventana.mesSiembra, ventana.mesCosecha, inicio, fin);
    return { ...ventana, ...ciclo, peso: cultivo.peso };
  });
}

export function calendarioDefaultHitos(hitos: HitosCultivo[], rubro: RubroCaja, meses: string[]): CalendarioRubro {
  if (meses.length === 0) return {};
  if (rubro === "indirectos") return calendarioParejo(meses);
  const bruto: Record<string, number> = {};
  const pesoTotal = hitos.reduce((suma, hito) => suma + Math.max(0, hito.peso), 0) || 1;
  const lista = hitos.length > 0 ? hitos : hitosDeCultivos([{ nombre: "otro", peso: 1 }], null, null);
  for (const hito of lista) {
    const peso = Math.max(0, hito.peso) / pesoTotal;
    const relativo =
      rubro === "alquileres"
        ? calendarioAlquilerRelativo(hito.siembra, hito.cosecha)
        : rubro === "comercializacion"
          ? calendarioComercialRelativo(hito.cosecha)
          : calendarioDirectosRelativo(hito.siembra, hito.cosecha);
    sumarPesos(bruto, relativo, peso);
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

export function mesCosechaCampana(hitos: HitosCultivo[]): string {
  return hitos.map((hito) => hito.cosecha).sort().at(-1) ?? "";
}

export function mesCobroStockDefault(hitos: HitosCultivo[]): string {
  const cosecha = mesCosechaCampana(hitos);
  return cosecha ? sumarMeses(cosecha, 1) : "";
}

export function horizonteCaja(mesesMovimiento: string[]): string[] {
  const validos = mesesMovimiento.filter((mes) => /^\d{4}-\d{2}$/.test(mes)).sort();
  if (validos.length === 0) return [];
  return mesesEntre(`${validos[0]}-01`, `${validos[validos.length - 1]}-01`);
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
  hitos: HitosCultivo[],
): CalendarioRubro {
  if (guardado && validarCalendario(guardado, meses).ok) return normalizarCalendario(guardado, meses);
  return calendarioDefaultHitos(hitos, rubro, meses);
}

function mesesConMovimiento(input: {
  hitos: HitosCultivo[];
  ventas: VentaGrano[];
  financiamientos: Financiamiento[];
  mesCobroStock: string;
  calendarios?: Partial<Record<RubroCaja, CalendarioRubro>> | null;
}): string[] {
  const meses = new Set<string>();
  for (const hito of input.hitos) {
    for (const mes of Object.keys(calendarioDirectosRelativo(hito.siembra, hito.cosecha))) meses.add(mes);
    for (const mes of Object.keys(calendarioComercialRelativo(hito.cosecha))) meses.add(mes);
    meses.add(hito.siembra);
    meses.add(hito.cosecha);
  }
  if (input.mesCobroStock) meses.add(input.mesCobroStock);
  for (const venta of input.ventas) {
    const mes = mesDeFecha(fechaCobroVenta(venta));
    if (mes) meses.add(mes);
  }
  for (const credito of input.financiamientos) {
    const desembolso = mesDeFecha(credito.fechaDesembolso);
    const vencimiento = mesDeFecha(credito.fechaVencimiento);
    if (desembolso) meses.add(desembolso);
    if (vencimiento) meses.add(vencimiento);
    if (credito.sistemaPago === "frances" && desembolso && vencimiento) {
      const n = mesesEntreFechas(credito.fechaDesembolso, credito.fechaVencimiento);
      for (let k = 1; k <= n; k += 1) meses.add(sumarMeses(desembolso, k));
    }
  }
  for (const calendario of Object.values(input.calendarios ?? {})) {
    for (const [mes, valor] of Object.entries(calendario ?? {})) {
      if (valor > 0) meses.add(mes);
    }
  }
  return [...meses];
}

export function armarFlujoCaja(input: {
  inicio: string | null;
  fin: string | null;
  hectareas: number;
  costos: Record<RubroCaja, number>;
  cultivos: { cropId?: string; nombre: string; peso: number; ventana?: VentanaCultivo | null }[];
  ventas: VentaGrano[];
  posiciones: PosicionCultivo[];
  tasa: TasaCambio | null;
  financiamientos: Financiamiento[];
  ajuste?: AjusteCaja | null;
}): FlujoCaja {
  const avisos: string[] = [];
  const ventanas = new Map((input.ajuste?.ventanas ?? []).map((ventana) => [ventana.cropId, ventana]));
  const hitos = hitosDeCultivos(
    input.cultivos.map((cultivo) => ({
      ...cultivo,
      ventana: cultivo.ventana ?? (cultivo.cropId ? ventanas.get(cultivo.cropId) : null) ?? null,
    })),
    input.inicio,
    input.fin,
  );
  const mesCosecha = mesCosechaCampana(hitos);
  const mesCobroPedido = input.ajuste?.mesCobroStock && /^\d{4}-\d{2}$/.test(input.ajuste.mesCobroStock) ? input.ajuste.mesCobroStock : null;
  const mesCobroStock = mesCobroPedido ?? mesCobroStockDefault(hitos);
  const meses = horizonteCaja(
    mesesConMovimiento({
      hitos,
      ventas: input.ventas,
      financiamientos: input.financiamientos,
      mesCobroStock,
      calendarios: input.ajuste?.calendarios,
    }),
  );
  const calendarios = {
    directos: calendarioEfectivo("directos", meses, input.ajuste?.calendarios?.directos, hitos),
    comercializacion: calendarioEfectivo("comercializacion", meses, input.ajuste?.calendarios?.comercializacion, hitos),
    alquileres: calendarioEfectivo("alquileres", meses, input.ajuste?.calendarios?.alquileres, hitos),
    indirectos: calendarioEfectivo("indirectos", meses, input.ajuste?.calendarios?.indirectos, hitos),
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
  const porCultivo = new Map<string, { cropId: string; nombre: string; peso: number }>();
  for (const lote of carga.lotes) {
    if (!lote.cultivo) continue;
    const clave = lote.cropId ?? lote.cultivo;
    const actual = porCultivo.get(clave) ?? { cropId: clave, nombre: lote.cultivo, peso: 0 };
    actual.peso += lote.hectareas ?? 0;
    porCultivo.set(clave, actual);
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

export function ventanaDesdeFila(fila: {
  crop_id: string;
  variant: string;
  planting_month: number | string;
  harvest_month: number | string;
}, nombre: string): VentanaCultivo | null {
  if (!esVarianteCultivo(fila.variant)) return null;
  return ventanaDefault(fila.crop_id, nombre, {
    variante: fila.variant,
    mesSiembra: Number(fila.planting_month),
    mesCosecha: Number(fila.harvest_month),
  });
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
