import { crearEstablecimiento } from "@/lib/mi-campana/acciones";
import Formulario from "./Formulario";

export default function FarmForm({ campanaId }: { campanaId: string }) {
  return (
    <Formulario accion={crearEstablecimiento} boton="Agregar establecimiento">
      <input type="hidden" name="campanaId" value={campanaId} />
      <label>
        Nombre
        <input name="nombre" required />
      </label>
      <label>
        Ubicación
        <input name="ubicacion" />
      </label>
      <label>
        Superficie total (ha, opcional)
        <input name="superficie" inputMode="decimal" />
      </label>
    </Formulario>
  );
}
