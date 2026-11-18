# Etapa 3: cobros y saldo real

Implementación: 22 de octubre de 2026.

## Uso

En **Finanzas → Cobros**, las facturas aceptadas en producción (incluidas aceptadas con observaciones) muestran total, importe aplicado y saldo. Incluye contado y crédito. El filtro inicial muestra cuentas pendientes; se puede consultar también pagadas y cuentas con saldo y cobros registrados.

En **… → Registrar cobro**, indique importe recibido, fecha, banco o medio y referencia de operación. Puede adjuntar un PDF, PNG o JPG de hasta 5 MB y observaciones. Los movimientos, usuario, fecha de registro y sustentos se consultan desde **… → Ver movimientos**.

**Contado y crédito requieren pago completo.** El crédito define el plazo, no habilita abonos libres. El formulario propone el importe pendiente completo y no permite editarlo; el servidor vuelve a comprobar esta regla.

La única excepción es un acuerdo expreso registrado en **Cotizaciones → Datos comerciales → Modalidad de cobro**, con su descripción. Solo puede cambiarse durante la negociación y antes de iniciar la operación. Al generar la factura se conserva una copia del acuerdo, que no puede habilitarse ni alterarse desde Cobros. Las facturas anteriores sin acuerdo registrado exigen completar el pendiente; se conservan los movimientos históricos existentes.

El **Pago del cliente** y el **Depósito de detracción** son componentes separados. Ejemplo: factura S/ 1,180 con detracción prevista de S/ 48 requiere pago completo del cliente de S/ 1,132 y depósito completo de S/ 48. Si solo se registra el primero, quedan S/ 48 de detracción pendientes; esto no autoriza un abono arbitrario del cliente. La detracción calculada no baja el saldo hasta registrar su depósito. Incluso con acuerdo de fraccionamiento del cliente, se registra completo el depósito pendiente de detracción.

Los errores se corrigen desde **… → Anular registro de cobro**. ADMIN selecciona **Registro duplicado**, **Datos registrados incorrectamente** o **El cobro nunca se recibió**, y explica la corrección. La confirmación identifica el registro, su importe, el saldo actual y el resultante. Se conserva el original y su sustento, se crea un movimiento compensatorio con causa y motivo, y se restituye su importe al saldo. Un registro solo se anula una vez; después puede registrarse el cobro correcto si corresponde.

La anulación corrige únicamente el registro. **No devuelve dinero ni anula la factura**. Las devoluciones reales no se representan mediante esta acción. Los registros de reversión anteriores se conservan como correcciones históricas.

Esto registra cobros recibidos: no ejecuta transferencias ni concilia automáticamente el banco. El estado fiscal y el total de la factura permanecen independientes de su estado de cobranza.

## Permisos y controles

- ADMIN tiene `COBROS_VER`, `COBROS_GESTIONAR` y `COBROS_REVERTIR`. Los demás roles conservan sus permisos anteriores. Se mantiene la facultad de ADMIN de aprobar documentos propios.
- Se usa la identidad de la sesión. La fecha de cobro no puede ser futura ni anterior a la emisión, con calendario de Lima.
- Los importes se calculan en céntimos y deben ser positivos, de hasta dos decimales y sin superar el pendiente del componente seleccionado. Sin un acuerdo documentado, se exige el importe completo, tanto en contado como en crédito.
- Una clave de solicitud evita duplicar cobros al reintentar. Otra solicitud con el mismo banco, referencia y clase para la misma factura se rechaza mientras el cobro original esté vigente.
- Cada escritura requiere la revisión actual de cobranza. Dos solicitudes simultáneas con la misma revisión no pueden aplicarse ambas; la segunda debe recargar el saldo. Esto también coordina cobros y reversiones.
- Cobro, revisión y auditoría se confirman en una transacción. Un fallo de auditoría revierte toda la operación.
- Los sustentos se validan por contenido, tamaño y nombre seguro, se descargan con sesión y no se incluyen en el JSON del historial ni en auditoría. La API conserva su hash y metadatos.
- Los movimientos son inmutables por el modelo y las reversiones tienen una referencia única al original.

El reporte de ventas a crédito descuenta los movimientos netos. Las cuentas pagadas permanecen consultables, pero no suman saldo vencido ni cuentas abiertas. Archivar un servicio conserva sus cobros y sus cuentas pendientes. Las facturas anteriores empiezan con saldo total hasta registrar sus cobros; no se inventan pagos históricos ni se migran datos reales automáticamente.

## Verificación

`npm test` comprueba cálculos, calendario, sustentos y reportes. `npm run test:historial` levanta una réplica MongoDB temporal para probar rutas autenticadas, permisos, transacciones, reversión, concurrencia, reintentos y archivo. Nunca usa la base real.

`node scripts/vistaPreviaHistorial.js` abre una demostración aislada en el puerto 3099 con cuentas pendientes y pagadas, incluyendo un pago completo del cliente con detracción aún pendiente. Los registros fiscales son ficticios y no se envían a SUNAT. Al terminar la demostración se elimina su base temporal.

Para usar los cambios en una instancia que ya estaba abierta, reinicie el servidor de Node y recargue el navegador. No requiere cambiar `.env`.
