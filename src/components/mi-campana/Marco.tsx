import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { cerrarSesion } from "@/lib/mi-campana/acciones";
import { cordobaParts } from "@/lib/digest";

export default function Marco({
  children,
  vista = "campana",
}: {
  children: React.ReactNode;
  vista?: "resumen" | "curva" | "campana";
}) {
  const { fechaCorta, label } = cordobaParts();
  return (
    <div className="min-h-screen bg-[#f4f7f4] text-[#1c2b22]">
      <main className="mx-auto w-full max-w-3xl px-4 py-6">
        <SiteHeader fechaCorta={fechaCorta} fechaLabel={label} vista={vista} tema="a" />
        <div className="mb-4 flex items-center justify-between text-sm">
          <Link href="/mi-campana" className="text-[#1f4a32]">
            Inicio
          </Link>
          <form action={cerrarSesion}>
            <button type="submit" className="text-[#5c6b62]">
              Salir
            </button>
          </form>
        </div>
        {children}
      </main>
    </div>
  );
}
