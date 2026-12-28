"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { mensajeDeIngreso, validarIngreso, validarSolicitud } from "./acceso";
import { destinoCampanaCreada } from "./navegacion";
import { validarCosto, validarCultivo, type DestinoCosto } from "./operacion";
import { asegurarPerfil } from "./perfil";
import { validarEscenarioGuardado } from "./simulador";
import { alquilerVacio, esUuid, validarCampana, validarEstablecimiento, validarLote } from "./validar";
import { FUENTE_A3500 } from "@/lib/economics/types";
import { crearClienteServidor } from "@/lib/supabase/server";

export type EstadoFormulario = { mensaje: string } | null;

async function sesion() {
  const supabase = await crearClienteServidor();
  const user = await asegurarPerfil(supabase);
  if (!user) redirect("/mi-campana/ingresar");
  return { supabase, userId: user.id };
}

export async function ingresar(_prev: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const validado = validarIngreso({
    email: String(form.get("email") ?? ""),
    clave: String(form.get("clave") ?? ""),
  });
  if (!validado.ok) return { mensaje: validado.mensaje };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({
    email: validado.valor.email,
    password: validado.valor.clave,
  });
  if (error) return { mensaje: mensajeDeIngreso(error) };
  await asegurarPerfil(supabase);
  redirect("/mi-campana");
}

export async function solicitarAcceso(_prev: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const validado = validarSolicitud({
    email: String(form.get("email") ?? ""),
    nombre: String(form.get("nombre") ?? ""),
    telefono: String(form.get("telefono") ?? ""),
    mensaje: String(form.get("mensaje") ?? ""),
    sitio: String(form.get("sitio") ?? ""),
  });
  if (!validado.ok) return { mensaje: validado.mensaje };
  if (validado.ignorar) return { mensaje: "Recibimos tu pedido, te vamos a contactar" };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("solicitudes_acceso").insert({
    email: validado.valor.email,
    nombre: validado.valor.nombre,
    telefono: validado.valor.telefono,
    mensaje: validado.valor.mensaje,
  });
  if (error) return { mensaje: "No pudimos guardar el pedido. Probá de nuevo." };
  return { mensaje: "Recibimos tu pedido, te vamos a contactar" };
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
  refrescarCampanas(data.id);
  redirect(destinoCampanaCreada(data.id));
}

export async function editarCampana(_prev: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const campanaId = String(form.get("campanaId") ?? "");
  if (!esUuid(campanaId)) return { mensaje: "La campaña no es válida." };
  const validado = validarCampana({
    nombre: String(form.get("nombre") ?? ""),
    inicio: String(form.get("inicio") ?? ""),
    fin: String(form.get("fin") ?? ""),
    moneda: String(form.get("moneda") ?? ""),
  });
  if (!validado.ok) return { mensaje: validado.mensaje };
  const { supabase, userId } = await sesion();
  const { data: actual } = await supabase
    .from("campaigns")
    .select("id, status")
    .eq("id", campanaId)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!actual) return { mensaje: "No se encontró la campaña." };
  if (actual.status === "closed") {
    return { mensaje: "La campaña está cerrada. Reabrila con una confirmación antes de editarla." };
  }
  const { error } = await supabase
    .from("campaigns")
    .update({
      name: validado.valor.nombre,
      start_date: validado.valor.inicio,
      end_date: validado.valor.fin,
      base_currency: validado.valor.moneda,
    })
    .eq("id", campanaId)
    .eq("user_id", userId);
  if (error) return { mensaje: mensajeDeBase(error, "No se pudo editar la campaña.") };
  refrescarCampanas(campanaId);
  redirect(`/mi-campana/${campanaId}`);
}

export async function cerrarCampana(_prev: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const campanaId = String(form.get("campanaId") ?? "");
  if (!esUuid(campanaId)) return { mensaje: "La campaña no es válida." };
  const { supabase, userId } = await sesion();
  const { error } = await supabase
    .from("campaigns")
    .update({ status: "closed" })
    .eq("id", campanaId)
    .eq("user_id", userId)
    .is("deleted_at", null);
  if (error) return { mensaje: mensajeDeBase(error, "No se pudo cerrar la campaña.") };
  refrescarCampanas(campanaId);
  redirect(`/mi-campana/${campanaId}`);
}

export async function reabrirCampana(_prev: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const campanaId = String(form.get("campanaId") ?? "");
  const nota = String(form.get("nota") ?? "").trim();
  if (!esUuid(campanaId)) return { mensaje: "La campaña no es válida." };
  if (!nota) return { mensaje: "Para reabrir la campaña hace falta una nota de confirmación." };
  const { supabase } = await sesion();
  const { error } = await supabase.rpc("reabrir_campana", { p_campaign_id: campanaId, p_note: nota });
  if (error) return { mensaje: mensajeDeBase(error, "No se pudo reabrir la campaña.") };
  refrescarCampanas(campanaId);
  redirect(`/mi-campana/${campanaId}`);
}

export async function eliminarCampana(form: FormData): Promise<void> {
  const campanaId = String(form.get("campanaId") ?? "");
  if (!esUuid(campanaId)) return;
  const { supabase, userId } = await sesion();
  const { data: actual } = await supabase
    .from("campaigns")
    .select("id, status")
    .eq("id", campanaId)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!actual || actual.status === "closed") return;
  const { error } = await supabase
    .from("campaigns")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", campanaId)
    .eq("user_id", userId)
    .is("deleted_at", null);
  if (error) return;
  refrescarCampanas(campanaId);
  const { data: restantes } = await supabase
    .from("campaigns")
    .select("id, status")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  const siguiente = (restantes ?? []).find((campana) => campana.status !== "closed") ?? restantes?.[0];
  redirect(siguiente ? `/mi-campana/${siguiente.id}` : "/mi-campana");
}

export async function guardarEscenario(_prev: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const campanaId = String(form.get("campanaId") ?? "");
  if (!esUuid(campanaId)) return { mensaje: "La campaña no es válida." };
  const validado = validarEscenarioGuardado({
    nombre: String(form.get("nombre") ?? ""),
    planId: String(form.get("planId") ?? ""),
    rinde: String(form.get("rinde") ?? ""),
    precio: String(form.get("precio") ?? ""),
    moneda: String(form.get("moneda") ?? ""),
  });
  if (!validado.ok) return { mensaje: validado.mensaje };
  if (!esUuid(validado.valor.planId)) return { mensaje: "El cultivo del escenario no es válido." };
  const { supabase } = await sesion();
  const { data: plan } = await supabase
    .from("crop_plans")
    .select("id, expected_yield, expected_price")
    .eq("id", validado.valor.planId)
    .eq("campaign_id", campanaId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!plan) return { mensaje: "No se encontró el cultivo de ese lote." };
  const { error } = await supabase.from("scenarios").insert({
    campaign_id: campanaId,
    crop_plan_id: validado.valor.planId,
    name: validado.valor.nombre,
    expected_yield: validado.valor.rinde,
    expected_price: validado.valor.precio,
    price_currency: validado.valor.moneda,
  });
  if (error) return { mensaje: mensajeDeBase(error, "No se pudo guardar el escenario.") };
  const { data: despues } = await supabase
    .from("crop_plans")
    .select("expected_yield, expected_price")
    .eq("id", validado.valor.planId)
    .maybeSingle();
  if (!despues || Number(despues.expected_yield) !== Number(plan.expected_yield) || Number(despues.expected_price) !== Number(plan.expected_price)) {
    return { mensaje: "El escenario no puede modificar el plan original." };
  }
  redirect(`/mi-campana/${campanaId}/simulador`);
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
    ...alquilerVacio(),
    ...validado.valor.alquiler,
  });
  if (error) return { mensaje: mensajeDeBase(error, "No se pudo guardar el lote en la campaña.") };
  redirect(`/mi-campana/${campanaId}/establecimientos`);
}

export async function editarLote(_prev: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const campanaId = String(form.get("campanaId") ?? "");
  const loteId = String(form.get("loteId") ?? "");
  const fieldId = String(form.get("fieldId") ?? "");
  const validado = leerLote(form);
  if (!validado.ok) return { mensaje: validado.mensaje };
  const { supabase, userId } = await sesion();
  const { error: errorPadron } = await supabase.from("fields").update({ name: validado.valor.nombre }).eq("id", fieldId).eq("user_id", userId);
  if (errorPadron) return { mensaje: mensajeDeBase(errorPadron, "No se pudo actualizar el lote del padrón.") };
  const { error } = await supabase
    .from("campaign_fields")
    .update({
      name: validado.valor.nombre,
      hectares: validado.valor.hectareas,
      tenure_type: validado.valor.tenencia,
      ...alquilerVacio(),
      ...validado.valor.alquiler,
    })
    .eq("id", loteId)
    .eq("campaign_id", campanaId)
    .eq("user_id", userId);
  if (error) return { mensaje: mensajeDeBase(error, "No se pudo actualizar el lote.") };
  redirect(`/mi-campana/${campanaId}/establecimientos`);
}

function leerLote(form: FormData) {
  return validarLote({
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
}

export async function guardarCultivo(_prev: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const campanaId = String(form.get("campanaId") ?? "");
  const planId = String(form.get("planId") ?? "");
  const validado = validarCultivo({
    loteId: String(form.get("loteId") ?? ""),
    cultivoId: String(form.get("cultivoId") ?? ""),
    rinde: String(form.get("rinde") ?? ""),
    precio: String(form.get("precio") ?? ""),
    moneda: String(form.get("moneda") ?? ""),
  });
  if (!validado.ok) return { mensaje: validado.mensaje };
  const { supabase } = await sesion();
  const fila = {
    campaign_id: campanaId,
    campaign_field_id: validado.valor.loteId,
    crop_id: validado.valor.cultivoId,
    expected_yield: validado.valor.rinde,
    expected_price: validado.valor.precio,
    price_currency: validado.valor.moneda,
    status: "ready" as const,
  };
  const { error } = planId
    ? await supabase.from("crop_plans").update(fila).eq("id", planId).eq("campaign_id", campanaId).is("deleted_at", null)
    : await supabase.from("crop_plans").insert(fila);
  if (error) {
    if (error.code === "23505") return { mensaje: "Ese lote ya tiene un cultivo. Editalo en lugar de cargar otro." };
    return { mensaje: "No se pudo guardar el cultivo." };
  }
  redirect(`/mi-campana/${campanaId}/cultivos`);
}

export async function guardarCosto(_prev: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const campanaId = String(form.get("campanaId") ?? "");
  const destinos = destinosDelFormulario(form);
  const validado = validarCosto({
    clase: String(form.get("clase") ?? ""),
    descripcion: String(form.get("descripcion") ?? ""),
    importe: String(form.get("importe") ?? ""),
    moneda: String(form.get("moneda") ?? ""),
    unidad: String(form.get("unidad") ?? "total"),
    metodo: String(form.get("metodo") ?? "per_hectare"),
    hectareasImputadas: String(form.get("hectareasImputadas") ?? ""),
    destinos,
    fechaTasa: String(form.get("fechaTasa") ?? ""),
    tasa: String(form.get("tasa") ?? ""),
  });
  if (!validado.ok) return { mensaje: validado.mensaje };
  if (validado.valor.clase === "direct") {
    return { mensaje: "Los costos directos se cargan dentro de cada rubro del cultivo." };
  }
  const { supabase } = await sesion();
  let tasaId: string | null = null;
  const tasa = validado.valor.tasa;
  if (tasa) {
    const { data: existente } = await supabase
      .from("exchange_rates")
      .select("id, rate")
      .eq("campaign_id", campanaId)
      .eq("effective_date", tasa.fecha)
      .is("deleted_at", null)
      .maybeSingle();
    if (existente && Number(existente.rate) !== tasa.tasa) {
      return { mensaje: "Esa fecha ya tiene otra cotización A3500 en la campaña." };
    }
    tasaId = existente?.id ?? null;
    if (!tasaId) {
      const { data: creada, error } = await supabase
        .from("exchange_rates")
        .insert({
          campaign_id: campanaId,
          currency: "USD",
          quote_currency: "ARS",
          rate: tasa.tasa,
          effective_date: tasa.fecha,
          source: FUENTE_A3500,
        })
        .select("id")
        .single();
      if (error || !creada) return { mensaje: "No se pudo guardar la cotización A3500." };
      tasaId = creada.id;
    }
  }
  const primero = destinos[0];
  const directo = false;
  const conversion = tasa
    ? {
        exchange_rate: tasa.tasa,
        exchange_rate_id: tasaId,
        rate_effective_date: tasa.fecha,
        rate_source: FUENTE_A3500,
        converted_amount: validado.valor.importe / tasa.tasa,
        converted_currency: "USD",
      }
    : {};
  const { data: costo, error } = await supabase
    .from("costs")
    .insert({
      campaign_id: campanaId,
      campaign_field_id: directo ? primero.id : null,
      campaign_farm_id: directo ? primero.farmId : null,
      category: String(form.get("categoria") ?? (directo ? "semillas" : "administracion")),
      description: validado.valor.descripcion,
      amount: validado.valor.importe,
      currency: validado.valor.moneda,
      unit_type: directo ? validado.valor.unidad : "total",
      cost_type: "budgeted",
      cost_class: validado.valor.clase,
      allocation_method: validado.valor.metodo,
      hectares_imputed: validado.valor.hectareasImputadas,
      ...conversion,
    })
    .select("id")
    .single();
  if (error || !costo) return { mensaje: mensajeDeBase(error, "No se pudo guardar el costo.") };
  const filas = validado.valor.asignacion.asignado
    .map((fila) => {
      const destino = destinos.find((item) => item.id === fila.destinoId);
      if (!destino || fila.importe <= 0) return null;
      return {
        cost_id: costo.id,
        campaign_id: campanaId,
        campaign_field_id: destino.id,
        campaign_farm_id: destino.farmId,
        allocated_amount: fila.importe,
        allocated_hectares: destino.hectareas,
        allocation_percent: destino.porcentaje ?? null,
        basis_production_qq: destino.produccionQq ?? null,
      };
    })
    .filter((fila) => fila != null);
  const { error: errorAsignacion } = await supabase.from("cost_allocations").insert(filas);
  if (errorAsignacion) {
    await supabase.from("costs").delete().eq("id", costo.id).eq("campaign_id", campanaId);
    return { mensaje: mensajeDeBase(errorAsignacion, "No se pudo repartir el costo.") };
  }
  redirect(`/mi-campana/${campanaId}/costos`);
}

export async function editarCosto(_prev: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const campanaId = String(form.get("campanaId") ?? "");
  const costoId = String(form.get("costoId") ?? "");
  const descripcion = String(form.get("descripcion") ?? "").trim();
  const importe = Number(String(form.get("importe") ?? "").trim().replace(",", "."));
  if (!esUuid(campanaId) || !esUuid(costoId)) return { mensaje: "El costo no es válido." };
  if (!descripcion) return { mensaje: "La descripción es obligatoria." };
  if (!Number.isFinite(importe) || importe <= 0) return { mensaje: "El importe tiene que ser mayor que cero." };
  const { supabase } = await sesion();
  const { data: costo } = await supabase
    .from("costs")
    .select("id, amount")
    .eq("id", costoId)
    .eq("campaign_id", campanaId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!costo) return { mensaje: "No se encontró el costo." };
  const anterior = Number(costo.amount);
  const factor = anterior > 0 ? importe / anterior : 1;
  const { data: asignaciones } = await supabase
    .from("cost_allocations")
    .select("id, allocated_amount")
    .eq("cost_id", costoId)
    .eq("campaign_id", campanaId)
    .is("deleted_at", null);
  if (factor < 1) {
    for (const fila of asignaciones ?? []) {
      const { error } = await supabase
        .from("cost_allocations")
        .update({ allocated_amount: Number(fila.allocated_amount) * factor })
        .eq("id", fila.id)
        .eq("campaign_id", campanaId);
      if (error) return { mensaje: mensajeDeBase(error, "No se pudo actualizar el reparto del costo.") };
    }
  }
  const { error } = await supabase
    .from("costs")
    .update({ description: descripcion, amount: importe })
    .eq("id", costoId)
    .eq("campaign_id", campanaId);
  if (error) return { mensaje: mensajeDeBase(error, "No se pudo modificar el costo.") };
  if (factor > 1) {
    for (const fila of asignaciones ?? []) {
      const { error: errorAsignacion } = await supabase
        .from("cost_allocations")
        .update({ allocated_amount: Number(fila.allocated_amount) * factor })
        .eq("id", fila.id)
        .eq("campaign_id", campanaId);
      if (errorAsignacion) return { mensaje: mensajeDeBase(errorAsignacion, "No se pudo actualizar el reparto del costo.") };
    }
  }
  redirect(`/mi-campana/${campanaId}/costos`);
}

function destinosDelFormulario(form: FormData): (DestinoCosto & { farmId: string })[] {
  return form
    .getAll("destino")
    .map((valor) => String(valor))
    .filter(Boolean)
    .map((id) => ({
      id,
      farmId: String(form.get(`farm-${id}`) ?? ""),
      hectareas: Number(String(form.get(`ha-${id}`) ?? "0")),
      produccionQq: Number(String(form.get(`qq-${id}`) ?? "")) || undefined,
      porcentaje: Number(String(form.get(`pct-${id}`) ?? "")) || undefined,
    }));
}

function refrescarCampanas(campanaId?: string) {
  revalidatePath("/mi-campana", "layout");
  revalidatePath("/mi-campana");
  revalidatePath("/mi-campana/campanas");
  revalidatePath("/mi-campana/nueva");
  if (campanaId) revalidatePath(`/mi-campana/${campanaId}`);
}

function mensajeDeBase(error: { message: string; code?: string } | null, fallback: string) {
  const texto = error?.message ?? "";
  if (texto.includes("MC_ESTABLECIMIENTO")) {
    return "La suma de los lotes supera la superficie total del establecimiento.";
  }
  if (texto.includes("MC_PROPIO") || texto.includes("MC_ALQUILER")) {
    return "Revisá la tenencia y el contrato de alquiler.";
  }
  return fallback;
}
