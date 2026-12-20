import Link from "next/link";
import { redirect } from "next/navigation";
import KpiStrip from "@/components/mi-campana/KpiStrip";
import { cargarLotesSimulables } from "@/lib/mi-campana/cargar-campana";
import { indicadoresUltimaCampana } from "@/lib/mi-campana/resumen";
import { crearClienteServidor } from "@/lib/supabase/server";
import TablaCampana from "@/components/mi-campana/TablaCampana";

export default async function InicioCampana() {
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const { data } = await supabase
    .from("campaigns")
    .select("id, name, start_date, end_date, base_currency")
    .eq("user_id", auth.user.id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  const campanas = data ?? [];
  if (campanas.length === 0) {
    return (
      <section className="mc-welcome">
        <h2>Bienvenido a Mi Campaña</h2>
        <p>Empezá a conocer cuánto cuesta producir y cuánto podés ganar.</p>
        <Link href="/mi-campana/nueva" className="mc-btn mc-btn-primary">
          Crear mi primera campaña
        </Link>
      </section>
    );
  }
  const ultima = campanas[0];
  const { lotes } = await cargarLotesSimulables(ultima.id);
  const indicadores = indicadoresUltimaCampana(lotes);
  return (
    <>
      <KpiStrip
        items={[
          { etiqueta: "Campañas", valor: String(campanas.length) },
          { etiqueta: "Última", valor: ultima.name },
          { etiqueta: "Hectáreas", valor: indicadores.hectareas },
          { etiqueta: "Margen bruto", valor: indicadores.margen, detalle: indicadores.margenHa },
          { etiqueta: "Resultado operativo", valor: indicadores.resultado, detalle: indicadores.resultadoHa },
        ]}
      />
      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>Campañas recientes</h2>
          <Link href="/mi-campana/campanas" className="mc-btn">
            Ver todas
          </Link>
        </div>
        <TablaCampana>
          <table className="mc-table">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Inicio</th>
              <th>Fin</th>
              <th className="num">Moneda</th>
            </tr>
          </thead>
          <tbody>
            {campanas.slice(0, 6).map((campana) => (
              <tr key={campana.id}>
                <td>
                  <Link href={`/mi-campana/${campana.id}`}>{campana.name}</Link>
                </td>
                <td className="mc-num">{campana.start_date ?? "s/d"}</td>
                <td className="mc-num">{campana.end_date ?? "s/d"}</td>
                <td className="num">{campana.base_currency}</td>
              </tr>
            ))}
          </tbody>
        </table>
          </TablaCampana>
      </section>
    </>
  );
}
