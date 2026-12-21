"use client";

import { useActionState } from "react";
import type { EstadoFormulario } from "@/lib/mi-campana/acciones";

export default function Formulario({
  accion,
  children,
  boton,
  pendienteTexto = "Guardando…",
}: {
  accion: (estado: EstadoFormulario, form: FormData) => Promise<EstadoFormulario>;
  children: React.ReactNode;
  boton: string;
  pendienteTexto?: string;
}) {
  const [estado, enviar, pendiente] = useActionState(accion, null);
  return (
    <form action={enviar} className="mc-form">
      {children}
      {estado?.mensaje ? <p className="mc-error">{estado.mensaje}</p> : null}
      <button type="submit" disabled={pendiente} className="mc-btn mc-btn-primary">
        {pendiente ? pendienteTexto : boton}
      </button>
    </form>
  );
}
