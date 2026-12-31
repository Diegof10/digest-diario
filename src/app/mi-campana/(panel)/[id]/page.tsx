import AvisoCampanaCreada from "@/components/mi-campana/AvisoCampanaCreada";
import TableroResumen from "@/components/mi-campana/TableroResumen";
import VistaCampana from "@/components/mi-campana/VistaCampana";
import { campanaTieneVentas, NOTA_ESTIMADO_INTACTO } from "@/lib/mi-campana/comercializacion";
import { cargarCampana, cargarLotesSimulables } from "@/lib/mi-campana/cargar-campana";
import { campanaRecienCreada } from "@/lib/mi-campana/navegacion";
import { flujoDeCarga } from "@/lib/mi-campana/finanzas";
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
  const carga = await cargarLotesSimulables(id);
  const { campana, lotes, comercial, ventas } = carga;
  const tablero = tableroCampana(lotes, comercial);
  return (
    <>
      {campanaRecienCreada(creada) ? <AvisoCampanaCreada campanaId={campana.id} /> : null}
      <TableroResumen
        tablero={tablero}
        campanaId={campana.id}
        titulo={campana.nombre}
        subtitulo={`${campana.inicio ?? "s/d"} al ${campana.fin ?? "s/d"} · ${campana.moneda}`}
        nota={campanaTieneVentas(ventas) ? NOTA_ESTIMADO_INTACTO : null}
        resultadoFinanciero={flujoDeCarga(carga).resultadoFinancieroUsd}
      />
      <VistaCampana campana={campana} />
    </>
  );
}
