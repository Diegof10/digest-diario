import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import VistaCampos from "@/components/mi-campana/VistaCampos";
import { esUuid } from "@/lib/mi-campana/validar";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function EstablecimientosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!esUuid(id)) notFound();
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
    .select("id, field_id, farm_id, name, hectares, tenure_type, campaign_farm_id, rent_unit, rent_amount, rent_currency, rent_crop_id, rent_qq_per_ha, rent_price_reference, rent_price_date, rent_price_currency, rent_price_used")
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
          fieldId: lote.field_id,
          nombre: lote.name,
          hectares: lote.hectares == null ? null : Number(lote.hectares),
          tenure: lote.tenure_type === "rented" ? "rented" : "own",
          campoId: lote.campaign_farm_id,
          farmId: lote.farm_id,
          unidad: lote.rent_unit ?? "",
          importe: lote.rent_amount == null ? "" : String(lote.rent_amount),
          moneda: lote.rent_currency ?? "",
          grano: lote.rent_crop_id ?? "",
          cantidadQq: lote.rent_qq_per_ha == null ? "" : String(lote.rent_qq_per_ha),
          referencia: lote.rent_price_reference ?? "",
          fecha: lote.rent_price_date ?? "",
          precio: lote.rent_price_used == null ? "" : String(lote.rent_price_used),
          monedaPrecio: lote.rent_price_currency ?? "",
        }))}
        cultivos={(cultivos ?? []).map((cultivo) => ({ id: cultivo.id, nombre: cultivo.name }))}
      />
    </Suspense>
  );
}
