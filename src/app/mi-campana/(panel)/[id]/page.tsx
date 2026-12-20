import TableroResumen from "@/components/mi-campana/TableroResumen";
import VistaCampana from "@/components/mi-campana/VistaCampana";
import { cargarCampana, cargarLotesSimulables } from "@/lib/mi-campana/cargar-campana";
import { tableroCampana } from "@/lib/mi-campana/resumen";

export default async function CampanaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await cargarCampana(id);
  const { campana, lotes } = await cargarLotesSimulables(id);
  const tablero = tableroCampana(lotes);
  return (
    <>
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
