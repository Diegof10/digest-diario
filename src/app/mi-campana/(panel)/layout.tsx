import { redirect } from "next/navigation";
import Marco from "@/components/mi-campana/Marco";
import { asegurarPerfil } from "@/lib/mi-campana/perfil";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const supabase = await crearClienteServidor();
  const user = await asegurarPerfil(supabase);
  if (!user) redirect("/mi-campana/ingresar");
  return <Marco plan={user.plan}>{children}</Marco>;
}
