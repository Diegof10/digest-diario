import CampaignForm from "@/components/mi-campana/CampaignForm";

export default function NuevaCampana() {
  return (
    <section className="rounded-xl bg-white p-6 shadow-sm">
      <h1 className="mb-4 text-2xl font-semibold text-[#1f4a32]">Nueva campaña</h1>
      <CampaignForm />
    </section>
  );
}
