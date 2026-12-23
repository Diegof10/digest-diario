import { Suspense } from "react";
import VistaSimulador from "@/components/mi-campana/VistaSimulador";
import { cargarCampana, cargarLotesSimulables } from "@/lib/mi-campana/cargar-campana";

export default async function SimuladorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { campana, lotes, tasaGeneral, planesArs, comercial } = await cargarLotesSimulables(id);
  const { supabase } = await cargarCampana(id);
  const { data: escenarios } = await supabase
    .from("scenarios")
    .select("id, name, crop_plan_id, expected_yield, expected_price, price_currency")
    .eq("campaign_id", id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  return (
    <Suspense fallback={<p className="mc-note">Cargando simulador…</p>}>
      <VistaSimulador
        campanaId={id}
        cerrada={campana.estado === "closed"}
        lotes={lotes}
        comercial={comercial}
        avisoPesos={
          planesArs
            ? tasaGeneral
              ? `Los precios en pesos usan la cotización A3500 del ${tasaGeneral.fecha}.`
              : "Hay precios en pesos y la campaña no tiene una cotización A3500 cargada."
            : null
        }
        guardados={(escenarios ?? []).map((escenario) => ({
          id: escenario.id,
          nombre: escenario.name,
          planId: escenario.crop_plan_id,
          rinde: escenario.expected_yield == null ? null : Number(escenario.expected_yield),
          precio: escenario.expected_price == null ? null : Number(escenario.expected_price),
          moneda: escenario.price_currency,
        }))}
      />
    </Suspense>
  );
}
