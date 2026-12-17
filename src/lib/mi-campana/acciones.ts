"use server";

import { redirect } from "next/navigation";
import { asegurarPerfil } from "./perfil";
import { validarCampana, validarEstablecimiento, validarLote } from "./validar";
import { crearClienteServidor } from "@/lib/supabase/server";

export type EstadoFormulario = { mensaje: string } | null;

async function sesion() {
  const supabase = await crearClienteServidor();
  const user = await asegurarPerfil(supabase);
  if (!user) redirect("/mi-campana/ingresar");
  return { supabase, userId: user.id };
}

export async function enviarEnlace(_prev: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const email = String(form.get("email") ?? "").trim();
  if (!email.includes("@")) return { mensaje: "Ingresá un correo válido." };
  const supabase = await crearClienteServidor();
  const origen = String(form.get("origen") ?? "");
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origen}/auth/callback` },
  });
  if (error) return { mensaje: "No pudimos enviar el enlace. Revisá el correo o la configuración de Auth." };
  return { mensaje: "Te enviamos un enlace. Abrilo en este navegador para entrar." };
}

export async function cerrarSesion() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect("/mi-campana/ingresar");
}

export async function crearCampana(_prev: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const validado = validarCampana({
    nombre: String(form.get("nombre") ?? ""),
    inicio: String(form.get("inicio") ?? ""),
    fin: String(form.get("fin") ?? ""),
    moneda: String(form.get("moneda") ?? ""),
  });
  if (!validado.ok) return { mensaje: validado.mensaje };
  const { supabase, userId } = await sesion();
  const { data, error } = await supabase
    .from("campaigns")
    .insert({
      user_id: userId,
      name: validado.valor.nombre,
      start_date: validado.valor.inicio,
      end_date: validado.valor.fin,
      base_currency: validado.valor.moneda,
    })
    .select("id")
    .single();
  if (error || !data) return { mensaje: mensajeDeBase(error, "No se pudo guardar la campaña.") };
  redirect(`/mi-campana/${data.id}`);
}

export async function crearEstablecimiento(_prev: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const campanaId = String(form.get("campanaId") ?? "");
  const validado = validarEstablecimiento({
    nombre: String(form.get("nombre") ?? ""),
    ubicacion: String(form.get("ubicacion") ?? ""),
    superficie: String(form.get("superficie") ?? ""),
  });
  if (!validado.ok) return { mensaje: validado.mensaje };
  const { supabase, userId } = await sesion();
  const { data: padron, error: errorPadron } = await supabase
    .from("farms")
    .insert({ user_id: userId, name: validado.valor.nombre, location: validado.valor.ubicacion })
    .select("id")
    .single();
  if (errorPadron || !padron) return { mensaje: mensajeDeBase(errorPadron, "No se pudo guardar el establecimiento.") };
  const { error } = await supabase.from("campaign_farms").insert({
    campaign_id: campanaId,
    user_id: userId,
    farm_id: padron.id,
    name: validado.valor.nombre,
    location: validado.valor.ubicacion,
    total_hectares: validado.valor.superficie,
  });
  if (error) return { mensaje: mensajeDeBase(error, "No se pudo asociar el establecimiento a la campaña.") };
  redirect(`/mi-campana/${campanaId}/establecimientos`);
}

export async function crearLote(_prev: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const campanaId = String(form.get("campanaId") ?? "");
  const campaignFarmId = String(form.get("campaignFarmId") ?? "");
  const farmId = String(form.get("farmId") ?? "");
  const validado = validarLote({
    nombre: String(form.get("nombre") ?? ""),
    hectareas: String(form.get("hectareas") ?? ""),
    tenencia: String(form.get("tenencia") ?? ""),
    unidad: String(form.get("unidad") ?? ""),
    importe: String(form.get("importe") ?? ""),
    moneda: String(form.get("moneda") ?? ""),
    grano: String(form.get("grano") ?? ""),
    cantidadQq: String(form.get("cantidadQq") ?? ""),
    referencia: String(form.get("referencia") ?? ""),
    fecha: String(form.get("fecha") ?? ""),
    precio: String(form.get("precio") ?? ""),
    monedaPrecio: String(form.get("monedaPrecio") ?? ""),
  });
  if (!validado.ok) return { mensaje: validado.mensaje };
  const { supabase, userId } = await sesion();
  const { data: lote, error: errorLote } = await supabase
    .from("fields")
    .insert({ user_id: userId, farm_id: farmId, name: validado.valor.nombre })
    .select("id")
    .single();
  if (errorLote || !lote) return { mensaje: mensajeDeBase(errorLote, "No se pudo guardar el lote en el padrón.") };
  const { error } = await supabase.from("campaign_fields").insert({
    campaign_id: campanaId,
    user_id: userId,
    campaign_farm_id: campaignFarmId,
    farm_id: farmId,
    field_id: lote.id,
    name: validado.valor.nombre,
    hectares: validado.valor.hectareas,
    tenure_type: validado.valor.tenencia,
    ...validado.valor.alquiler,
  });
  if (error) return { mensaje: mensajeDeBase(error, "No se pudo guardar el lote en la campaña.") };
  redirect(`/mi-campana/${campanaId}/establecimientos`);
}

function mensajeDeBase(error: { message: string } | null, fallback: string) {
  const texto = error?.message ?? "";
  if (texto.includes("MC_ESTABLECIMIENTO")) {
    return "La suma de los lotes supera la superficie total del establecimiento.";
  }
  if (texto.includes("MC_PROPIO") || texto.includes("MC_ALQUILER")) {
    return "Revisá la tenencia y el contrato de alquiler.";
  }
  return fallback;
}
