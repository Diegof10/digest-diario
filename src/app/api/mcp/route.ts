import { manejarPedidoMcp } from "@/lib/mi-campana/mcp-servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  return manejarPedidoMcp(request);
}

export async function POST(request: Request) {
  return manejarPedidoMcp(request);
}

export async function DELETE(request: Request) {
  return manejarPedidoMcp(request);
}

export async function OPTIONS(request: Request) {
  return manejarPedidoMcp(request);
}
