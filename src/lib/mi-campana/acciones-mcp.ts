"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { asegurarPerfil } from "@/lib/mi-campana/perfil";
import { generarClaveMcp, MAX_CLAVES_ACTIVAS, validarEtiquetaClave } from "@/lib/mi-campana/mcp-tokens";
import { esUuid } from "@/lib/mi-campana/validar";
import { crearClienteServidor } from "@/lib/supabase/server";

export type EstadoClaveMcp =
  | { ok: true; token: string; label: string }
  | { ok: false; mensaje: string }
  | null;

async function sesion() {
  const supabase = await crearClienteServidor();
  const user = await asegurarPerfil(supabase);
  if (!user) redirect("/mi-campana/ingresar");
  return { supabase, userId: user.id };
}

export async function crearClaveMcp(_prev: EstadoClaveMcp, form: FormData): Promise<EstadoClaveMcp> {
  const etiqueta = validarEtiquetaClave(String(form.get("label") ?? ""));
  if (!etiqueta.ok) return { ok: false, mensaje: etiqueta.mensaje };
  const { supabase, userId } = await sesion();
  const { count, error: errorConteo } = await supabase
    .from("mcp_api_tokens")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("revoked_at", null);
  if (errorConteo) return { ok: false, mensaje: "No se pudieron leer las claves. ¿Está aplicada la migración de MCP?" };
  if ((count ?? 0) >= MAX_CLAVES_ACTIVAS) {
    return { ok: false, mensaje: `Ya tenés ${MAX_CLAVES_ACTIVAS} claves activas. Revocá una para crear otra.` };
  }
  const clave = generarClaveMcp();
  const { error } = await supabase.from("mcp_api_tokens").insert({
    user_id: userId,
    label: etiqueta.valor,
    token_prefix: clave.prefijo,
    token_hash: clave.hash,
  });
  if (error) return { ok: false, mensaje: "No se pudo crear la clave." };
  revalidatePath("/mi-campana/asistente");
  return { ok: true, token: clave.token, label: etiqueta.valor };
}

export async function revocarClaveMcp(form: FormData): Promise<void> {
  const id = String(form.get("id") ?? "");
  if (!esUuid(id)) return;
  const { supabase, userId } = await sesion();
  await supabase
    .from("mcp_api_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId)
    .is("revoked_at", null);
  revalidatePath("/mi-campana/asistente");
}
