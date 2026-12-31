"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { etiquetaPlan, type Plan } from "@/lib/mi-campana/acceso";
import { cerrarSesion } from "@/lib/mi-campana/acciones";
import {
  etiquetaEstadoCampana,
  hrefCambioCampana,
  hrefModuloCampana,
  hrefResumenCampana,
  idCampanaEnShell,
  navegacionPendiente,
  type CampanaSelector,
} from "@/lib/mi-campana/navegacion";
import { accionPrimaria, idCampanaActiva, tituloSeccion } from "@/lib/mi-campana/presentacion";
import { ICONO, Icono } from "./Iconos";
import BotonExportarExcel from "./BotonExportarExcel";
import BotonExportarPdf from "./BotonExportarPdf";
import SelectorCampana from "./SelectorCampana";
import TemaToggle from "./TemaToggle";

const CLAVE_CAMPANA = "mi-campana-activa";
const EVENTO_CAMPANA = "mi-campana-activa";

function leerCampanaRecordada(): string | null {
  if (typeof sessionStorage === "undefined") return null;
  return sessionStorage.getItem(CLAVE_CAMPANA);
}

function suscribirCampana(aviso: () => void) {
  window.addEventListener(EVENTO_CAMPANA, aviso);
  return () => window.removeEventListener(EVENTO_CAMPANA, aviso);
}

function recordarCampana(id: string) {
  sessionStorage.setItem(CLAVE_CAMPANA, id);
  window.dispatchEvent(new Event(EVENTO_CAMPANA));
}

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
  const params = useSearchParams();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [destino, setDestino] = useState<string | null>(null);
  const [origen, setOrigen] = useState<string | null>(null);
  const [rutaVista, setRutaVista] = useState(pathname);
  const recordada = useSyncExternalStore(suscribirCampana, leerCampanaRecordada, () => null);
  const [nuevaManual, setNuevaManual] = useState(false);
  const [nuevaDescartada, setNuevaDescartada] = useState(false);
  const panelNueva = params.get("panel") === "nueva";
  const [panelVisto, setPanelVisto] = useState(panelNueva);
  if (pathname !== rutaVista) {
    setRutaVista(pathname);
    setDestino(null);
    setOrigen(null);
  }
  if (panelNueva !== panelVisto) {
    setPanelVisto(panelNueva);
    setNuevaDescartada(false);
  }
  const nueva = nuevaManual || (panelNueva && !nuevaDescartada);
  const navegando = navegacionPendiente(destino, pathname, origen);
  const idEnRuta = idCampanaActiva(pathname);
  const activa = idCampanaEnShell(pathname, campanas, idEnRuta ?? recordada);
  const campanaSeleccionada = campanas.find((campana) => campana.id === activa) ?? null;
  const nombreActiva = campanaSeleccionada?.nombre ?? null;
  const primaria = accionPrimaria(pathname);
  const hrefResumen = hrefResumenCampana(pathname, campanas, recordada);
  const cerrarMenu = () => setMenu(false);
  const enResumen = pathname === "/mi-campana" || (idCampanaActiva(pathname) != null && /^\/mi-campana\/[^/]+$/.test(pathname));
  const enAsistente = pathname.startsWith("/mi-campana/asistente");
  const enCampos = pathname.endsWith("/establecimientos");
  const enCostos = pathname.endsWith("/costos");
  const enComercializacion = pathname.endsWith("/comercializacion");
  const enFinanzas = pathname.endsWith("/finanzas") || pathname === "/mi-campana/finanzas";
  const enResultados = pathname.endsWith("/resultados");

  useEffect(() => {
    if (idEnRuta && leerCampanaRecordada() !== idEnRuta) recordarCampana(idEnRuta);
  }, [idEnRuta]);

  function ir(href: string) {
    if (href.split("?")[0] !== pathname) {
      setOrigen(pathname);
      setDestino(href);
    }
    router.push(href);
    cerrarMenu();
  }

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
            <span className="mc-label">Campaña</span>
            {campanaSeleccionada ? (
              <span className={`mc-badge ${campanaSeleccionada.estado === "closed" ? "cerrada" : "abierta"}`}>
                {etiquetaEstadoCampana(campanaSeleccionada.estado)}
              </span>
            ) : null}
          </div>
          <SelectorCampana
            campanas={campanas}
            activa={activa}
            abrirNueva={nueva}
            onNueva={() => setNuevaManual(true)}
            onCerrarNueva={() => {
              setNuevaManual(false);
              setNuevaDescartada(true);
              if (panelNueva) router.replace(pathname);
            }}
            onElegir={(id) => {
              recordarCampana(id);
              ir(hrefCambioCampana(pathname, id));
            }}
          />
        </div>
        <nav
          className="mc-nav"
          aria-label="Mi Campaña"
          onClick={(evento) => {
            const enlace = (evento.target as HTMLElement).closest("a");
            const href = enlace?.getAttribute("href");
            if (href && href.split("?")[0] !== pathname) {
              setOrigen(pathname);
              setDestino(href);
            }
            cerrarMenu();
          }}
        >
          <span className="mc-label">Módulo</span>
          <Link href={hrefResumen} prefetch aria-current={enResumen ? "page" : undefined}>
            <Icono d={ICONO.resumen} />
            Resumen
            <EstadoLink />
          </Link>
          <LinkModulo href={hrefModuloCampana(pathname, campanas, "establecimientos", recordada)} actual={enCampos} icono={ICONO.campos} etiqueta="Campos y lotes" />
          <LinkModulo href={hrefModuloCampana(pathname, campanas, "cultivos", recordada)} actual={pathname.endsWith("/cultivos")} icono={ICONO.cultivos} etiqueta="Cultivos" />
          <LinkModulo href={hrefModuloCampana(pathname, campanas, "costos", recordada)} actual={enCostos} icono={ICONO.costos} etiqueta="Costos" />
          <LinkModulo href={hrefModuloCampana(pathname, campanas, "comercializacion", recordada)} actual={enComercializacion} icono={ICONO.comercializacion} etiqueta="Comercialización" />
          <LinkModulo href={hrefModuloCampana(pathname, campanas, "finanzas", recordada)} actual={enFinanzas} icono={ICONO.billetera} etiqueta="Finanzas" />
          <LinkModulo href={hrefModuloCampana(pathname, campanas, "resultados", recordada)} actual={enResultados} icono={ICONO.resultados} etiqueta="Resultados" />
          <LinkModulo href={hrefModuloCampana(pathname, campanas, "simulador", recordada)} actual={pathname.endsWith("/simulador")} icono={ICONO.simulador} etiqueta="Simulador" />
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
          if (href && href.split("?")[0] !== pathname) {
            setOrigen(pathname);
            setDestino(href);
          }
        }}
      >
        <Link href={hrefResumen} prefetch className={enResumen && !enCampos && !enCostos && !enComercializacion && !enResultados ? "on" : undefined}>
          <span className="mc-bx">
            <Icono d={ICONO.resumen} size={19} />
          </span>
          Resumen
        </Link>
        <Link href={activa ? `/mi-campana/${activa}/establecimientos` : "/mi-campana"} prefetch className={enCampos ? "on" : undefined}>
          <span className="mc-bx">
            <Icono d={ICONO.campos} size={19} />
          </span>
          Campos
        </Link>
        <Link href={activa ? `/mi-campana/${activa}/costos` : "/mi-campana"} prefetch className={enCostos ? "on" : undefined}>
          <span className="mc-bx">
            <Icono d={ICONO.costos} size={19} />
          </span>
          Costos
        </Link>
        <Link href={activa ? `/mi-campana/${activa}/resultados` : "/mi-campana"} prefetch className={enResultados ? "on" : undefined}>
          <span className="mc-bx">
            <Icono d={ICONO.resultados} size={19} />
          </span>
          Resultados
        </Link>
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
