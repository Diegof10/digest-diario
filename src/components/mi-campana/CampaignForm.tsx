import { crearCampana } from "@/lib/mi-campana/acciones";
import CurrencySelector from "./CurrencySelector";
import Formulario from "./Formulario";

export default function CampaignForm() {
  return (
    <Formulario accion={crearCampana} boton="Guardar campaña">
      <Campo nombre="nombre" etiqueta="Nombre" requerido />
      <Campo nombre="inicio" etiqueta="Fecha inicial" tipo="date" requerido />
      <Campo nombre="fin" etiqueta="Fecha final" tipo="date" requerido />
      <CurrencySelector />
    </Formulario>
  );
}

function Campo({
  nombre,
  etiqueta,
  tipo = "text",
  requerido = false,
}: {
  nombre: string;
  etiqueta: string;
  tipo?: string;
  requerido?: boolean;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-[#3d4f44]">{etiqueta}</span>
      <input
        name={nombre}
        type={tipo}
        required={requerido}
        className="w-full rounded-md border border-[#d5e0d8] bg-white px-3 py-2"
      />
    </label>
  );
}
