import { redirect } from "next/navigation";
import { Suspense } from "react";
import VistaCampanas from "@/components/mi-campana/VistaCampanas";
import { cargarLotesSimulables } from "@/lib/mi-campana/cargar-campana";
import { tableroCampana } from "@/lib/mi-campana/resumen";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function ListaCampanas() {
  const { filas, indicadores } = await leerCampanas();
  return (
    <Suspense fallback={<p className="mc-note">Cargando campañas…</p>}>
      <VistaCampanas campanas={filas} indicadores={indicadores} />
    </Suspense>
  );
}

async function leerCampanas() {
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const { data } = await supabase
    .from("campaigns")
    .select("id, name, start_date, end_date, base_currency")
    .eq("user_id", auth.user.id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  const filas = (data ?? []).map((campana) => ({
    id: campana.id,
    nombre: campana.name,
    inicio: campana.start_date,
    fin: campana.end_date,
    moneda: campana.base_currency,
  }));
  if (filas.length === 0) {
    return {
      filas,
      indicadores: { hectareas: "s/d", margen: "s/d", margenHa: "s/d", resultado: "s/d", resultadoHa: "s/d", resultadoPct: null, campana: null },
    };
  }
  const ultima = filas[0];
  const { lotes, comercial } = await cargarLotesSimulables(ultima.id);
  const tablero = tableroCampana(lotes, comercial);
  return {
    filas,
    indicadores: {
      hectareas: tablero.hectareas,
      margen: tablero.margen,
      margenHa: tablero.margenHa,
      resultado: tablero.resultado,
      resultadoHa: tablero.resultadoHa,
      resultadoPct: tablero.resultadoPct,
      campana: ultima.nombre,
    },
  };
}
