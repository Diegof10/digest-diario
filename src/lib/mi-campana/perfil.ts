import type { SupabaseClient } from "@supabase/supabase-js";

export async function asegurarPerfil(supabase: SupabaseClient) {
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return null;
  const { data: perfil } = await supabase.from("profiles").select("id").eq("id", user.id).maybeSingle();
  if (!perfil) {
    await supabase.from("profiles").insert({ id: user.id });
  }
  return user;
}
