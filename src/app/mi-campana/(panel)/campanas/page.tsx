import Link from "next/link";
import { redirect } from "next/navigation";
import CampaignCard from "@/components/mi-campana/CampaignCard";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function ListaCampanas() {
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const { data } = await supabase
    .from("campaigns")
    .select("id, name, start_date, end_date, base_currency")
    .eq("user_id", auth.user.id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  const campanas = data ?? [];
  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[#1f4a32]">Campañas</h1>
        <Link href="/mi-campana/nueva" className="rounded-md bg-[#1f4a32] px-3 py-2 text-sm font-semibold text-white">
          Nueva
        </Link>
      </div>
      {campanas.length === 0 ? (
        <p className="text-sm text-[#5c6b62]">Todavía no hay campañas.</p>
      ) : (
        <div className="space-y-3">
          {campanas.map((campana) => (
            <CampaignCard
              key={campana.id}
              id={campana.id}
              nombre={campana.name}
              inicio={campana.start_date}
              fin={campana.end_date}
              moneda={campana.base_currency}
            />
          ))}
        </div>
      )}
    </section>
  );
}
