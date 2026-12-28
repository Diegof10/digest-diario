import Link from "next/link";
import { redirect } from "next/navigation";
import SelectorResumenCampana from "@/components/mi-campana/SelectorResumenCampana";
import TableroResumen from "@/components/mi-campana/TableroResumen";
import TablaCampana from "@/components/mi-campana/TablaCampana";
import { cargarLotesSimulables } from "@/lib/mi-campana/cargar-campana";
import { estadoCampana } from "@/lib/mi-campana/navegacion";
import { tableroCampana } from "@/lib/mi-campana/resumen";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function InicioCampana({
  searchParams,
}: {
  searchParams: Promise<{ campana?: string }>;
}) {
  const consulta = await searchParams;
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const { data } = await supabase
    .from("campaigns")
    .select("id, name, start_date, end_date, base_currency, status")
    .eq("user_id", auth.user.id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  const campanas = data ?? [];
  if (campanas.length === 0) {
    return (
      <section className="mc-welcome">
        <h2>Bienvenido a Mi Campaña</h2>
        <p>Empezá a conocer cuánto cuesta producir y cuánto podés ganar.</p>
        <Link href="/mi-campana?panel=nueva" className="mc-btn mc-btn-primary">
          + Nueva campaña
        </Link>
      </section>
    );
  }
  const pedida = campanas.find((campana) => campana.id === consulta.campana);
  const ultima = pedida ?? campanas.find((campana) => campana.status !== "closed") ?? campanas[0];
  const { lotes, comercial } = await cargarLotesSimulables(ultima.id);
  const tablero = tableroCampana(lotes, comercial);
  return (
    <>
      <SelectorResumenCampana
        seleccionada={ultima.id}
        campanas={campanas.map((campana) => ({
          id: campana.id,
          nombre: campana.name,
          inicio: campana.start_date,
          fin: campana.end_date,
          estado: estadoCampana(campana.status),
        }))}
      />
      <TableroResumen
        tablero={tablero}
        campanaId={ultima.id}
        titulo="Resumen"
        subtitulo={`Campaña ${ultima.name}${ultima.start_date ? ` · ${ultima.start_date}` : ""}${ultima.end_date ? ` al ${ultima.end_date}` : ""} · ${ultima.base_currency}`}
      />
      <section className="mc-panel">
        <div className="mc-panel-head">
          <h2>Campañas recientes</h2>
          <Link href={`/mi-campana/${ultima.id}`} className="mc-btn">
            Abrir campaña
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
              {campanas.slice(0, 6).map((campana) => {
                const seleccionada = campana.id === ultima.id;
                return (
                  <tr key={campana.id} aria-selected={seleccionada} className={seleccionada ? "mc-fila-sel" : undefined}>
                    <td>
                      <Link href={`/mi-campana?campana=${campana.id}`}>{campana.name}</Link>
                      {seleccionada ? <span className="mc-badge abierta">Seleccionada</span> : null}
                    </td>
                    <td className="mc-num">{campana.start_date ?? "s/d"}</td>
                    <td className="mc-num">{campana.end_date ?? "s/d"}</td>
                    <td className="num">{campana.base_currency}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TablaCampana>
      </section>
    </>
  );
}
