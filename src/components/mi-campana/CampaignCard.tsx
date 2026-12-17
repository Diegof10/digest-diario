import Link from "next/link";

export default function CampaignCard({
  id,
  nombre,
  inicio,
  fin,
  moneda,
}: {
  id: string;
  nombre: string;
  inicio: string | null;
  fin: string | null;
  moneda: string;
}) {
  return (
    <Link href={`/mi-campana/${id}`} className="block rounded-lg border border-[#d5e0d8] bg-white p-4 hover:border-[#1f4a32]">
      <h2 className="text-lg font-semibold text-[#1f4a32]">{nombre}</h2>
      <p className="mt-1 text-sm text-[#5c6b62]">
        {inicio ?? "sin inicio"} → {fin ?? "sin fin"} · {moneda}
      </p>
    </Link>
  );
}
