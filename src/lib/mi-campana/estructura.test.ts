import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  TRAMOS_FLETE_CORTO,
  calcularEstructura,
  costoCantidadHa,
  costoSeguroHa,
  desgloseFlete,
  plantilla,
  tarifaCortoUsada,
  tarifaFleteCorto,
  textoResumenFlete,
} from "./estructura";

describe("flete corto", () => {
  it("toma el tramo cuyo inicio es el mayor que no supera los kilómetros", () => {
    assert.equal(TRAMOS_FLETE_CORTO.length, 20);
    assert.equal(tarifaFleteCorto(10), 8100);
    assert.equal(tarifaFleteCorto(15), 8769.59);
    assert.equal(tarifaFleteCorto(16), 9824.8);
    assert.equal(tarifaFleteCorto(100), 22711.67);
    assert.equal(tarifaFleteCorto(170), 34000);
    assert.equal(tarifaFleteCorto(200), 34000);
    assert.equal(tarifaFleteCorto(-1), null);
  });

  it("los kilómetros eligen el costo del tramo y el costo manual se respeta", () => {
    assert.equal(tarifaCortoUsada(15), 8769.59);
    assert.equal(tarifaCortoUsada(16), 9824.8);
    assert.equal(tarifaCortoUsada(15, TRAMOS_FLETE_CORTO, 9000), 9000);
    const tabla = desgloseFlete({ km: 15, largoArsTn: 0, tc: 1000, rindeQq: 40 });
    const manual = desgloseFlete({ km: 15, largoArsTn: 0, tc: 1000, rindeQq: 40, cortoArsTn: 9000 });
    assert.ok(tabla && manual);
    assert.ok(Math.abs((tabla?.tarifaCortoArsTn ?? 0) - 8769.59) < 1e-9);
    assert.equal(manual?.tarifaCortoArsTn, 9000);
    assert.ok(Math.abs((manual?.usdHa ?? 0) - (9000 / 1000) * 4) < 1e-9);
  });

  it("resume el flete de la fila con kilómetros y dólares por tonelada", () => {
    const flete = desgloseFlete({ km: 15, largoArsTn: 29925, tc: 1618, rindeQq: 110 });
    assert.ok(flete);
    const resumen = textoResumenFlete({ km: 15, usdTnCorto: flete.usdTnCorto, usdTnLargo: flete.usdTnLargo });
    assert.match(resumen.corto, /^Corto 15 km · /);
    assert.match(resumen.corto, /USD\/tn$/);
    assert.match(resumen.largo, /^Largo · /);
    assert.match(resumen.largo, /USD\/tn$/);
    assert.equal(resumen.corto.includes("s/d"), false);
  });
});

describe("fórmulas de la estructura", () => {
  it("calcula seguro, cosecha, gastos y flete del maíz de referencia", () => {
    const flete = desgloseFlete({ km: 15, largoArsTn: 29925, tc: 1618, rindeQq: 110 });
    assert.ok(flete);
    const esperado = ((8769.59 + 29925) / 1618) * (110 / 10);
    assert.ok(Math.abs((flete?.usdHa ?? 0) - esperado) < 1e-6);
    assert.ok(Math.abs(flete.usdTnCorto - 8769.59 / 1618) < 1e-9);
    assert.ok(Math.abs(flete.usdTnLargo - 29925 / 1618) < 1e-9);
    assert.ok(Math.abs(costoSeguroHa(110, 20, 2.8) - 110 * 20 * 0.028) < 1e-9);
    assert.equal(costoCantidadHa(3.2, 21), 67.2);

    const calculo = calcularEstructura({
      lineas: plantilla("maiz"),
      rindeQq: 110,
      precioQq: 20,
      fleteUsdHa: flete.usdHa,
    });
    assert.equal(calculo.ingresoHa, 2200);
    assert.ok(Math.abs(calculo.filas.find((fila) => fila.clave.endsWith("-14"))!.usdHa - 110 * 20 * 0.028) < 1e-9);
    assert.ok(Math.abs(calculo.filas.find((fila) => fila.clave.endsWith("-13"))!.usdHa - 176) < 1e-9);
    assert.ok(Math.abs(calculo.filas.find((fila) => fila.clave.endsWith("-16"))!.usdHa - 77) < 1e-9);
    assert.ok(Math.abs(calculo.margenHa - (calculo.ingresoHa - calculo.directosHa)) < 1e-6);
    assert.ok(Math.abs(calculo.resultadoHa - (calculo.margenHa - calculo.comercialHa)) < 1e-6);
    assert.ok(calculo.comercialHa > 0);
    assert.ok(Math.abs(calculo.margenHa - calculo.resultadoHa - calculo.comercialHa) < 1e-6);
    assert.ok(calculo.indiferenciaDirectoQq != null && calculo.indiferenciaQq != null);
    assert.ok(calculo.indiferenciaQq > calculo.indiferenciaDirectoQq);
  });

  it("el trigo cobra la cosecha en dólares por hectárea y el seguro al 3,4 %", () => {
    const calculo = calcularEstructura({
      lineas: plantilla("trigo"),
      rindeQq: 40,
      precioQq: 22.5,
      fleteUsdHa: 0,
    });
    const cosecha = calculo.filas.find((fila) => fila.clave.endsWith("-14"));
    const seguro = calculo.filas.find((fila) => fila.clave.endsWith("-15"));
    assert.ok(cosecha && Math.abs(cosecha.usdHa - 67.2) < 1e-9);
    assert.ok(seguro && Math.abs(seguro.usdHa - 40 * 22.5 * 0.034) < 1e-9);
    assert.equal(plantilla("soja").find((linea) => linea.nombre === "Seguro")?.porcentaje, 3.9);
  });

  it("el rinde de indiferencia directo deja el margen bruto en cero y el total cubre la comercialización", () => {
    const lineas = plantilla("trigo").filter((linea) => linea.modo !== "freight");
    const base = calcularEstructura({ lineas, rindeQq: 40, precioQq: 22.5, fleteUsdHa: 0 });
    assert.ok(base.indiferenciaDirectoQq);
    assert.ok(base.indiferenciaQq);
    const directo = calcularEstructura({ lineas, rindeQq: base.indiferenciaDirectoQq, precioQq: 22.5, fleteUsdHa: 0 });
    const total = calcularEstructura({ lineas, rindeQq: base.indiferenciaQq, precioQq: 22.5, fleteUsdHa: 0 });
    assert.ok(Math.abs(directo.margenHa) < 1e-6);
    assert.ok(directo.comercialHa > 0);
    assert.ok(Math.abs(directo.resultadoHa + directo.comercialHa) < 1e-6);
    assert.ok(Math.abs(total.resultadoHa) < 1e-6);
    assert.ok(base.indiferenciaQq > base.indiferenciaDirectoQq);
  });

  it("el rinde total de indiferencia suma alquiler e indirectos y el directo no", () => {
    const lineas = plantilla("trigo").filter((linea) => linea.modo !== "freight");
    const sinExtra = calcularEstructura({ lineas, rindeQq: 40, precioQq: 22.5, fleteUsdHa: 0 });
    const conExtra = calcularEstructura({ lineas, rindeQq: 40, precioQq: 22.5, fleteUsdHa: 0, extraFijoHa: 80 });
    assert.equal(conExtra.indiferenciaDirectoQq, sinExtra.indiferenciaDirectoQq);
    assert.ok(conExtra.indiferenciaQq != null && sinExtra.indiferenciaQq != null);
    assert.ok(conExtra.indiferenciaQq > sinExtra.indiferenciaQq);
    const equilibrio = calcularEstructura({
      lineas,
      rindeQq: conExtra.indiferenciaQq,
      precioQq: 22.5,
      fleteUsdHa: 0,
      extraFijoHa: 80,
    });
    assert.ok(Math.abs(equilibrio.resultadoHa) < 1e-6);
  });
});
