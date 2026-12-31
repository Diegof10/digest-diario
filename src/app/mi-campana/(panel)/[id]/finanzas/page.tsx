import { notFound, redirect } from "next/navigation";
import VistaFinanzas from "@/components/mi-campana/VistaFinanzas";
import { cargarLotesSimulables } from "@/lib/mi-campana/cargar-campana";
import { flujoDeCarga, mesesCampana } from "@/lib/mi-campana/finanzas";
import { esUuid } from "@/lib/mi-campana/validar";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function FinanzasPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!esUuid(id)) notFound();
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const carga = await cargarLotesSimulables(id);
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Cordoba" }).format(new Date());
  return (
    <VistaFinanzas
      campanaId={id}
      cerrada={carga.campana.estado === "closed"}
      flujo={flujoDeCarga(carga)}
      financiamientos={carga.financiamientos}
      mesesCalendario={mesesCampana(carga.campana.inicio, carga.campana.fin)}
      hoy={hoy}
    />
  );
}
