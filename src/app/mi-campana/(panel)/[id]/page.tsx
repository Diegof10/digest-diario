import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function CampanaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/mi-campana/ingresar");
  const { data } = await supabase
    .from("campaigns")
    .select("id, name, start_date, end_date, base_currency")
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!data) notFound();
  return (
    <section className="rounded-xl bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-semibold text-[#1f4a32]">{data.name}</h1>
      <p className="mt-2 text-sm text-[#5c6b62]">
        {data.start_date} → {data.end_date} · {data.base_currency}
      </p>
      <Link
        href={`/mi-campana/${data.id}/establecimientos`}
        className="mt-6 inline-block rounded-md bg-[#1f4a32] px-4 py-2 text-sm font-semibold text-white"
      >
        Establecimientos y lotes
      </Link>
    </section>
  );
}
