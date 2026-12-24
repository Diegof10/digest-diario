import { redirect } from "next/navigation";
import VistaAsistenteMcp from "@/components/mi-campana/VistaAsistenteMcp";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function AsistenteMcpPage() {
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const { data, error } = await supabase
    .from("mcp_api_tokens")
    .select("id, label, token_prefix, created_at, last_used_at")
    .eq("user_id", auth.user.id)
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  if (error) {
    return (
      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>Asistente MCP</h2>
        </div>
        <div className="mc-mcp-body">
          <p className="mc-note">
            Todavía no está aplicada la migración de claves MCP en Supabase. Cuando se aplique, acá vas a poder crear y revocar tus claves.
          </p>
        </div>
      </section>
    );
  }
  return (
    <VistaAsistenteMcp
      claves={(data ?? []).map((clave) => ({
        id: clave.id,
        label: clave.label,
        tokenPrefix: clave.token_prefix,
        createdAt: clave.created_at,
        lastUsedAt: clave.last_used_at,
      }))}
    />
  );
}
