"use client";

import { useActionState } from "react";
import { enviarEnlace } from "@/lib/mi-campana/acciones";

export default function FormularioIngreso({ origen, sinConfig = false }: { origen: string; sinConfig?: boolean }) {
  const [estado, enviar, pendiente] = useActionState(enviarEnlace, null);
  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center bg-[#f4f7f4] px-4">
      <form action={enviar} className="w-full rounded-xl bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-[#1f4a32]">Entrar a Mi Campaña</h1>
        <p className="mt-2 text-sm text-[#5c6b62]">Te mandamos un enlace al correo. No hace falta contraseña.</p>
        {sinConfig ? (
          <p className="mt-3 text-sm text-[#8a3b2a]">Falta la configuración pública de Supabase en este entorno.</p>
        ) : null}
        <input type="hidden" name="origen" value={origen} />
        <label className="mt-4 block text-sm">
          <span className="mb-1 block font-medium">Correo</span>
          <input name="email" type="email" required className="w-full rounded-md border border-[#d5e0d8] px-3 py-2" />
        </label>
        {estado?.mensaje ? <p className="mt-3 text-sm text-[#3d4f44]">{estado.mensaje}</p> : null}
        <button
          type="submit"
          disabled={pendiente}
          className="mt-4 rounded-md bg-[#1f4a32] px-4 py-2 text-sm font-semibold text-white"
        >
          {pendiente ? "Enviando…" : "Enviar enlace"}
        </button>
      </form>
    </main>
  );
}
