"use client";

import { useActionState } from "react";
import type { EstadoFormulario } from "@/lib/mi-campana/acciones";

export default function Formulario({
  accion,
  children,
  boton,
}: {
  accion: (estado: EstadoFormulario, form: FormData) => Promise<EstadoFormulario>;
  children: React.ReactNode;
  boton: string;
}) {
  const [estado, enviar, pendiente] = useActionState(accion, null);
  return (
    <form action={enviar} className="space-y-4">
      {children}
      {estado?.mensaje ? <p className="text-sm text-[#8a3b2a]">{estado.mensaje}</p> : null}
      <button
        type="submit"
        disabled={pendiente}
        className="rounded-md bg-[#1f4a32] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pendiente ? "Guardando…" : boton}
      </button>
    </form>
  );
}
