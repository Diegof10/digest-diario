import { redirect } from "next/navigation";
import VistaAsistente from "@/components/mi-campana/VistaAsistente";
import { geminiConfigurado } from "@/lib/mi-campana/asistente-chat";
import { campanaPorDefecto, estadoCampana } from "@/lib/mi-campana/navegacion";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function AsistentePage() {
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const [{ data: campanas }, claves] = await Promise.all([
    supabase
      .from("campaigns")
      .select("id, name, status")
      .eq("user_id", auth.user.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("mcp_api_tokens")
      .select("id, label, token_prefix, created_at, last_used_at")
      .eq("user_id", auth.user.id)
      .is("revoked_at", null)
      .order("created_at", { ascending: false }),
  ]);
  const lista = (campanas ?? []).map((campana) => ({
    id: campana.id,
    nombre: campana.name,
    estado: estadoCampana(campana.status),
  }));
  return (
    <VistaAsistente
      claves={(claves.data ?? []).map((clave) => ({
        id: clave.id,
        label: clave.label,
        tokenPrefix: clave.token_prefix,
        createdAt: clave.created_at,
        lastUsedAt: clave.last_used_at,
      }))}
      campanas={lista}
      campanaInicial={campanaPorDefecto(lista)?.id ?? null}
      geminiListo={geminiConfigurado()}
      avisoMcp={
        claves.error
          ? "Todavía no está aplicada la migración de claves MCP en Supabase. Cuando se aplique, acá vas a poder crear y revocar tus claves."
          : null
      }
    />
  );
}
