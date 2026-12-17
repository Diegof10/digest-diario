import { redirect } from "next/navigation";
import AppShell from "@/components/mi-campana/AppShell";
import { asegurarPerfil } from "@/lib/mi-campana/perfil";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const supabase = await crearClienteServidor();
  const user = await asegurarPerfil(supabase);
  if (!user) redirect("/mi-campana/ingresar");
  const { data: auth } = await supabase.auth.getUser();
  const { data } = await supabase
    .from("campaigns")
    .select("id, name")
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  return (
    <AppShell
      plan={user.plan}
      email={auth.user?.email ?? null}
      campanas={(data ?? []).map((campana) => ({ id: campana.id, nombre: campana.name }))}
    >
      {children}
    </AppShell>
  );
}
