"use client";

import { useActionState, useState } from "react";
import { crearClaveMcp, revocarClaveMcp, type EstadoClaveMcp } from "@/lib/mi-campana/acciones-mcp";

export type ClaveMcpVista = {
  id: string;
  label: string;
  tokenPrefix: string;
  createdAt: string;
  lastUsedAt: string | null;
};

const ENDPOINT = "https://resumen-agrario.vercel.app/api/mcp";

const EJEMPLOS = [
  "¿Cuál es el resultado operativo RT 54 de mi última campaña y cómo se compara el Estimado con el Proyectado?",
  "Mostrame la posición comercial de soja: cerrado, a fijar, disponible y el precio promedio ponderado.",
  "Si el rinde de maíz baja 10% y el precio sube 5%, ¿cómo queda el resultado en modo posición actual?",
];

export default function VistaAsistenteMcp({ claves }: { claves: ClaveMcpVista[] }) {
  const [estado, enviar, pendiente] = useActionState(crearClaveMcp, null as EstadoClaveMcp);
  const [copiado, setCopiado] = useState(false);

  async function copiar(texto: string) {
    await navigator.clipboard.writeText(texto);
    setCopiado(true);
  }

  return (
    <>
      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>Servidor MCP</h2>
        </div>
        <div className="mc-mcp-body">
          <p className="mc-note">
            El asistente lee tu campaña y corre simulaciones. No modifica costos, ventas ni planes. No usa una API de modelo paga.
          </p>
          <p>
            URL: <code className="mc-num">{ENDPOINT}</code>
          </p>
          <p>
            Header: <code className="mc-num">Authorization: Bearer &lt;clave&gt;</code>
          </p>
        </div>
      </section>

      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>Nueva clave</h2>
        </div>
        <form action={enviar} className="mc-form mc-mcp-body">
          <label>
            Nombre
            <input name="label" type="text" maxLength={80} placeholder="Grok Bot celular" required />
          </label>
          {estado && !estado.ok ? <p className="mc-error">{estado.mensaje}</p> : null}
          <button type="submit" className="mc-btn mc-btn-primary" disabled={pendiente}>
            {pendiente ? "Creando…" : "Crear clave"}
          </button>
        </form>
        {estado?.ok ? (
          <div className="mc-mcp-token">
            <p className="mc-note">Copiá esta clave ahora. No se vuelve a mostrar.</p>
            <code className="mc-num">{estado.token}</code>
            <button type="button" className="mc-btn" onClick={() => copiar(estado.token)}>
              {copiado ? "Copiada" : "Copiar"}
            </button>
          </div>
        ) : null}
      </section>

      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>Claves activas</h2>
        </div>
        {claves.length === 0 ? (
          <p className="mc-note mc-mcp-body">Todavía no hay claves activas.</p>
        ) : (
          <div className="mc-tabla">
            <table className="mc-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Prefijo</th>
                  <th>Creada</th>
                  <th>Último uso</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {claves.map((clave) => (
                  <tr key={clave.id}>
                    <td>{clave.label}</td>
                    <td className="mc-num">{clave.tokenPrefix}</td>
                    <td className="mc-num">{fechaCorta(clave.createdAt)}</td>
                    <td className="mc-num">{clave.lastUsedAt ? fechaCorta(clave.lastUsedAt) : "s/d"}</td>
                    <td>
                      <form action={revocarClaveMcp}>
                        <input type="hidden" name="id" value={clave.id} />
                        <button type="submit" className="mc-btn mc-btn-ghost">
                          Revocar
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>Preguntas para probar</h2>
        </div>
        <ol className="mc-mcp-ejemplos">
          {EJEMPLOS.map((ejemplo) => (
            <li key={ejemplo}>{ejemplo}</li>
          ))}
        </ol>
      </section>
    </>
  );
}

function fechaCorta(valor: string): string {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  return new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeStyle: "short" }).format(fecha);
}
