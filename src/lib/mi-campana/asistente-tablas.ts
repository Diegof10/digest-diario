import { presentar } from "@/lib/economics/conversions";

export type TablaChat = {
  titulo: string;
  columnas: string[];
  filas: string[][];
};

const CONCEPTOS_RT54 = [
  ["Ingresos brutos", "ingresos"],
  ["(−) Costos de producción", "costosProduccion"],
  ["(=) Resultado bruto", "resultadoBruto"],
  ["(−) Gastos de comercialización", "gastosComercializacion"],
  ["(−) Gastos de administración / estructura", "gastosAdministracion"],
  ["(=) Resultado operativo (EBITDA)", "resultadoOperativo"],
  ["(−) Resultados financieros", "resultadoFinanciero"],
  ["(=) Resultado antes de impuestos", "resultadoAntesImpuestos"],
] as const;

export function usdChat(valor: number | null | undefined): string {
  if (valor == null || !Number.isFinite(valor)) return "s/d";
  const signo = valor < 0 ? "−" : "";
  return `${signo}USD ${presentar(Math.abs(valor), 2)}`;
}

export function numeroChat(valor: number | null | undefined, decimales = 2): string {
  if (valor == null || !Number.isFinite(valor)) return "s/d";
  return presentar(valor, decimales);
}

export function tablasDeHerramienta(nombre: string, resultado: unknown, args: Record<string, unknown> = {}): TablaChat[] {
  if (!resultado || typeof resultado !== "object" || "error" in resultado) return [];
  const dato = resultado as Record<string, unknown>;
  if (nombre === "simulate_crop_scenario") return tablaSimulacion(dato, args);
  if (nombre === "get_campaign_summary") return tablaResumen(dato);
  if (nombre === "get_crop_profitability") return tablaRentabilidad(dato, "Rentabilidad por cultivo");
  if (nombre === "compare_crops") return tablaRentabilidad(dato, "Comparación de cultivos");
  if (nombre === "get_commercialization_position") return tablaPosicion(dato);
  if (nombre === "calculate_break_even_yield") return tablaIndiferencia(dato, "rinde");
  if (nombre === "calculate_break_even_price") return tablaIndiferencia(dato, "precio");
  if (nombre === "get_costs") return tablaCostos(dato);
  return [];
}

export function claveTabla(nombre: string, args: Record<string, unknown>): string {
  return `${nombre}:${JSON.stringify(args)}`;
}

export function payloadParaModelo(nombre: string, resultado: unknown, tablas: TablaChat[]): unknown {
  if (tablas.length === 0) return resultado;
  return {
    herramienta: nombre,
    tablas: tablas.map((tabla) => ({
      titulo: tabla.titulo,
      columnas: tabla.columnas,
      filas: tabla.filas,
    })),
  };
}

export function quitarTablasMarkdown(texto: string): string {
  return texto
    .split("\n")
    .filter((linea) => !linea.trim().startsWith("|"))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function montosDeHerramientas(resultados: unknown[]): Set<string> {
  const montos = new Set<string>();
  const visitar = (valor: unknown) => {
    if (typeof valor === "number" && Number.isFinite(valor)) {
      montos.add(normalizarMonto(valor));
      return;
    }
    if (typeof valor === "string") {
      const numero = leerMonto(valor);
      if (numero != null) montos.add(normalizarMonto(numero));
      return;
    }
    if (Array.isArray(valor)) {
      valor.forEach(visitar);
      return;
    }
    if (valor && typeof valor === "object") Object.values(valor).forEach(visitar);
  };
  resultados.forEach(visitar);
  return montos;
}

export function comentarioConMontosValidos(texto: string, permitidos: Set<string>): string {
  const encontrados = texto.match(/-?USD\s*-?[\d.]+,\d{2}|-?\d{1,3}(?:\.\d{3})*,\d{2}|-?\d+,\d{2}/g) ?? [];
  const invalido = encontrados.some((token) => {
    const numero = leerMonto(token);
    return numero == null || !permitidos.has(normalizarMonto(numero));
  });
  if (invalido) return "Los importes de esta respuesta están en la tabla.";
  return texto;
}

function tablaSimulacion(dato: Record<string, unknown>, args: Record<string, unknown>): TablaChat[] {
  const estimado = dato.estimado as Record<string, number> | null;
  const simulado = dato.simulado as Record<string, number> | null;
  const diferencia = dato.diferencia as Record<string, number> | null;
  if (!estimado || !simulado || !diferencia) return [];
  const ajuste = (dato.ajuste ?? args) as { rindePct?: number; precioPct?: number; costosPct?: number };
  const titulo = `Simulación · rinde ${numeroChat(ajuste.rindePct ?? 0, 0)} % · precio ${numeroChat(ajuste.precioPct ?? 0, 0)} % · costos ${numeroChat(ajuste.costosPct ?? 0, 0)} %`;
  return [
    {
      titulo,
      columnas: ["Concepto", "Estimado", "Simulado", "Diferencia"],
      filas: CONCEPTOS_RT54.map(([concepto, clave]) => [
        concepto,
        usdChat(estimado[clave]),
        usdChat(simulado[clave]),
        usdChat(diferencia[clave]),
      ]),
    },
  ];
}

function tablaResumen(dato: Record<string, unknown>): TablaChat[] {
  const rt54 = dato.rt54 as Record<string, number> | null;
  if (!rt54) return [];
  const campana = dato.campana as { nombre?: string } | undefined;
  return [
    {
      titulo: campana?.nombre ? `Resumen · ${campana.nombre}` : "Resumen",
      columnas: ["Concepto", "Monto"],
      filas: CONCEPTOS_RT54.map(([concepto, clave]) => [concepto, usdChat(rt54[clave])]),
    },
  ];
}

function tablaRentabilidad(dato: Record<string, unknown>, titulo: string): TablaChat[] {
  const cultivos = Array.isArray(dato.cultivos) ? dato.cultivos : [];
  if (cultivos.length === 0) return [];
  return [
    {
      titulo,
      columnas: ["Cultivo", "ha", "Ingresos brutos", "Resultado bruto", "Resultado operativo"],
      filas: cultivos.map((item) => {
        const fila = item as { cultivo?: string; hectareas?: number; rt54?: Record<string, number> | null };
        return [
          fila.cultivo ?? "s/d",
          numeroChat(fila.hectareas),
          usdChat(fila.rt54?.ingresos),
          usdChat(fila.rt54?.resultadoBruto),
          usdChat(fila.rt54?.resultadoOperativo),
        ];
      }),
    },
  ];
}

function tablaPosicion(dato: Record<string, unknown>): TablaChat[] {
  const cultivos = Array.isArray(dato.cultivos) ? dato.cultivos : [];
  if (cultivos.length === 0) return [];
  return [
    {
      titulo: "Posición comercial",
      columnas: ["Cultivo", "Producción tn", "Cerrado tn", "A fijar tn", "Disponible tn", "Promedio ponderado", "Precio promedio de la proyección"],
      filas: cultivos.map((item) => {
        const fila = item as Record<string, unknown>;
        return [
          String(fila.cultivo ?? "s/d"),
          numeroChat(fila.produccionTn as number),
          numeroChat(fila.cerradoTn as number),
          numeroChat(fila.aFijarTn as number),
          numeroChat(fila.disponibleTn as number),
          usdChat(fila.precioPromedioPonderadoUsdTn as number | null),
          usdChat(fila.precioProyectadoUsdTn as number | null),
        ];
      }),
    },
  ];
}

function tablaIndiferencia(dato: Record<string, unknown>, tipo: "rinde" | "precio"): TablaChat[] {
  return [
    {
      titulo: tipo === "rinde" ? "Rinde de indiferencia" : "Precio de indiferencia",
      columnas: ["Cultivo", "Base", tipo === "rinde" ? "Rinde qq/ha" : "Precio USD/tn"],
      filas: [[
        String(dato.cultivo ?? "s/d"),
        String(dato.base ?? "s/d"),
        tipo === "rinde" ? numeroChat(dato.rindeIndiferenciaQqHa as number) : usdChat(dato.precioIndiferenciaUsdT as number),
      ]],
    },
  ];
}

function tablaCostos(dato: Record<string, unknown>): TablaChat[] {
  const lotes = Array.isArray(dato.lotes) ? dato.lotes : [];
  if (lotes.length === 0) return [];
  return [
    {
      titulo: "Costos por lote",
      columnas: ["Lote", "Cultivo", "Directos", "Comercialización", "Alquiler", "Administración"],
      filas: lotes.map((item) => {
        const fila = item as Record<string, unknown>;
        return [
          String(fila.nombre ?? "s/d"),
          String(fila.cultivo ?? "s/d"),
          usdChat(fila.directosUsd as number | null),
          usdChat(fila.comercializacionUsd as number | null),
          usdChat(fila.alquilerUsd as number | null),
          usdChat(fila.indirectosUsd as number | null),
        ];
      }),
    },
  ];
}

function leerMonto(texto: string): number | null {
  const limpio = texto.replace(/USD/gi, "").replace(/−/g, "-").replace(/\s/g, "");
  if (!/^-?\d{1,3}(?:\.\d{3})*,\d{2}$|^-?\d+,\d{2}$|^-?\d+(?:\.\d+)?$/.test(limpio)) return null;
  const numero = Number(limpio.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(numero) ? numero : null;
}

function normalizarMonto(valor: number): string {
  return (Math.round(valor * 100) / 100).toFixed(2);
}
