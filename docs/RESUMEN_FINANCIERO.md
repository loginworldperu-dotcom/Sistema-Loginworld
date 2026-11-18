# Etapa 5: resumen financiero por servicio

Implementación: 28 de octubre de 2026.

## Uso

En **BI / Reportes → Resumen financiero**, ADMIN puede consultar los servicios con sus facturas, cuentas del proveedor, cobros, pagos y saldos. También hay un acceso desde la cabecera de BI. Es una consulta: no registra movimientos ni modifica documentos.

La búsqueda por orden, cliente, proveedor o comprobante y los filtros se aplican a los indicadores, la tabla y los vencimientos. La tabla se pagina en grupos de 20 servicios y permite exportar a CSV los resultados filtrados. Desde **… → Ver resumen del servicio** se abre el detalle y se puede ir a los movimientos de cobros o pagos.

## Interpretación de los importes

- **Resultado aprobado:** venta menos costo sin impuestos de la preliquidación con aprobación vigente. Si no existe aprobación, se indica que falta; no se presenta una utilidad calculada con datos sin aprobar.
- **Saldo por cobrar / pagar:** saldo real de los comprobantes registrados, considerando sus cobros, pagos, detracciones y anulaciones. Un costo aprobado sin cuenta del proveedor genera una alerta de comprobante pendiente, no una deuda documentada ficticia.
- **Neto directo registrado:** cobros directos menos pagos directos al proveedor. Las detracciones de cliente y proveedor se muestran aparte. Este neto no equivale al resultado económico ni al saldo disponible de una cuenta bancaria.

Por ejemplo: una venta aprobada de S/ 1,100 y un costo de S/ 600 dejan un resultado de S/ 500. Si se registraron S/ 1,298 de cobro directo y S/ 680 de pago directo, el neto directo es S/ 618. Una detracción pendiente del proveedor de S/ 28 sigue siendo saldo por pagar.

## Alertas y vencimientos

Se advierten resultados negativos, falta de aprobación, comprobantes pendientes y saldos vencidos. Los vencimientos de cuentas abiertas se pueden consultar como vencidos, hoy y próximos siete días, o todos. Se usa el día calendario de Lima. Las cuentas pagadas se excluyen; las que no tienen fecha se mantienen en el detalle del servicio.

Los importes son acumulados a la fecha de consulta, en soles. Los servicios archivados conservan sus obligaciones y aparecen identificados; la papelera se excluye. Se acumulan todos los comprobantes válidos de cada servicio. Para clientes solo se consideran facturas de producción aceptadas u observadas, en PEN.

## Controles y verificación

La API `GET /api/bi/finanzas-por-servicio` exige autenticación y el permiso `RESUMEN_FINANCIERO_VER`, asignado a ADMIN. Todas las lecturas y agregaciones se ejecutan en una transacción con instantánea coherente; la respuesta usa `Cache-Control: private, no-store`. La consulta no crea eventos de auditoría ni modifica las versiones de las cuentas.

`npm test` valida cálculos, múltiples documentos, anulaciones, archivos, aprobación y fechas de Lima. `npm run test:historial` verifica permisos, coherencia con los movimientos reales de los módulos y ausencia de escrituras, usando MongoDB temporal. La vista previa `node scripts/vistaPreviaHistorial.js` incluye ejemplos ficticios para comparar resultado, neto directo y saldos.

Reinicie Node y recargue el navegador para usar los cambios en una instancia que ya estaba abierta.
