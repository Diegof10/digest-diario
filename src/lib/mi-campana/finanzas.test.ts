import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FUENTE_A3500 } from "@/lib/economics/types";
import {
  anclarCiclo,
  armarFlujoCaja,
  calendarioComercialRelativo,
  calendarioDefaultHitos,
  calendarioDirectosRelativo,
  cronogramaFinanciamiento,
  cuotaFrances,
  hitosDeCultivos,
  horizonteCaja,
  interesBullet,
  tooltipVentana,
  validarCalendario,
  validarFinanciamiento,
  variantePorNombre,
  ventanaDefault,
  type Financiamiento,
} from "./finanzas";

const tasa = { tasa: 1000, fecha: "2026-12-18", unidad: "ARS/USD" as const, fuente: FUENTE_A3500 };

function credito(parcial: Partial<Financiamiento> = {}): Financiamiento {
  return {
    id: "c1",
    tipo: "prestamo_bancario",
    nombre: "Banco",
    monto: 12000,
    moneda: "USD",
    tna: 12,
    fechaDesembolso: "2026-07-15",
    fechaVencimiento: "2027-01-15",
    sistemaPago: "bullet",
    notas: null,
    ...parcial,
  };
}

describe("ventanas y calendario relativo", () => {
  it("Soja y Maíz sin tipo usan 1ª y temprano, y el tooltip muestra la ventana", () => {
    assert.equal(variantePorNombre("Soja"), "soja_1");
    assert.equal(variantePorNombre("Maíz"), "maiz_temprano");
    assert.equal(ventanaDefault("s", "Soja").mesSiembra, 10);
    assert.equal(ventanaDefault("s", "Soja").mesCosecha, 4);
    assert.equal(ventanaDefault("m", "Maíz").mesSiembra, 9);
    assert.match(tooltipVentana("soja_1"), /sep–nov/);
    assert.match(tooltipVentana("sorgo"), /a confirmar/);
  });

  it("los directos se anclan a la siembra y la comercialización a la cosecha, aunque cruce el año", () => {
    const ciclo = anclarCiclo(10, 4, "2026-07-01", "2027-06-30");
    assert.equal(ciclo.siembra, "2026-10");
    assert.equal(ciclo.cosecha, "2027-04");
    const directos = calendarioDirectosRelativo(ciclo.siembra, ciclo.cosecha);
    const comercial = calendarioComercialRelativo(ciclo.cosecha);
    assert.ok((directos["2026-09"] ?? 0) > 0);
    assert.ok((directos["2026-10"] ?? 0) > (directos["2027-01"] ?? 0));
    assert.equal(comercial["2027-04"], 40);
    assert.equal(comercial["2027-05"], 45);
    assert.equal(comercial["2027-06"], 15);
    const suma = Object.values(directos).reduce((total, valor) => total + valor, 0);
    assert.ok(Math.abs(suma - 100) < 0.05);
  });

  it("el horizonte mezcla trigo y soja de 2ª y cruza el año, sin julio–junio fijo", () => {
    const hitos = hitosDeCultivos(
      [
        { cropId: "t", nombre: "Trigo", peso: 40, ventana: ventanaDefault("t", "Trigo") },
        { cropId: "s", nombre: "Soja", peso: 60, ventana: ventanaDefault("s", "Soja", { variante: "soja_2", mesSiembra: 12, mesCosecha: 5 }) },
      ],
      "2026-07-01",
      "2027-06-30",
    );
    const trigo = hitos.find((hito) => hito.nombre === "Trigo")!;
    const soja = hitos.find((hito) => hito.nombre === "Soja")!;
    assert.equal(trigo.siembra, "2026-06");
    assert.equal(trigo.cosecha, "2026-12");
    assert.equal(soja.siembra, "2026-12");
    assert.equal(soja.cosecha, "2027-05");
    const flujo = armarFlujoCaja({
      inicio: "2026-07-01",
      fin: "2027-06-30",
      hectareas: 100,
      costos: { directos: 1000, comercializacion: 400, alquileres: 200, indirectos: 120 },
      cultivos: [
        { cropId: "t", nombre: "Trigo", peso: 40 },
        { cropId: "s", nombre: "Soja", peso: 60, ventana: ventanaDefault("s", "Soja", { variante: "soja_2" }) },
      ],
      ventas: [],
      posiciones: [],
      tasa: null,
      financiamientos: [],
    });
    assert.equal(flujo.meses[0], "2026-05");
    assert.ok(flujo.meses.includes("2026-12"));
    assert.ok(flujo.meses.includes("2027-01"));
    assert.equal(flujo.meses.at(-1), "2027-07");
    assert.notEqual(flujo.meses[0], "2026-07");
    const suma = flujo.meses.reduce((total, mes) => total + flujo.calendarios.directos[mes], 0);
    assert.ok(Math.abs(suma - 100) < 0.05);
    assert.equal(validarCalendario(flujo.calendarios.comercializacion, flujo.meses).ok, true);
    assert.ok((flujo.calendarios.alquileres["2026-06"] ?? 0) > 0);
    assert.ok((flujo.calendarios.alquileres["2027-05"] ?? 0) > 0);
    const indirectos = flujo.meses.map((mes) => flujo.calendarios.indirectos[mes]);
    assert.ok(Math.max(...indirectos) - Math.min(...indirectos) < 0.2);
    assert.equal(flujo.mesCobroStock, "2027-06");
  });

  it("rechaza un calendario que no suma 100", () => {
    const meses = horizonteCaja(["2026-10", "2027-04"]);
    const malo = Object.fromEntries(meses.map((mes) => [mes, 1]));
    assert.equal(validarCalendario(malo, meses).ok, false);
    const hitos = hitosDeCultivos([{ nombre: "Soja", peso: 1 }], "2026-07-01", "2027-06-30");
    const ok = calendarioDefaultHitos(hitos, "directos", meses);
    assert.equal(validarCalendario(ok, meses).ok, true);
  });
});

describe("intereses bullet y francés", () => {
  it("bullet: 12.000 USD al 12 % TNA a 6 meses pagan 720 de interés al vencimiento", () => {
    assert.equal(interesBullet(12000, 12, 6), 720);
    const plan = cronogramaFinanciamiento(credito(), null);
    assert.equal(plan.interesTotalUsd, 720);
    assert.equal(plan.cuotas.length, 1);
    assert.equal(plan.cuotas[0]?.mes, "2027-01");
    assert.equal(plan.cuotas[0]?.cuota, 12720);
  });

  it("francés: la cuota es constante, el interés es menor que el bullet y el capital cierra en cero", () => {
    const plan = cronogramaFinanciamiento(credito({ sistemaPago: "frances" }), null);
    assert.equal(plan.cuotas.length, 6);
    const cuota = cuotaFrances(12000, 12, 6);
    assert.ok(cuota != null);
    for (const fila of plan.cuotas) {
      assert.ok(Math.abs(fila.cuota - cuota) < 0.02 || fila === plan.cuotas.at(-1));
    }
    const capital = plan.cuotas.reduce((suma, fila) => suma + fila.capital, 0);
    assert.ok(Math.abs(capital - 12000) < 0.02);
    assert.ok(plan.interesTotalUsd > 0);
    assert.ok(plan.interesTotalUsd < 720);
    assert.equal(plan.cuotas.at(-1)?.saldo, 0);
  });

  it("con TNA 0 el francés reparte el capital y el interés es 0", () => {
    assert.equal(cuotaFrances(12000, 0, 6), 2000);
    const plan = cronogramaFinanciamiento(credito({ sistemaPago: "frances", tna: 0 }), null);
    assert.equal(plan.interesTotalUsd, 0);
    assert.equal(plan.cuotas[0]?.capital, 2000);
  });

  it("plazo 0 o principal 0 no divide por cero", () => {
    assert.equal(cuotaFrances(12000, 12, 0), null);
    assert.equal(cuotaFrances(0, 12, 6), null);
    assert.equal(interesBullet(12000, 12, 0), 0);
    const plan = cronogramaFinanciamiento(credito({ fechaVencimiento: "2026-07-15" }), null);
    assert.equal(plan.cuotas.length, 1);
  });

  it("un crédito en pesos usa el A3500 de la campaña", () => {
    const plan = cronogramaFinanciamiento(credito({ moneda: "ARS", monto: 12_000_000 }), tasa);
    assert.equal(plan.principalUsd, 12000);
    assert.equal(plan.interesTotalUsd, 720);
    const sinTasa = cronogramaFinanciamiento(credito({ moneda: "ARS", monto: 12_000_000 }), null);
    assert.equal(sinTasa.principalUsd, null);
  });
});

describe("flujo de caja y saldo acumulado", () => {
  it("el saldo acumula ingresos menos egresos mes a mes", () => {
    const flujo = armarFlujoCaja({
      inicio: "2026-07-01",
      fin: "2027-06-30",
      hectareas: 10,
      costos: { directos: 1200, comercializacion: 0, alquileres: 0, indirectos: 1200 },
      cultivos: [{ nombre: "Soja", peso: 10 }],
      ventas: [],
      posiciones: [],
      tasa: null,
      financiamientos: [],
    });
    let saldo = 0;
    for (const fila of flujo.filas) {
      saldo += fila.flujoNeto;
      assert.equal(Number(fila.saldoAcumulado.toFixed(6)), Number(saldo.toFixed(6)));
    }
    const egresos = flujo.filas.reduce((suma, fila) => suma + fila.egresosOperativos, 0);
    assert.ok(Math.abs(egresos - 2400) < 0.05);
    assert.ok(flujo.kpis.picoNecesidadUsd > 0);
    assert.equal(flujo.kpis.costoFinancieroUsd, 0);
    assert.equal(flujo.kpis.costoFinancieroUsdHa, 0);
  });

  it("la venta entra en la fecha de cobro y el stock en el mes editable", () => {
    const flujo = armarFlujoCaja({
      inicio: "2026-07-01",
      fin: "2027-06-30",
      hectareas: 10,
      costos: { directos: 0, comercializacion: 0, alquileres: 0, indirectos: 0 },
      cultivos: [{ nombre: "Soja", peso: 10 }],
      ventas: [
        {
          id: "v1",
          cropId: "soja",
          saleDate: "2027-04-10",
          collectionDate: "2027-05-02",
          modality: "disponible",
          quantityTn: 5,
          currency: "USD",
          unitPrice: 300,
          fixedAt: null,
          counterparty: null,
          notes: null,
        },
      ],
      posiciones: [
        {
          cropId: "soja",
          cultivo: "Soja",
          produccionTn: 10,
          produccionQq: 100,
          vendidoTn: 5,
          vendidoQq: 50,
          conPrecioCerradoTn: 5,
          aFijarSinPrecioTn: 0,
          remanenteTn: 5,
          remanenteQq: 50,
          pctVendido: 0.5,
          ingresoPrecioCerradoUsd: 1500,
          precioMercadoUsdTn: 300,
          precioPactadoUsdTn: 300,
          precioPromedioPonderadoUsdTn: 300,
          precioPromedioCerradoUsdTn: 300,
          ingresoEstimadoUsd: 3000,
          ingresoRealizadoUsd: 1500,
          remanenteMtmUsd: 1500,
          ingresoProyectadoUsd: 3000,
          precioProyectadoUsdTn: 300,
          desvioUsd: 0,
          desvioUsdTn: 0,
          desvioUsdHa: 0,
          desvioPct: 0,
          pctCerrado: 0.5,
          pctAFijar: 0,
          pctDisponible: 0.5,
          hectareas: 10,
          tieneVentas: true,
        },
      ],
      tasa: null,
      financiamientos: [],
      ajuste: { mesCobroStock: "2027-06" },
    });
    const mayo = flujo.filas.find((fila) => fila.mes === "2027-05");
    const junio = flujo.filas.find((fila) => fila.mes === "2027-06");
    assert.equal(mayo?.ingresosVentas, 1500);
    assert.equal(junio?.ingresosStock, 1500);
    assert.equal(flujo.mesCobroStock, "2027-06");
  });

  it("el desembolso entra a caja y las cuotas salen; sin hectáreas el USD/ha es nulo", () => {
    const flujo = armarFlujoCaja({
      inicio: "2026-07-01",
      fin: "2027-06-30",
      hectareas: 0,
      costos: { directos: 0, comercializacion: 0, alquileres: 0, indirectos: 0 },
      cultivos: [{ nombre: "Soja", peso: 0 }],
      ventas: [],
      posiciones: [],
      tasa: null,
      financiamientos: [credito()],
    });
    const julio = flujo.filas.find((fila) => fila.mes === "2026-07");
    const enero = flujo.filas.find((fila) => fila.mes === "2027-01");
    assert.equal(julio?.ingresosFinanciamiento, 12000);
    assert.equal(enero?.pagosFinanciamiento, 12720);
    assert.equal(flujo.resultadoFinancieroUsd, 720);
    assert.equal(flujo.kpis.costoFinancieroUsdHa, null);
    assert.equal(flujo.kpis.saldoFinalUsd, -720);
  });
});

describe("validación de financiamiento", () => {
  it("pide A3500 si el crédito está en pesos", () => {
    const resultado = validarFinanciamiento({
      tipo: "tarjeta_agro",
      nombre: "Tarjeta",
      monto: "1000",
      moneda: "ARS",
      tna: "40",
      fechaDesembolso: "2026-09-01",
      fechaVencimiento: "2027-03-01",
      sistemaPago: "bullet",
      notas: "",
      tasa: null,
    });
    assert.equal(resultado.ok, false);
  });
});
