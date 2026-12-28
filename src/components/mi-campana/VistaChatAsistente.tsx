"use client";

import { useMemo, useState } from "react";
import MarkdownChat from "./MarkdownChat";

export type CampanaChat = { id: string; nombre: string; estado: string };

type Mensaje = { role: "user" | "assistant"; content: string };

const CHIPS = [
  "¿Cómo viene el resultado operativo y la posición comercial?",
  "¿Cuál es mi rinde y precio de indiferencia?",
  "Simulá una caída de 10% en precio y 5% en rinde",
  "Comparame los cultivos de la campaña",
];

export default function VistaChatAsistente({
  campanas,
  campanaInicial,
  geminiListo,
}: {
  campanas: CampanaChat[];
  campanaInicial: string | null;
  geminiListo: boolean;
}) {
  const [campanaId, setCampanaId] = useState(campanaInicial ?? "");
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [texto, setTexto] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(geminiListo ? null : "Falta configurar GEMINI_API_KEY en Vercel para usar el chat del Asistente Agrario.");
  const campana = useMemo(() => campanas.find((item) => item.id === campanaId) ?? null, [campanas, campanaId]);

  async function enviar(pregunta: string) {
    const limpio = pregunta.trim();
    if (!limpio || cargando) return;
    const siguientes = [...mensajes, { role: "user" as const, content: limpio }];
    setMensajes(siguientes);
    setTexto("");
    setCargando(true);
    setError(null);
    try {
      const respuesta = await fetch("/api/mi-campana/asistente/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ campaign_id: campanaId || null, messages: siguientes }),
      });
      const json = (await respuesta.json()) as { texto?: string; error?: string };
      if (!respuesta.ok) {
        setError(json.error ?? "No se pudo consultar al asistente.");
        return;
      }
      setMensajes([...siguientes, { role: "assistant", content: json.texto ?? "" }]);
    } catch {
      setError("No se pudo consultar al asistente.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <section className="mc-panel">
      <div className="mc-panel-head">
        <h2>Chat en vivo</h2>
        <button type="button" className="mc-btn mc-btn-ghost" onClick={() => { setMensajes([]); setError(geminiListo ? null : error); }}>
          Limpiar conversación
        </button>
      </div>
      <div className="mc-mcp-body">
        <label className="mc-chat-campana">
          Campaña
          <select value={campanaId} onChange={(evento) => setCampanaId(evento.target.value)}>
            {campanas.length === 0 ? <option value="">Sin campañas</option> : null}
            {campanas.map((item) => (
              <option key={item.id} value={item.id}>
                {item.nombre}
                {item.estado === "closed" ? " (Cerrada)" : ""}
              </option>
            ))}
          </select>
        </label>
        {campana ? <p className="mc-note">Las preguntas usan {campana.nombre} salvo que pidas otra campaña.</p> : null}
        <div className="mc-chat-chips">
          {CHIPS.map((chip) => (
            <button key={chip} type="button" className="mc-chip" disabled={cargando || !geminiListo} onClick={() => enviar(chip)}>
              {chip}
            </button>
          ))}
        </div>
        <div className="mc-chat-hilo" aria-live="polite">
          {mensajes.length === 0 ? <p className="mc-note">Preguntá por el resultado, la posición comercial o una simulación.</p> : null}
          {mensajes.map((mensaje, indice) => (
            <article key={indice} className={`mc-chat-burbuja ${mensaje.role}`}>
              {mensaje.role === "assistant" ? <MarkdownChat texto={mensaje.content} /> : <p>{mensaje.content}</p>}
            </article>
          ))}
          {cargando ? <p className="mc-note">Consultando las herramientas de la campaña…</p> : null}
        </div>
        {error ? <p className="mc-error">{error}</p> : null}
        <form
          className="mc-chat-form"
          onSubmit={(evento) => {
            evento.preventDefault();
            void enviar(texto);
          }}
        >
          <textarea
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
            rows={3}
            maxLength={4000}
            placeholder="¿Cómo viene mi resultado operativo?"
            disabled={!geminiListo}
          />
          <button type="submit" className="mc-btn mc-btn-primary" disabled={cargando || !geminiListo || !texto.trim()}>
            Enviar
          </button>
        </form>
      </div>
    </section>
  );
}
