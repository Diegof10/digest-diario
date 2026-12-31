import { notFound, redirect } from "next/navigation";
import VistaFinanzas from "@/components/mi-campana/VistaFinanzas";
import { cargarLotesSimulables } from "@/lib/mi-campana/cargar-campana";
import { flujoDeCarga, ventanaDefault, type VentanaCultivo } from "@/lib/mi-campana/finanzas";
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
  const guardadas = new Map((carga.caja.ventanas ?? []).map((ventana) => [ventana.cropId, ventana]));
  const vistas = new Map<string, VentanaCultivo>();
  for (const lote of carga.lotes) {
    if (!lote.cropId || !lote.cultivo || vistas.has(lote.cropId)) continue;
    vistas.set(lote.cropId, ventanaDefault(lote.cropId, lote.cultivo, guardadas.get(lote.cropId)));
  }
  return (
    <VistaFinanzas
      campanaId={id}
      cerrada={carga.campana.estado === "closed"}
      flujo={flujoDeCarga(carga)}
      financiamientos={carga.financiamientos}
      ventanas={[...vistas.values()]}
      hoy={hoy}
    />
  );
}
