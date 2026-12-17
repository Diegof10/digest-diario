import { redirect } from "next/navigation";
import { Suspense } from "react";
import VistaCampanas from "@/components/mi-campana/VistaCampanas";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function NuevaCampana() {
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const { data } = await supabase
    .from("campaigns")
    .select("id, name, start_date, end_date, base_currency")
    .eq("user_id", auth.user.id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  const filas = (data ?? []).map((campana) => ({
    id: campana.id,
    nombre: campana.name,
    inicio: campana.start_date,
    fin: campana.end_date,
    moneda: campana.base_currency,
  }));
  return (
    <Suspense fallback={<p className="mc-note">Cargando…</p>}>
      <VistaCampanas campanas={filas} forzarNueva />
    </Suspense>
  );
}
