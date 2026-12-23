import { NextResponse } from "next/server";
import { asegurarPerfil } from "@/lib/mi-campana/perfil";
import { cargarDatosExportacion, slugCampana } from "@/lib/mi-campana/exportar-datos";
import { fechaArchivoArt, generarPdfCampana } from "@/lib/mi-campana/exportar-pdf";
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
  const archivo = await generarPdfCampana(datos);
  const nombre = `mi-campana-${slugCampana(datos.campana.nombre)}-${fechaArchivoArt(datos.exportadoEn)}.pdf`;
  return new NextResponse(new Uint8Array(archivo), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${nombre}"`,
      "Cache-Control": "no-store",
    },
  });
}
