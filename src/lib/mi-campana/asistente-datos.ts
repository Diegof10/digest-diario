import { armarCargaCampana, campanaDesdeFila } from "@/lib/mi-campana/armar-carga";
import { consultarFilasCampana } from "@/lib/mi-campana/cargar-campana";
import { leerPreciosMercado, type CampanaListaMcp } from "@/lib/mi-campana/mcp-datos";
import type { FuenteLectura } from "@/lib/mi-campana/asistente-herramientas";
import { crearClienteServidor } from "@/lib/supabase/server";

export async function fuenteLecturaSesion(): Promise<{ userId: string; fuente: FuenteLectura } | null> {
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const userId = auth.user.id;
  return {
    userId,
    fuente: {
      async listarCampanas() {
        const { data: campanas } = await supabase
          .from("campaigns")
          .select("id, name, status, start_date, end_date, base_currency")
          .eq("user_id", userId)
          .is("deleted_at", null)
          .order("created_at", { ascending: false });
        const lista: CampanaListaMcp[] = [];
        for (const campana of campanas ?? []) {
          const [{ data: lotes }, { data: planes }, { data: cultivos }] = await Promise.all([
            supabase.from("campaign_fields").select("hectares").eq("campaign_id", campana.id).eq("user_id", userId).is("deleted_at", null),
            supabase.from("crop_plans").select("crop_id").eq("campaign_id", campana.id).is("deleted_at", null),
            supabase.from("crops").select("id, name").eq("active", true).is("deleted_at", null),
          ]);
          const nombres = new Map((cultivos ?? []).map((cultivo) => [cultivo.id, cultivo.name]));
          const superficie = (lotes ?? []).reduce((suma, lote) => suma + Number(lote.hectares ?? 0), 0);
          const cultivosCampana = [...new Set((planes ?? []).map((plan) => nombres.get(plan.crop_id)).filter((nombre): nombre is string => Boolean(nombre)))];
          lista.push({
            id: campana.id,
            nombre: campana.name,
            estado: campana.status,
            inicio: campana.start_date,
            fin: campana.end_date,
            moneda: campana.base_currency,
            superficie,
            cultivos: cultivosCampana,
          });
        }
        return lista;
      },
      async cargarCampana(campaignId) {
        const { data: campana } = await supabase
          .from("campaigns")
          .select("id, name, start_date, end_date, base_currency, status")
          .eq("id", campaignId)
          .eq("user_id", userId)
          .is("deleted_at", null)
          .maybeSingle();
        if (!campana) return null;
        return armarCargaCampana(campanaDesdeFila(campana), await consultarFilasCampana(supabase, userId, campaignId));
      },
      precios: leerPreciosMercado,
    },
  };
}
