"use client";

import { useEffect, useRef } from "react";

export default function Drawer({
  abierto,
  titulo,
  onCerrar,
  children,
}: {
  abierto: boolean;
  titulo: string;
  onCerrar: () => void;
  children: React.ReactNode;
}) {
  const cerrar = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!abierto) return;
    cerrar.current?.focus();
    const onKey = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") onCerrar();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [abierto, onCerrar]);
  if (!abierto) return null;
  return (
    <>
      <div className="mc-drawer-back" onClick={onCerrar} />
      <aside className="mc-drawer" role="dialog" aria-modal="true" aria-label={titulo}>
        <header>
          <h2>{titulo}</h2>
          <button ref={cerrar} type="button" className="mc-btn mc-btn-ghost" onClick={onCerrar}>
            Cerrar
          </button>
        </header>
        {children}
      </aside>
    </>
  );
}
