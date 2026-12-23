# Reglas económicas

El estado de resultados de Mi Campaña sigue RT 54 (t.o.) — NUA FACPCE, párr. 629 y párrs. 1030, 1034, 1035 y 1040. El detalle de fórmulas del motor base sigue en `docs/MOTOR_CALCULOS.md`.

## Estado de resultados

Cuando el ingreso se carga bruto:

1. Ingresos por ventas / producción (brutos): rinde × precio. 10 qq = 1 t. Si el cultivo tiene ventas cargadas, el precio es el promedio ponderado entre las toneladas con precio cerrado y el remanente más lo que está a fijar, valuado a mercado. Sin ventas, el precio sigue siendo el de mercado de la campaña.
2. Menos costos de producción:
   - Costos directos de producción (semilla, fertilizantes, agroquímicos, labores, cosecha, seguro).
   - Alquileres / arrendamientos rurales.
3. Resultado bruto = ingresos − costos de producción.
4. Menos gastos de comercialización: flete corto y largo, comisiones, acopio y entrega.
5. Menos gastos de administración / estructura: indirectos.
6. Resultado operativo = resultado bruto − comercialización − administración.

El resultado operativo es el mismo total que ingresos − comercialización − directos − alquiler − indirectos. Es EBITDA económico: antes de amortizaciones, resultados financieros y por tenencia e Impuesto a las Ganancias; no es caja.

Los costos y el flete se cargan por lote. Si un lote todavía no tiene filas propias, se usa la estructura vieja del cultivo como respaldo. Si la campaña tiene líneas en `campaign_cost_lines`, los costos directos salen de esa estructura. Las filas viejas de `costs` con `cost_class = direct` no se suman en ese caso.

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
