import type { SupabaseClient } from "@supabase/supabase-js";
import type { Plan } from "./acceso";

export async function asegurarPerfil(supabase: SupabaseClient): Promise<{ id: string; plan: Plan } | null> {
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return null;
  const { data: perfil } = await supabase.from("profiles").select("id, plan").eq("id", user.id).maybeSingle();
  if (!perfil) {
    await supabase.from("profiles").insert({ id: user.id });
    return { id: user.id, plan: "demo" };
  }
  return { id: user.id, plan: perfil.plan === "pago" ? "pago" : "demo" };
}
