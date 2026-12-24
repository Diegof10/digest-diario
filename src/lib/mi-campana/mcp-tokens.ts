import { createHash, randomBytes } from "node:crypto";

export const PREFIJO_CLAVE_MCP = "mc_live_";
export const LARGO_PREFIJO_VISIBLE = 12;
export const MAX_CLAVES_ACTIVAS = 10;

export function generarClaveMcp(): { token: string; prefijo: string; hash: string } {
  const token = `${PREFIJO_CLAVE_MCP}${randomBytes(24).toString("base64url")}`;
  return { token, prefijo: token.slice(0, LARGO_PREFIJO_VISIBLE), hash: hashClaveMcp(token) };
}

export function hashClaveMcp(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function extraerBearer(authorization: string | null): string | null {
  if (!authorization) return null;
  const coincidencia = authorization.match(/^Bearer\s+(\S+)\s*$/i);
  return coincidencia?.[1] ?? null;
}

export function hashDesdePedido(authorization: string | null): string | null {
  const token = extraerBearer(authorization);
  if (!token || !token.startsWith(PREFIJO_CLAVE_MCP) || token.length < 20) return null;
  return hashClaveMcp(token);
}

export function validarEtiquetaClave(label: string): { ok: true; valor: string } | { ok: false; mensaje: string } {
  const valor = label.trim();
  if (valor.length < 1 || valor.length > 80) {
    return { ok: false, mensaje: "El nombre de la clave tiene que tener entre 1 y 80 caracteres." };
  }
  return { ok: true, valor };
}
