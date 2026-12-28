"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { etiquetaPlan, type Plan } from "@/lib/mi-campana/acceso";
import { cerrarSesion } from "@/lib/mi-campana/acciones";
import {
  agruparCampanasSelector,
  campanasDelSelector,
  etiquetaEstadoCampana,
  hrefModuloCampana,
  hrefResumenCampana,
  idCampanaEnShell,
  textoOpcionCampana,
  type CampanaSelector,
} from "@/lib/mi-campana/navegacion";
import { accionPrimaria, idCampanaActiva, tituloSeccion } from "@/lib/mi-campana/presentacion";
import { ICONO, Icono } from "./Iconos";
import BotonExportarExcel from "./BotonExportarExcel";
import BotonExportarPdf from "./BotonExportarPdf";
import TemaToggle from "./TemaToggle";

export default function AppShell({
  plan,
  email,
  campanas,
  children,
}: {
  plan: Plan;
  email: string | null;
  campanas: CampanaSelector[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [destino, setDestino] = useState<string | null>(null);
  const navegando = Boolean(destino && destino.split("?")[0] !== pathname);
  const idEnRuta = idCampanaActiva(pathname);
  const activa = idCampanaEnShell(pathname, campanas);
  const opciones = campanasDelSelector(campanas, idEnRuta);
  const grupos = agruparCampanasSelector(opciones);
  const campanaSeleccionada = opciones.find((campana) => campana.id === activa) ?? null;
  const nombreActiva = campanaSeleccionada?.nombre ?? null;
  const primaria = accionPrimaria(pathname);
  const hrefResumen = hrefResumenCampana(pathname, campanas);
  const cerrarMenu = () => setMenu(false);
  const enResumen = pathname === "/mi-campana" || (idCampanaActiva(pathname) != null && /^\/mi-campana\/[^/]+$/.test(pathname));
  const enAsistente = pathname.startsWith("/mi-campana/asistente");
  const enCampos = pathname.endsWith("/establecimientos");
  const enCostos = pathname.endsWith("/costos");
  const enComercializacion = pathname.endsWith("/comercializacion");
  const enResultados = pathname.endsWith("/resultados");
  const valorSelector = idEnRuta ?? (pathname === "/mi-campana" ? activa ?? "" : "");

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
          <div className="mc-side-campana">
            <label className="mc-label" htmlFor="campana-activa">
              Campaña
            </label>
            {campanaSeleccionada && (idEnRuta || pathname === "/mi-campana") ? (
              <span className={`mc-badge ${campanaSeleccionada.estado === "closed" ? "cerrada" : "abierta"}`}>
                {etiquetaEstadoCampana(campanaSeleccionada.estado)}
              </span>
            ) : null}
          </div>
          <select
            id="campana-activa"
            className="mc-input"
            value={valorSelector}
            onChange={(evento) => {
              const id = evento.target.value;
              if (!id) return;
              const seccion = pathname.match(/\/(establecimientos|cultivos|costos|comercializacion|resultados|simulador)\/?$/)?.[1];
              const destino = seccion ? `/mi-campana/${id}/${seccion}` : `/mi-campana/${id}`;
              router.push(destino);
              cerrarMenu();
            }}
          >
            <option value="">{campanas.length === 0 ? "Sin campañas" : "Elegí una campaña"}</option>
            {grupos.abiertas.length > 0 ? (
              <optgroup label="Activas">
                {grupos.abiertas.map((campana) => (
                  <option key={campana.id} value={campana.id}>
                    {textoOpcionCampana(campana)}
                  </option>
                ))}
              </optgroup>
            ) : null}
            {grupos.cerradas.length > 0 ? (
              <optgroup label="Cerradas">
                {grupos.cerradas.map((campana) => (
                  <option key={campana.id} value={campana.id}>
                    {textoOpcionCampana(campana)}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </select>
        </div>
        <nav
          className="mc-nav"
          aria-label="Mi Campaña"
          onClick={(evento) => {
            const enlace = (evento.target as HTMLElement).closest("a");
            const href = enlace?.getAttribute("href");
            if (href && href.split("?")[0] !== pathname) setDestino(href);
            cerrarMenu();
          }}
        >
          <span className="mc-label">Módulo</span>
          <Link href={hrefResumen} prefetch aria-current={enResumen ? "page" : undefined}>
            <Icono d={ICONO.resumen} />
            Resumen
            <EstadoLink />
          </Link>
          <Link href="/mi-campana/campanas" prefetch aria-current={pathname.startsWith("/mi-campana/campanas") || pathname.endsWith("/nueva") ? "page" : undefined}>
            <Icono d={ICONO.campanas} />
            Campañas
            <EstadoLink />
          </Link>
          <LinkModulo href={hrefModuloCampana(pathname, campanas, "establecimientos")} actual={enCampos} icono={ICONO.campos} etiqueta="Campos y lotes" />
          <LinkModulo href={hrefModuloCampana(pathname, campanas, "cultivos")} actual={pathname.endsWith("/cultivos")} icono={ICONO.cultivos} etiqueta="Cultivos" />
          <LinkModulo href={hrefModuloCampana(pathname, campanas, "costos")} actual={enCostos} icono={ICONO.costos} etiqueta="Costos" />
          <LinkModulo href={hrefModuloCampana(pathname, campanas, "comercializacion")} actual={enComercializacion} icono={ICONO.comercializacion} etiqueta="Comercialización" />
          <LinkModulo href={hrefModuloCampana(pathname, campanas, "resultados")} actual={enResultados} icono={ICONO.resultados} etiqueta="Resultados" />
          <LinkModulo href={hrefModuloCampana(pathname, campanas, "simulador")} actual={pathname.endsWith("/simulador")} icono={ICONO.simulador} etiqueta="Simulador" />
          <Link href="/mi-campana/asistente" prefetch aria-current={enAsistente ? "page" : undefined}>
            <Icono d={ICONO.llave} />
            Asistente Agrario
            <EstadoLink />
          </Link>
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
            {idEnRuta ? <BotonExportarExcel campanaId={idEnRuta} /> : null}
            {idEnRuta ? <BotonExportarPdf campanaId={idEnRuta} /> : null}
            <TemaToggle />
          </div>
        </header>
        <div className="mc-content">
          {navegando ? (
            <div className="mc-carga-overlay" role="status" aria-live="polite">
              <span className="mc-spinner" aria-hidden="true" />
              Cargando...
            </div>
          ) : null}
          {children}
        </div>
      </div>
      <nav
        className="mc-bottom-nav"
        aria-label="Secciones"
        onClick={(evento) => {
          const enlace = (evento.target as HTMLElement).closest("a");
          const href = enlace?.getAttribute("href");
          if (href && href.split("?")[0] !== pathname) setDestino(href);
        }}
      >
        <Link href={hrefResumen} prefetch className={enResumen && !enCampos && !enCostos && !enComercializacion && !enResultados ? "on" : undefined}>
          <span className="mc-bx">
            <Icono d={ICONO.resumen} size={19} />
          </span>
          Resumen
        </Link>
        {activa ? (
          <Link href={`/mi-campana/${activa}/establecimientos`} prefetch className={enCampos ? "on" : undefined}>
            <span className="mc-bx">
              <Icono d={ICONO.campos} size={19} />
            </span>
            Campos
          </Link>
        ) : (
          <Link href="/mi-campana/campanas" prefetch>
            <span className="mc-bx">
              <Icono d={ICONO.campos} size={19} />
            </span>
            Campos
          </Link>
        )}
        {activa ? (
          <Link href={`/mi-campana/${activa}/costos`} prefetch className={enCostos ? "on" : undefined}>
            <span className="mc-bx">
              <Icono d={ICONO.costos} size={19} />
            </span>
            Costos
          </Link>
        ) : (
          <Link href="/mi-campana/campanas" prefetch>
            <span className="mc-bx">
              <Icono d={ICONO.costos} size={19} />
            </span>
            Costos
          </Link>
        )}
        {activa ? (
          <Link href={`/mi-campana/${activa}/resultados`} prefetch className={enResultados ? "on" : undefined}>
            <span className="mc-bx">
              <Icono d={ICONO.resultados} size={19} />
            </span>
            Resultados
          </Link>
        ) : (
          <Link href="/mi-campana/campanas" prefetch>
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

function EstadoLink() {
  const { pending } = useLinkStatus();
  return pending ? <span className="mc-spinner mc-spinner-nav" aria-hidden="true" /> : null;
}

function LinkModulo({
  href,
  actual,
  icono,
  etiqueta,
}: {
  href: string | null;
  actual: boolean;
  icono: string | readonly string[];
  etiqueta: string;
}) {
  if (!href) {
    return (
      <span className="mc-soon">
        <Icono d={icono} />
        {etiqueta}
      </span>
    );
  }
  return (
    <Link href={href} prefetch aria-current={actual ? "page" : undefined}>
      <Icono d={icono} />
      {etiqueta}
      <EstadoLink />
    </Link>
  );
}
