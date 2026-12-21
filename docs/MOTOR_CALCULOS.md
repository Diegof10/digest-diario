# Motor de cálculos — Mi Campaña (TAREA 005)

Funciones puras en `src/lib/economics/`. No leen la red ni la base, y no redondean. El redondeo está solo en `presentar`, con formato argentino.

## Fórmulas

- Producción (t) = ha × qq/ha / 10. Un qq no es una tonelada: 10 qq = 1 t.
- Ingreso por ha = (qq/ha / 10) × USD/t. Ingreso total = producción (t) × USD/t.
- Ingreso neto (VNR) = ingresos − flete y comercialización.
- Margen bruto (antes de alquiler) = ingreso neto − costos directos.
- Margen bruto neto de alquiler = margen bruto − alquiler.
- Resultado operativo (EBITDA) = margen bruto neto de alquiler − indirectos. Es el mismo total que ingresos − comercialización − directos − alquiler − indirectos. Es EBITDA operativo económico: no descuenta amortizaciones, intereses, resultados financieros ni impuesto a las Ganancias, y no es flujo de caja.
- Costos operativos = directos + alquiler + indirectos. Es el mismo total de los tres grupos, porque todavía no hay costos financieros.
- Rentabilidad (%) = resultado operativo / costos operativos × 100. Si los costos operativos son 0, devuelve `null`.
- Rinde de indiferencia (qq/ha) = costo por ha / USD/t × 10.
- Precio de indiferencia y costo por tonelada = costo por ha / (t/ha).
- La base del equilibrio es un parámetro: `directos` o `totales`. El caso A usa `directos` (USD 580/ha). `totales` suma alquiler e indirectos.

## Cotización y alquiler

La tasa es pesos por dólar, fuente `BCRA A3500 · tipo de cambio de referencia`, con fecha y unidad `ARS/USD`. Sin eso, la conversión falla. Solo se aceptan ARS y USD, y no se suman monedas distintas sin convertir.

El alquiler en qq/ha no usa una cotización genérica. Hacen falta grano, cantidad pactada, precio usado, moneda y fecha. Si el precio está en pesos, además hace falta la tasa explícita. El valor en USD/ha es (qq/ha / 10) × USD/t.

## Indirectos

Métodos: asignación directa, por hectáreas (el de defecto), por producción y porcentaje manual. Se guarda el original y lo asignado a cada destino. La suma asignada puede ser menor y no puede ser mayor. El resto se llama otros y no se reparte solo. Un costo ya distribuido no se vuelve a sumar con su original, y el alquiler entra una sola vez.

Un lote admite un solo cultivo. El simulador devuelve un resultado nuevo y no modifica el plan original.

## Casos

El caso A (soja, 150 ha, 38 qq/ha, USD 350/t, USD 580/ha, sin comercialización) da 570 t, USD 199.500, USD 1.330/ha, margen USD 750/ha y USD 112.500. Si hay flete o comercialización, el margen bruto los resta antes de los costos directos. Sin redondear, el rinde de indiferencia es 580/350×10 y el precio es 580/3,8. `presentar` los muestra como 16,57 qq/ha y USD 152,63/t. Los casos B a E están en `src/lib/economics/economics.test.ts`.
