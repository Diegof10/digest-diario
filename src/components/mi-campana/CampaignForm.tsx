import { crearCampana } from "@/lib/mi-campana/acciones";
import type { EstadoFormulario } from "@/lib/mi-campana/acciones";
import CurrencySelector from "./CurrencySelector";
import Formulario from "./Formulario";

export default function CampaignForm({
  accion = crearCampana,
  campanaId,
  valores,
}: {
  accion?: (estado: EstadoFormulario, form: FormData) => Promise<EstadoFormulario>;
  campanaId?: string;
  valores?: { nombre: string; inicio: string; fin: string; moneda: "ARS" | "USD" };
}) {
  return (
    <Formulario accion={accion} boton="Guardar campaña" pendienteTexto={campanaId ? "Guardando…" : "Creando campaña…"}>
      {campanaId ? <input type="hidden" name="campanaId" value={campanaId} /> : null}
      <Campo nombre="nombre" etiqueta="Nombre" requerido valor={valores?.nombre} />
      <Campo nombre="inicio" etiqueta="Fecha inicial" tipo="date" requerido valor={valores?.inicio} />
      <Campo nombre="fin" etiqueta="Fecha final" tipo="date" requerido valor={valores?.fin} />
      <CurrencySelector valor={valores?.moneda} />
    </Formulario>
  );
}

function Campo({
  nombre,
  etiqueta,
  tipo = "text",
  requerido = false,
  valor,
}: {
  nombre: string;
  etiqueta: string;
  tipo?: string;
  requerido?: boolean;
  valor?: string;
}) {
  return (
    <label>
      {etiqueta}
      <input name={nombre} type={tipo} required={requerido} defaultValue={valor} />
    </label>
  );
}
