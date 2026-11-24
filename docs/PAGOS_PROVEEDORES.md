# Etapa 4: cuentas por pagar y pagos a proveedores

Implementación: 22 de octubre de 2026.

## Uso

En **Finanzas → Pagos a proveedores** se muestran los comprobantes, proveedor, servicio, vencimiento, total, importe registrado y saldo. Incluye búsqueda, filtros de pendientes/pagadas/vencidas/detracción pendiente y exportación CSV. Archivar el servicio conserva sus obligaciones y su historial de pagos.

1. Abra **Preliquidaciones aprobadas sin cuenta**. Desde **… → Registrar cuenta**, ingrese el número del comprobante, emisión, vencimiento e importes documentados de impuestos y detracción (0 cuando corresponda).
2. La cuenta toma el proveedor y el costo sin impuestos de la preliquidación aprobada. El total es ese costo más los impuestos ingresados. La aplicación no presume una tasa de impuesto ni de detracción: se registran los importes del documento recibido. Una diferencia en el costo debe revisarse antes de registrar la cuenta.
3. Desde **… → Registrar pago realizado**, indique fecha, banco/medio y referencia. El importe completo del componente se propone en modo de solo lectura y se valida nuevamente en el servidor. Puede adjuntar un PDF, PNG o JPG de hasta 5 MB.
4. **… → Ver cuenta y movimientos** permite consultar quién registró cada pago, su fecha, importe, referencia, observaciones y sustento.

El pago al proveedor y la detracción son componentes separados. Por ejemplo: costo aprobado S/ 1,000 + impuestos documentados S/ 180 = total S/ 1,180. Si la detracción documentada es S/ 48, se registra el pago completo al proveedor de S/ 1,132 y el depósito completo de S/ 48. La cuenta solo queda pagada cuando ambos pendientes llegan a cero. No se habilitan pagos fraccionados mediante el acuerdo de cobro del cliente: ese acuerdo pertenece a ventas.

Esto registra pagos ya realizados. No conecta con bancos, no ejecuta transferencias, no valida comprobantes con SUNAT y no confirma automáticamente que el dinero haya salido de una cuenta.

## Correcciones

**Anular registro de pago** se encuentra en el menú **…** de cada pago vigente. Requiere una causa (duplicado, datos incorrectos o pago nunca realizado) y una explicación de 5 a 500 caracteres. La confirmación identifica el movimiento y muestra el saldo anterior y resultante. Se crea un movimiento compensatorio; se conservan el original, su usuario y su archivo. Cada pago se anula una sola vez. No representa devolución de dinero ni anulación del comprobante.

**Corregir comprobante** permite ajustar número, fechas, impuestos, detracción y observaciones con motivo, siempre que no existan pagos vigentes. El costo aprobado y el proveedor se conservan. Si se anularon todos los registros de pago por errores de registro, se puede corregir el documento y registrar después los pagos correctos; las referencias históricas permanecen intactas.

## Controles

- ADMIN tiene los permisos `PAGOS_PROVEEDORES_VER`, `PAGOS_PROVEEDORES_GESTIONAR` y `PAGOS_PROVEEDORES_ANULAR`. Los demás roles conservan sus permisos previos.
- Una cuenta por proveedor en cada preliquidación, y un mismo comprobante por proveedor, no pueden duplicarse. Cuando Operaciones registra costos por contenedor/vehículo con varios proveedores, la preliquidación reparte el costo y cada proveedor aparece en **Preliquidaciones aprobadas sin cuenta** con su propio costo; el servidor exige indicar el proveedor y toma su costo de la preliquidación aprobada (nunca del formulario). Esta etapa trabaja con un comprobante por servicio y moneda PEN; no reparte una factura consolidada entre varios servicios.
- Solo se admiten operaciones finalizadas y preliquidaciones aprobadas con costo positivo y aprobación vigente. El proveedor debe existir en el maestro. Los datos aprobados se conservan en la cuenta.
- Crear la cuenta y reabrir la preliquidación compiten dentro de transacciones; no puede quedar una cuenta ligada a un borrador. Una preliquidación con cuenta vinculada conserva su aprobación y costo y no se reabre ni se edita.
- Los importes se calculan en céntimos. Cada componente debe registrarse completo; la fecha del pago no puede ser futura ni anterior al comprobante.
- Las claves de solicitud, índices únicos y versiones evitan duplicados por reintentos o acciones simultáneas. Las correcciones del comprobante también requieren su versión actual.
- Cuenta, pago, anulación o corrección y su auditoría se confirman juntos. Si falla la auditoría se revierte la operación.
- Los movimientos de pago son inmutables; los archivos se descargan con sesión y no se exponen en listados JSON ni en auditoría.
- Los campos financieros históricos reservados en Operaciones no generan cuentas o pagos automáticamente. Se requiere registrar y revisar el comprobante en este módulo.

## Verificación y vista previa

`npm test` comprueba cálculos y reglas puras. `npm run test:historial` usa una réplica MongoDB temporal para verificar permisos, alta idempotente, pagos completos, concurrencia, correcciones, archivo y rollback. No conecta a la base real.

`node scripts/vistaPreviaHistorial.js` incluye cuentas ficticias pendientes, pagadas y con detracción pendiente, además de una preliquidación aprobada disponible para registrar. No realiza operaciones bancarias ni envíos a SUNAT.

Reinicie Node y recargue el navegador para usar los cambios en una instancia que ya estaba abierta.
