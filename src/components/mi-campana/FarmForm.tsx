import { crearEstablecimiento } from "@/lib/mi-campana/acciones";
import Formulario from "./Formulario";

export default function FarmForm({ campanaId }: { campanaId: string }) {
  return (
    <Formulario accion={crearEstablecimiento} boton="Agregar establecimiento">
      <input type="hidden" name="campanaId" value={campanaId} />
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-[#3d4f44]">Nombre</span>
        <input name="nombre" required className="w-full rounded-md border border-[#d5e0d8] px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-[#3d4f44]">Ubicación</span>
        <input name="ubicacion" className="w-full rounded-md border border-[#d5e0d8] px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-[#3d4f44]">Superficie total (ha, opcional)</span>
        <input name="superficie" inputMode="decimal" className="w-full rounded-md border border-[#d5e0d8] px-3 py-2" />
      </label>
    </Formulario>
  );
}
