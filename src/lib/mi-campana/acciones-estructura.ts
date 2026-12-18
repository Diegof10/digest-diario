"use server";

import { redirect } from "next/navigation";
import { asegurarPerfil } from "./perfil";
import {
  FLETE_LARGO_DEFAULT,
  KM_CORTOS_DEFAULT,
  TRAMOS_FLETE_CORTO,
  plantilla,
  validarLinea,
  type CultivoClave,
} from "./estructura";
import { crearClienteServidor } from "@/lib/supabase/server";

function esCultivo(valor: string): valor is CultivoClave {
  return valor === "maiz" || valor === "soja" || valor === "trigo";
}

async function sesion(campanaId: string) {
  const supabase = await crearClienteServidor();
  const user = await asegurarPerfil(supabase);
  if (!user) redirect("/mi-campana/ingresar");
  return { supabase, userId: user.id, campanaId };
}

export async function cargarEjemplo(_prev: { mensaje: string } | null, form: FormData) {
  const campanaId = String(form.get("campanaId") ?? "");
  const cultivo = String(form.get("cultivo") ?? "");
  if (!esCultivo(cultivo)) return { mensaje: "Elegí maíz, soja o trigo." };
  const { supabase, userId } = await sesion(campanaId);
  const { count } = await supabase
    .from("campaign_cost_lines")
    .select("id", { count: "exact", head: true })
    .eq("campaign_id", campanaId)
    .eq("user_id", userId)
    .eq("crop_key", cultivo)
    .is("deleted_at", null);
  if ((count ?? 0) > 0) return { mensaje: "Esta estructura ya está cargada. Editala o borrá los ítems." };
  const filas = plantilla(cultivo).map((linea) => ({
    campaign_id: campanaId,
    user_id: userId,
    crop_key: cultivo,
    group_kind: linea.grupo,
    classification: linea.clasificacion,
    name: linea.nombre,
    mode: linea.modo,
    input_unit: linea.unidad,
    dose_per_ha: linea.dosis,
    unit_cost_usd: linea.costoUnitario,
    percent_rate: linea.porcentaje,
    sort_order: linea.orden,
  }));
  const { error } = await supabase.from("campaign_cost_lines").insert(filas);
  if (error) return { mensaje: "No se pudo cargar el ejemplo." };
  await asegurarFlete(supabase, campanaId, userId, cultivo);
  redirect(`/mi-campana/${campanaId}/costos?cultivo=${cultivo}`);
}

export async function guardarLinea(_prev: { mensaje: string } | null, form: FormData) {
  const campanaId = String(form.get("campanaId") ?? "");
  const cultivo = String(form.get("cultivo") ?? "");
  const lineaId = String(form.get("lineaId") ?? "");
  if (!esCultivo(cultivo)) return { mensaje: "Elegí el cultivo." };
  const validado = validarLinea({
    nombre: String(form.get("nombre") ?? ""),
    grupo: String(form.get("grupo") ?? ""),
    clasificacion: String(form.get("clasificacion") ?? ""),
    modo: String(form.get("modo") ?? ""),
    unidad: String(form.get("unidad") ?? ""),
    dosis: String(form.get("dosis") ?? ""),
    costoUnitario: String(form.get("costoUnitario") ?? ""),
    porcentaje: String(form.get("porcentaje") ?? ""),
  });
  if (!validado.ok) return { mensaje: validado.mensaje };
  const { supabase, userId } = await sesion(campanaId);
  const fila = {
    campaign_id: campanaId,
    user_id: userId,
    crop_key: cultivo,
    group_kind: validado.valor.grupo,
    classification: validado.valor.clasificacion,
    name: validado.valor.nombre,
    mode: validado.valor.modo,
    input_unit: validado.valor.unidad,
    dose_per_ha: validado.valor.dosis,
    unit_cost_usd: validado.valor.costoUnitario,
    percent_rate: validado.valor.porcentaje,
  };
  const { error } = lineaId
    ? await supabase.from("campaign_cost_lines").update(fila).eq("id", lineaId).eq("user_id", userId).eq("campaign_id", campanaId)
    : await supabase.from("campaign_cost_lines").insert({ ...fila, sort_order: Date.now() % 100000 });
  if (error) return { mensaje: "No se pudo guardar el ítem." };
  redirect(`/mi-campana/${campanaId}/costos?cultivo=${cultivo}`);
}

export async function borrarLinea(form: FormData) {
  const campanaId = String(form.get("campanaId") ?? "");
  const cultivo = String(form.get("cultivo") ?? "");
  const lineaId = String(form.get("lineaId") ?? "");
  const { supabase, userId } = await sesion(campanaId);
  await supabase
    .from("campaign_cost_lines")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", lineaId)
    .eq("user_id", userId)
    .eq("campaign_id", campanaId);
  redirect(`/mi-campana/${campanaId}/costos?cultivo=${esCultivo(cultivo) ? cultivo : "maiz"}`);
}

export async function guardarFlete(_prev: { mensaje: string } | null, form: FormData) {
  const campanaId = String(form.get("campanaId") ?? "");
  const cultivo = String(form.get("cultivo") ?? "");
  if (!esCultivo(cultivo)) return { mensaje: "Elegí el cultivo." };
  const km = Number(String(form.get("km") ?? "").replace(",", "."));
  const largo = Number(String(form.get("largo") ?? "").replace(",", "."));
  const tcRaw = String(form.get("tc") ?? "").trim().replace(",", ".");
  const tc = tcRaw ? Number(tcRaw) : null;
  if (!Number.isFinite(km) || km < 0) return { mensaje: "Los kilómetros cortos no pueden ser negativos." };
  if (!Number.isFinite(largo) || largo < 0) return { mensaje: "El flete largo no puede ser negativo." };
  if (tc != null && !(tc > 0)) return { mensaje: "El tipo de cambio tiene que ser mayor que cero." };
  const { supabase, userId } = await sesion(campanaId);
  const { data: actual } = await supabase
    .from("campaign_freight_settings")
    .select("id")
    .eq("campaign_id", campanaId)
    .eq("crop_key", cultivo)
    .is("deleted_at", null)
    .maybeSingle();
  const datos = { short_km: km, long_ars_tn: largo, fx_override: tc };
  const { error } = actual
    ? await supabase.from("campaign_freight_settings").update(datos).eq("id", actual.id).eq("user_id", userId)
    : await supabase.from("campaign_freight_settings").insert({ ...datos, campaign_id: campanaId, user_id: userId, crop_key: cultivo });
  if (error) return { mensaje: "No se pudo guardar el flete." };
  const { data: tramos } = await supabase
    .from("campaign_freight_brackets")
    .select("id, km_from")
    .eq("campaign_id", campanaId)
    .eq("user_id", userId)
    .is("deleted_at", null);
  for (const base of TRAMOS_FLETE_CORTO) {
    const tarifa = Number(String(form.get(`tarifa-${base.desde}`) ?? base.tarifa).replace(",", "."));
    if (!Number.isFinite(tarifa) || tarifa < 0) return { mensaje: "Hay una tarifa de flete corto inválida." };
    const existente = (tramos ?? []).find((tramo) => Number(tramo.km_from) === base.desde);
    if (existente) {
      await supabase.from("campaign_freight_brackets").update({ rate_ars_tn: tarifa, km_to: base.hasta }).eq("id", existente.id);
    } else {
      await supabase.from("campaign_freight_brackets").insert({
        campaign_id: campanaId,
        user_id: userId,
        km_from: base.desde,
        km_to: base.hasta,
        rate_ars_tn: tarifa,
        sort_order: base.desde,
      });
    }
  }
  redirect(`/mi-campana/${campanaId}/costos?cultivo=${cultivo}`);
}

async function asegurarFlete(
  supabase: Awaited<ReturnType<typeof crearClienteServidor>>,
  campanaId: string,
  userId: string,
  cultivo: CultivoClave,
) {
  const { data: ajuste } = await supabase
    .from("campaign_freight_settings")
    .select("id")
    .eq("campaign_id", campanaId)
    .eq("crop_key", cultivo)
    .is("deleted_at", null)
    .maybeSingle();
  if (!ajuste) {
    await supabase.from("campaign_freight_settings").insert({
      campaign_id: campanaId,
      user_id: userId,
      crop_key: cultivo,
      short_km: KM_CORTOS_DEFAULT,
      long_ars_tn: FLETE_LARGO_DEFAULT,
    });
  }
  const { count } = await supabase
    .from("campaign_freight_brackets")
    .select("id", { count: "exact", head: true })
    .eq("campaign_id", campanaId)
    .eq("user_id", userId)
    .is("deleted_at", null);
  if ((count ?? 0) === 0) {
    await supabase.from("campaign_freight_brackets").insert(
      TRAMOS_FLETE_CORTO.map((tramo) => ({
        campaign_id: campanaId,
        user_id: userId,
        km_from: tramo.desde,
        km_to: tramo.hasta,
        rate_ars_tn: tramo.tarifa,
        sort_order: tramo.desde,
      })),
    );
  }
}
