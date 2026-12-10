import { NextResponse } from "next/server";
import { cargarCurva } from "@/lib/curva";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const curva = await cargarCurva();
  return NextResponse.json(curva);
}
