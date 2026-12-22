import { NextResponse } from "next/server";
import { asegurarPerfil } from "@/lib/mi-campana/perfil";
import { cargarDatosExportacion, slugCampana } from "@/lib/mi-campana/exportar-datos";
import { generarExcelCampana } from "@/lib/mi-campana/exportar-excel";
import { esUuid } from "@/lib/mi-campana/validar";
import { crearClienteServidor } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const user = await asegurarPerfil(supabase);
  if (!user) return NextResponse.json({ ok: false, error: "No hay sesión." }, { status: 401 });
  if (!esUuid(id)) return NextResponse.json({ ok: false, error: "La campaña no existe." }, { status: 404 });
  const datos = await cargarDatosExportacion(supabase, user.id, id);
  if (!datos) return NextResponse.json({ ok: false, error: "La campaña no existe." }, { status: 404 });
  const archivo = await generarExcelCampana(datos);
  const nombre = `campana-${slugCampana(datos.campana.nombre)}.xlsx`;
  return new NextResponse(new Uint8Array(archivo), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nombre}"`,
      "Cache-Control": "no-store",
    },
  });
}
