import { redirect } from "next/navigation";
import { campanaPorDefecto, estadoCampana } from "@/lib/mi-campana/navegacion";
import { asegurarPerfil } from "@/lib/mi-campana/perfil";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function ComercializacionEntrada() {
  const supabase = await crearClienteServidor();
  const user = await asegurarPerfil(supabase);
  if (!user) redirect("/mi-campana/ingresar");
  const { data } = await supabase
    .from("campaigns")
    .select("id, name, status")
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  const campanas = (data ?? []).map((campana) => ({
    id: campana.id,
    nombre: campana.name,
    estado: estadoCampana(campana.status),
  }));
  const elegida = campanaPorDefecto(campanas);
  if (!elegida) redirect("/mi-campana");
  redirect(`/mi-campana/${elegida.id}/comercializacion`);
}
