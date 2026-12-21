export type CultivoClave = "maiz" | "soja" | "trigo";
export type GrupoCosto = "direct" | "commercial";
export type Clasificacion =
  | "semilla"
  | "agroquimicos"
  | "coadyuvantes"
  | "fertilizantes"
  | "labores"
  | "seguro"
  | "flete"
  | "gastos";
export type ModoLinea = "quantity" | "income_percent" | "insured_percent" | "freight";

export type LineaEstructura = {
  clave: string;
  grupo: GrupoCosto;
  clasificacion: Clasificacion;
  nombre: string;
  modo: ModoLinea;
  unidad: string;
  dosis: number | null;
  costoUnitario: number | null;
  porcentaje: number | null;
  orden: number;
};

export type TramoFlete = { desde: number; hasta: number; tarifa: number };

export const TRAMOS_FLETE_CORTO: TramoFlete[] = [
  { desde: 0, hasta: 10, tarifa: 8100 },
  { desde: 11, hasta: 15, tarifa: 8769.59 },
  { desde: 16, hasta: 20, tarifa: 9824.8 },
  { desde: 21, hasta: 25, tarifa: 10865.99 },
  { desde: 26, hasta: 30, tarifa: 11941.56 },
  { desde: 31, hasta: 35, tarifa: 12836.38 },
  { desde: 36, hasta: 40, tarifa: 13576.76 },
  { desde: 41, hasta: 45, tarifa: 14343.45 },
  { desde: 46, hasta: 50, tarifa: 15139.84 },
  { desde: 51, hasta: 55, tarifa: 15856.46 },
  { desde: 56, hasta: 60, tarifa: 16520.9 },
  { desde: 61, hasta: 65, tarifa: 17204.85 },
  { desde: 66, hasta: 70, tarifa: 17907.46 },
  { desde: 71, hasta: 75, tarifa: 18633.84 },
  { desde: 76, hasta: 80, tarifa: 19386.1 },
  { desde: 81, hasta: 85, tarifa: 20167.21 },
  { desde: 86, hasta: 90, tarifa: 20979.3 },
  { desde: 91, hasta: 95, tarifa: 21826.66 },
  { desde: 96, hasta: 100, tarifa: 22711.67 },
  { desde: 170, hasta: 170, tarifa: 34000 },
];

export const TC_REFERENCIA = 1618;
export const KM_CORTOS_DEFAULT = 15;
export const FLETE_LARGO_DEFAULT = 29925;

export const REFERENCIA: Record<CultivoClave, { nombre: string; rindeQq: number; precioQq: number; seguro: number }> = {
  maiz: { nombre: "Maíz", rindeQq: 110, precioQq: 20, seguro: 2.8 },
  soja: { nombre: "Soja Enlist", rindeQq: 45, precioQq: 34, seguro: 3.9 },
  trigo: { nombre: "Trigo", rindeQq: 40, precioQq: 22.5, seguro: 3.4 },
};

export const ETIQUETA_CLASIFICACION: Record<Clasificacion, string> = {
  semilla: "Semilla",
  agroquimicos: "Agroquímicos",
  coadyuvantes: "Coadyuvantes",
  fertilizantes: "Fertilizantes",
  labores: "Labores",
  seguro: "Seguro",
  flete: "Flete",
  gastos: "Gastos",
};

export const ETIQUETA_GRUPO: Record<GrupoCosto, string> = {
  direct: "Costos directos",
  commercial: "Gastos de comercialización",
};

export function claveCultivo(nombre: string): CultivoClave | null {
  const limpio = nombre
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (limpio.includes("maiz")) return "maiz";
  if (limpio.includes("soja")) return "soja";
  if (limpio.includes("trigo")) return "trigo";
  return null;
}

export function tarifaFleteCorto(km: number, tramos: TramoFlete[] = TRAMOS_FLETE_CORTO): number | null {
  if (!Number.isFinite(km) || km < 0) return null;
  const ordenados = [...tramos].sort((a, b) => a.desde - b.desde);
  let tarifa: number | null = null;
  for (const tramo of ordenados) {
    if (km + 1e-9 >= tramo.desde) tarifa = tramo.tarifa;
  }
  return tarifa;
}

export function ingresoPorHa(rindeQq: number, precioQq: number): number {
  return rindeQq * precioQq;
}

export function costoSeguroHa(rindeQq: number, precioQq: number, tasaPorciento: number): number {
  return ingresoPorHa(rindeQq, precioQq) * (tasaPorciento / 100);
}

export function costoPorcentajeHa(rindeQq: number, precioQq: number, tasaPorciento: number): number {
  return costoSeguroHa(rindeQq, precioQq, tasaPorciento);
}

export function costoCantidadHa(dosis: number, costoUnitario: number): number {
  return dosis * costoUnitario;
}

export function tarifaCortoUsada(km: number, tramos: TramoFlete[] = TRAMOS_FLETE_CORTO, manualArsTn?: number | null): number | null {
  if (manualArsTn != null) {
    if (!Number.isFinite(manualArsTn) || manualArsTn < 0) return null;
    return manualArsTn;
  }
  return tarifaFleteCorto(km, tramos);
}

export function desgloseFlete(input: {
  km: number;
  tramos?: TramoFlete[];
  largoArsTn: number;
  tc: number;
  rindeQq: number;
  cortoArsTn?: number | null;
}) {
  const corto = tarifaCortoUsada(input.km, input.tramos, input.cortoArsTn);
  if (corto == null || !(input.tc > 0) || input.largoArsTn < 0 || input.rindeQq < 0) return null;
  const usdTnCorto = corto / input.tc;
  const usdTnLargo = input.largoArsTn / input.tc;
  const toneladas = input.rindeQq / 10;
  return {
    tarifaCortoArsTn: corto,
    usdTnCorto,
    usdTnLargo,
    usdHaCorto: usdTnCorto * toneladas,
    usdHaLargo: usdTnLargo * toneladas,
    usdHa: (usdTnCorto + usdTnLargo) * toneladas,
  };
}

export function textoResumenFlete(input: { km: number; usdTnCorto: number; usdTnLargo: number }) {
  const numero = (valor: number) => new Intl.NumberFormat("es-AR", { maximumFractionDigits: 3 }).format(valor);
  return {
    corto: `Corto ${numero(input.km)} km · ${numero(input.usdTnCorto)} USD/tn`,
    largo: `Largo · ${numero(input.usdTnLargo)} USD/tn`,
  };
}

export function usdHaLinea(
  linea: Pick<LineaEstructura, "modo" | "dosis" | "costoUnitario" | "porcentaje">,
  contexto: { rindeQq: number; precioQq: number; fleteUsdHa: number },
): number | null {
  if (linea.modo === "quantity") {
    if (linea.dosis == null || linea.costoUnitario == null) return null;
    return costoCantidadHa(linea.dosis, linea.costoUnitario);
  }
  if (linea.modo === "income_percent" || linea.modo === "insured_percent") {
    if (linea.porcentaje == null) return null;
    return costoPorcentajeHa(contexto.rindeQq, contexto.precioQq, linea.porcentaje);
  }
  return contexto.fleteUsdHa;
}

export type ResultadoEstructura = {
  ingresoHa: number;
  directosHa: number;
  comercialHa: number;
  totalHa: number;
  margenHa: number;
  resultadoHa: number;
  indiferenciaDirectoQq: number | null;
  indiferenciaQq: number | null;
  filas: { clave: string; usdHa: number }[];
};

export function calcularEstructura(input: {
  lineas: LineaEstructura[];
  rindeQq: number;
  precioQq: number;
  fleteUsdHa: number;
  extraFijoHa?: number;
}): ResultadoEstructura {
  const filas = input.lineas.map((linea) => ({
    clave: linea.clave,
    grupo: linea.grupo,
    modo: linea.modo,
    usdHa: usdHaLinea(linea, { rindeQq: input.rindeQq, precioQq: input.precioQq, fleteUsdHa: input.fleteUsdHa }) ?? 0,
  }));
  const directosHa = filas.filter((fila) => fila.grupo === "direct").reduce((suma, fila) => suma + fila.usdHa, 0);
  const comercialHa = filas.filter((fila) => fila.grupo === "commercial").reduce((suma, fila) => suma + fila.usdHa, 0);
  const ingresoHa = ingresoPorHa(input.rindeQq, input.precioQq);
  const margenHa = ingresoHa - directosHa;
  const extraHa = input.extraFijoHa ?? 0;
  return {
    ingresoHa,
    directosHa,
    comercialHa,
    totalHa: directosHa + comercialHa,
    margenHa,
    resultadoHa: margenHa - comercialHa - extraHa,
    indiferenciaDirectoQq: rindeIndiferencia(input, filas, "directos"),
    indiferenciaQq: rindeIndiferencia(input, filas, "totales"),
    filas,
  };
}

function rindeIndiferencia(
  input: {
    lineas: LineaEstructura[];
    rindeQq: number;
    precioQq: number;
    fleteUsdHa: number;
    extraFijoHa?: number;
  },
  filas: { clave: string; grupo: GrupoCosto; modo: ModoLinea; usdHa: number }[],
  base: "directos" | "totales",
): number | null {
  const delGrupo = base === "directos" ? filas.filter((fila) => fila.grupo === "direct") : filas;
  const fijo = delGrupo.filter((fila) => fila.modo === "quantity").reduce((suma, fila) => suma + fila.usdHa, 0);
  const extra = base === "totales" ? (input.extraFijoHa ?? 0) : 0;
  const variable = delGrupo
    .filter((fila) => fila.modo === "income_percent" || fila.modo === "insured_percent")
    .reduce((suma, fila) => suma + (input.lineas.find((linea) => linea.clave === fila.clave)?.porcentaje ?? 0), 0);
  const hayFlete = base === "totales" && input.lineas.some((linea) => linea.modo === "freight");
  const fletePorQq = input.rindeQq > 0 ? input.fleteUsdHa / input.rindeQq : 0;
  const denominador = input.precioQq * (1 - variable / 100) - (hayFlete ? fletePorQq : 0);
  return denominador > 0 ? (fijo + extra) / denominador : null;
}

function linea(
  orden: number,
  grupo: GrupoCosto,
  clasificacion: Clasificacion,
  nombre: string,
  unidad: string,
  dosis: number,
  costo: number,
): LineaEstructura {
  return {
    clave: `${grupo}-${orden}`,
    grupo,
    clasificacion,
    nombre,
    modo: "quantity",
    unidad,
    dosis,
    costoUnitario: costo,
    porcentaje: null,
    orden,
  };
}

function porcentaje(
  orden: number,
  grupo: GrupoCosto,
  clasificacion: Clasificacion,
  nombre: string,
  modo: "income_percent" | "insured_percent",
  tasa: number,
): LineaEstructura {
  return {
    clave: `${grupo}-${orden}`,
    grupo,
    clasificacion,
    nombre,
    modo,
    unidad: "%",
    dosis: null,
    costoUnitario: null,
    porcentaje: tasa,
    orden,
  };
}

export function plantilla(cultivo: CultivoClave): LineaEstructura[] {
  if (cultivo === "maiz") {
    return [
      linea(1, "direct", "semilla", "HIBRIDO", "Bolsa", 1, 160),
      linea(2, "direct", "agroquimicos", "Glifosato", "Lts", 4, 4.7),
      linea(3, "direct", "agroquimicos", "Dicamba", "Lts", 0.2, 7.48),
      linea(4, "direct", "agroquimicos", "2-4 D EHE", "Lts", 1.5, 5.06),
      linea(5, "direct", "agroquimicos", "Atrazina", "Lts", 2, 3.41),
      linea(6, "direct", "agroquimicos", "Acuron", "Lts", 1, 38.5),
      linea(7, "direct", "agroquimicos", "S-Metolacor", "Lts", 1.2, 6.38),
      linea(8, "direct", "agroquimicos", "Lambdacialotrina SC", "Lts", 0.1, 17),
      linea(9, "direct", "fertilizantes", "UREA", "kg", 250, 0.616),
      linea(10, "direct", "fertilizantes", "Arrancador (12-40-0-5-1)", "kg", 70, 1.124),
      linea(11, "direct", "labores", "Siembra", "ha", 1, 75),
      linea(12, "direct", "labores", "Pulverizadora", "ha", 3, 7),
      porcentaje(13, "direct", "labores", "Cosecha", "income_percent", 8),
      porcentaje(14, "direct", "seguro", "Seguro", "insured_percent", 2.8),
      { ...porcentaje(15, "commercial", "flete", "Flete corto + largo", "income_percent", 0), modo: "freight", porcentaje: null, unidad: "tn" },
      porcentaje(16, "commercial", "gastos", "Gastos gen. 1,5% + Comisión Vta 2%", "income_percent", 3.5),
    ];
  }
  if (cultivo === "soja") {
    return [
      linea(1, "direct", "semilla", "Semilla", "Bolsa", 1.5, 40),
      linea(2, "direct", "agroquimicos", "Glifosato", "Lts", 4, 4.7),
      linea(3, "direct", "agroquimicos", "2-4 D EHE", "Lts", 1.5, 5.06),
      linea(4, "direct", "agroquimicos", "Diclosulam", "grs", 30, 0.165),
      linea(5, "direct", "agroquimicos", "Atrazina", "Lts", 2, 3.41),
      linea(6, "direct", "agroquimicos", "FIERCE", "Lts", 0.6, 61.6),
      linea(7, "direct", "agroquimicos", "EMPIRIC", "Lts", 2, 5.04),
      linea(8, "direct", "agroquimicos", "GLUFOSINATO", "Lts", 2, 3.8),
      linea(9, "direct", "agroquimicos", "CLETODIM", "Lts", 2, 7.15),
      linea(10, "direct", "agroquimicos", "Clorantra", "Lts", 0.04, 40),
      linea(11, "direct", "agroquimicos", "Imida-Lambda", "ha", 0.3, 14),
      linea(12, "direct", "agroquimicos", "Fungicida", "Lts", 0.5, 14),
      linea(13, "direct", "coadyuvantes", "METILADO", "Lts", 2, 2.57),
      linea(14, "direct", "coadyuvantes", "Full tec max", "Lts", 0.2, 29),
      linea(15, "direct", "fertilizantes", "Arrancador (12-40-0-5-1)", "kg", 60, 1.124),
      linea(16, "direct", "labores", "Siembra", "ha", 1, 70),
      linea(17, "direct", "labores", "Pulverizadora", "ha", 5, 7),
      porcentaje(18, "direct", "labores", "Cosecha", "income_percent", 8),
      porcentaje(19, "direct", "seguro", "Seguro", "insured_percent", 3.9),
      { ...porcentaje(20, "commercial", "flete", "Flete corto + largo", "income_percent", 0), modo: "freight", porcentaje: null, unidad: "tn" },
      porcentaje(21, "commercial", "gastos", "Gastos gen. 1% + Comisión Vta 2%", "income_percent", 3),
    ];
  }
  return [
    linea(1, "direct", "semilla", "Semilla", "Kg", 150, 0.183),
    linea(2, "direct", "agroquimicos", "Glifosato", "Lts", 2, 5.02),
    linea(3, "direct", "agroquimicos", "2-4 D EHE", "Lts", 1, 5.06),
    linea(4, "direct", "agroquimicos", "Dicamba", "Lts", 0.2, 7.92),
    linea(5, "direct", "agroquimicos", "Metsulfurón", "grs", 10, 0.041),
    linea(6, "direct", "agroquimicos", "Curasemilla", "Lts", 0.2, 17.8),
    linea(7, "direct", "agroquimicos", "Coadyuvante", "Lts", 0.4, 29),
    linea(8, "direct", "agroquimicos", "Imida-lambda", "Lts", 0.25, 15),
    linea(9, "direct", "agroquimicos", "Fungicida", "Kg", 0.5, 14),
    linea(10, "direct", "fertilizantes", "UREA", "Kg", 200, 0.617),
    linea(11, "direct", "fertilizantes", "Arrancador (12-40-0-5-1)", "Kg", 80, 1.124),
    linea(12, "direct", "labores", "Siembra", "ha", 1, 70),
    linea(13, "direct", "labores", "Pulverizadora", "ha", 3, 7),
    linea(14, "direct", "labores", "Cosecha", "ha", 3.2, 21),
    porcentaje(15, "direct", "seguro", "Seguro", "insured_percent", 3.4),
    { ...porcentaje(16, "commercial", "flete", "Flete corto + largo", "income_percent", 0), modo: "freight", porcentaje: null, unidad: "tn" },
    porcentaje(17, "commercial", "gastos", "Gastos gen. + Comisión Vta", "income_percent", 3),
  ];
}

export function validarLinea(input: {
  nombre: string;
  grupo: string;
  clasificacion: string;
  modo: string;
  unidad: string;
  dosis: string;
  costoUnitario: string;
  porcentaje: string;
}): { ok: true; valor: Omit<LineaEstructura, "clave" | "orden"> } | { ok: false; mensaje: string } {
  const nombre = input.nombre.trim();
  if (!nombre) return { ok: false, mensaje: "El nombre del ítem es obligatorio." };
  if (input.grupo !== "direct" && input.grupo !== "commercial") return { ok: false, mensaje: "Elegí el tipo de costo." };
  if (!(input.clasificacion in ETIQUETA_CLASIFICACION)) return { ok: false, mensaje: "Elegí la clasificación." };
  if (!["quantity", "income_percent", "insured_percent", "freight"].includes(input.modo)) {
    return { ok: false, mensaje: "Elegí cómo se calcula el ítem." };
  }
  const modo = input.modo as ModoLinea;
  const numero = (raw: string) => {
    const valor = Number(raw.trim().replace(",", "."));
    return Number.isFinite(valor) ? valor : null;
  };
  if (modo === "quantity") {
    const dosis = numero(input.dosis);
    const costo = numero(input.costoUnitario);
    if (dosis == null || dosis <= 0) return { ok: false, mensaje: "La dosis por hectárea tiene que ser mayor que cero." };
    if (costo == null || costo < 0) return { ok: false, mensaje: "El costo unitario no puede ser negativo." };
    return { ok: true, valor: { grupo: input.grupo, clasificacion: input.clasificacion as Clasificacion, nombre, modo, unidad: input.unidad.trim() || "u", dosis, costoUnitario: costo, porcentaje: null } };
  }
  if (modo === "freight") {
    return { ok: true, valor: { grupo: "commercial", clasificacion: "flete", nombre, modo, unidad: "tn", dosis: null, costoUnitario: null, porcentaje: null } };
  }
  const tasa = numero(input.porcentaje);
  if (tasa == null || tasa <= 0 || tasa > 100) return { ok: false, mensaje: "El porcentaje tiene que estar entre 0 y 100." };
  return {
    ok: true,
    valor: {
      grupo: input.grupo,
      clasificacion: input.clasificacion as Clasificacion,
      nombre,
      modo,
      unidad: "%",
      dosis: null,
      costoUnitario: null,
      porcentaje: tasa,
    },
  };
}
