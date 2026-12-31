import { z } from "zod";
import {
  DECLARACIONES_HERRAMIENTAS,
  ejecutarHerramientaLectura,
  type FuenteLectura,
} from "@/lib/mi-campana/asistente-herramientas";
import { fuenteLecturaSesion } from "@/lib/mi-campana/asistente-datos";
import {
  claveTabla,
  comentarioConMontosValidos,
  montosDeHerramientas,
  payloadParaModelo,
  quitarTablasMarkdown,
  tablasDeHerramienta,
  type TablaChat,
} from "@/lib/mi-campana/asistente-tablas";

export const MAX_PASOS_HERRAMIENTAS = 5;
export const MAX_MENSAJES_HORA = 30;
export const MENSAJE_SIN_GEMINI =
  "Falta configurar GEMINI_API_KEY en Vercel para usar el chat del Asistente Agrario.";
export const MENSAJE_CLAVE_GEMINI =
  "La clave GEMINI_API_KEY configurada en Vercel no es válida o no tiene permiso para ese modelo.";
export const MENSAJE_CUOTA_GEMINI = "Se alcanzó el límite temporal gratuito de Gemini. Probá de nuevo en un minuto.";
export const MENSAJE_MODELO_GEMINI = "El modelo de Gemini configurado no está disponible. Revisá GEMINI_MODEL en Vercel.";
export const MENSAJE_GEMINI_GENERICO = "No se pudo consultar al Asistente Agrario. Probá de nuevo en un momento.";

export class ErrorGemini extends Error {
  status: number;
  constructor(status: number, message = "gemini") {
    super(message);
    this.name = "ErrorGemini";
    this.status = status;
  }
}

export function respuestaErrorGemini(status: number): { status: number; error: string } {
  if (status === 401 || status === 403) return { status: 502, error: MENSAJE_CLAVE_GEMINI };
  if (status === 429) return { status: 429, error: MENSAJE_CUOTA_GEMINI };
  if (status === 404) return { status: 502, error: MENSAJE_MODELO_GEMINI };
  return { status: 502, error: MENSAJE_GEMINI_GENERICO };
}

const mensajeSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(4000),
});

export const pedidoChatSchema = z.object({
  campaign_id: z.string().uuid().optional().nullable(),
  messages: z.array(mensajeSchema).min(1).max(20),
});

const usos = new Map<string, number[]>();

export function geminiConfigurado(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function modeloGemini(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
}

export function permitirMensaje(userId: string, ahora = Date.now()): boolean {
  const desde = ahora - 60 * 60 * 1000;
  const previos = (usos.get(userId) ?? []).filter((marca) => marca > desde);
  if (previos.length >= MAX_MENSAJES_HORA) {
    usos.set(userId, previos);
    return false;
  }
  previos.push(ahora);
  usos.set(userId, previos);
  return true;
}

export function reiniciarLimiteChat() {
  usos.clear();
}

type ParteGemini = {
  text?: string;
  functionCall?: { name?: string; args?: Record<string, unknown> };
  functionResponse?: { name?: string; response?: unknown };
  thoughtSignature?: string;
};

type ContenidoGemini = { role: string; parts: ParteGemini[] };

export type GenerarGemini = (pedido: {
  modelo: string;
  system: string;
  contents: ContenidoGemini[];
}) => Promise<ContenidoGemini>;

export type DependenciasChat = {
  sesion: () => Promise<{ userId: string; fuente: FuenteLectura } | null>;
  generar: GenerarGemini;
  claveLista: () => boolean;
};

export async function manejarChatAsistente(request: Request, deps?: Partial<DependenciasChat>): Promise<Response> {
  if (request.method !== "POST") {
    return Response.json({ error: "Método no permitido." }, { status: 405 });
  }
  let cuerpo: unknown;
  try {
    cuerpo = await request.json();
  } catch {
    return Response.json({ error: "El pedido no es JSON válido." }, { status: 400 });
  }
  const validado = pedidoChatSchema.safeParse(cuerpo);
  if (!validado.success) {
    return Response.json({ error: "El historial del chat no es válido o es demasiado largo." }, { status: 400 });
  }
  const total = validado.data.messages.reduce((suma, mensaje) => suma + mensaje.content.length, 0);
  if (total > 20000) {
    return Response.json({ error: "El historial del chat es demasiado largo." }, { status: 400 });
  }

  const sesion = deps?.sesion ? await deps.sesion() : await fuenteLecturaSesion();
  if (!sesion) return Response.json({ error: "Hace falta iniciar sesión." }, { status: 401 });
  if (!permitirMensaje(sesion.userId)) {
    return Response.json({ error: "Llegaste al límite de 30 mensajes por hora. Probá de nuevo más tarde." }, { status: 429 });
  }
  const claveLista = deps?.claveLista ?? geminiConfigurado;
  if (!claveLista()) {
    return Response.json({ error: MENSAJE_SIN_GEMINI }, { status: 503 });
  }

  const campaignId = validado.data.campaign_id ?? null;
  const campanas = campaignId ? await sesion.fuente.listarCampanas() : [];
  const campanaNombre = campanas.find((campana) => campana.id === campaignId)?.nombre ?? null;
  const contents: ContenidoGemini[] = validado.data.messages.map((mensaje) => ({
    role: mensaje.role === "assistant" ? "model" : "user",
    parts: [{ text: mensaje.content }],
  }));
  const system = promptSistema(campanaNombre);
  const generar = deps?.generar ?? generarGemini;
  const herramientas: string[] = [];
  const tablas: TablaChat[] = [];
  const claves = new Set<string>();
  const resultados: unknown[] = [];

  try {
    for (let paso = 0; paso < MAX_PASOS_HERRAMIENTAS; paso += 1) {
      const respuesta = await generar({ modelo: modeloGemini(), system, contents });
      const llamadas = respuesta.parts.filter((parte) => parte.functionCall?.name);
      if (llamadas.length === 0) {
        const crudo = respuesta.parts.map((parte) => parte.text ?? "").join("").trim();
        const sinTabla = tablas.length > 0 ? quitarTablasMarkdown(crudo) : crudo;
        const limpio = ocultarIdsInternos(sinTabla || (tablas.length > 0 ? "Los números están en la tabla." : ""));
        const comentario = resultados.length > 0 ? comentarioConMontosValidos(limpio, montosDeHerramientas(resultados)) : limpio;
        return Response.json({
          texto: comentario || "No pude armar una respuesta con los datos de la campaña.",
          tablas,
          herramientas,
        });
      }
      contents.push(respuesta);
      const respuestas: ParteGemini[] = [];
      for (const parte of llamadas) {
        const nombre = parte.functionCall?.name ?? "";
        const args = parte.functionCall?.args ?? {};
        herramientas.push(nombre);
        const resultado = await ejecutarHerramientaLectura(nombre, args, sesion.fuente, campaignId);
        resultados.push(resultado);
        const nuevas = tablasDeHerramienta(nombre, resultado, args);
        const clave = claveTabla(nombre, args);
        if (nuevas.length > 0 && !claves.has(clave)) {
          claves.add(clave);
          tablas.push(...nuevas);
        }
        respuestas.push({
          functionResponse: { name: nombre, response: { result: payloadParaModelo(nombre, resultado, nuevas) } },
        });
      }
      contents.push({ role: "user", parts: respuestas });
    }
    return Response.json({
      texto: "Consulté las herramientas de la campaña, pero no llegué a una respuesta final. Probá de nuevo con una pregunta más concreta.",
      herramientas,
    });
  } catch (error) {
    console.error("[asistente-chat] error", {
      status: error instanceof ErrorGemini ? error.status : null,
      modelo: modeloGemini(),
      detalle: error instanceof Error ? error.message.slice(0, 180) : "error",
    });
    const mapeo = respuestaErrorGemini(error instanceof ErrorGemini ? error.status : 502);
    return Response.json({ error: mapeo.error }, { status: mapeo.status });
  }
}

export function promptSistema(campanaNombre: string | null): string {
  return [
    "Sos el Asistente Agrario de Mi Campaña. Respondé en español rioplatense, claro y conciso.",
    "Antes de dar cualquier cifra, consultá las herramientas de lectura. Nunca inventes precios, rindes, costos ni resultados.",
    "Usá siempre este orden RT 54, el de la cascada de Resultados: Ingresos brutos, menos Costos de producción (directos + alquileres), igual Resultado bruto, menos Gastos de comercialización, menos Gastos de administración/estructura, igual Resultado operativo (EBITDA), menos Resultados financieros, igual Resultado antes de impuestos.",
    "No uses Ingreso neto ni calcules el resultado bruto después de la comercialización.",
    "Mostrá los montos calculados en USD, con la unidad. Si un precio o costo original está en ARS, decilo.",
    "La simulación no es un resultado real. La aplicación arma las tablas con los datos de las herramientas.",
    "No reescribas tablas ni repitas la tabla en Markdown. Comentá el resultado en 2 o 3 frases, usando solo los montos formateados que te devolvieron las herramientas.",
    "Nunca muestres identificadores internos ni UUIDs. Nombrá la campaña, el campo, el lote y el cultivo.",
    "El Estimado de la campaña no se pisa con las ventas. Si hay comercialización, distinguí Estimado, Realizado, Proyectado y Desvío.",
    "El precio promedio ponderado usa solo las ventas con precio cerrado. El ingreso proyectado dividido por la producción total se llama precio promedio de la proyección.",
    "No podés crear, editar ni borrar datos. Solo lectura y simulación.",
    "Respondé en prosa breve. No armes tablas.",
    campanaNombre
      ? `La campaña de contexto es ${campanaNombre}. Usala salvo que el productor pida otra.`
      : "Si el productor no nombra una campaña, listá las campañas y preguntá cuál usar.",
  ].join(" ");
}

export function ocultarIdsInternos(texto: string): string {
  return texto
    .replace(/\s*\(?\b[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b\)?/gi, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ +([,.;:])/g, "$1")
    .trim();
}

async function generarGemini(pedido: { modelo: string; system: string; contents: ContenidoGemini[] }): Promise<ContenidoGemini> {
  const clave = process.env.GEMINI_API_KEY?.trim();
  if (!clave) throw new Error("sin clave");
  const respuesta = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(pedido.modelo)}:generateContent`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": clave,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: pedido.system }] },
        contents: pedido.contents,
        tools: [{ functionDeclarations: DECLARACIONES_HERRAMIENTAS }],
        generationConfig: { temperature: 0.2 },
      }),
    },
  );
  if (!respuesta.ok) {
    const detalle = await detalleErrorGemini(respuesta);
    console.error("[asistente-chat] gemini error", { status: respuesta.status, modelo: pedido.modelo, detalle });
    throw new ErrorGemini(respuesta.status, detalle);
  }
  const json = (await respuesta.json()) as {
    candidates?: { content?: ContenidoGemini }[];
  };
  const contenido = json.candidates?.[0]?.content;
  if (!contenido?.parts) throw new Error("gemini vacio");
  return { role: contenido.role || "model", parts: contenido.parts };
}

async function detalleErrorGemini(respuesta: Response): Promise<string> {
  try {
    const json = (await respuesta.json()) as { error?: { message?: string } };
    const mensaje = typeof json.error?.message === "string" ? json.error.message : "";
    return mensaje.replace(/\s+/g, " ").trim().slice(0, 180) || `HTTP ${respuesta.status}`;
  } catch {
    return `HTTP ${respuesta.status}`;
  }
}
