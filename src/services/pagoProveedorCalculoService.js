const { aCentimos, validarFecha, hoyLima, fallo } = require('./cobroCalculoService');
function texto(valor, nombre, max = 500, requerido = false) {
  const cadena = typeof valor === 'string' ? valor.trim() : '';
  if ((requerido && !cadena) || cadena.length > max) throw fallo(400, `${nombre}: complete un valor de hasta ${max} caracteres.`);
  return cadena;
}
function clave(datos) {
  if (typeof datos.clave_idempotencia !== 'string' || !/^[A-Za-z0-9_-]{16,80}$/.test(datos.clave_idempotencia)) throw fallo(400, 'La solicitud requiere una clave válida para evitar duplicados.');
  return datos.clave_idempotencia;
}
function version(actual, esperada) {
  if (!Number.isInteger(esperada) || esperada < 0) throw fallo(400, 'Debe indicar la versión de la cuenta.');
  if (actual !== esperada) throw fallo(409, 'La cuenta cambió. Actualice y vuelva a revisar los importes.');
}
function importeCero(valor) {
  if (/^0(?:\.0{1,2})?$/.test(String(valor)) && ['string', 'number'].includes(typeof valor)) return 0;
  return aCentimos(valor);
}
function fechaCalendario(valor) {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) throw fallo(400, 'Indique una fecha válida (AAAA-MM-DD).');
  const fecha = new Date(`${valor}T12:00:00Z`);
  if (Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== valor) throw fallo(400, 'La fecha no existe en el calendario.');
  return valor;
}
function documentoCuenta(datos, costo) {
  const numero = texto(datos.numero, 'Comprobante del proveedor', 40, true).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9/-]{2,39}$/.test(numero)) throw fallo(400, 'El comprobante debe incluir una serie y un número, sin espacios.');
  const emision = fechaCalendario(datos.fecha_emision);
  if (emision > hoyLima()) throw fallo(400, 'La emisión del comprobante no puede ser futura.');
  const vencimiento = fechaCalendario(datos.fecha_vencimiento);
  if (vencimiento < emision) throw fallo(400, 'El vencimiento no puede ser anterior a la emisión.');
  const subtotal = aCentimos(costo);
  const impuesto = importeCero(datos.impuesto);
  const detraccion = importeCero(datos.detraccion ?? 0);
  const total = subtotal + impuesto;
  if (!Number.isSafeInteger(total) || detraccion > total) throw fallo(400, 'La detracción no puede superar el total del comprobante.');
  return { numero, fecha_emision: emision, fecha_vencimiento: vencimiento, subtotal_centimos: subtotal, impuesto_centimos: impuesto, total_centimos: total,
    detraccion_centimos: detraccion, observaciones: texto(datos.observaciones, 'Observaciones') };
}
function saldoCuenta(cuenta, resumen = {}) {
  const pagado = Number(resumen.proveedor_centimos || 0);
  const depositado = Number(resumen.detraccion_centimos || 0);
  const neto = cuenta.total_centimos - cuenta.detraccion_centimos;
  const proveedor = Math.max(0, neto - pagado);
  const detraccion = Math.max(0, cuenta.detraccion_centimos - depositado);
  const saldo = proveedor + detraccion;
  return { total: cuenta.total_centimos / 100, subtotal: cuenta.subtotal_centimos / 100, impuesto: cuenta.impuesto_centimos / 100, detraccion_prevista: cuenta.detraccion_centimos / 100,
    pagado_proveedor: pagado / 100, detraccion_depositada: depositado / 100, aplicado: (pagado + depositado) / 100,
    proveedor_pendiente: proveedor / 100, detraccion_pendiente: detraccion / 100, saldo: saldo / 100,
    estado: saldo === 0 ? 'PAGADA' : proveedor === 0 ? 'DETRACCION_PENDIENTE' : 'PENDIENTE', vencida: saldo > 0 && cuenta.fecha_vencimiento < hoyLima() };
}
function validarPago(cuenta, resumen, datos) {
  if (!['PROVEEDOR', 'DETRACCION'].includes(datos.clase)) throw fallo(400, 'Seleccione pago al proveedor o depósito de detracción.');
  const monto = aCentimos(datos.monto);
  const saldo = saldoCuenta(cuenta, resumen);
  const completo = Math.round((datos.clase === 'PROVEEDOR' ? saldo.proveedor_pendiente : saldo.detraccion_pendiente) * 100);
  if (completo <= 0 || monto !== completo) throw fallo(409, 'Registre el importe completo pendiente del componente seleccionado. No se permiten pagos parciales.');
  validarFecha(datos.fecha, `${cuenta.fecha_emision}T12:00:00Z`, new Date(), 'pago');
  return monto;
}
module.exports = { texto, clave, version, documentoCuenta, saldoCuenta, validarPago };
