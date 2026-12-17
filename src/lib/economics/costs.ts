import { convertCostToBaseCurrency } from "./conversions";
import {
  type AsignacionCosto,
  type ClaseCosto,
  type DestinoAsignacion,
  type MetodoAsignacion,
  type Moneda,
  type PartidaCosto,
  type TasaCambio,
  exigirNoNegativo,
  exigirNumero,
  fallo,
} from "./types";

export type GruposCosto = {
  directos: number;
  alquiler: number;
  indirectos: number;
  total: number;
};

function importeEnBase(
  partida: PartidaCosto,
  hectareas: number,
  tasa: TasaCambio | undefined,
): number {
  const convertido = convertCostToBaseCurrency(partida.importe, partida.moneda, "USD", tasa);
  if (convertido < 0) fallo("COSTO_INVALIDO", "El costo no puede ser negativo.");
  if (partida.modo === "por_ha") {
    return convertido * hectareas;
  }
  return convertido;
}

export function agruparCostos(
  partidas: PartidaCosto[],
  hectareas: number,
  tasa?: TasaCambio,
): GruposCosto {
  exigirNoNegativo(hectareas, "SUPERFICIE_INVALIDA", "La superficie no puede ser negativa.");
  const vistos = new Set<string>();
  const origenes = new Set<string>();
  let alquileres = 0;
  const grupos: GruposCosto = { directos: 0, alquiler: 0, indirectos: 0, total: 0 };

  for (const partida of partidas) {
    if (vistos.has(partida.id)) fallo("COSTO_DUPLICADO", "Hay un costo repetido.");
    vistos.add(partida.id);
    if (partida.origenId) origenes.add(partida.origenId);
    if (partida.clase === "alquiler") alquileres += 1;
  }
  if (alquileres > 1) {
    fallo("ALQUILER_DUPLICADO", "El alquiler no se suma dos veces.");
  }
  for (const partida of partidas) {
    if (origenes.has(partida.id)) {
      fallo("COSTO_DUPLICADO", "Un costo distribuido no se suma otra vez con su original.");
    }
  }

  for (const partida of partidas) {
    const totalUsd = importeEnBase(partida, partida.hectareas ?? hectareas, tasa);
    if (partida.clase === "directo") grupos.directos += totalUsd;
    else if (partida.clase === "alquiler") grupos.alquiler += totalUsd;
    else grupos.indirectos += totalUsd;
  }
  grupos.total = grupos.directos + grupos.alquiler + grupos.indirectos;
  return grupos;
}

export function calculateTotalCost(
  partidas: PartidaCosto[],
  hectareas: number,
  tasa?: TasaCambio,
): number {
  return agruparCostos(partidas, hectareas, tasa).total;
}

export function calculateDirectCosts(
  partidas: PartidaCosto[],
  hectareas: number,
  tasa?: TasaCambio,
): number {
  return agruparCostos(partidas, hectareas, tasa).directos;
}

export function calculateOperatingCosts(
  partidas: PartidaCosto[],
  hectareas: number,
  tasa?: TasaCambio,
): number {
  return agruparCostos(partidas, hectareas, tasa).total;
}

export function calculateCostPerHectare(importeTotal: number, hectareas: number): number {
  exigirNoNegativo(importeTotal, "COSTO_INVALIDO", "El costo no puede ser negativo.");
  exigirNumero(hectareas, "SUPERFICIE_INVALIDA", "La superficie no es un número.");
  if (!(hectareas > 0)) {
    fallo("DIVISION_POR_CERO", "La superficie tiene que ser mayor que cero.");
  }
  return importeTotal / hectareas;
}

export function asignarCosto(input: {
  importeOriginal: number;
  moneda: Moneda;
  metodo?: MetodoAsignacion;
  baseHectareas?: number;
  baseProduccionQq?: number;
  destinos: DestinoAsignacion[];
}): AsignacionCosto {
  const metodo = input.metodo ?? "por_hectareas";
  const original = exigirNoNegativo(
    input.importeOriginal,
    "COSTO_INVALIDO",
    "El costo original no puede ser negativo.",
  );
  const asignado = repartir(metodo, original, input);
  const suma = asignado.reduce((acum, fila) => acum + fila.importe, 0);
  if (suma > original) {
    fallo("ASIGNACION_EXCEDE", "Lo asignado no puede superar el costo original.");
  }
  return {
    original,
    moneda: input.moneda,
    metodo,
    asignado,
    otros: original - suma,
  };
}

function repartir(
  metodo: MetodoAsignacion,
  original: number,
  input: { baseHectareas?: number; baseProduccionQq?: number; destinos: DestinoAsignacion[] },
): { destinoId: string; importe: number }[] {
  if (metodo === "directa") {
    if (input.destinos.length !== 1) {
      fallo("ASIGNACION_EXCEDE", "La asignación directa tiene un solo destino.");
    }
    const destino = input.destinos[0];
    const importe = exigirNoNegativo(
      destino.importe ?? Number.NaN,
      "COSTO_INVALIDO",
      "La asignación directa necesita el importe del destino.",
    );
    if (importe > original) {
      fallo("ASIGNACION_EXCEDE", "Lo asignado no puede superar el costo original.");
    }
    return [{ destinoId: destino.id, importe }];
  }

  if (metodo === "porcentaje_manual") {
    const filas = input.destinos.map((destino) => {
      const porcentaje = exigirNoNegativo(
        destino.porcentaje ?? Number.NaN,
        "COSTO_INVALIDO",
        "Cada destino necesita un porcentaje.",
      );
      return { destinoId: destino.id, porcentaje };
    });
    const suma = filas.reduce((acum, fila) => acum + fila.porcentaje, 0);
    if (suma > 100) fallo("ASIGNACION_EXCEDE", "Los porcentajes no pueden superar 100.");
    return filas.map((fila) => ({
      destinoId: fila.destinoId,
      importe: (original * fila.porcentaje) / 100,
    }));
  }

  if (metodo === "por_hectareas") {
    return porBase(original, input.baseHectareas, input.destinos, "hectareas", "SUPERFICIE_INVALIDA");
  }
  return porBase(
    original,
    input.baseProduccionQq,
    input.destinos,
    "produccionQq",
    "RINDE_INVALIDO",
  );
}

function porBase(
  original: number,
  base: number | undefined,
  destinos: DestinoAsignacion[],
  campo: "hectareas" | "produccionQq",
  codigo: string,
): { destinoId: string; importe: number }[] {
  const baseValida = exigirNumero(base ?? Number.NaN, codigo, "La base de distribución es obligatoria.");
  if (!(baseValida > 0)) fallo("DIVISION_POR_CERO", "La base de distribución tiene que ser mayor que cero.");
  const filas = destinos.map((destino) => {
    const peso = exigirNoNegativo(
      destino[campo] ?? Number.NaN,
      codigo,
      "Cada destino necesita su peso en la base.",
    );
    return { destinoId: destino.id, peso };
  });
  const suma = filas.reduce((acum, fila) => acum + fila.peso, 0);
  if (suma > baseValida) {
    fallo("ASIGNACION_EXCEDE", "Los destinos superan la base. El resto no se reparte solo.");
  }
  return filas.map((fila) => ({
    destinoId: fila.destinoId,
    importe: (original * fila.peso) / baseValida,
  }));
}

export function validarAsignacionLote(lote: {
  hectareas: number;
  cultivos: { nombre: string; hectareas: number }[];
}): void {
  exigirNoNegativo(lote.hectareas, "SUPERFICIE_INVALIDA", "La superficie del lote no puede ser negativa.");
  if (lote.cultivos.length > 1) {
    fallo("UN_CULTIVO_POR_LOTE", "Un lote admite un solo cultivo. Para otro cultivo creá otro lote.");
  }
  const asignadas = lote.cultivos.reduce((acum, cultivo) => {
    return acum + exigirNoNegativo(cultivo.hectareas, "SUPERFICIE_INVALIDA", "La superficie asignada no puede ser negativa.");
  }, 0);
  if (asignadas > lote.hectareas) {
    fallo("SUPERFICIE_SUPERADA", "La superficie asignada supera la del lote.");
  }
}

export function costoPorClase(grupos: GruposCosto, clase: ClaseCosto): number {
  if (clase === "directo") return grupos.directos;
  if (clase === "alquiler") return grupos.alquiler;
  return grupos.indirectos;
}
