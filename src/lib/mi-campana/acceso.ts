import type { Resultado } from "./validar";

export type Plan = "demo" | "pago";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function fallo(mensaje: string): { ok: false; mensaje: string } {
  return { ok: false, mensaje };
}

export function validarIngreso(input: { email: string; clave: string }): Resultado<{ email: string; clave: string }> {
  const email = input.email.trim().toLowerCase();
  const clave = input.clave;
  if (!EMAIL.test(email) || email.length > 160) return fallo("Ingresá un correo válido.");
  if (!clave.trim()) return fallo("Ingresá la clave.");
  if (clave.length > 200) return fallo("La clave es demasiado larga.");
  return { ok: true, valor: { email, clave } };
}

export type Solicitud = {
  email: string;
  nombre: string | null;
  telefono: string | null;
  mensaje: string | null;
};

export type SolicitudLista =
  | { ok: true; ignorar: true }
  | { ok: true; ignorar: false; valor: Solicitud }
  | { ok: false; mensaje: string };

export function validarSolicitud(input: {
  email: string;
  nombre: string;
  telefono: string;
  mensaje: string;
  sitio: string;
}): SolicitudLista {
  if (input.sitio.trim()) return { ok: true, ignorar: true };
  const email = input.email.trim().toLowerCase();
  if (!EMAIL.test(email) || email.length < 6 || email.length > 160) {
    return fallo("Ingresá un correo válido.");
  }
  const nombre = input.nombre.trim();
  const telefono = input.telefono.trim();
  const mensaje = input.mensaje.trim();
  if (nombre.length > 120) return fallo("El nombre es demasiado largo.");
  if (telefono.length > 40) return fallo("El teléfono es demasiado largo.");
  if (mensaje.length > 1000) return fallo("El mensaje es demasiado largo.");
  return {
    ok: true,
    ignorar: false,
    valor: {
      email,
      nombre: nombre || null,
      telefono: telefono || null,
      mensaje: mensaje || null,
    },
  };
}

export function mensajeDeIngreso(error: { code?: string; message?: string }): string {
  const code = error.code ?? "";
  const message = (error.message ?? "").toLowerCase();
  if (code === "invalid_credentials" || message.includes("invalid login")) {
    return "El correo o la clave no coinciden.";
  }
  if (code === "email_not_confirmed" || message.includes("email not confirmed")) {
    return "Esta cuenta todavía no está confirmada.";
  }
  if (code === "over_request_rate_limit" || message.includes("rate limit")) {
    return "Demasiados intentos. Probá de nuevo en unos minutos.";
  }
  if (code === "user_banned" || message.includes("banned")) {
    return "Esta cuenta está suspendida.";
  }
  return "No pudimos ingresar. Revisá el correo y la clave.";
}

export function etiquetaPlan(plan: string | null | undefined): string {
  return plan === "pago" ? "Pago" : "Demo";
}
