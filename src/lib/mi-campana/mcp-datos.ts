import { fetchA3500 } from "@/lib/bcra";
import { cargarCurva } from "@/lib/curva";
import { GRANOS_CURVA, NOMBRE_GRANO, type CurvaSnapshot, type DatoPrecio } from "@/lib/curva-tipos";
import {
  armarCargaCampana,
  campanaDesdeFila,
  type CargaCampana,
  type FilaAsignacion,
  type FilaCampo,
  type FilaCosto,
  type FilaCultivo,
  type FilaFlete,
  type FilaLineaCosto,
  type FilaLote,
  type FilaPlan,
  type FilaTasa,
  type FilaTramo,
  type FilaVenta,
  type FilasCampana,
} from "@/lib/mi-campana/armar-carga";
import { crearClienteAnonimo, supabaseConfigurado } from "@/lib/supabase/anon";

export type CampanaListaMcp = {
  id: string;
  nombre: string;
  estado: string;
  inicio: string | null;
  fin: string | null;
  moneda: string;
  superficie: number;
  cultivos: string[];
};

export type CotizacionMcp = {
  nombre: string;
  precio: number;
  moneda: string;
  unidad: string;
  fuente: string;
  fecha: string;
};

export type FuenteMcp = {
  verificar(hash: string): Promise<boolean>;
  listarCampanas(hash: string): Promise<CampanaListaMcp[] | null>;
  cargarCampana(hash: string, campaignId: string): Promise<CargaCampana | null>;
  precios(): Promise<{ cotizaciones: CotizacionMcp[]; errores: string[] }>;
};

type SnapshotCampana = {
  campana: {
    id: string;
    name: string;
    start_date: string | null;
    end_date: string | null;
    base_currency: string;
    status: string;
  };
  campos: FilaCampo[];
  lotes: FilaLote[];
  cultivos: FilaCultivo[];
  planes: FilaPlan[];
  costos: FilaCosto[];
  asignaciones: FilaAsignacion[];
  tasas: FilaTasa[];
  lineasCosto: FilaLineaCosto[];
  ajustesFlete: FilaFlete[];
  tramosFlete: FilaTramo[];
  ventas: FilaVenta[];
  calendarios?: FilasCampana["calendarios"];
  caja?: FilasCampana["caja"];
  financiamientos?: FilasCampana["financiamientosDb"];
  ventanas?: FilasCampana["ventanasDb"];
};

export function fuenteMcpProduccion(): FuenteMcp {
  return {
    async verificar(hash) {
      const supabase = crearClienteAnonimo();
      const { data, error } = await supabase.rpc("mcp_verificar_token", { p_token_hash: hash });
      if (error) throw new Error("No se pudo validar la clave MCP.");
      return data === true;
    },
    async listarCampanas(hash) {
      const supabase = crearClienteAnonimo();
      const { data, error } = await supabase.rpc("mcp_listar_campanas", { p_token_hash: hash });
      if (error) throw new Error("No se pudieron leer las campañas.");
      if (data == null) return null;
      return (Array.isArray(data) ? data : []).map(campanaListaDesdeJson);
    },
    async cargarCampana(hash, campaignId) {
      const supabase = crearClienteAnonimo();
      const { data, error } = await supabase.rpc("mcp_snapshot_campana", {
        p_token_hash: hash,
        p_campaign_id: campaignId,
      });
      if (error) throw new Error("No se pudo leer la campaña.");
      if (!data || typeof data !== "object") return null;
      const snapshot = data as SnapshotCampana;
      if (!snapshot.campana?.id) return null;
      return armarCargaCampana(campanaDesdeFila(snapshot.campana), {
        campos: snapshot.campos ?? [],
        lotes: snapshot.lotes ?? [],
        cultivos: snapshot.cultivos ?? [],
        planes: snapshot.planes ?? [],
        costos: snapshot.costos ?? [],
        asignaciones: snapshot.asignaciones ?? [],
        tasas: snapshot.tasas ?? [],
        lineasCosto: snapshot.lineasCosto ?? [],
        ajustesFlete: snapshot.ajustesFlete ?? [],
        tramosFlete: snapshot.tramosFlete ?? [],
        ventasDb: snapshot.ventas ?? [],
        calendarios: snapshot.calendarios ?? [],
        caja: snapshot.caja ?? null,
        financiamientosDb: snapshot.financiamientos ?? [],
        ventanasDb: snapshot.ventanas ?? [],
      });
    },
    async precios() {
      return leerPreciosMercado();
    },
  };
}

export function mcpDatosConfigurados(): boolean {
  return supabaseConfigurado();
}

export async function leerPreciosMercado(): Promise<{ cotizaciones: CotizacionMcp[]; errores: string[] }> {
  const errores: string[] = [];
  const cotizaciones: CotizacionMcp[] = [];
  try {
    const curva = await cargarCurva();
    cotizaciones.push(...cotizacionesDesdeCurva(curva));
    errores.push(...curva.errores);
  } catch (error) {
    errores.push(error instanceof Error ? error.message : "No se pudo leer la curva de precios.");
  }
  try {
    const serie = await fetchA3500();
    const ultima = serie.at(-1);
    if (ultima) {
      cotizaciones.push({
        nombre: "Dólar A3500",
        precio: ultima.valor,
        moneda: "ARS",
        unidad: "ARS/USD",
        fuente: ultima.fuente,
        fecha: ultima.fecha,
      });
    }
  } catch (error) {
    errores.push(error instanceof Error ? error.message : "No se pudo leer el A3500.");
  }
  return { cotizaciones, errores };
}

export function cotizacionesDesdeCurva(curva: CurvaSnapshot): CotizacionMcp[] {
  const salida: CotizacionMcp[] = [];
  for (const grano of GRANOS_CURVA) {
    const datos = curva.granos[grano];
    const nombre = NOMBRE_GRANO[grano];
    agregarDato(salida, `${nombre} pizarra`, datos.pizarra, "ARS", "ARS/t");
    agregarDato(salida, `${nombre} mayorista`, datos.mayorista, "ARS", "ARS/t");
    agregarDato(salida, `${nombre} FOB`, datos.fob, "USD", "USD/t");
    agregarDato(salida, `${nombre} FAS`, datos.fas, "USD", "USD/t");
    if (datos.disponibleUsd != null) {
      salida.push({
        nombre: `${nombre} disponible`,
        precio: datos.disponibleUsd,
        moneda: "USD",
        unidad: "USD/t",
        fuente: curva.fuentes.pizarra,
        fecha: datos.pizarra?.fecha ?? curva.armadoEn.slice(0, 10),
      });
    }
    for (const contrato of datos.contratos) {
      salida.push({
        nombre: `${nombre} ${contrato.etiqueta}`,
        precio: contrato.ajusteUsd,
        moneda: "USD",
        unidad: "USD/t",
        fuente: curva.fuentes.ajustes,
        fecha: contrato.fecha,
      });
    }
  }
  return salida;
}

function agregarDato(
  salida: CotizacionMcp[],
  nombre: string,
  dato: DatoPrecio | null,
  moneda: string,
  unidad: string,
) {
  if (!dato) return;
  salida.push({
    nombre,
    precio: dato.valor,
    moneda,
    unidad,
    fuente: dato.fuente,
    fecha: dato.fecha,
  });
}

function campanaListaDesdeJson(fila: unknown): CampanaListaMcp {
  const item = fila && typeof fila === "object" ? (fila as Record<string, unknown>) : {};
  const cultivos = Array.isArray(item.cultivos) ? item.cultivos.filter((nombre): nombre is string => typeof nombre === "string") : [];
  return {
    id: String(item.id ?? ""),
    nombre: String(item.nombre ?? ""),
    estado: String(item.estado ?? "draft"),
    inicio: typeof item.inicio === "string" ? item.inicio : null,
    fin: typeof item.fin === "string" ? item.fin : null,
    moneda: String(item.moneda ?? "USD"),
    superficie: Number(item.superficie ?? 0),
    cultivos,
  };
}
