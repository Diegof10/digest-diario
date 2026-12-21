import AvisoCampanaCreada from "@/components/mi-campana/AvisoCampanaCreada";
import TableroResumen from "@/components/mi-campana/TableroResumen";
import VistaCampana from "@/components/mi-campana/VistaCampana";
import { cargarCampana, cargarLotesSimulables } from "@/lib/mi-campana/cargar-campana";
import { campanaRecienCreada } from "@/lib/mi-campana/navegacion";
import { tableroCampana } from "@/lib/mi-campana/resumen";

export default async function CampanaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ creada?: string | string[] }>;
}) {
  const { id } = await params;
  const { creada } = await searchParams;
  await cargarCampana(id);
  const { campana, lotes } = await cargarLotesSimulables(id);
  const tablero = tableroCampana(lotes);
  return (
    <>
      {campanaRecienCreada(creada) ? <AvisoCampanaCreada campanaId={campana.id} /> : null}
      <TableroResumen
        tablero={tablero}
        campanaId={campana.id}
        titulo={campana.nombre}
        subtitulo={`${campana.inicio ?? "s/d"} al ${campana.fin ?? "s/d"} · ${campana.moneda}`}
      />
      <VistaCampana campana={campana} />
    </>
  );
}
