"use client";

import { useActionState, useState } from "react";
import { ingresar, solicitarAcceso } from "@/lib/mi-campana/acciones";
import TemaToggle from "./TemaToggle";

export default function FormularioIngreso({ sinConfig = false }: { sinConfig?: boolean }) {
  const [tab, setTab] = useState<"entrar" | "pedir">("entrar");
  const [ingreso, enviarIngreso, entrando] = useActionState(ingresar, null);
  const [pedido, enviarPedido, enviando] = useActionState(solicitarAcceso, null);
  return (
    <div className="mc-login">
      <div className="mc-login-tema">
        <TemaToggle />
      </div>
      <section className="mc-card">
        <div className="mc-tabs" role="tablist" aria-label="Acceso">
          <button type="button" role="tab" aria-selected={tab === "entrar"} onClick={() => setTab("entrar")}>
            Ingresar
          </button>
          <button type="button" role="tab" aria-selected={tab === "pedir"} onClick={() => setTab("pedir")}>
            Solicitar acceso
          </button>
        </div>
        <form action={enviarIngreso} className="mc-form" hidden={tab !== "entrar"}>
          <h1 className="mc-title">Mi Campaña</h1>
          {sinConfig ? <p className="mc-error">Falta la configuración pública de Supabase en este entorno.</p> : null}
          <label>
            Correo
            <input name="email" type="email" autoComplete="username" />
          </label>
          <label>
            Clave
            <input name="clave" type="password" autoComplete="current-password" />
          </label>
          {ingreso?.mensaje ? <p className="mc-error">{ingreso.mensaje}</p> : null}
          <button type="submit" className="mc-btn mc-btn-primary" disabled={entrando}>
            {entrando ? "Entrando…" : "Entrar"}
          </button>
        </form>
        <form action={enviarPedido} className="mc-form" hidden={tab !== "pedir"}>
          <label>
            Correo
            <input name="email" type="email" autoComplete="email" />
          </label>
          <label>
            Nombre
            <input name="nombre" autoComplete="name" />
          </label>
          <label>
            Teléfono
            <input name="telefono" autoComplete="tel" />
          </label>
          <label>
            Mensaje
            <textarea name="mensaje" rows={3} maxLength={1000} />
          </label>
          <label className="mc-honeypot" aria-hidden="true">
            Sitio web
            <input name="sitio" tabIndex={-1} autoComplete="off" />
          </label>
          {pedido?.mensaje ? <p className="mc-note">{pedido.mensaje}</p> : null}
          <button type="submit" className="mc-btn mc-btn-primary" disabled={enviando}>
            {enviando ? "Enviando…" : "Enviar pedido"}
          </button>
        </form>
      </section>
    </div>
  );
}
