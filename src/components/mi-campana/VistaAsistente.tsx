"use client";

import { useState } from "react";
import VistaAsistenteMcp, { type ClaveMcpVista } from "./VistaAsistenteMcp";
import VistaChatAsistente, { type CampanaChat } from "./VistaChatAsistente";

export default function VistaAsistente({
  claves,
  campanas,
  campanaInicial,
  geminiListo,
  avisoMcp,
}: {
  claves: ClaveMcpVista[];
  campanas: CampanaChat[];
  campanaInicial: string | null;
  geminiListo: boolean;
  avisoMcp: string | null;
}) {
  const [pestana, setPestana] = useState<"chat" | "mcp">("chat");
  return (
    <>
      <div className="mc-tabs" role="tablist" aria-label="Asistente Agrario">
        <button type="button" role="tab" aria-selected={pestana === "chat"} onClick={() => setPestana("chat")}>
          Chat en vivo
        </button>
        <button type="button" role="tab" aria-selected={pestana === "mcp"} onClick={() => setPestana("mcp")}>
          Conectar MCP externo
        </button>
      </div>
      {pestana === "chat" ? (
        <VistaChatAsistente campanas={campanas} campanaInicial={campanaInicial} geminiListo={geminiListo} />
      ) : avisoMcp ? (
        <section className="mc-panel">
          <div className="mc-panel-head">
            <h2>Asistente MCP</h2>
          </div>
          <div className="mc-mcp-body">
            <p className="mc-note">{avisoMcp}</p>
          </div>
        </section>
      ) : (
        <VistaAsistenteMcp claves={claves} />
      )}
    </>
  );
}
