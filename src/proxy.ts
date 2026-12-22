import { type NextRequest } from "next/server";
import { refrescarSesion } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  return refrescarSesion(request);
}

export const config = {
  matcher: ["/mi-campana/:path*", "/auth/:path*", "/api/mi-campana/:path*"],
};
