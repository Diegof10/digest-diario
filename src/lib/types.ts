/** Tipos del digest diario. */

export type EtiquetaDato = "HECHO" | "ÚLTIMO_GUARDADO" | "VACÍO" | "SUPUESTO";

export type SenalMercado = "↑" | "↓" | "→";

export interface CatacTarifa {
  km: number;
  arsPerTon: number;
}

export interface CatacSnapshot {
  ok: boolean;
  mes: string | null;
  mesLabel: string | null;
  mesShort: string | null;
  staleVsCalendar: boolean;
  statusLabel: string;
  pdfUrl: string | null;
  mediaId: number | null;
  tarifas: CatacTarifa[];
  /** ARS/t para el km pedido; null si no hay tarifa o no se pasó km */
  arsPerTon: number | null;
  km: number | null;
  parseOk: boolean;
  parseNote: string;
  fetchedAt: string;
  fuente: "live" | "fallback" | "none";
  /** Fecha de vigencia del último cuadro CATAC publicado (yyyy-mm-dd) */
  vigenteDesde?: string | null;
}

export interface MercadoRow {
  id: string;
  mercado: string;
  producto: string;
  valor: string | null;
  unidad: string | null;
  fuente: string | null;
  hora: string | null;
  etiqueta: EtiquetaDato;
  /** Variación decimal (−0.01 = −1%); null si no hay */
  varPct?: number | null;
  senal?: SenalMercado | null;
  /** Hint ¢/bu u otro detalle */
  extra?: string | null;
  contrato?: string | null;
  /** URL fuente (clima / reportes) */
  url?: string | null;
  /** Fecha del dato publicado (yyyy-mm-dd) */
  fecha?: string | null;
  /** fresco (hoy/último hábil) · viejo (1–3 hábiles) · vencido (>3, sin precio) */
  frescura?: "fresco" | "viejo" | "vencido" | null;
  /** Var diaria "abs · %" vs cierre publicado anterior de la misma fuente */
  varAbs?: string | null;
  /** Conversión a US$/t (plazas en ARS) con BCRA A3500 */
  valorUsd?: string | null;
  /** Tipo de cambio usado en la conversión (fuente + fecha) */
  tc?: string | null;
  prevFecha?: string | null;
  /** Plaza del precio cuando difiere de la de la columna (ej. "Rosario") */
  lugar?: string | null;
}

export interface ClimaEntry {
  country: "AR" | "BR" | "US";
  countryLabel: string;
  bullet: string;
  fuente: string;
  /** Fecha de referencia de la fuente (ej. ago-2026, 10/9/2026) */
  fecha: string;
  /** yyyy-mm-dd del boletín de base, para la marca de antigüedad */
  fechaIso?: string | null;
  /** ok = dentro del umbral de la fuente; desactualizado = el boletín supera ese umbral */
  antiguedad?: "ok" | "desactualizado" | null;
  url: string;
  secondaryUrl?: string | null;
  secondaryNote?: string | null;
  etiqueta: EtiquetaDato;
  /** Pronóstico 7 días automático (cron clima, Open-Meteo modelo) */
  pronostico?: { texto: string; fuente: string; url: string; at: string; desde?: string; hasta?: string } | null;
  /** Otra línea automática (US: Drought Monitor semanal) */
  dato?: { texto: string; fuente: string; url: string; fecha: string } | null;
  /** Aviso: hay un boletín oficial más nuevo que el texto curado */
  aviso?: { texto: string; url: string } | null;
}

export interface ClimaSnapshot {
  ok: boolean;
  entries: ClimaEntry[];
  note: string;
  fetchedAt: string;
  fuente: "live" | "snapshot";
  etiqueta: EtiquetaDato;
  /** Última actualización automática OK (cron clima, ISO) o null si nunca corrió */
  actualizadoAt?: string | null;
  /** Horas desde actualizadoAt (null si nunca) */
  horasSinActualizar?: number | null;
  cronAt?: string | null;
  cronOk?: boolean | null;
  cronErrores?: string[];
}


export interface NoticiasItem {
  title?: string | null;
  source?: string | null;
  handle: string;
  text: string;
  url?: string | null;
  likes?: number | null;
  views?: number | null;
  reposts?: number | null;
  publishedAt?: string | null;
  publishedAtArg?: string | null;
  metricsUnavailable?: boolean;
  relevance?: number | null;
}

export interface NoticiasSnapshot {
  ok: boolean;
  valor: string | null;
  fuente: string | null;
  hora: string | null;
  url: string | null;
  extra: string | null;
  etiqueta: EtiquetaDato;
  items: NoticiasItem[];
  note: string;
  fetchedAt: string;
  asOf: string | null;
  maxAgeHours: number;
  aviso?: string | null;
}

export interface MercadoSnapshot {
  ok: boolean;
  rows: MercadoRow[];
  note: string;
  fetchedAt: string;
  asOf?: string | null;
  fxBna?: number | null;
  wasdeHeadline?: string | null;
  progressHeadline?: string | null;
  sourcesOk?: string[];
  /** Clima AR/BR/US estructurado (texto + link + fecha; sin heatmap) */
  clima?: ClimaSnapshot | null;
  /** Noticias agro (eventos, no precios) — snapshot fechado; vacío si vencido */
  noticias?: NoticiasSnapshot | null;
  /** Plazas físicas (CAC / AFA), desde fuentes directas */
  plazas?: import("@/lib/plazas").PlazasSnapshot | null;
  /** FOB oficial y FAS teórico MAGyP (fecha real; antiguedad según esa fecha) */
  fobFas?: import("@/lib/fob-fas").FobFasSnapshot | null;
  /** Ajustes oficiales A3 Matba Rofex (contrato, precio y fecha de rueda) */
  matba?: import("@/lib/matba").MatbaSnapshot | null;
}

export interface FiscalNovedad {
  texto: string;
  fuente: string | null;
  /** "RG ARCA 5894/2026" (etiqueta corta para "Normas vigentes") */
  norma?: string | null;
  /** Fecha de publicación en el Boletín Oficial (yyyy-mm-dd) */
  boFecha?: string | null;
  /** Link oficial (BO / ARCA) */
  url?: string | null;
  /** true = detectada por el cron (BO), no curada a mano */
  auto?: boolean;
}

export interface FiscalVencimiento {
  concepto: string;
  ventana: string;
  /** Último día de la ventana (yyyy-mm-dd, ART). Si pasó, no se muestra. */
  vence?: string | null;
  detalle?: string | null;
  fuente?: string | null;
  /** Si es true, el panel muestra la etiqueta pública «orientativo». */
  orientativo?: boolean;
}

export interface FiscalSnapshot {
  ok: boolean;
  /** Una línea: novedad concreta o "sin novedad fiscal" (compat digest/resumen) */
  novedad: string;
  fuente: string | null;
  fetchedAt: string;
  /** Fecha del snapshot (YYYY-MM-DD ARG) */
  fecha: string | null;
  actualizadoAt: string | null;
  novedades: FiscalNovedad[];
  vencimientos: FiscalVencimiento[];
  /** Línea tablero / panel (preferida sobre novedad corta) */
  lineaTablero: string;
  pie: string | null;
  /** Fecha de la última revisión del snapshot (yyyy-mm-dd) */
  ultimaRevision?: string | null;
  /** Hoy ART (yyyy-mm-dd) — para "sin novedad · <fecha>" */
  hoy?: string;
  /** Vencimientos ya pasados que se filtraron */
  vencidosOcultos?: number;
  /** Normas publicadas en BO hace más de 7 días (ART): línea "Normas vigentes:" */
  normasVigentes?: FiscalNovedad[];
  /** Última corrida del cron fiscal (/api/cron/fiscal, ISO) o null */
  cronAt?: string | null;
  /** Resultado de la última corrida del cron fiscal (null = nunca corrió) */
  cronOk?: boolean | null;
  cronErrores?: string[];
  /** Fecha de carga manual del snapshot (ISO o yyyy-mm-dd) */
  cargaManual?: string | null;
  /** Última revisión del contenido fiscal (ISO o yyyy-mm-dd): la más nueva entre cron OK y carga manual */
  revisadoAt?: string | null;
  revisadoPor?: "cron" | "manual" | null;
  /** Días hábiles desde la última revisión hasta hoy (ART) */
  habilesSinRevisar?: number | null;
  /** ARCA cambió la página SISA "Información productiva" (ISO), si fue en los últimos 7 días */
  sisaCambioAt?: string | null;
}

export interface CostoInsumoSlot {
  id: string;
  label: string;
  valor: string | null;
  unidad: string | null;
  fecha: string | null;
  fuente: string | null;
  etiqueta: EtiquetaDato;
  /** Fecha de publicación (yyyy-mm-dd) */
  fechaIso?: string | null;
  /** Ciclo de publicación en días (gasoil/glifosato 7, fertilizantes 31) */
  cicloDias?: number | null;
  frescura?: "fresco" | "viejo" | "vencido" | null;
  /** Nota visible cuando no se muestra el precio (vencido) */
  nota?: string | null;
}

export interface DigestSnapshot {
  ok: boolean;
  producto: "resumen-agrario";
  fecha: string; // YYYY-MM-DD America/Argentina/Cordoba
  fechaLabel: string;
  fechaCorta: string; // dd/mm/yyyy
  generadoAt: string;
  mercado: MercadoSnapshot;
  catac: CatacSnapshot;
  insumos: CostoInsumoSlot[];
  fiscal: FiscalSnapshot;
  /** 5–6 líneas; vacío hasta que Informe complete */
  lectura: string[];
  /** Resumen matutino (CoS txt si hay body; si no, auto-built fallback) */
  resumenMatutino: string[];
  pie: string;
}
