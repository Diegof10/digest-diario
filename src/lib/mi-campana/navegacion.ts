export const TEXTO_CAMPANA_CREADA = "Campaña creada correctamente";
export const GUIA_CAMPANA_CREADA = "El siguiente paso es cargar los campos y los lotes.";

export function destinoCampanaCreada(id: string): string {
  return `/mi-campana/${id}?creada=1`;
}

export function campanaRecienCreada(valor: string | string[] | undefined): boolean {
  if (Array.isArray(valor)) return valor.includes("1");
  return valor === "1";
}

export function campanasDelSelector(
  campanas: { id: string; nombre: string }[],
  activa: string | null,
): { id: string; nombre: string }[] {
  if (!activa || campanas.some((campana) => campana.id === activa)) return campanas;
  return [{ id: activa, nombre: "Campaña nueva" }, ...campanas];
}
