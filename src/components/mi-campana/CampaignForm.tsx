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
    <label>
      {etiqueta}
      <input name={nombre} type={tipo} required={requerido} />
    </label>
  );
}
