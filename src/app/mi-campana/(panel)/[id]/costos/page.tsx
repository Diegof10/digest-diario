import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import VistaCostos from "@/components/mi-campana/VistaCostos";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function CostosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const { data: campana } = await supabase.from("campaigns").select("id").eq("id", id).eq("user_id", auth.user.id).is("deleted_at", null).maybeSingle();
  if (!campana) notFound();
  const { data: campos } = await supabase.from("campaign_farms").select("id, name").eq("campaign_id", id).is("deleted_at", null);
  const { data: lotes } = await supabase
    .from("campaign_fields")
    .select("id, name, hectares, tenure_type, campaign_farm_id, rent_unit, rent_amount, rent_currency, rent_qq_per_ha")
    .eq("campaign_id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null);
  const { data: planes } = await supabase.from("crop_plans").select("campaign_field_id, expected_yield").eq("campaign_id", id).is("deleted_at", null);
  const { data: costos } = await supabase
    .from("costs")
    .select("id, description, amount, currency, unit_type, cost_class, allocation_method")
    .eq("campaign_id", id)
    .is("deleted_at", null);
  const nombres = new Map((campos ?? []).map((campo) => [campo.id, campo.name]));
  return (
    <Suspense fallback={<p className="mc-note">Cargando costos…</p>}>
      <VistaCostos
        campanaId={id}
        costos={(costos ?? [])
          .filter((costo) => costo.cost_class === "direct" || costo.cost_class === "indirect")
          .map((costo) => ({
            id: costo.id,
            clase: costo.cost_class,
            descripcion: costo.description,
            importe: Number(costo.amount),
            moneda: costo.currency,
            unidad: costo.unit_type,
            metodo: costo.allocation_method,
          }))}
        lotes={(lotes ?? []).map((lote) => {
          const plan = (planes ?? []).find((item) => item.campaign_field_id === lote.id);
          const ha = lote.hectares == null ? null : Number(lote.hectares);
          return {
            id: lote.id,
            farmId: lote.campaign_farm_id,
            nombre: lote.name,
            campo: nombres.get(lote.campaign_farm_id) ?? "",
            hectareas: ha,
            tenencia: lote.tenure_type,
            produccionQq: plan?.expected_yield != null && ha != null ? Number(plan.expected_yield) * ha : null,
            alquiler: lote.rent_unit ?? "",
          };
        })}
        contratos={(lotes ?? [])
          .filter((lote) => lote.tenure_type === "rented")
          .map((lote) => ({
            nombre: lote.name,
            detalle: describirAlquiler(lote.rent_unit, lote.rent_amount, lote.rent_currency, lote.rent_qq_per_ha),
          }))}
      />
    </Suspense>
  );
}

function describirAlquiler(unidad: string | null, importe: number | null, moneda: string | null, qq: number | null) {
  if (unidad === "per_qq_ha") return qq == null ? "qq/ha sin cantidad" : `${qq} qq/ha`;
  if (unidad === "per_ha") return `${importe ?? "s/d"} ${moneda ?? ""} por ha`;
  if (unidad === "total") return `${importe ?? "s/d"} ${moneda ?? ""} total`;
  return "Sin contrato";
}
