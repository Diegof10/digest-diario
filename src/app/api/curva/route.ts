import { NextResponse } from "next/server";
import { cargarCurva } from "@/lib/curva";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";
export const maxDuration = 60;

export async function GET() {
  const curva = await cargarCurva();
  return NextResponse.json(curva);
}
