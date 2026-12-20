"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { etiquetaPlan, type Plan } from "@/lib/mi-campana/acceso";
import { cerrarSesion } from "@/lib/mi-campana/acciones";
import { accionPrimaria, idCampanaActiva, tituloSeccion } from "@/lib/mi-campana/presentacion";
import TemaToggle from "./TemaToggle";

export default function AppShell({
  plan,
  email,
  campanas,
  children,
}: {
  plan: Plan;
  email: string | null;
  campanas: { id: string; nombre: string }[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const activa = idCampanaActiva(pathname);
  const nombreActiva = campanas.find((campana) => campana.id === activa)?.nombre ?? null;
  const primaria = accionPrimaria(pathname);
  const cerrarMenu = () => setMenu(false);

  return (
    <div className="mc-shell">
      <button type="button" className={`mc-backdrop${menu ? " abierta" : ""}`} aria-label="Cerrar menú" onClick={cerrarMenu} />
      <aside className={`mc-side${menu ? " abierta" : ""}`}>
        <div className="mc-brand">
          <Link href="/mi-campana" className="mc-logo" onClick={cerrarMenu}>
            Mi Campaña
          </Link>
          <Link href="/" className="mc-back" onClick={cerrarMenu}>
            Volver a Resumen Agrario
          </Link>
        </div>
        <div className="mc-side-block">
          <label className="mc-label" htmlFor="campana-activa">
            Campaña activa
          </label>
          <select
            id="campana-activa"
            className="mc-input"
            value={activa ?? ""}
            onChange={(evento) => {
              const id = evento.target.value;
              if (!id) return;
              const seccion = pathname.match(/\/(establecimientos|cultivos|costos|resultados|simulador)\/?$/)?.[1];
              const destino = seccion ? `/mi-campana/${id}/${seccion}` : `/mi-campana/${id}`;
              router.push(destino);
              cerrarMenu();
            }}
          >
            <option value="">{campanas.length === 0 ? "Sin campañas" : "Elegí una campaña"}</option>
            {campanas.map((campana) => (
              <option key={campana.id} value={campana.id}>
                {campana.nombre}
              </option>
            ))}
          </select>
        </div>
        <nav className="mc-nav" aria-label="Mi Campaña" onClick={cerrarMenu}>
          <Link href="/mi-campana" aria-current={pathname === "/mi-campana" ? "page" : undefined}>
            <Icono d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" />
            Resumen
          </Link>
          <Link href="/mi-campana/campanas" aria-current={pathname.startsWith("/mi-campana/campanas") || pathname.endsWith("/nueva") ? "page" : undefined}>
            <Icono d="M4 6h16M4 12h16M4 18h10" />
            Campañas
          </Link>
          {activa ? (
            <Link
              href={`/mi-campana/${activa}/establecimientos`}
              aria-current={pathname.endsWith("/establecimientos") ? "page" : undefined}
            >
              <Icono d="M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v5H4zM13 14h7v5h-7z" />
              Campos y lotes
            </Link>
          ) : (
            <span className="mc-soon">
              <Icono d="M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v5H4zM13 14h7v5h-7z" />
              Campos y lotes
            </span>
          )}
          {activa ? (
            <Link href={`/mi-campana/${activa}/cultivos`} aria-current={pathname.endsWith("/cultivos") ? "page" : undefined}>
              Cultivos
            </Link>
          ) : (
            <span className="mc-soon">Cultivos</span>
          )}
          {activa ? (
            <Link href={`/mi-campana/${activa}/costos`} aria-current={pathname.endsWith("/costos") ? "page" : undefined}>
              Costos
            </Link>
          ) : (
            <span className="mc-soon">Costos</span>
          )}
          {activa ? (
            <Link href={`/mi-campana/${activa}/resultados`} aria-current={pathname.endsWith("/resultados") ? "page" : undefined}>
              Resultados
            </Link>
          ) : (
            <span className="mc-soon">Resultados</span>
          )}
          {activa ? (
            <Link href={`/mi-campana/${activa}/simulador`} aria-current={pathname.endsWith("/simulador") ? "page" : undefined}>
              Simulador
            </Link>
          ) : (
            <span className="mc-soon">Simulador</span>
          )}
        </nav>
        <div className="mc-user">
          <div className="mc-user-row">
            <span className="mc-mail" title={email ?? undefined}>
              {email ?? "Sesión activa"}
            </span>
            <span className={`mc-badge ${plan === "pago" ? "pago" : "demo"}`}>{etiquetaPlan(plan)}</span>
          </div>
          <form action={cerrarSesion}>
            <button type="submit" className="mc-btn mc-btn-ghost">
              Salir
            </button>
          </form>
        </div>
      </aside>
      <div className="mc-main">
        <header className="mc-top">
          <button type="button" className="mc-burger" aria-label="Abrir menú" onClick={() => setMenu(true)}>
            <Icono d="M4 7h16M4 12h16M4 17h16" />
          </button>
          <h1 className="mc-title">{tituloSeccion(pathname, nombreActiva)}</h1>
          <div className="mc-top-actions">
            {primaria ? (
              <Link href={primaria.href} className="mc-btn mc-btn-primary">
                {primaria.etiqueta}
              </Link>
            ) : null}
            <TemaToggle />
          </div>
        </header>
        <div className="mc-content">{children}</div>
      </div>
    </div>
  );
}

function Icono({ d }: { d: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d={d} />
    </svg>
  );
}
