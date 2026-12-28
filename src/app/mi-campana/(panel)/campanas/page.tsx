import Link from "next/link";
import { redirect } from "next/navigation";
import { campanaPorDefecto, estadoCampana } from "@/lib/mi-campana/navegacion";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function ListaCampanas() {
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const { data } = await supabase
    .from("campaigns")
    .select("id, name, status")
    .eq("user_id", auth.user.id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  const campanas = (data ?? []).map((campana) => ({
    id: campana.id,
    nombre: campana.name,
    estado: estadoCampana(campana.status),
  }));
  const activa = campanaPorDefecto(campanas);
  if (activa) redirect(`/mi-campana/${activa.id}`);
  return (
    <section className="mc-welcome">
      <h2>Todavía no hay campañas</h2>
      <p>Creá la primera para empezar a cargar campos, cultivos y costos.</p>
      <Link href="/mi-campana?panel=nueva" className="mc-btn mc-btn-primary">
        + Nueva campaña
      </Link>
    </section>
  );
}
