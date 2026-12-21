# Reglas económicas

Cascada CREA 5.3, como está en el código después del PR #26. El detalle de fórmulas del motor base sigue en `docs/MOTOR_CALCULOS.md`.

## Cascada

1. Ingresos: rinde × precio. 10 qq = 1 t.
2. Menos flete y comercialización.
3. Ingreso neto (VNR) = ingresos − flete y comercialización.
4. Menos costos directos.
5. Margen bruto antes de alquiler = ingreso neto − costos directos.
6. Menos alquiler.
7. Margen bruto neto de alquiler = margen bruto − alquiler.
8. Menos indirectos.
9. Resultado operativo = margen bruto neto de alquiler − indirectos.

El resultado operativo es el mismo total que ingresos − comercialización − directos − alquiler − indirectos. Es EBITDA operativo económico: no descuenta amortizaciones, intereses, resultados financieros ni impuesto a las Ganancias, y no es flujo de caja.

Si la campaña tiene líneas en `campaign_cost_lines`, los costos directos salen de esa estructura. Las filas viejas de `costs` con `cost_class = direct` no se suman en ese caso.

## Alquiler en qq/ha

No se convierte con una cotización genérica. Hacen falta grano, cantidad, referencia, fecha, moneda y precio usado. El valor en USD/ha es (qq/ha / 10) × USD/t. Si el precio está en pesos, hace falta la tasa A3500 de esa fecha.

## Tipo de cambio

La fuente es `BCRA A3500 · tipo de cambio de referencia`. La tasa es pesos por dólar, con fecha. Sin tasa, un importe en pesos no se convierte.

## Seguro

La plantilla carga el seguro como porcentaje editable del valor asegurado: trigo 3,4 %, maíz 2,8 %, soja 3,9 %.

## Flete corto

Se cargan los kilómetros. El costo en ARS/tn sale del tramo y se puede editar. El flete largo también es editable. No se listan todos los tramos en la pantalla. El ítem de flete se edita dentro del rubro Flete.

## Indirectos modelo

En Costos > Indirectos hay tres modelos sin importe: Honorarios a contadores, Ingeniero agrónomo e Impuestos inmobiliarios. Cargar solo abre el formulario. No se guarda hasta confirmar. Si hay lotes propios y alquilados, impuestos inmobiliarios preselecciona solo los propios.
