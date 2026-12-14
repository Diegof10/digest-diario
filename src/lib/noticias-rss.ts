/**
 * Noticias por RSS (gratis, sin modelo): se bajan feeds de medios agro en español,
 * se quedan los items recientes que son EVENTOS (no precios), se deduplican,
 * se ordenan por relevancia y fecha y se verifica que cada link abra.
 * Módulo sin dependencias de Next/Blob para poder probarlo local.
 */

export interface FeedDef {
  fuente: string;
  url: string;
  /** Feed general (economía): además de un evento, exige contexto agro en el título. */
  general?: boolean;
}

/** Verificados con curl el 02/10/2026: responden 200 y traen items con fecha. */
export const FEEDS: FeedDef[] = [
  { fuente: "Infocampo", url: "https://www.infocampo.com.ar/feed/" },
  { fuente: "Clarín Rural", url: "https://www.clarin.com/rss/rural/" },
  { fuente: "La Nación Campo", url: "https://www.lanacion.com.ar/arc/outboundfeeds/rss/category/economia/campo/?outputType=xml" },
  { fuente: "Agrofy News", url: "https://news.agrofy.com.ar/rss.xml" },
  { fuente: "TodoAgro", url: "https://www.todoagro.com.ar/feed/" },
  { fuente: "Bichos de Campo", url: "https://bichosdecampo.com/feed/" },
  { fuente: "Valor Soja", url: "https://www.valorsoja.com/feed/" },
  { fuente: "Agroverdad", url: "https://www.agroverdad.com.ar/feed" },
  { fuente: "Ámbito", url: "https://www.ambito.com/rss/pages/economia.xml", general: true },
  { fuente: "El Economista", url: "https://www.eleconomista.com.ar/feed/", general: true },
  { fuente: "Clarín", url: "https://www.clarin.com/rss/economia/", general: true },
];

const UA = "Mozilla/5.0 (compatible; ResumenAgrario/1.0; +https://resumen-agrario.vercel.app)";
const TZ = "America/Argentina/Cordoba";

/** Medios que bloquean bots (401/403) pero abren en el navegador. */
const BOT_BLOCK_OK = /(^|\.)(reuters\.com|bloomberg\.com|ft\.com|wsj\.com|lanacion\.com\.ar|clarin\.com|infobae\.com|valor\.globo\.com|agrimoney\.com|farmprogress\.com|dtnpf\.com)$/i;

export function horaArt(d: Date, withDay = true): string {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: TZ,
    ...(withDay ? { day: "2-digit", month: "2-digit" } : {}),
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(d)
    .replace(",", "");
}

export interface RssItem {
  titulo: string;
  url: string;
  fuente: string;
  publicado: Date;
  general: boolean;
}

export interface NoticiaCandidata extends RssItem {
  score: number;
  keywords: string[];
}

// ---------- parseo RSS/Atom (regex, suficiente para feeds de medios) ----------

function decode(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#039;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function tag(block: string, name: string): string | null {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? m[1] : null;
}

/** Saca parámetros de tracking (utm_*) del link. */
function limpiarUrl(url: string): string {
  try {
    const u = new URL(url);
    for (const k of [...u.searchParams.keys()]) if (/^utm_/i.test(k)) u.searchParams.delete(k);
    return u.toString();
  } catch {
    return url;
  }
}

export function parseFeed(xml: string, feed: FeedDef): RssItem[] {
  const out: RssItem[] = [];
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
  for (const b of blocks) {
    const titulo = decode(tag(b, "title") ?? "");
    let url = decode(tag(b, "link") ?? "");
    if (!url) {
      const m = b.match(/<link[^>]*href="([^"]+)"/i);
      url = m ? m[1].replace(/&amp;/g, "&") : "";
    }
    const fecha = decode(tag(b, "pubDate") ?? tag(b, "published") ?? tag(b, "updated") ?? tag(b, "dc:date") ?? "");
    const t = Date.parse(fecha);
    if (!titulo || !/^https?:\/\//.test(url) || Number.isNaN(t)) continue;
    url = limpiarUrl(url);
    out.push({ titulo, url, fuente: feed.fuente, publicado: new Date(t), general: !!feed.general });
  }
  return out;
}

async function bajarFeed(feed: FeedDef): Promise<RssItem[]> {
  try {
    const res = await fetch(feed.url, {
      headers: { "User-Agent": UA, Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*" },
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    return parseFeed(await res.text(), feed);
  } catch {
    return [];
  }
}

// ---------- filtro por eventos ----------

const sinTildes = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Palabras clave de EVENTOS (sobre texto sin tildes, en minúscula). */
const EVENTOS: [string, RegExp][] = [
  ["retenciones", /\bretencion(es)?\b|derechos de exportacion|\bdex\b/],
  ["ARCA", /\barca\b/],
  ["gobierno", /\bgobierno\b|\bdecreto\b|\bresolucion\b|boletin oficial|\bministerio\b|secretaria de agricultura|\bmilei\b|\bcaputo\b|\biraeta\b|\bsenasa\b|\bley\b/],
  // "China" como país (compras, demanda, mercado), no como adjetivo de empresa ("una gigante china de tractores").
  ["China", /(?<!\b(?:gigante|empresa|firma|marca|compania|fabricante|automotriz|tecnologica|startup|multinacional|grupo|capitales)s? (?:\w+ )?)\bchin(?:a|o)s?\b(?! de (?:tractores|maquinaria|autos|motos|celulares|electronica))/],
  ["conflicto", /\bparo\b|\bhuelga\b|\bgremio\b|aceiter|\bpuerto(s)?\b|\bportuari|\bsoea\b|\burgara\b|\bbloqueo\b/],
  ["clima", /\bsequia\b|inundacion|anegamiento|\bhelada(s)?\b|\bgranizo\b|\bsmn\b|\btormenta(s)?\b|\bnina\b|\bnino\b|\balerta (meteorologica|amarilla|naranja|roja|por)\b|\blluvia(s)?\b|deficit hidrico|ola de calor/],
  // Cifras de producción/siembra/cosecha. "Récord" sólo con contexto de producción (no remates ni hacienda).
  ["estimaciones", /\busda\b|\bconab\b|\bbolsa de cereales\b|\bbcr\b|\bbcba\b|bolsa de comercio|\bmillones de toneladas\b|\b(estimacion|proyeccion|produccion|cosecha|siembra|area sembrada)\b.*\d|\d.*\b(estimacion|proyeccion|produccion|cosecha|siembra|toneladas)\b|\b(cosecha|produccion|siembra|molienda|exportaciones?|embarques?)\b.*\brecord\b|\brecord\b.*\b(cosecha|produccion|siembra|molienda|exportaciones?|toneladas)\b/],
  ["plagas", /\bplaga(s)?\b|chicharrita|\benfermedad(es)?\b|\blangosta(s)?\b|spiroplasma|\broya\b|\bisoca\b/],
  ["política EE. UU./Brasil", /\bestados unidos\b|\bee\.? ?uu\.?\b|\btrump\b|\baranceles?\b|\bbrasil\b|farm bill/],
  ["exportaciones", /\bexportacion(es)?\b|\bembarques?\b|\bliquidacion\b|\bciara\b/],
];

const CHINA_COMPRA = /\b(compra|compras|compro|importa|importaria|importaciones|demanda|habilita|suspende|exporta|exportaciones|embarques?|toneladas)\b/;

/** Notas de PRECIOS: se excluyen. */
const PRECIOS = /\bpagaron\b|\bse pago\b|\bse pagaron\b|\bgran campeon(a)?\b|\bremataron\b|\bcierre\b|\bcierra\b|\bchicago\b|\bpizarra(s)?\b|\bdolar\b|\bcotizacion|\bcotiza\b|\bprecio(s)?\b|\bmatba\b|\brofex\b|\bfuturos?\b|\bmercado de granos\b|\bhacienda en\b|\bmercado agroganadero\b|\bremates?\b|\bbajista\b|\balcista\b|\bmazazo\b|\bno vendiste\b|\btomo por sorpresa al mercado\b|\bcuesta\b.*\b(us\$|u\$s|usd|\$)\b|\b(us\$|u\$s|usd)\b.*\b(menos|mas)\b|\b(menos|mas) por tonelada\b|\b(soja|maiz|trigo|girasol|granos?|cereales)\b.*\b(sube|suben|baja|bajan|subio|bajo|cae|caen|repunta|rebota|se dispara|se desploma)\b|\b(sube|baja|cae|repunta|rebota)\b.*\b(soja|maiz|trigo|girasol|granos?)\b/;
/** Notas que no son eventos aunque tengan palabras clave: perfiles, ensayos de variedades, jornadas, eventos sociales. */
const NO_EVENTO = /\bensayos?\b|\bjornada(s)?\b|\bcongreso\b|\bvariedades\b|\bque eligio\b|\bdueno de\b|\bduena de\b|\bse endeudo\b|\barriesgue\b|\bemprendedor(a|es)?\b|\bstartup\b|\bexposicion rural\b|\bremate\b|\bintegro\b|\bhace pie en\b|\bgrupo \w+\b.*\bexportacion\b|\bcarrocer|\bfabrica\b.*\b(record|crisis)\b|\bexpoagro\b|\byerba\b|\bhorticol|\bcinturon verde\b|\boportunidades para\b|\borgullo ver\b|\bno quiero dejar un legado\b|\bestudia un negocio\b|\bcontienda electoral\b|\bmedio termino\b|\bmejoramiento\b|\bpropiedad intelectual\b|\bque cambia\b|\bcierra el ano\b|\bcerrar (el|un) ano\b|\bcoyuntura\b|\batiende todos los frentes\b|\bsaldo record\b|\bmayor molienda\b|\bse consolida un canal\b|\breelect[oa]s?\b|\bbioplastic|\bcumulonimbus\b|\bcomo identificar\b|\blazaro baez\b|\brecord de divisas\b|\breeleg\w*\b|\beleccion(es)?\b|\bcero merito\b|\beconomias regionales\b|\bpesca\b|\bpaliza\b|\buco\b|\bsebo bovino\b|\bacuerdos comerciales\b|\buatre\b|\bvino\b|\bmosto\b|\bprimer lote\b|\baluvion record de camiones\b|\brecord en los puertos\b/;

/** Peso por tipo de evento: lo que mueve caja/decisión pesa más que un clima genérico. */
const PESO: Record<string, number> = {
  retenciones: 3,
  ARCA: 3,
  conflicto: 3,
  China: 2,
  gobierno: 2,
  estimaciones: 2,
  plagas: 2,
  "política EE. UU./Brasil": 2,
  exportaciones: 2,
  clima: 1,
};
/** Clima extremo concreto (alerta, sequía, inundación, helada, granizo) suma sobre el clima genérico. */
const CLIMA_EXTREMO = /\bsequia\b|inundacion|anegamiento|\bhelada(s)?\b|\bgranizo\b|\balerta (meteorologica|amarilla|naranja|roja|por)\b|ola de calor|deficit hidrico/;

/** Retenciones siempre es evento, aunque el título hable de precios. */
const SIEMPRE_EVENTO = /\bretencion(es)?\b|derechos de exportacion/;

/**
 * Promesas/discurso de campaña sobre retenciones: se rechazan AUNQUE el título
 * diga "retenciones" (SIEMPRE_EVENTO no las salva). Medidas reales (alícuota,
 * decreto, resolución, BO, RG, baja/sube/suspende con hecho) siguen pasando.
 */
const PROMESA_RETENCIONES =
  /\b(promete|prometio|volvio a prometer)\b|\beliminar para siempre\b|\binvento nefasto\b|\bsegundo mandato\b|\bsi es reelegid|\bsi milei (gana|consigue|es reeleg)|\b(si )?tuvieramos otro mandato\b|\bdesapareceran en el largo plazo\b|\bcondicionar (la )?quita\b|\bquita total de retenciones\b|\binjustamente castigad|\bobjetivo es eliminar|\btrabajamos sin descanso para eliminar\b|\bterminar(iamos|a|ia)? con (todas )?las retenciones\b|\bdevolucion de \d+.*\bsi es reeleg|\bno tengan duda\b.*\bretencion|\bretencion.*\bno tengan duda\b|\bplan de baja de retenciones\b.*\b(dijo|objetivo|eliminar)|\bdestaco la baja de retenciones\b|\baseguro( al campo)? que si\b.*\bretencion|\ble aseguro al campo\b.*\bretencion/;

/** Hecho/norma concreta de retenciones (no discurso). Exige norma o %/alícuota; evita “de 500” de promesas. */
const RETENCIONES_MEDIDA =
  /\b(decreto|resolucion|boletin oficial|\brg\s*\d)\b|\balicuota\b|\bretencion(es)?\b.{0,40}\b\d+\s*%|\b\d+\s*%.{0,40}\bretencion|\b(baja|sube|subio|bajo|suspende|suspendio|reduce|reduccion)\b.{0,40}\b(retencion|dex|derechos de exportacion).{0,25}\d+\s*%/;

/** Contexto agro exigido a los feeds generales. */
const AGRO = /\bcampo\b|\bagro|\bsoja\b|\bmaiz\b|\btrigo\b|\bgirasol\b|\bgranos?\b|\bcereal|\bcosecha\b|\bproductor(es)?\b|\bganad|\bcarne\b|\bfrigorific|\bretenciones\b|\bderechos de exportacion\b|\baceiter|\bagricultur/;

/** Portugués/inglés: no hay traducción gratis, quedan afuera (la rutina de respaldo las suma). */
function pareceEspanol(t: string): boolean {
  const s = ` ${t.toLowerCase()} `;
  if (/[ãõç]/.test(s) || /\b(não|são|também|safra|para o|do brasil|em\b)/.test(s)) return false;
  if (/\b(the|and|of|to|for|with|on|is|are|says|amid)\b/.test(s) && !/\b(el|la|los|las|de|del|en|por|que)\b/.test(s)) return false;
  return true;
}

export function puntuar(it: RssItem): NoticiaCandidata | null {
  const t = sinTildes(it.titulo);
  if (!pareceEspanol(it.titulo)) return null;
  // Promesas de campaña sobre retenciones: fuera aunque SIEMPRE_EVENTO matchee.
  if (PROMESA_RETENCIONES.test(t) && !RETENCIONES_MEDIDA.test(t)) return null;
  // Recaudación fiscal por retenciones (análisis de ingresos, sin medida nueva): fuera aunque diga "retenciones".
  // "Alícuotas" o un % en el título no alcanzan: la nota de LN "El secreto detrás de las
  // retenciones: bajaron un 30% las alícuotas y la recaudación resistió" (13/12) pasaba por eso.
  if (/\brecaudacion\b/.test(t) && SIEMPRE_EVENTO.test(t) && !/\b(decreto|resolucion|boletin oficial|\brg\s*\d)\b/.test(t)) return null;
  // Análisis/opinión ("el secreto detrás de…", "resultó clave para…"): no es un hecho nuevo.
  if (/\bsecreto detras de\b|\bresulto clave\b/.test(t)) return null;
  // Reclamos o pedidos por retenciones (sin medida nueva): fuera aunque diga "retenciones".
  if (/\b(reclamo|reclamaron|pidieron|pidio|pedido)\b/.test(t) && SIEMPRE_EVENTO.test(t) && !RETENCIONES_MEDIDA.test(t)) return null;
  if (PRECIOS.test(t) && !SIEMPRE_EVENTO.test(t)) return null;
  if (it.general && !AGRO.test(t)) return null;
  let keywords = EVENTOS.filter(([, re]) => re.test(t)).map(([k]) => k);
  // China sólo con verbo de compra/demanda/embarque (no "oportunidades" ni perfiles de carne).
  // Maquinaria/marcas chinas sin ese verbo tampoco cuentan como compras de China.
  if (keywords.includes("China") && !CHINA_COMPRA.test(t)) {
    keywords = keywords.filter((k) => k !== "China");
  }
  if (keywords.length === 0) return null;
  if (NO_EVENTO.test(t) && !SIEMPRE_EVENTO.test(t)) return null;
  let score = keywords.reduce((acc, k) => acc + (PESO[k] ?? 1), 0);
  if (keywords.includes("clima") && CLIMA_EXTREMO.test(t)) score += 1;
  return { ...it, score, keywords };
}

// ---------- dedupe ----------

const STOP = new Set("el la los las de del en y a por para con un una que se al lo su sus es mas como sobre tras".split(" "));
function tokens(t: string): Set<string> {
  return new Set(
    sinTildes(t)
      .replace(/[^a-z0-9ñ ]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 2 && !STOP.has(w))
      .map((w) => w.slice(0, 5)),
  );
}
function parecido(a: string, b: string): boolean {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return false;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / Math.min(A.size, B.size) >= 0.5;
}

export const normUrl = (u: string) => u.replace(/[?#].*$/, "").replace(/\/$/, "").toLowerCase();

export async function linkAbre(url: string): Promise<boolean> {
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol) || u.pathname === "/" || u.pathname === "") return false;
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers: { "User-Agent": UA, Accept: "text/html,*/*" },
      signal: AbortSignal.timeout(10000),
    });
    res.body?.cancel().catch(() => {});
    if (res.status < 400) return true;
    return [401, 403, 429].includes(res.status) && BOT_BLOCK_OK.test(u.hostname);
  } catch {
    return false;
  }
}

export interface BusquedaResultado {
  feedsOk: number;
  feedsTotal: number;
  itemsLeidos: number;
  candidatos: number;
  noticias: NoticiaCandidata[];
}

/** Baja feeds, filtra, deduplica, ordena y verifica links. Máx. `max` noticias. */
export async function buscarNoticiasRss(now = new Date(), opts: { horas?: number; max?: number; feeds?: FeedDef[] } = {}): Promise<BusquedaResultado> {
  const horas = opts.horas ?? 36;
  const max = opts.max ?? 5;
  const feeds = opts.feeds ?? FEEDS;
  const listas = await Promise.all(feeds.map(bajarFeed));
  const todos = listas.flat();
  const limite = now.getTime() - horas * 3600_000;
  const futuro = now.getTime() + 2 * 3600_000;

  const cands = todos
    .filter((i) => i.publicado.getTime() >= limite && i.publicado.getTime() <= futuro)
    .map(puntuar)
    .filter((c): c is NoticiaCandidata => !!c)
    .sort((a, b) => b.score - a.score || b.publicado.getTime() - a.publicado.getTime());

  const elegidos: NoticiaCandidata[] = [];
  const urls = new Set<string>();
  for (const c of cands) {
    const k = normUrl(c.url);
    if (urls.has(k) || elegidos.some((e) => parecido(e.titulo, c.titulo))) continue;
    urls.add(k);
    elegidos.push(c);
  }

  // Verificar links en tandas hasta juntar `max`.
  const validos: NoticiaCandidata[] = [];
  for (let i = 0; i < elegidos.length && validos.length < max; i += max) {
    const tanda = elegidos.slice(i, i + max);
    const ok = await Promise.all(tanda.map((c) => linkAbre(c.url)));
    tanda.forEach((c, j) => ok[j] && validos.length < max && validos.push(c));
  }

  return {
    feedsOk: listas.filter((l) => l.length > 0).length,
    feedsTotal: feeds.length,
    itemsLeidos: todos.length,
    candidatos: cands.length,
    noticias: validos,
  };
}
