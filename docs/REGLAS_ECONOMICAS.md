# Reglas económicas

El estado de resultados de Mi Campaña sigue RT 54 (t.o.) — NUA FACPCE, párr. 629 y párrs. 1030, 1034, 1035 y 1040. El detalle de fórmulas del motor base sigue en `docs/MOTOR_CALCULOS.md`.

## Estado de resultados

Cuando el ingreso se carga bruto:

1. Ingresos por ventas / producción (brutos): rinde × precio presupuestado. 10 qq = 1 t. Las ventas no reemplazan ese Estimado. Si hay ventas, el Proyectado suma lo realizado a precio cerrado y el saldo abierto valuado a mercado, y el desvío es Proyectado − Estimado.
2. Menos costos de producción:
   - Costos directos de producción (semilla, fertilizantes, agroquímicos, labores, cosecha, seguro).
   - Alquileres / arrendamientos rurales.
3. Resultado bruto = ingresos − costos de producción.
4. Menos gastos de comercialización: flete corto y largo, comisiones, acopio y entrega.
5. Menos gastos de administración / estructura: indirectos.
6. Resultado operativo = resultado bruto − comercialización − administración.
7. Menos resultados financieros: intereses de créditos y canjes de la campaña. Si no hay créditos, es 0.
8. Resultado antes de impuestos = resultado operativo − resultados financieros.

El resultado operativo es el mismo total que ingresos − comercialización − directos − alquiler − indirectos. Es EBITDA económico: antes de amortizaciones, resultados financieros y por tenencia e Impuesto a las Ganancias; no es caja. El hero de Resultados sigue mostrando ese EBITDA.

Los costos y el flete se cargan por lote. Si un lote todavía no tiene filas propias, se usa la estructura vieja del cultivo como respaldo. Si la campaña tiene líneas en `campaign_cost_lines`, los costos directos salen de esa estructura. Las filas viejas de `costs` con `cost_class = direct` no se suman en ese caso.

## Alquiler en qq/ha

No se convierte con una cotización genérica. Hacen falta grano, cantidad, referencia, fecha, moneda y precio usado. El valor en USD/ha es (qq/ha / 10) × USD/t. Si el precio está en pesos, hace falta la tasa A3500 de esa fecha.

## Flujo de caja

Finanzas arma la caja mensual con el Estimado de costos. Cada cultivo de la campaña tiene mes de siembra y mes de cosecha editables; el lote hereda la ventana de su cultivo. Soja y maíz eligen tipo (1ª o 2ª; temprano o tardío) con default 1ª y temprano. Cada rubro tiene un calendario de % que suma 100, anclado a esos hitos: directos desde el mes anterior a la siembra hasta el mes posterior a la cosecha, comercialización y flete en cosecha, +1 y +2, alquiler 50 % siembra y 50 % cosecha, indirectos parejos en el horizonte. El horizonte va del primer pago o desembolso al último cobro o vencimiento. Las ventas entran en la fecha de cobro, o en la fecha de la venta si no hay cobro. El stock no vendido entra al precio de proyección en cosecha +1, editable. Las ventas no modifican el Estimado. El desembolso de un crédito entra a caja y las cuotas salen en sus meses. Pesos se pasan a USD con el A3500 guardado en la campaña.

## Tipo de cambio

La fuente es `BCRA A3500 · tipo de cambio de referencia`. La tasa es pesos por dólar, con fecha. Sin tasa, un importe en pesos no se convierte.

## Seguro

La plantilla carga el seguro como porcentaje editable del valor asegurado: trigo 3,4 %, maíz 2,8 %, soja 3,9 %.

## Flete corto

Se cargan los kilómetros. El costo en ARS/tn sale del tramo y se puede editar. El flete largo también es editable. No se listan todos los tramos en la pantalla. El ítem de flete se edita dentro del rubro Flete.

## Indirectos modelo

En Costos > Indirectos hay tres modelos sin importe: Honorarios a contadores, Ingeniero agrónomo e Impuestos inmobiliarios. Cargar solo abre el formulario. No se guarda hasta confirmar. Si hay lotes propios y alquilados, impuestos inmobiliarios preselecciona solo los propios.
