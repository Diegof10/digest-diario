import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import VistaCampos from "@/components/mi-campana/VistaCampos";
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
  return (
    <Suspense fallback={<p className="mc-note">Cargando campos…</p>}>
      <VistaCampos
        campanaId={id}
        campos={(establecimientos ?? []).map((item) => ({
          id: item.id,
          farmId: item.farm_id,
          nombre: item.name,
          totalHectares: item.total_hectares == null ? null : Number(item.total_hectares),
        }))}
        lotes={(lotes ?? []).map((lote) => ({
          id: lote.id,
          nombre: lote.name,
          hectares: lote.hectares == null ? null : Number(lote.hectares),
          tenure: lote.tenure_type,
          campoId: lote.campaign_farm_id,
        }))}
        cultivos={(cultivos ?? []).map((cultivo) => ({ id: cultivo.id, nombre: cultivo.name }))}
      />
    </Suspense>
  );
}
