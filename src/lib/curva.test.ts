import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  diasEntre,
  diferenciaRatio,
  ejemploPase,
  esFeriado,
  fechaMasCercana,
  filasA3,
  liquidacionesCbot,
  parseAcopio,
  parseBcrFas,
  pascua,
  paseEntre,
  tasaAnual,
  usdPorTonelada,
  usdTDesdeCentavos,
  vencimientoContrato,
  vencimientoDe,
} from "./curva-calc";

describe("disponible en dólares", () => {
  it("divide la pizarra por el mayorista del mismo día", () => {
    assert.equal(usdPorTonelada(290880, 1625), 179);
    assert.equal(usdPorTonelada(275000, 1442), 190.71);
  });

  it("el precio de acopio acepta el punto de miles", () => {
    assert.equal(parseAcopio("290.880"), 290880);
    assert.equal(parseAcopio(""), null);
    assert.equal(parseAcopio("no"), null);
  });
});

describe("Chicago en dólares por tonelada", () => {
  it("pasa los centavos del maíz con el factor del bushel de 56 libras", () => {
    assert.equal(usdTDesdeCentavos("maiz", 439.25), 172.92);
  });

  it("lee solo el CBOT y deja afuera Kansas", () => {
    const { fecha, filas } = liquidacionesCbot([
      "December  9,  2026",
      "CBOT",
      "Corn",
      "439.25 (Dec 26)",
      "455.50 (Mar 27)",
      "CBOT",
      "Soybeans",
      "1269.50 (Jan 27)",
      "CBOT",
      "Wheat",
      "539.50 (Dec 26)",
      "KCBT",
      "Wheat",
      "598.00 (Dec 26)",
    ]);
    assert.equal(fecha, "2026-12-09");
    assert.equal(filas.find((f) => f.grano === "maiz" && f.mes === "DIC")?.centavos, 439.25);
    assert.equal(filas.filter((f) => f.grano === "trigo").length, 1);
    assert.equal(filas.find((f) => f.grano === "trigo")?.centavos, 539.5);
    assert.equal(filas.find((f) => f.grano === "soja")?.mes, "ENE");
  });
});

describe("vencimiento del reglamento", () => {
  it("la Pascua de 2026 cae el 5 de abril", () => {
    assert.equal(pascua(2026), "2026-04-05");
  });

  it("diciembre 2026 vence el 23, antes de las últimas cinco ruedas", () => {
    assert.equal(esFeriado("2026-12-08"), true);
    assert.equal(esFeriado("2026-12-25"), true);
    assert.equal(vencimientoContrato(2026, 12), "2026-12-23");
  });

  it("traslada Güemes y el día de la soberanía al lunes", () => {
    assert.equal(esFeriado("2026-06-17"), false);
    assert.equal(esFeriado("2026-06-15"), true);
    assert.equal(esFeriado("2026-11-20"), false);
    assert.equal(esFeriado("2026-11-23"), true);
  });
});

describe("tasa anual y ejemplo del pase", () => {
  it("anualiza con 365 y los días corridos", () => {
    const tasa = tasaAnual(186, 179, 14);
    assert.ok(tasa != null);
    assert.equal(Math.round(tasa * 1000) / 10, Math.round((186 / 179 - 1) * (365 / 14) * 1000) / 10);
    assert.equal(tasaAnual(186, 179, 0), null);
  });

  it("ene27 contra jul27 usa los días entre los dos vencimientos", () => {
    const desde = vencimientoDe(2027, "ENE");
    const hasta = vencimientoDe(2027, "JUL");
    assert.equal(desde, "2027-01-22");
    assert.equal(hasta, "2027-07-23");
    const dias = diasEntre(desde!, hasta!);
    assert.equal(dias, 182);
    const pase = paseEntre(187.5, 188.2, dias!, 0.8);
    assert.ok(pase);
    assert.equal(Math.round(pase.paseUsdT * 100) / 100, 0.7);
    assert.equal(Math.round((pase.tasa ?? 0) * 1000) / 10, 0.7);
    assert.equal(Math.round(pase.almacenajeUsdT * 100) / 100, 9.1);
    assert.equal(Math.round(pase.netoUsdT * 100) / 100, -8.4);
  });

  it("descuenta el almacenaje prorrateado y compara con la tasa en dólares", () => {
    const ej = ejemploPase({
      disponibleUsd: 179,
      ajusteUsd: 186,
      dias: 14,
      almacenajePctMes: 0.8,
      tasaAnualPct: 0.81,
      toneladas: 100,
    });
    assert.ok(ej);
    assert.equal(ej.valorHoy, 17900);
    assert.equal(ej.diferencia, 700);
    assert.equal(Math.round(ej.almacenaje * 100) / 100, Math.round(17900 * 0.008 * (14 / 30) * 100) / 100);
    assert.equal(ej.resultado, ej.diferencia - ej.almacenaje);
    assert.ok(ej.oportunidad != null && ej.oportunidad > 0);
  });

  it("la diferencia contra Chicago usa los dos precios", () => {
    const dif = diferenciaRatio(186, 172.92);
    assert.ok(dif != null);
    assert.equal(Math.round(dif * 10000) / 100, 7.56);
  });
});

describe("lecturas", () => {
  it("se queda con los futuros Rosario en dólares", () => {
    const filas = filasA3([
      { dateTime: "2026-12-09T00:00:00.000Z", symbol: "MAI.ROS/DIC26", settlement: 186, product: "MAI Dolar MATba" },
      { dateTime: "2026-12-09T00:00:00.000Z", symbol: "MAI.ROS/DIS26", settlement: 181.5, product: "MAI Disponible" },
      { dateTime: "2026-12-09T00:00:00.000Z", symbol: "MAI.MIN/DIC26", settlement: 186, product: "MAI Mini" },
      { dateTime: "2026-12-09T00:00:00.000Z", symbol: "SOJ.ROS/MAY27", settlement: 343.5, product: "SOJ Dolar MATba" },
    ]);
    assert.deepEqual(filas.map((f) => f.simbolo), ["MAI.ROS/DIC26", "SOJ.ROS/MAY27"]);
  });

  it("toma el FAS spot de la planilla de la Bolsa", () => {
    const html = `
      <table id="sheet"><tr><td class="c2">09/12/2026</td></tr>
      <tr><td>Commodity</td><td>Trigo / Wheat</td></tr>
      <tr><td>FAS Teórico en u$s</td><td>201,53</td><td>201,40</td></tr>
      <tr><td>Commodity</td><td>Maíz / Corn</td></tr>
      <tr><td>FAS Teórico en u$s</td><td>175,19</td><td>176,01</td></tr>
      <tr><td>Commodity</td><td>Soja / Soybeans</td></tr>
      <tr><td>FAS Teórico en u$s</td><td>353,49</td></tr>
      <tr><td>Cálculo del FAS Teórico para la Industria Aceitera Exportadora</td></tr>
      <tr><td>FAS Teórico en u$s</td><td>999,99</td></tr>
      </table>`;
    const p = parseBcrFas(html);
    assert.equal(p?.fecha, "2026-12-09");
    assert.equal(p?.spot.maiz, 175.19);
    assert.equal(p?.spot.soja, 353.49);
    assert.equal(p?.spot.trigo, 201.53);
  });

  it("elige el día hábil más cercano y, si empatan, el anterior", () => {
    assert.equal(fechaMasCercana("2025-12-09", ["2025-12-05", "2025-12-09", "2025-12-10"]), "2025-12-09");
    assert.equal(fechaMasCercana("2025-12-08", ["2025-12-05", "2025-12-11"]), "2025-12-05");
    assert.equal(fechaMasCercana("2025-12-09", ["2025-11-01"]), null);
  });
});
