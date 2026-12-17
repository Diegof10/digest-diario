import FormularioIngreso from "@/components/mi-campana/FormularioIngreso";

export default async function Ingresar({
  searchParams,
}: {
  searchParams: Promise<{ "sin-config"?: string }>;
}) {
  const params = await searchParams;
  return <FormularioIngreso sinConfig={params["sin-config"] === "1"} />;
}
