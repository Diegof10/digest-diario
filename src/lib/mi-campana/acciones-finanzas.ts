"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { FUENTE_A3500, type TasaCambio } from "@/lib/economics/types";
import {
  esRubroCaja,
  esVarianteCultivo,
  validarCalendario,
  validarFinanciamiento,
  type CalendarioRubro,
} from "./finanzas";
import { asegurarPerfil } from "./perfil";
import { esUuid } from "./validar";
import { crearClienteServidor } from "@/lib/supabase/server";

export type EstadoFinanzas = { mensaje: string } | null;

async function sesion(campanaId: string) {
  if (!esUuid(campanaId)) return null;
  const supabase = await crearClienteServidor();
  const user = await asegurarPerfil(supabase);
  if (!user) redirect("/mi-campana/ingresar");
  const { data: campana } = await supabase
    .from("campaigns")
    .select("id, status, start_date, end_date")
    .eq("id", campanaId)
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!campana) return null;
  return { supabase, userId: user.id, campanaId, cerrada: campana.status === "closed", inicio: campana.start_date, fin: campana.end_date };
}

function refrescar(campanaId: string) {
  revalidatePath("/mi-campana", "layout");
  revalidatePath(`/mi-campana/${campanaId}`);
  revalidatePath(`/mi-campana/${campanaId}/finanzas`);
  revalidatePath(`/mi-campana/${campanaId}/resultados`);
  revalidatePath(`/mi-campana/${campanaId}/comercializacion`);
}

async function tasaCampana(supabase: Awaited<ReturnType<typeof crearClienteServidor>>, campanaId: string): Promise<TasaCambio | null> {
  const { data: tasas } = await supabase
    .from("exchange_rates")
    .select("rate, effective_date")
    .eq("campaign_id", campanaId)
    .is("deleted_at", null)
    .order("effective_date", { ascending: false });
  const ultima = (tasas ?? [])[0];
  return ultima ? { tasa: Number(ultima.rate), fecha: ultima.effective_date, unidad: "ARS/USD", fuente: FUENTE_A3500 } : null;
}

export async function guardarCalendario(_prev: EstadoFinanzas, form: FormData): Promise<EstadoFinanzas> {
  const campanaId = String(form.get("campanaId") ?? "");
  const sesionActual = await sesion(campanaId);
  if (!sesionActual) return { mensaje: "No se encontró la campaña." };
  if (sesionActual.cerrada) return { mensaje: "La campaña está cerrada. Reabrila para editar el calendario." };
  const rubro = String(form.get("rubro") ?? "");
  if (!esRubroCaja(rubro)) return { mensaje: "Elegí un rubro de costo." };
  const meses = [...form.keys()].filter((clave) => clave.startsWith("mes-")).map((clave) => clave.slice(4)).filter((mes) => /^\d{4}-\d{2}$/.test(mes)).sort();
  const calendario: CalendarioRubro = {};
  for (const mes of meses) {
    const raw = String(form.get(`mes-${mes}`) ?? "").trim().replace(",", ".");
    const valor = raw === "" ? 0 : Number(raw);
    if (!Number.isFinite(valor) || valor < 0) return { mensaje: "Cada mes tiene que ser un porcentaje mayor o igual a cero." };
    calendario[mes] = valor;
  }
  const validado = validarCalendario(calendario, meses);
  if (!validado.ok) return { mensaje: validado.mensaje };
  const { data: existente } = await sesionActual.supabase
    .from("campaign_payment_calendars")
    .select("id")
    .eq("campaign_id", campanaId)
    .eq("user_id", sesionActual.userId)
    .eq("rubro", rubro)
    .is("deleted_at", null)
    .maybeSingle();
  const payload = {
    campaign_id: campanaId,
    user_id: sesionActual.userId,
    rubro,
    months: calendario,
  };
  const { error } = existente
    ? await sesionActual.supabase.from("campaign_payment_calendars").update({ months: calendario }).eq("id", existente.id).eq("user_id", sesionActual.userId)
    : await sesionActual.supabase.from("campaign_payment_calendars").insert(payload);
  if (error) return { mensaje: "No se pudo guardar el calendario." };
  refrescar(campanaId);
  redirect(`/mi-campana/${campanaId}/finanzas`);
}

export async function guardarVentanaCultivo(_prev: EstadoFinanzas, form: FormData): Promise<EstadoFinanzas> {
  const campanaId = String(form.get("campanaId") ?? "");
  const sesionActual = await sesion(campanaId);
  if (!sesionActual) return { mensaje: "No se encontró la campaña." };
  if (sesionActual.cerrada) return { mensaje: "La campaña está cerrada. Reabrila para editar la ventana del cultivo." };
  const cropId = String(form.get("cropId") ?? "");
  if (!esUuid(cropId)) return { mensaje: "Elegí un cultivo de esta campaña." };
  const varianteRaw = String(form.get("variante") ?? "");
  if (!esVarianteCultivo(varianteRaw)) return { mensaje: "Elegí el tipo de cultivo." };
  const mesSiembra = Number(form.get("mesSiembra"));
  const mesCosecha = Number(form.get("mesCosecha"));
  if (!Number.isInteger(mesSiembra) || mesSiembra < 1 || mesSiembra > 12) return { mensaje: "El mes de siembra tiene que estar entre 1 y 12." };
  if (!Number.isInteger(mesCosecha) || mesCosecha < 1 || mesCosecha > 12) return { mensaje: "El mes de cosecha tiene que estar entre 1 y 12." };
  const { data: existente } = await sesionActual.supabase
    .from("campaign_crop_windows")
    .select("id")
    .eq("campaign_id", campanaId)
    .eq("user_id", sesionActual.userId)
    .eq("crop_id", cropId)
    .is("deleted_at", null)
    .maybeSingle();
  const fila = {
    campaign_id: campanaId,
    user_id: sesionActual.userId,
    crop_id: cropId,
    variant: varianteRaw,
    planting_month: mesSiembra,
    harvest_month: mesCosecha,
  };
  const { error } = existente
    ? await sesionActual.supabase.from("campaign_crop_windows").update(fila).eq("id", existente.id).eq("user_id", sesionActual.userId)
    : await sesionActual.supabase.from("campaign_crop_windows").insert(fila);
  if (error) return { mensaje: "No se pudo guardar la ventana del cultivo." };
  refrescar(campanaId);
  redirect(`/mi-campana/${campanaId}/finanzas`);
}

export async function guardarMesCobroStock(_prev: EstadoFinanzas, form: FormData): Promise<EstadoFinanzas> {
  const campanaId = String(form.get("campanaId") ?? "");
  const sesionActual = await sesion(campanaId);
  if (!sesionActual) return { mensaje: "No se encontró la campaña." };
  if (sesionActual.cerrada) return { mensaje: "La campaña está cerrada. Reabrila para editar el mes de cobro." };
  const mes = String(form.get("mesCobroStock") ?? "");
  if (!/^\d{4}-\d{2}$/.test(mes)) return { mensaje: "Elegí el mes de cobro del stock." };
  const { error } = await sesionActual.supabase.from("campaign_cash_settings").upsert(
    {
      campaign_id: campanaId,
      user_id: sesionActual.userId,
      stock_collection_month: mes,
    },
    { onConflict: "campaign_id" },
  );
  if (error) return { mensaje: "No se pudo guardar el mes de cobro." };
  refrescar(campanaId);
  redirect(`/mi-campana/${campanaId}/finanzas`);
}

export async function guardarFinanciamiento(_prev: EstadoFinanzas, form: FormData): Promise<EstadoFinanzas> {
  const campanaId = String(form.get("campanaId") ?? "");
  const creditoId = String(form.get("creditoId") ?? "");
  const sesionActual = await sesion(campanaId);
  if (!sesionActual) return { mensaje: "No se encontró la campaña." };
  if (sesionActual.cerrada) return { mensaje: "La campaña está cerrada. Reabrila para cargar créditos." };
  const tasa = await tasaCampana(sesionActual.supabase, campanaId);
  const validado = validarFinanciamiento({
    tipo: String(form.get("tipo") ?? ""),
    nombre: String(form.get("nombre") ?? ""),
    monto: String(form.get("monto") ?? ""),
    moneda: String(form.get("moneda") ?? "USD"),
    tna: String(form.get("tna") ?? ""),
    fechaDesembolso: String(form.get("fechaDesembolso") ?? ""),
    fechaVencimiento: String(form.get("fechaVencimiento") ?? ""),
    sistemaPago: String(form.get("sistemaPago") ?? "bullet"),
    notas: String(form.get("notas") ?? ""),
    tasa,
  });
  if (!validado.ok) return { mensaje: validado.mensaje };
  const fila = {
    kind: validado.valor.tipo,
    name: validado.valor.nombre,
    amount: validado.valor.monto,
    currency: validado.valor.moneda,
    tna: validado.valor.tna,
    disbursement_date: validado.valor.fechaDesembolso,
    maturity_date: validado.valor.fechaVencimiento,
    payment_system: validado.valor.sistemaPago,
    notes: validado.valor.notas,
  };
  if (creditoId) {
    if (!esUuid(creditoId)) return { mensaje: "No se encontró el crédito." };
    const { error } = await sesionActual.supabase
      .from("campaign_financings")
      .update(fila)
      .eq("id", creditoId)
      .eq("campaign_id", campanaId)
      .eq("user_id", sesionActual.userId)
      .is("deleted_at", null);
    if (error) return { mensaje: "No se pudo guardar el crédito." };
  } else {
    const { error } = await sesionActual.supabase.from("campaign_financings").insert({
      ...fila,
      campaign_id: campanaId,
      user_id: sesionActual.userId,
    });
    if (error) return { mensaje: "No se pudo registrar el crédito." };
  }
  refrescar(campanaId);
  redirect(`/mi-campana/${campanaId}/finanzas`);
}

export async function borrarFinanciamiento(_prev: EstadoFinanzas, form: FormData): Promise<EstadoFinanzas> {
  const campanaId = String(form.get("campanaId") ?? "");
  const creditoId = String(form.get("creditoId") ?? "");
  const sesionActual = await sesion(campanaId);
  if (!sesionActual || !esUuid(creditoId)) return { mensaje: "No se encontró el crédito." };
  if (sesionActual.cerrada) return { mensaje: "La campaña está cerrada. Reabrila para borrar créditos." };
  const { error } = await sesionActual.supabase
    .from("campaign_financings")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", creditoId)
    .eq("campaign_id", campanaId)
    .eq("user_id", sesionActual.userId)
    .is("deleted_at", null);
  if (error) return { mensaje: "No se pudo borrar el crédito." };
  refrescar(campanaId);
  redirect(`/mi-campana/${campanaId}/finanzas`);
}
