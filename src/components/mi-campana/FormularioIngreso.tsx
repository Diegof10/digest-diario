"use client";

import { useActionState } from "react";
import { ingresar, solicitarAcceso } from "@/lib/mi-campana/acciones";

const campo = "w-full rounded-md border border-[#d5e0d8] bg-white px-3 py-2";

export default function FormularioIngreso({ sinConfig = false }: { sinConfig?: boolean }) {
  const [ingreso, enviarIngreso, entrando] = useActionState(ingresar, null);
  const [pedido, enviarPedido, enviando] = useActionState(solicitarAcceso, null);
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 bg-[#f4f7f4] px-4 py-8">
      <form action={enviarIngreso} className="rounded-xl bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-[#1f4a32]">Entrar a Mi Campaña</h1>
        <p className="mt-2 text-sm text-[#5c6b62]">Ingresá con el correo y la clave que te pasamos.</p>
        {sinConfig ? (
          <p className="mt-3 text-sm text-[#8a3b2a]">Falta la configuración pública de Supabase en este entorno.</p>
        ) : null}
        <Campo nombre="email" etiqueta="Correo" tipo="email" autoComplete="username" />
        <Campo nombre="clave" etiqueta="Clave" tipo="password" autoComplete="current-password" />
        {ingreso?.mensaje ? <p className="mt-3 text-sm text-[#8a3b2a]">{ingreso.mensaje}</p> : null}
        <button
          type="submit"
          disabled={entrando}
          className="mt-4 rounded-md bg-[#1f4a32] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {entrando ? "Entrando…" : "Entrar"}
        </button>
      </form>
      <form action={enviarPedido} className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-[#1f4a32]">Solicitar acceso</h2>
        <p className="mt-2 text-sm text-[#5c6b62]">Si todavía no tenés cuenta, dejanos tus datos.</p>
        <Campo nombre="email" etiqueta="Correo" tipo="email" autoComplete="email" />
        <Campo nombre="nombre" etiqueta="Nombre" />
        <Campo nombre="telefono" etiqueta="Teléfono (opcional)" autoComplete="tel" />
        <label className="mt-4 block text-sm">
          <span className="mb-1 block font-medium text-[#3d4f44]">Mensaje (opcional)</span>
          <textarea name="mensaje" rows={3} maxLength={1000} className={campo} />
        </label>
        <label className="absolute -left-[9999px]" aria-hidden="true">
          Sitio web
          <input name="sitio" tabIndex={-1} autoComplete="off" />
        </label>
        {pedido?.mensaje ? <p className="mt-3 text-sm text-[#3d4f44]">{pedido.mensaje}</p> : null}
        <button
          type="submit"
          disabled={enviando}
          className="mt-4 rounded-md border border-[#1f4a32] px-4 py-2 text-sm font-semibold text-[#1f4a32] disabled:opacity-60"
        >
          {enviando ? "Enviando…" : "Enviar pedido"}
        </button>
      </form>
    </main>
  );
}

function Campo({
  nombre,
  etiqueta,
  tipo = "text",
  autoComplete,
}: {
  nombre: string;
  etiqueta: string;
  tipo?: string;
  autoComplete?: string;
}) {
  return (
    <label className="mt-4 block text-sm">
      <span className="mb-1 block font-medium text-[#3d4f44]">{etiqueta}</span>
      <input name={nombre} type={tipo} autoComplete={autoComplete} className={campo} />
    </label>
  );
}
