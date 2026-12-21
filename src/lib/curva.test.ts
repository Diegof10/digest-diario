import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  blobVigente,
  diasEntre,
  diferenciaRatio,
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
import {
  COOLDOWN_CURVA_MS,
  debeRefrescarAjustesA3,
  elegirFasCurva,
  FUENTE_FAS_MAGYP,
} from "./curva-actualizacion";

describe("archivo guardado", () => {
  it("sigue vigente dentro de las 18 horas y vence después", () => {
    const ahora = Date.parse("2026-12-10T15:00:00.000Z");
    assert.equal(blobVigente("2026-12-10T14:00:00.000Z", ahora), true);
    assert.equal(blobVigente("2026-12-09T20:00:00.000Z", ahora), false);
    assert.equal(blobVigente("no-es-fecha", ahora), false);
  });
});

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

describe("tasa anual del pase", () => {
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
    const pase = paseEntre(187.5, 188.2, dias!);
    assert.ok(pase);
    assert.equal(Math.round(pase.paseUsdT * 100) / 100, 0.7);
    assert.equal(Math.round((pase.tasa ?? 0) * 1000) / 10, 0.7);
    assert.equal(pase.resultado100t, 70);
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

describe("reconsulta de A3 después de las 19:00 ART", () => {
  it("en día hábil después de las 19:00 vuelve a consultar si los ajustes no son de hoy", () => {
    const ahora = new Date("2026-12-21T22:10:00.000Z"); // 19:10 ART, lunes
    assert.equal(
      debeRefrescarAjustesA3({ ahora, ajustesFecha: "2026-12-18", ultimoIntentoEn: "2026-12-21T14:30:00.000Z" }),
      true,
    );
  });

  it("no reconsulta antes de las 19:00, el fin de semana, ni si A3 ya es de hoy", () => {
    assert.equal(
      debeRefrescarAjustesA3({
        ahora: new Date("2026-12-21T21:50:00.000Z"),
        ajustesFecha: "2026-12-18",
        ultimoIntentoEn: "2026-12-21T14:30:00.000Z",
      }),
      false,
    );
    assert.equal(
      debeRefrescarAjustesA3({
        ahora: new Date("2026-12-19T23:00:00.000Z"),
        ajustesFecha: "2026-12-18",
        ultimoIntentoEn: "2026-12-19T14:30:00.000Z",
      }),
      false,
    );
    assert.equal(
      debeRefrescarAjustesA3({
        ahora: new Date("2026-12-21T22:10:00.000Z"),
        ajustesFecha: "2026-12-21",
        ultimoIntentoEn: "2026-12-21T14:30:00.000Z",
      }),
      false,
    );
  });

  it("respeta el cooldown de 15 minutos desde el último intento", () => {
    const ahora = new Date("2026-12-21T22:20:00.000Z");
    const reciente = new Date(ahora.getTime() - 10 * 60 * 1000).toISOString();
    const vencido = new Date(ahora.getTime() - COOLDOWN_CURVA_MS - 1000).toISOString();
    assert.equal(debeRefrescarAjustesA3({ ahora, ajustesFecha: "2026-12-18", ultimoIntentoEn: reciente }), false);
    assert.equal(debeRefrescarAjustesA3({ ahora, ajustesFecha: "2026-12-18", ultimoIntentoEn: vencido }), true);
  });
});

describe("FAS de respaldo MAGyP", () => {
  it("usa la BCR si el dato no está más de un día hábil atrás", () => {
    const elegido = elegirFasCurva({
      hoy: "2026-12-21",
      bcrFecha: "2026-12-18",
      bcrValor: 180.5,
      magypFecha: "2026-12-18",
      magypFasArs: 280000,
      mayorista: { valor: 1450, fecha: "2026-12-18" },
    });
    assert.equal(elegido.usoMagyp, false);
    assert.equal(elegido.dato?.valor, 180.5);
    assert.equal(elegido.dato?.fecha, "2026-12-18");
    assert.equal(elegido.aviso, null);
  });

  it("pasa a MAGyP en USD/t si la BCR quedó más de un día hábil atrás", () => {
    const elegido = elegirFasCurva({
      hoy: "2026-12-21",
      bcrFecha: "2026-12-16",
      bcrValor: 175.19,
      magypFecha: "2026-12-18",
      magypFasArs: 290000,
      mayorista: { valor: 1450, fecha: "2026-12-18" },
    });
    assert.equal(elegido.usoMagyp, true);
    assert.equal(elegido.dato?.fuente, FUENTE_FAS_MAGYP);
    assert.equal(elegido.dato?.fecha, "2026-12-18");
    assert.equal(elegido.dato?.valor, usdPorTonelada(290000, 1450));
    assert.match(elegido.aviso ?? "", /MAGyP/);
  });

  it("si la BCR está atrasada y no hay mayorista, conserva la BCR y avisa", () => {
    const elegido = elegirFasCurva({
      hoy: "2026-12-21",
      bcrFecha: "2026-12-16",
      bcrValor: 175.19,
      magypFecha: "2026-12-18",
      magypFasArs: 290000,
      mayorista: null,
    });
    assert.equal(elegido.usoMagyp, false);
    assert.equal(elegido.dato?.valor, 175.19);
    assert.match(elegido.aviso ?? "", /atrasado/);
  });
});

describe("registro del cron de curva", () => {
  it("el cron guarda la corrida y /api/health la expone", () => {
    const cron = readFileSync(join(process.cwd(), "src/app/api/cron/curva/route.ts"), "utf8");
    const health = readFileSync(join(process.cwd(), "src/app/api/health/route.ts"), "utf8");
    const vercel = readFileSync(join(process.cwd(), "vercel.json"), "utf8");
    assert.match(cron, /writeCurvaCron/);
    assert.match(health, /curvaCron/);
    assert.match(health, /readCurvaCron/);
    assert.match(vercel, /45 23 \* \* 1-5/);
  });
});
