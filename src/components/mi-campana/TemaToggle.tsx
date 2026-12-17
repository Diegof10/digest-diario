"use client";

import { useSyncExternalStore } from "react";
import { CLAVE_TEMA, alternarTema, temaGuardado, type TemaCampana } from "@/lib/mi-campana/presentacion";

function leer(): TemaCampana {
  if (typeof document === "undefined") return "dark";
  return temaGuardado(document.documentElement.getAttribute("data-mc-theme"));
}

function suscribir(aviso: () => void) {
  window.addEventListener("mc-theme", aviso);
  return () => window.removeEventListener("mc-theme", aviso);
}

export default function TemaToggle() {
  const tema = useSyncExternalStore(suscribir, leer, () => "dark" as TemaCampana);
  const siguiente = alternarTema(tema);
  return (
    <button
      type="button"
      className="mc-tema"
      aria-pressed={tema === "light"}
      onClick={() => {
        document.documentElement.setAttribute("data-mc-theme", siguiente);
        window.localStorage.setItem(CLAVE_TEMA, siguiente);
        window.dispatchEvent(new Event("mc-theme"));
      }}
    >
      {tema === "dark" ? <Luna /> : <Sol />}
      {tema === "dark" ? "Oscuro" : "Claro"}
    </button>
  );
}

function Sol() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

function Luna() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 14.5A8.5 8.5 0 1 1 9.5 3 7 7 0 0 0 21 14.5z" />
    </svg>
  );
}
