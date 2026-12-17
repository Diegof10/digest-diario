import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import KpiStrip from "@/components/mi-campana/KpiStrip";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function CampanaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const { data } = await supabase
    .from("campaigns")
    .select("id, name, start_date, end_date, base_currency")
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!data) notFound();
  return (
    <>
      <KpiStrip
        items={[
          { etiqueta: "Campaña", valor: data.name },
          { etiqueta: "Inicio", valor: data.start_date ?? "s/d" },
          { etiqueta: "Fin", valor: data.end_date ?? "s/d" },
          { etiqueta: "Moneda", valor: data.base_currency },
        ]}
      />
      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>{data.name}</h2>
          <Link href={`/mi-campana/${data.id}/establecimientos`} className="mc-btn mc-btn-primary">
            Campos y lotes
          </Link>
        </div>
        <p className="mc-empty">Desde acá seguís con los campos y los lotes de esta campaña.</p>
      </section>
    </>
  );
}
