import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import VistaCultivos from "@/components/mi-campana/VistaCultivos";
import { esUuid } from "@/lib/mi-campana/validar";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function CultivosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!esUuid(id)) notFound();
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const { data: campana } = await supabase.from("campaigns").select("id").eq("id", id).eq("user_id", auth.user.id).is("deleted_at", null).maybeSingle();
  if (!campana) notFound();
  const { data: campos } = await supabase.from("campaign_farms").select("id, name").eq("campaign_id", id).eq("user_id", auth.user.id).is("deleted_at", null);
  const { data: lotes } = await supabase
    .from("campaign_fields")
    .select("id, name, hectares, campaign_farm_id")
    .eq("campaign_id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null);
  const { data: planes } = await supabase
    .from("crop_plans")
    .select("id, campaign_field_id, crop_id, expected_yield, expected_price, price_currency")
    .eq("campaign_id", id)
    .is("deleted_at", null);
  const { data: cultivos } = await supabase.from("crops").select("id, name").eq("active", true).is("deleted_at", null);
  const nombres = new Map((cultivos ?? []).map((cultivo) => [cultivo.id, cultivo.name]));
  const camposNombre = new Map((campos ?? []).map((campo) => [campo.id, campo.name]));
  const filas = (lotes ?? []).map((lote) => {
    const plan = (planes ?? []).find((item) => item.campaign_field_id === lote.id);
    return {
      loteId: lote.id,
      planId: plan?.id ?? null,
      lote: lote.name,
      campo: camposNombre.get(lote.campaign_farm_id) ?? "",
      hectareas: lote.hectares == null ? null : Number(lote.hectares),
      cultivoId: plan?.crop_id ?? null,
      cultivo: plan ? nombres.get(plan.crop_id) ?? null : null,
      rinde: plan?.expected_yield == null ? "" : String(plan.expected_yield),
      precio: plan?.expected_price == null ? "" : String(plan.expected_price),
      moneda: plan?.price_currency ?? "",
    };
  });
  return (
    <Suspense fallback={<p className="mc-note">Cargando cultivos…</p>}>
      <VistaCultivos campanaId={id} filas={filas} cultivos={(cultivos ?? []).map((cultivo) => ({ id: cultivo.id, nombre: cultivo.name }))} />
    </Suspense>
  );
}
