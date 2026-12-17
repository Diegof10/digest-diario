import FarmForm from "@/components/mi-campana/FarmForm";
import FieldForm from "@/components/mi-campana/FieldForm";
import { notFound, redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function EstablecimientosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const { data: campana } = await supabase
    .from("campaigns")
    .select("id, name")
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!campana) notFound();
  const { data: establecimientos } = await supabase
    .from("campaign_farms")
    .select("id, farm_id, name, total_hectares")
    .eq("campaign_id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null);
  const { data: lotes } = await supabase
    .from("campaign_fields")
    .select("id, name, hectares, tenure_type, campaign_farm_id")
    .eq("campaign_id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null);
  const { data: cultivos } = await supabase.from("crops").select("id, name").eq("active", true).is("deleted_at", null);
  const lista = establecimientos ?? [];
  const lotesLista = lotes ?? [];
  const superficie = lotesLista.reduce((suma, lote) => suma + Number(lote.hectares ?? 0), 0);
  const topes = lista.map((item) => (item.total_hectares == null ? null : Number(item.total_hectares)));
  const declarada = topes.every((tope) => tope != null) ? topes.reduce((suma, tope) => suma + (tope ?? 0), 0) : null;
  const disponible = declarada == null ? null : declarada - superficie;
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#1f4a32]">{campana.name}</h1>
        <p className="mt-1 text-sm text-[#5c6b62]">
          Superficie de los lotes: {superficie} ha
          {disponible == null
            ? ". Para ver la disponible, indicá la superficie total de cada establecimiento."
            : `. Superficie total disponible: ${disponible} ha.`}
        </p>
      </div>
      <ul className="space-y-2">
        {lista.map((item) => (
          <li key={item.id} className="rounded-lg bg-white p-4 text-sm">
            <p className="font-semibold text-[#1f4a32]">{item.name}</p>
            <p className="text-[#5c6b62]">
              Tope declarado: {item.total_hectares ?? "sin definir"} ha · Lotes:{" "}
              {lotesLista
                .filter((lote) => lote.campaign_farm_id === item.id)
                .map((lote) => `${lote.name} (${lote.hectares} ha, ${lote.tenure_type === "own" ? "propio" : "alquilado"})`)
                .join(", ") || "ninguno"}
            </p>
          </li>
        ))}
      </ul>
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="mb-3 font-semibold">Nuevo establecimiento</h2>
        <FarmForm campanaId={id} />
      </div>
      {lista.length > 0 ? (
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-3 font-semibold">Nuevo lote</h2>
          <FieldForm
            campanaId={id}
            establecimientos={lista.map((item) => ({ id: item.id, farmId: item.farm_id, nombre: item.name }))}
            cultivos={(cultivos ?? []).map((cultivo) => ({ id: cultivo.id, nombre: cultivo.name }))}
          />
        </div>
      ) : null}
    </section>
  );
}
