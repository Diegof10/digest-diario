import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { estructuraParaLote, leyendaCalculoLote } from "./estructura-por-lote";
import { armarEstadoResultados, margenOperativoPct } from "./estado-resultados";
import { etiquetaAlcance } from "./simulador";
import { agruparLotesPorCampo } from "./presentacion";

const linea = {
  clave: "1",
  cultivo: "soja" as const,
  grupo: "direct" as const,
  clasificacion: "semilla" as const,
  nombre: "Semilla",
  modo: "quantity" as const,
  unidad: "bolsa",
  dosis: 1,
  costoUnitario: 40,
  porcentaje: null,
  orden: 1,
};

describe("estructura por lote", () => {
  it("usa las líneas del lote y solo cae al cultivo si el lote no tiene filas propias", () => {
    const propia = estructuraParaLote({
      loteId: "l1",
      cultivoNombre: "Soja",
      lineas: [
        { ...linea, loteId: "l1", costoUnitario: 50 },
        { ...linea, loteId: null, costoUnitario: 10 },
      ],
      fletes: [],
      tramos: [],
      kmDefault: 15,
      largoDefault: 1,
      tcDefault: 1,
    });
    assert.equal(propia?.origen, "lote");
    assert.equal(propia?.lineas[0].costoUnitario, 50);

    const legado = estructuraParaLote({
      loteId: "l2",
      cultivoNombre: "Soja",
      lineas: [{ ...linea, loteId: null, costoUnitario: 10 }],
      fletes: [],
      tramos: [],
      kmDefault: 15,
      largoDefault: 1,
      tcDefault: 1,
    });
    assert.equal(legado?.origen, "cultivo");
    assert.equal(legado?.lineas[0].costoUnitario, 10);
  });

  it("arma la leyenda con el rinde y el precio del lote, o avisa si faltan", () => {
    assert.match(leyendaCalculoLote({ rindeQqHa: 32, precioQq: 34, moneda: "USD" }), /32/);
    assert.match(leyendaCalculoLote({ rindeQqHa: 32, precioQq: 34, moneda: "USD" }), /este lote/);
    assert.match(leyendaCalculoLote({ rindeQqHa: null, precioQq: 20, moneda: "USD" }), /no tiene rinde o precio/);
  });
});

describe("estado de resultados RT 54", () => {
  it("ordena ingresos, costos de producción, resultado bruto, comercialización, administración y resultado operativo", () => {
    const filas = armarEstadoResultados({
      ingresos: 1000,
      directos: 200,
      alquiler: 100,
      comercializacion: 50,
      indirectos: 25,
      hectareas: 10,
    });
    assert.deepEqual(
      filas.map((fila) => fila.concepto),
      [
        "Ingresos por ventas / producción",
        "(-) Costos de producción",
        "Costos directos de producción",
        "Alquileres / arrendamientos rurales",
        "(=) Resultado bruto",
        "(-) Gastos de comercialización",
        "(-) Gastos de administración / estructura",
        "(=) Resultado operativo",
        "(-) Resultados financieros",
        "(=) Resultado antes de impuestos",
      ],
    );
    assert.equal(filas[1].usd, 300);
    assert.equal(filas[4].usd, 700);
    assert.equal(filas[7].usd, 625);
    assert.equal(margenOperativoPct(625, 1000), 62.5);
  });
});

describe("alcance y árbol de campos", () => {
  it("etiqueta el alcance con campaña, cultivo o lote y campo", () => {
    const lotes = [{ id: "l1", nombre: "el bajo", campo: "don mateo soja" }] as never;
    assert.equal(etiquetaAlcance({ tipo: "campana" }, lotes), "Campaña completa");
    assert.equal(etiquetaAlcance({ tipo: "lote", loteId: "l1" }, lotes), "Lote: el bajo · don mateo soja");
  });

  it("no oculta lotes cuyo campo no está en la lista", () => {
    const arbol = agruparLotesPorCampo([{ id: "c1" }], [{ campoId: "c1" }, { campoId: "otro" }]);
    assert.equal(arbol.porCampo[0].lotes.length, 1);
    assert.equal(arbol.huerfanos.length, 1);
  });
});
