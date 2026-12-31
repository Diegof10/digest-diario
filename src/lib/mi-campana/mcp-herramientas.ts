import { calculateBreakEvenPrice, calculateBreakEvenYield } from "@/lib/economics/break-even";
import { convertARSToUSD } from "@/lib/economics/conversions";
import type { BaseEquilibrio } from "@/lib/economics/types";
import { lotesConEstructura } from "@/lib/mi-campana/cargar-campana";
import {
  campanaTieneVentas,
  NOTA_ESTIMADO_INTACTO,
  posicionesCampana,
  resumenPosicion,
} from "@/lib/mi-campana/comercializacion";
import { calcularEstructura, desgloseFlete } from "@/lib/mi-campana/estructura";
import { bloqueRt54, presentarUsd, rt54DeFilas } from "@/lib/mi-campana/estado-resultados";
import { flujoDeCarga } from "@/lib/mi-campana/finanzas";
import { AJUSTE_BASE } from "@/lib/mi-campana/simulador";
import { armarResultados } from "@/lib/mi-campana/operacion";
import { tableroCampana } from "@/lib/mi-campana/resumen";
import { simularCampana, type LoteSimulable, type ModoSimulacion } from "@/lib/mi-campana/simulador";
import type { CargaCampana } from "@/lib/mi-campana/armar-carga";
import type { CampanaListaMcp, CotizacionMcp } from "@/lib/mi-campana/mcp-datos";

export const HERRAMIENTAS_MCP = [
  "list_campaigns",
  "get_campaign",
  "get_campaign_summary",
  "get_crop_profitability",
  "get_costs",
  "get_commercialization_position",
  "get_market_prices",
  "calculate_break_even_yield",
  "calculate_break_even_price",
  "simulate_crop_scenario",
  "compare_crops",
] as const;

export function listarCampanasMcp(campanas: CampanaListaMcp[]) {
  return {
    campanas: campanas.map((campana) => ({
      id: campana.id,
      nombre: campana.nombre,
      estado: campana.estado,
      superficieHa: campana.superficie,
      cultivos: campana.cultivos,
      inicio: campana.inicio,
      fin: campana.fin,
      moneda: campana.moneda,
    })),
  };
}

export function detalleCampanaMcp(carga: CargaCampana) {
  return {
    id: carga.campana.id,
    nombre: carga.campana.nombre,
    estado: carga.campana.estado,
    inicio: carga.campana.inicio,
    fin: carga.campana.fin,
    moneda: carga.campana.moneda,
    tipoCambioA3500: carga.tasaGeneral,
    campos: [...new Set(carga.lotes.map((lote) => lote.campo).filter(Boolean))],
    lotes: carga.lotes.map((lote) => ({
      id: lote.id,
      nombre: lote.nombre,
      campo: lote.campo,
      hectareas: lote.hectareas,
      tenencia: lote.tenencia,
      cultivo: lote.cultivo,
      cropId: lote.cropId,
      rindeQqHa: lote.rindeQqHa,
      precio: lote.precio,
      monedaPrecio: lote.monedaPrecio,
    })),
    supuestos: {
      preciosEnPesos: carga.planesArs,
      ventasRegistradas: carga.ventas.length,
    },
  };
}

export function resumenCampanaMcp(carga: CargaCampana) {
  const tablero = tableroCampana(carga.lotes, carga.comercial);
  const numeros = tablero.numeros;
  const hay = numeros.ingresos != null && numeros.directos != null && numeros.alquiler != null && numeros.comercializacion != null && numeros.indirectos != null && numeros.hectareas != null;
  const flujo = flujoDeCarga(carga);
  const rt54 = hay
    ? bloqueRt54({
        ingresos: numeros.ingresos!,
        directos: numeros.directos!,
        alquiler: numeros.alquiler!,
        comercializacion: numeros.comercializacion!,
        indirectos: numeros.indirectos!,
        hectareas: numeros.hectareas!,
        resultadoFinanciero: flujo.resultadoFinancieroUsd,
      })
    : null;
  const posiciones = posicionesCampana(carga.comercial.lotesCampana ?? carga.lotes, carga.ventas, carga.tasaGeneral);
  return {
    campana: { id: carga.campana.id, nombre: carga.campana.nombre, estado: carga.campana.estado },
    hectareas: numeros.hectareas,
    moneda: "USD",
    rt54: rt54
      ? {
          ...rt54,
          montos: {
            ingresos: presentarUsd(rt54.ingresos),
            costosProduccion: presentarUsd(rt54.costosProduccion),
            resultadoBruto: presentarUsd(rt54.resultadoBruto),
            gastosComercializacion: presentarUsd(rt54.gastosComercializacion),
            gastosAdministracion: presentarUsd(rt54.gastosAdministracion),
            resultadoOperativo: presentarUsd(rt54.resultadoOperativo),
            resultadoFinanciero: presentarUsd(rt54.resultadoFinanciero),
            resultadoAntesImpuestos: presentarUsd(rt54.resultadoAntesImpuestos),
          },
        }
      : null,
    finanzas: {
      resultadoFinanciero: flujo.resultadoFinancieroUsd,
      picoNecesidadCaja: flujo.kpis.picoNecesidadUsd,
      picoNecesidadMes: flujo.kpis.picoNecesidadMes,
      mesCritico: flujo.kpis.mesCritico,
      costoFinancieroUsdHa: flujo.kpis.costoFinancieroUsdHa,
      saldoFinal: flujo.kpis.saldoFinalUsd,
      mesCobroStock: flujo.mesCobroStock,
    },
    comercializacion: campanaTieneVentas(carga.ventas)
      ? {
          nota: NOTA_ESTIMADO_INTACTO,
          estimado: tablero.comparacion
            ? { ingresos: tablero.comparacion.estimadoIngresos, resultado: tablero.comparacion.estimadoResultado }
            : null,
          proyectado: tablero.comparacion
            ? { ingresos: tablero.comparacion.proyectadoIngresos, resultado: tablero.comparacion.proyectadoResultado }
            : null,
          desvio: tablero.comparacion
            ? { ingresos: tablero.comparacion.desvioIngresos, resultado: tablero.comparacion.desvioResultado, pct: tablero.comparacion.desvioPct }
            : null,
          posicion: resumenPosicion(posiciones),
        }
      : { nota: NOTA_ESTIMADO_INTACTO, ventas: 0 },
  };
}

export function rentabilidadCultivosMcp(carga: CargaCampana, cultivo?: string | null) {
  const calculo = armarResultados(lotesConEstructura(carga.lotes));
  const filas = cultivo
    ? calculo.filas.filter((fila) => mismoCultivo(fila.cultivo, cultivo) || fila.id === cultivo)
    : calculo.filas;
  const grupos = new Map<string, typeof filas>();
  for (const fila of filas) {
    const actual = grupos.get(fila.cultivo) ?? [];
    actual.push(fila);
    grupos.set(fila.cultivo, actual);
  }
  return {
    avisos: calculo.avisos,
    moneda: "USD",
    cultivos: [...grupos.entries()].map(([cultivoNombre, lotes]) => {
      const rt54 = rt54DeFilas(lotes);
      return {
        cultivo: cultivoNombre,
        hectareas: rt54 ? lotes.reduce((suma, fila) => suma + fila.hectareas, 0) : 0,
        rt54,
        resultadoOperativo: rt54 ? presentarUsd(rt54.resultadoOperativo) : null,
        lotes: lotes.map((fila) => ({
          lote: fila.nombre,
          campo: fila.campo,
          cultivo: fila.cultivo,
          hectareas: fila.hectareas,
          rt54: rt54DeFilas([fila]),
        })),
      };
    }),
  };
}

export function costosCampanaMcp(carga: CargaCampana) {
  const lotes = lotesConEstructura(carga.lotes);
  const calculo = armarResultados(lotes);
  return {
    avisos: calculo.avisos,
    lotes: carga.lotes.map((lote) => {
      const resultado = calculo.filas.find((fila) => fila.id === lote.id);
      const estructura = lote.estructura;
      const precioUsd = precioUsdLote(lote);
      const flete =
        estructura && lote.rindeQqHa != null
          ? desgloseFlete({
              km: estructura.km,
              tramos: estructura.tramos,
              largoArsTn: estructura.largo,
              tc: estructura.tc,
              rindeQq: lote.rindeQqHa,
              cortoArsTn: estructura.cortoArsTn,
            })
          : null;
      const rubros =
        estructura && lote.rindeQqHa != null && precioUsd != null
          ? calcularEstructura({
              lineas: estructura.lineas,
              rindeQq: lote.rindeQqHa,
              precioQq: precioUsd / 10,
              fleteUsdHa: flete?.usdHa ?? 0,
            }).filas
          : [];
      return {
        id: lote.id,
        nombre: lote.nombre,
        cultivo: lote.cultivo,
        hectareas: lote.hectareas,
        directosUsd: resultado?.directos ?? null,
        comercializacionUsd: resultado?.comercializacion ?? null,
        alquilerUsd: resultado?.alquiler ?? null,
        indirectosUsd: resultado?.indirectos ?? null,
        fleteUsdHa: flete?.usdHa ?? null,
        rubros,
      };
    }),
  };
}

export function posicionComercialMcp(carga: CargaCampana, cultivo?: string | null) {
  const posiciones = posicionesCampana(carga.comercial.lotesCampana ?? carga.lotes, carga.ventas, carga.tasaGeneral).filter(
    (fila) => !cultivo || mismoCultivo(fila.cultivo, cultivo) || fila.cropId === cultivo,
  );
  return {
    nota: NOTA_ESTIMADO_INTACTO,
    cultivos: posiciones.map((fila) => ({
      cropId: fila.cropId,
      cultivo: fila.cultivo,
      produccionTn: fila.produccionTn,
      cerradoTn: fila.conPrecioCerradoTn,
      aFijarTn: fila.aFijarSinPrecioTn,
      disponibleTn: fila.remanenteTn,
      precioPromedioPonderadoUsdTn: fila.precioPromedioPonderadoUsdTn,
      precioPromedioCerradoUsdTn: fila.precioPromedioCerradoUsdTn,
      precioProyectadoUsdTn: fila.precioProyectadoUsdTn,
      precioPresupuestadoUsdTn: fila.precioMercadoUsdTn,
      mtmUsd: fila.remanenteMtmUsd,
      estimadoUsd: fila.ingresoEstimadoUsd,
      realizadoUsd: fila.ingresoRealizadoUsd,
      proyectadoUsd: fila.ingresoProyectadoUsd,
      desvioUsd: fila.desvioUsd,
    })),
    resumen: resumenPosicion(posiciones),
  };
}

export function preciosMercadoMcp(cotizaciones: CotizacionMcp[], errores: string[]) {
  return { cotizaciones, errores };
}

export function rindeIndiferenciaMcp(carga: CargaCampana, input: { cultivo?: string | null; base?: BaseEquilibrio | null }) {
  const base = input.base === "directos" ? "directos" : "totales";
  const agregado = agregarCultivo(carga, input.cultivo);
  if (!agregado) return { error: "No hay un cultivo con rinde, precio y costos para calcular el equilibrio." };
  const rindeQqHa = calculateBreakEvenYield(agregado.directosHa, agregado.totalesHa, agregado.precioUsdT, base);
  return {
    cultivo: agregado.cultivo,
    base,
    rindeIndiferenciaQqHa: rindeQqHa,
    precioUsdT: agregado.precioUsdT,
    costosDirectosUsdHa: agregado.directosHa,
    costosTotalesUsdHa: agregado.totalesHa,
  };
}

export function precioIndiferenciaMcp(carga: CargaCampana, input: { cultivo?: string | null; base?: BaseEquilibrio | null }) {
  const base = input.base === "directos" ? "directos" : "totales";
  const agregado = agregarCultivo(carga, input.cultivo);
  if (!agregado) return { error: "No hay un cultivo con rinde, precio y costos para calcular el equilibrio." };
  const costoPorHa = base === "directos" ? agregado.directosHa : agregado.totalesHa;
  const precioUsdT = calculateBreakEvenPrice(costoPorHa, agregado.toneladasHa);
  return {
    cultivo: agregado.cultivo,
    base,
    precioIndiferenciaUsdT: precioUsdT,
    toneladasHa: agregado.toneladasHa,
    costoUsdHa: costoPorHa,
  };
}

export function simularEscenarioMcp(
  carga: CargaCampana,
  input: {
    cultivo?: string | null;
    modo?: "estimado" | "posicion_actual" | null;
    rindePct?: number | null;
    precioPct?: number | null;
    costosPct?: number | null;
  },
) {
  const modo: ModoSimulacion = input.modo === "posicion_actual" ? "posicion" : "estimado";
  const lotes = filtrarLotes(carga.lotes, input.cultivo);
  if (lotes.length === 0) return { error: "No hay lotes para simular con ese cultivo." };
  const ajuste = {
    rindePct: input.rindePct ?? 0,
    precioPct: input.precioPct ?? 0,
    costosPct: input.costosPct ?? 0,
  };
  const estimado = simularCampana(lotes, AJUSTE_BASE, carga.comercial, modo);
  const simulado = simularCampana(lotes, ajuste, carga.comercial, modo);
  const rt54Estimado = rt54DeFilas(estimado.filas);
  const rt54Simulado = rt54DeFilas(simulado.filas);
  return {
    modo: input.modo === "posicion_actual" ? "posicion_actual" : "estimado",
    ajuste,
    moneda: "USD",
    avisos: simulado.avisos,
    estimado: rt54Estimado,
    simulado: rt54Simulado,
    diferencia:
      rt54Estimado && rt54Simulado
        ? {
            ingresos: rt54Simulado.ingresos - rt54Estimado.ingresos,
            costosProduccion: rt54Simulado.costosProduccion - rt54Estimado.costosProduccion,
            resultadoBruto: rt54Simulado.resultadoBruto - rt54Estimado.resultadoBruto,
            gastosComercializacion: rt54Simulado.gastosComercializacion - rt54Estimado.gastosComercializacion,
            gastosAdministracion: rt54Simulado.gastosAdministracion - rt54Estimado.gastosAdministracion,
            resultadoOperativo: rt54Simulado.resultadoOperativo - rt54Estimado.resultadoOperativo,
          }
        : null,
    totales: simulado.totales,
  };
}

export function compararCultivosMcp(carga: CargaCampana) {
  const rentabilidad = rentabilidadCultivosMcp(carga);
  return {
    avisos: rentabilidad.avisos,
    cultivos: [...rentabilidad.cultivos]
      .sort((a, b) => {
        const porHa = (fila: (typeof rentabilidad.cultivos)[number]) =>
          fila.rt54 && fila.hectareas > 0 ? fila.rt54.resultadoOperativo / fila.hectareas : -Infinity;
        return porHa(b) - porHa(a);
      })
      .map((fila) => ({
        cultivo: fila.cultivo,
        hectareas: fila.hectareas,
        rt54: fila.rt54,
        resultadoOperativo: fila.resultadoOperativo,
        resultadoUsdHa: fila.rt54 && fila.hectareas > 0 ? fila.rt54.resultadoOperativo / fila.hectareas : null,
      })),
  };
}

function filtrarLotes(lotes: LoteSimulable[], cultivo?: string | null): LoteSimulable[] {
  if (!cultivo) return lotes;
  return lotes.filter((lote) => (lote.cultivo && mismoCultivo(lote.cultivo, cultivo)) || lote.cropId === cultivo);
}

function agregarCultivo(carga: CargaCampana, cultivo?: string | null) {
  const calculo = armarResultados(lotesConEstructura(filtrarLotes(carga.lotes, cultivo)));
  if (calculo.filas.length === 0) return null;
  const hectareas = calculo.filas.reduce((suma, fila) => suma + fila.hectareas, 0);
  if (!(hectareas > 0)) return null;
  const ingreso = calculo.filas.reduce((suma, fila) => suma + fila.ingreso, 0);
  const directos = calculo.filas.reduce((suma, fila) => suma + fila.directos, 0);
  const comercializacion = calculo.filas.reduce((suma, fila) => suma + fila.comercializacion, 0);
  const alquiler = calculo.filas.reduce((suma, fila) => suma + fila.alquiler, 0);
  const indirectos = calculo.filas.reduce((suma, fila) => suma + fila.indirectos, 0);
  const lotes = filtrarLotes(carga.lotes, cultivo);
  const toneladas = lotes.reduce((suma, lote) => {
    if (lote.hectareas == null || lote.rindeQqHa == null) return suma;
    return suma + (lote.hectareas * lote.rindeQqHa) / 10;
  }, 0);
  if (!(toneladas > 0) || !(ingreso > 0)) return null;
  return {
    cultivo: cultivo?.trim() || (calculo.filas.length === 1 ? calculo.filas[0].cultivo : "campaña"),
    precioUsdT: ingreso / toneladas,
    toneladasHa: toneladas / hectareas,
    directosHa: (directos + comercializacion) / hectareas,
    totalesHa: (directos + comercializacion + alquiler + indirectos) / hectareas,
  };
}

function precioUsdLote(lote: LoteSimulable): number | null {
  if (lote.precio == null || !lote.monedaPrecio) return null;
  if (lote.monedaPrecio === "USD") return lote.precio;
  if (!lote.tasaPrecio) return null;
  try {
    return convertARSToUSD(lote.precio, lote.tasaPrecio);
  } catch {
    return null;
  }
}

function mismoCultivo(nombre: string, pedido: string): boolean {
  return nombre.trim().toLowerCase() === pedido.trim().toLowerCase();
}
