import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { asegurarPerfil } from "@/lib/mi-campana/perfil";
import { crearClienteServidor } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const codigo = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const tipo = url.searchParams.get("type");
  const supabase = await crearClienteServidor();
  if (codigo) {
    await supabase.auth.exchangeCodeForSession(codigo);
  } else if (tokenHash && tipo) {
    await supabase.auth.verifyOtp({ token_hash: tokenHash, type: tipo as EmailOtpType });
  }
  await asegurarPerfil(supabase);
  return NextResponse.redirect(new URL("/mi-campana", url.origin));
}
