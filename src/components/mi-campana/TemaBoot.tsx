"use client";

import { useLayoutEffect } from "react";
import { CLAVE_TEMA, temaGuardado } from "@/lib/mi-campana/presentacion";

export default function TemaBoot() {
  useLayoutEffect(() => {
    const guardado = temaGuardado(window.localStorage.getItem(CLAVE_TEMA));
    document.documentElement.setAttribute("data-mc-theme", guardado);
  }, []);
  return null;
}
