import { notFound, redirect } from "next/navigation";
import VistaComercializacion from "@/components/mi-campana/VistaComercializacion";
import { posicionesCampana, ventaDesdeFila, type LoteComercial } from "@/lib/mi-campana/comercializacion";
import { FUENTE_A3500, type TasaCambio } from "@/lib/economics/types";
import { esUuid } from "@/lib/mi-campana/validar";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function ComercializacionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!esUuid(id)) notFound();
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const { data: campana } = await supabase
    .from("campaigns")
    .select("id, status")
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!campana) notFound();
  const { data: lotes } = await supabase
    .from("campaign_fields")
    .select("id, hectares")
    .eq("campaign_id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null);
  const { data: planes } = await supabase
    .from("crop_plans")
    .select("campaign_field_id, crop_id, expected_yield, expected_price, price_currency")
    .eq("campaign_id", id)
    .is("deleted_at", null);
  const { data: cultivos } = await supabase.from("crops").select("id, name").is("deleted_at", null);
  const { data: tasas } = await supabase
    .from("exchange_rates")
    .select("rate, effective_date")
    .eq("campaign_id", id)
    .is("deleted_at", null)
    .order("effective_date", { ascending: false });
  const { data: ventasDb } = await supabase
    .from("campaign_sales")
    .select("id, crop_id, sale_date, modality, quantity_tn, currency, unit_price, fixed_at, counterparty, notes")
    .eq("campaign_id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null)
    .order("sale_date", { ascending: false });
  const nombres = Object.fromEntries((cultivos ?? []).map((cultivo) => [cultivo.id, cultivo.name]));
  const lotesComerciales: LoteComercial[] = (lotes ?? []).map((lote) => {
    const plan = (planes ?? []).find((item) => item.campaign_field_id === lote.id);
    return {
      id: lote.id,
      cropId: plan?.crop_id ?? null,
      cultivo: plan ? nombres[plan.crop_id] ?? null : null,
      hectareas: lote.hectares == null ? null : Number(lote.hectares),
      rindeQqHa: plan?.expected_yield == null ? null : Number(plan.expected_yield),
      precio: plan?.expected_price == null ? null : Number(plan.expected_price),
      monedaPrecio: plan?.price_currency === "ARS" || plan?.price_currency === "USD" ? plan.price_currency : null,
      tasaPrecio: null,
    };
  });
  const ultima = (tasas ?? [])[0];
  const tasa: TasaCambio | null = ultima
    ? { tasa: Number(ultima.rate), fecha: ultima.effective_date, unidad: "ARS/USD", fuente: FUENTE_A3500 }
    : null;
  const lotesConTasa = lotesComerciales.map((lote) => ({ ...lote, tasaPrecio: lote.monedaPrecio === "ARS" ? tasa : null }));
  const ventas = (ventasDb ?? []).flatMap((fila) => {
    const venta = ventaDesdeFila(fila);
    return venta ? [venta] : [];
  });
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Cordoba" }).format(new Date());
  return (
    <VistaComercializacion
      campanaId={id}
      cerrada={campana.status === "closed"}
      posiciones={posicionesCampana(lotesConTasa, ventas, tasa)}
      ventas={ventas}
      nombres={nombres}
      tasa={tasa?.tasa ?? null}
      hoy={hoy}
    />
  );
}
