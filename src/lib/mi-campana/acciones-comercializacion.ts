"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { FUENTE_A3500, type TasaCambio } from "@/lib/economics/types";
import {
  posicionesCampana,
  saldoDisponibleTn,
  validarFijarPrecio,
  validarVenta,
  ventaDesdeFila,
  type LoteComercial,
  type VentaGrano,
} from "./comercializacion";
import { asegurarPerfil } from "./perfil";
import { esUuid } from "./validar";
import { crearClienteServidor } from "@/lib/supabase/server";

export type EstadoVenta = { mensaje: string } | null;

async function sesion(campanaId: string) {
  if (!esUuid(campanaId)) return null;
  const supabase = await crearClienteServidor();
  const user = await asegurarPerfil(supabase);
  if (!user) redirect("/mi-campana/ingresar");
  const { data: campana } = await supabase
    .from("campaigns")
    .select("id, status")
    .eq("id", campanaId)
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!campana) return null;
  return { supabase, userId: user.id, campanaId, cerrada: campana.status === "closed" };
}

function refrescar(campanaId: string) {
  revalidatePath("/mi-campana", "layout");
  revalidatePath(`/mi-campana/${campanaId}`);
  revalidatePath(`/mi-campana/${campanaId}/comercializacion`);
  revalidatePath(`/mi-campana/${campanaId}/resultados`);
  revalidatePath(`/mi-campana/${campanaId}/simulador`);
}

async function contextoVentas(
  supabase: Awaited<ReturnType<typeof crearClienteServidor>>,
  campanaId: string,
  userId: string,
) {
  const { data: lotes } = await supabase
    .from("campaign_fields")
    .select("id, hectares")
    .eq("campaign_id", campanaId)
    .eq("user_id", userId)
    .is("deleted_at", null);
  const { data: planes } = await supabase
    .from("crop_plans")
    .select("campaign_field_id, crop_id, expected_yield, expected_price, price_currency")
    .eq("campaign_id", campanaId)
    .is("deleted_at", null);
  const { data: cultivos } = await supabase.from("crops").select("id, name").is("deleted_at", null);
  const { data: tasas } = await supabase
    .from("exchange_rates")
    .select("rate, effective_date")
    .eq("campaign_id", campanaId)
    .is("deleted_at", null)
    .order("effective_date", { ascending: false });
  const { data: ventasDb } = await supabase
    .from("campaign_sales")
      .select("id, crop_id, sale_date, collection_date, modality, quantity_tn, currency, unit_price, fixed_at, counterparty, notes")
    .eq("campaign_id", campanaId)
    .eq("user_id", userId)
    .is("deleted_at", null);
  const nombres = new Map((cultivos ?? []).map((cultivo) => [cultivo.id, cultivo.name]));
  const lotesComerciales: LoteComercial[] = (lotes ?? []).map((lote) => {
    const plan = (planes ?? []).find((item) => item.campaign_field_id === lote.id);
    return {
      id: lote.id,
      cropId: plan?.crop_id ?? null,
      cultivo: plan ? nombres.get(plan.crop_id) ?? null : null,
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
  const ventas: VentaGrano[] = (ventasDb ?? []).flatMap((fila) => {
    const venta = ventaDesdeFila(fila);
    return venta ? [venta] : [];
  });
  const cultivosCampana = [...new Set(lotesComerciales.map((lote) => lote.cropId).filter((id): id is string => Boolean(id)))];
  return { lotes: lotesComerciales, ventas, tasa, cultivosCampana, nombres };
}

export async function registrarVenta(_prev: EstadoVenta, form: FormData): Promise<EstadoVenta> {
  const campanaId = String(form.get("campanaId") ?? "");
  const sesionActual = await sesion(campanaId);
  if (!sesionActual) return { mensaje: "No se encontró la campaña." };
  if (sesionActual.cerrada) return { mensaje: "La campaña está cerrada. Reabrila para cargar ventas." };
  const ctx = await contextoVentas(sesionActual.supabase, campanaId, sesionActual.userId);
  const cropId = String(form.get("cropId") ?? "");
  const posicion = posicionesCampana(ctx.lotes, ctx.ventas, ctx.tasa).find((fila) => fila.cropId === cropId);
  const validado = validarVenta({
    cropId,
    cultivosPermitidos: ctx.cultivosCampana,
    saleDate: String(form.get("saleDate") ?? ""),
    collectionDate: String(form.get("collectionDate") ?? ""),
    modality: String(form.get("modality") ?? ""),
    cantidad: String(form.get("cantidad") ?? ""),
    unidad: String(form.get("unidad") ?? ""),
    currency: String(form.get("currency") ?? "USD"),
    unitPrice: String(form.get("unitPrice") ?? ""),
    counterparty: String(form.get("counterparty") ?? ""),
    notes: String(form.get("notes") ?? ""),
    saldoTn: posicion?.remanenteTn ?? 0,
    tasa: ctx.tasa,
    cultivoNombre: ctx.nombres.get(cropId),
  });
  if (!validado.ok) return { mensaje: validado.mensaje };
  const { error } = await sesionActual.supabase.from("campaign_sales").insert({
    campaign_id: campanaId,
    user_id: sesionActual.userId,
    crop_id: validado.valor.cropId,
    sale_date: validado.valor.saleDate,
    collection_date: validado.valor.collectionDate,
    modality: validado.valor.modality,
    quantity_tn: validado.valor.quantityTn,
    currency: validado.valor.currency,
    unit_price: validado.valor.unitPrice,
    counterparty: validado.valor.counterparty,
    notes: validado.valor.notes,
  });
  if (error) return { mensaje: "No se pudo registrar la venta." };
  refrescar(campanaId);
  redirect(`/mi-campana/${campanaId}/comercializacion`);
}

export async function editarVenta(_prev: EstadoVenta, form: FormData): Promise<EstadoVenta> {
  const campanaId = String(form.get("campanaId") ?? "");
  const ventaId = String(form.get("ventaId") ?? "");
  const sesionActual = await sesion(campanaId);
  if (!sesionActual || !esUuid(ventaId)) return { mensaje: "No se encontró la venta." };
  if (sesionActual.cerrada) return { mensaje: "La campaña está cerrada. Reabrila para editar ventas." };
  const ctx = await contextoVentas(sesionActual.supabase, campanaId, sesionActual.userId);
  const actual = ctx.ventas.find((venta) => venta.id === ventaId);
  if (!actual) return { mensaje: "No se encontró la venta." };
  const cropId = String(form.get("cropId") ?? "");
  const posicion = posicionesCampana(ctx.lotes, ctx.ventas, ctx.tasa).find((fila) => fila.cropId === cropId);
  const saldoTn = saldoDisponibleTn(posicion?.produccionTn ?? 0, ctx.ventas, cropId, ventaId);
  const validado = validarVenta({
    cropId,
    cultivosPermitidos: ctx.cultivosCampana,
    saleDate: String(form.get("saleDate") ?? ""),
    collectionDate: String(form.get("collectionDate") ?? ""),
    modality: String(form.get("modality") ?? ""),
    cantidad: String(form.get("cantidad") ?? ""),
    unidad: String(form.get("unidad") ?? ""),
    currency: String(form.get("currency") ?? "USD"),
    unitPrice: String(form.get("unitPrice") ?? ""),
    counterparty: String(form.get("counterparty") ?? ""),
    notes: String(form.get("notes") ?? ""),
    saldoTn,
    tasa: ctx.tasa,
    cultivoNombre: ctx.nombres.get(cropId),
  });
  if (!validado.ok) return { mensaje: validado.mensaje };
  const { error } = await sesionActual.supabase
    .from("campaign_sales")
    .update({
      crop_id: validado.valor.cropId,
      sale_date: validado.valor.saleDate,
      collection_date: validado.valor.collectionDate,
      modality: validado.valor.modality,
      quantity_tn: validado.valor.quantityTn,
      currency: validado.valor.currency,
      unit_price: validado.valor.unitPrice,
      fixed_at: validado.valor.modality === "a_fijar" ? (validado.valor.unitPrice == null ? null : actual.fixedAt) : null,
      counterparty: validado.valor.counterparty,
      notes: validado.valor.notes,
    })
    .eq("id", ventaId)
    .eq("campaign_id", campanaId)
    .eq("user_id", sesionActual.userId)
    .is("deleted_at", null);
  if (error) return { mensaje: "No se pudo guardar la venta." };
  refrescar(campanaId);
  redirect(`/mi-campana/${campanaId}/comercializacion`);
}

export async function fijarPrecioVenta(_prev: EstadoVenta, form: FormData): Promise<EstadoVenta> {
  const campanaId = String(form.get("campanaId") ?? "");
  const ventaId = String(form.get("ventaId") ?? "");
  const sesionActual = await sesion(campanaId);
  if (!sesionActual || !esUuid(ventaId)) return { mensaje: "No se encontró la venta." };
  if (sesionActual.cerrada) return { mensaje: "La campaña está cerrada. Reabrila para fijar el precio." };
  const ctx = await contextoVentas(sesionActual.supabase, campanaId, sesionActual.userId);
  const actual = ctx.ventas.find((venta) => venta.id === ventaId);
  if (!actual) return { mensaje: "No se encontró la venta." };
  if (actual.modality !== "a_fijar") return { mensaje: "Solo se fija el precio de una venta a fijar." };
  const validado = validarFijarPrecio({
    unitPrice: String(form.get("unitPrice") ?? ""),
    currency: String(form.get("currency") ?? actual.currency),
    fixedAt: String(form.get("fixedAt") ?? ""),
    tasa: ctx.tasa,
  });
  if (!validado.ok) return { mensaje: validado.mensaje };
  const { error } = await sesionActual.supabase
    .from("campaign_sales")
    .update({
      unit_price: validado.valor.unitPrice,
      currency: validado.valor.currency,
      fixed_at: validado.valor.fixedAt,
    })
    .eq("id", ventaId)
    .eq("campaign_id", campanaId)
    .eq("user_id", sesionActual.userId)
    .is("deleted_at", null);
  if (error) return { mensaje: "No se pudo fijar el precio." };
  refrescar(campanaId);
  redirect(`/mi-campana/${campanaId}/comercializacion`);
}

export async function borrarVenta(_prev: EstadoVenta, form: FormData): Promise<EstadoVenta> {
  const campanaId = String(form.get("campanaId") ?? "");
  const ventaId = String(form.get("ventaId") ?? "");
  const sesionActual = await sesion(campanaId);
  if (!sesionActual || !esUuid(ventaId)) return { mensaje: "No se encontró la venta." };
  if (sesionActual.cerrada) return { mensaje: "La campaña está cerrada. Reabrila para borrar ventas." };
  const { error } = await sesionActual.supabase
    .from("campaign_sales")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", ventaId)
    .eq("campaign_id", campanaId)
    .eq("user_id", sesionActual.userId)
    .is("deleted_at", null);
  if (error) return { mensaje: "No se pudo borrar la venta." };
  refrescar(campanaId);
  redirect(`/mi-campana/${campanaId}/comercializacion`);
}
