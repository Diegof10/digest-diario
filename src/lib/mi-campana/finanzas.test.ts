import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FUENTE_A3500 } from "@/lib/economics/types";
import {
  armarFlujoCaja,
  calendarioDefaultCultivo,
  cronogramaFinanciamiento,
  cuotaFrances,
  interesBullet,
  mesesCampana,
  mesCobroStockDefault,
  validarCalendario,
  validarFinanciamiento,
  type Financiamiento,
} from "./finanzas";

const meses = mesesCampana("2026-07-01", "2027-06-30");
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

describe("calendario de pagos", () => {
  it("los defaults de soja, maíz y trigo suman 100 en cada rubro", () => {
    for (const cultivo of ["soja", "maiz", "trigo"] as const) {
      for (const rubro of ["directos", "comercializacion", "alquileres", "indirectos"] as const) {
        const calendario = calendarioDefaultCultivo(cultivo, rubro, meses);
        const suma = meses.reduce((total, mes) => total + calendario[mes], 0);
        assert.ok(Math.abs(suma - 100) < 0.05, `${cultivo} ${rubro} suma ${suma}`);
        assert.equal(validarCalendario(calendario, meses).ok, true);
      }
    }
  });

  it("soja concentra directos al inicio y comercialización en cosecha", () => {
    const directos = calendarioDefaultCultivo("soja", "directos", meses);
    const comercial = calendarioDefaultCultivo("soja", "comercializacion", meses);
    assert.ok(directos["2026-11"] > directos["2027-02"]);
    assert.ok(comercial["2027-05"] > comercial["2026-11"]);
    const indirectos = calendarioDefaultCultivo("soja", "indirectos", meses);
    assert.ok(Math.abs(indirectos["2026-07"] - indirectos["2027-06"]) < 0.01);
  });

  it("rechaza un calendario que no suma 100", () => {
    const malo = Object.fromEntries(meses.map((mes) => [mes, 1]));
    const resultado = validarCalendario(malo, meses);
    assert.equal(resultado.ok, false);
  });

  it("el cobro default del stock es el mes posterior a la cosecha", () => {
    assert.equal(mesCobroStockDefault(["Soja"], meses), "2027-05");
    assert.equal(mesCobroStockDefault(["Trigo"], meses), "2027-01");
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
