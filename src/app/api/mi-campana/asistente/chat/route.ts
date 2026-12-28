import { manejarChatAsistente } from "@/lib/mi-campana/asistente-chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  return manejarChatAsistente(request);
}
