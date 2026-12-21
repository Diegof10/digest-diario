"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { etiquetaPlan, type Plan } from "@/lib/mi-campana/acceso";
import { cerrarSesion } from "@/lib/mi-campana/acciones";
import { campanasDelSelector } from "@/lib/mi-campana/navegacion";
import { accionPrimaria, idCampanaActiva, tituloSeccion } from "@/lib/mi-campana/presentacion";
import { ICONO, Icono } from "./Iconos";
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
  const activa = idCampanaActiva(pathname) ?? campanas[0]?.id ?? null;
  const opciones = campanasDelSelector(campanas, idCampanaActiva(pathname));
  const nombreActiva = opciones.find((campana) => campana.id === activa)?.nombre ?? null;
  const primaria = accionPrimaria(pathname);
  const cerrarMenu = () => setMenu(false);
  const enResumen = pathname === "/mi-campana" || /^\/mi-campana\/[^/]+$/.test(pathname);
  const enCampos = pathname.endsWith("/establecimientos");
  const enCostos = pathname.endsWith("/costos");
  const enResultados = pathname.endsWith("/resultados");

  return (
    <div className="mc-shell">
      <button type="button" className={`mc-backdrop${menu ? " abierta" : ""}`} aria-label="Cerrar menú" onClick={cerrarMenu} />
      <aside className={`mc-side${menu ? " abierta" : ""}`}>
        <div className="mc-brand">
          <div className="mc-brand-mark">
            <span className="mc-brand-sq" />
            <div>
              <Link href="/mi-campana" className="mc-logo" onClick={cerrarMenu}>
                Mi Campaña
              </Link>
              <Link href="/" className="mc-back" onClick={cerrarMenu}>
                Volver a Resumen Agrario
              </Link>
            </div>
          </div>
        </div>
        <div className="mc-side-block">
          <label className="mc-label" htmlFor="campana-activa">
            Campaña activa
          </label>
          <select
            id="campana-activa"
            className="mc-input"
            value={idCampanaActiva(pathname) ?? (pathname === "/mi-campana" ? campanas[0]?.id ?? "" : "")}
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
            {opciones.map((campana) => (
              <option key={campana.id} value={campana.id}>
                {campana.nombre}
              </option>
            ))}
          </select>
        </div>
        <nav className="mc-nav" aria-label="Mi Campaña" onClick={cerrarMenu}>
          <span className="mc-label">Módulo</span>
          <Link href="/mi-campana" aria-current={pathname === "/mi-campana" ? "page" : undefined}>
            <Icono d={ICONO.resumen} />
            Resumen
          </Link>
          <Link href="/mi-campana/campanas" aria-current={pathname.startsWith("/mi-campana/campanas") || pathname.endsWith("/nueva") ? "page" : undefined}>
            <Icono d={ICONO.campanas} />
            Campañas
          </Link>
          {activa ? (
            <Link href={`/mi-campana/${activa}/establecimientos`} aria-current={pathname.endsWith("/establecimientos") ? "page" : undefined}>
              <Icono d={ICONO.campos} />
              Campos y lotes
            </Link>
          ) : (
            <span className="mc-soon">
              <Icono d={ICONO.campos} />
              Campos y lotes
            </span>
          )}
          {activa ? (
            <Link href={`/mi-campana/${activa}/cultivos`} aria-current={pathname.endsWith("/cultivos") ? "page" : undefined}>
              <Icono d={ICONO.cultivos} />
              Cultivos
            </Link>
          ) : (
            <span className="mc-soon">
              <Icono d={ICONO.cultivos} />
              Cultivos
            </span>
          )}
          {activa ? (
            <Link href={`/mi-campana/${activa}/costos`} aria-current={pathname.endsWith("/costos") ? "page" : undefined}>
              <Icono d={ICONO.costos} />
              Costos
            </Link>
          ) : (
            <span className="mc-soon">
              <Icono d={ICONO.costos} />
              Costos
            </span>
          )}
          {activa ? (
            <Link href={`/mi-campana/${activa}/resultados`} aria-current={pathname.endsWith("/resultados") ? "page" : undefined}>
              <Icono d={ICONO.resultados} />
              Resultados
            </Link>
          ) : (
            <span className="mc-soon">
              <Icono d={ICONO.resultados} />
              Resultados
            </span>
          )}
          {activa ? (
            <Link href={`/mi-campana/${activa}/simulador`} aria-current={pathname.endsWith("/simulador") ? "page" : undefined}>
              <Icono d={ICONO.simulador} />
              Simulador
            </Link>
          ) : (
            <span className="mc-soon">
              <Icono d={ICONO.simulador} />
              Simulador
            </span>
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
            <Icono d={ICONO.mas} />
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
      <nav className="mc-bottom-nav" aria-label="Secciones">
        <Link href="/mi-campana" className={enResumen && !enCampos && !enCostos && !enResultados ? "on" : undefined}>
          <span className="mc-bx">
            <Icono d={ICONO.resumen} size={19} />
          </span>
          Resumen
        </Link>
        {activa ? (
          <Link href={`/mi-campana/${activa}/establecimientos`} className={enCampos ? "on" : undefined}>
            <span className="mc-bx">
              <Icono d={ICONO.campos} size={19} />
            </span>
            Campos
          </Link>
        ) : (
          <Link href="/mi-campana/campanas">
            <span className="mc-bx">
              <Icono d={ICONO.campos} size={19} />
            </span>
            Campos
          </Link>
        )}
        {activa ? (
          <Link href={`/mi-campana/${activa}/costos`} className={enCostos ? "on" : undefined}>
            <span className="mc-bx">
              <Icono d={ICONO.costos} size={19} />
            </span>
            Costos
          </Link>
        ) : (
          <Link href="/mi-campana/campanas">
            <span className="mc-bx">
              <Icono d={ICONO.costos} size={19} />
            </span>
            Costos
          </Link>
        )}
        {activa ? (
          <Link href={`/mi-campana/${activa}/resultados`} className={enResultados ? "on" : undefined}>
            <span className="mc-bx">
              <Icono d={ICONO.resultados} size={19} />
            </span>
            Resultados
          </Link>
        ) : (
          <Link href="/mi-campana/campanas">
            <span className="mc-bx">
              <Icono d={ICONO.resultados} size={19} />
            </span>
            Resultados
          </Link>
        )}
        <button type="button" className={menu ? "on" : undefined} onClick={() => setMenu(true)}>
          <span className="mc-bx">
            <Icono d={ICONO.mas} size={19} />
          </span>
          Más
        </button>
      </nav>
    </div>
  );
}
