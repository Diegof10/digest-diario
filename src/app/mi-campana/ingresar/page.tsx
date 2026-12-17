import { headers } from "next/headers";
import FormularioIngreso from "@/components/mi-campana/FormularioIngreso";

export default async function Ingresar({
  searchParams,
}: {
  searchParams: Promise<{ "sin-config"?: string }>;
}) {
  const params = await searchParams;
  const encabezados = await headers();
  const protocolo = encabezados.get("x-forwarded-proto") ?? "http";
  const host = encabezados.get("x-forwarded-host") ?? encabezados.get("host") ?? "localhost:3000";
  return <FormularioIngreso origen={`${protocolo}://${host}`} sinConfig={params["sin-config"] === "1"} />;
}
