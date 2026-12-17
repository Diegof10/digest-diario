import Link from "next/link";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function InicioCampana() {
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const { count } = await supabase
    .from("campaigns")
    .select("id", { count: "exact", head: true })
    .eq("user_id", auth.user.id)
    .is("deleted_at", null);
  if ((count ?? 0) > 0) {
    return (
      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-[#1f4a32]">Mi Campaña</h1>
        <p className="mt-2 text-[#5c6b62]">Ya tenés campañas cargadas.</p>
        <Link href="/mi-campana/campanas" className="mt-6 inline-block rounded-md bg-[#1f4a32] px-4 py-2 text-sm font-semibold text-white">
          Ver mis campañas
        </Link>
      </section>
    );
  }
  return (
    <section className="rounded-xl bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-semibold text-[#1f4a32]">Bienvenido a Mi Campaña</h1>
      <p className="mt-2 text-[#5c6b62]">Empezá a conocer cuánto cuesta producir y cuánto podés ganar.</p>
      <Link href="/mi-campana/nueva" className="mt-6 inline-block rounded-md bg-[#1f4a32] px-4 py-2 text-sm font-semibold text-white">
        Crear mi primera campaña
      </Link>
    </section>
  );
}
