import VistaCampana from "@/components/mi-campana/VistaCampana";
import { cargarCampana } from "@/lib/mi-campana/cargar-campana";

export default async function CampanaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { campana } = await cargarCampana(id);
  return <VistaCampana campana={campana} />;
}
