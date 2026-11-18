const fallo = (status, mensaje) => Object.assign(new Error(mensaje), { status });

function normalizarAcuerdoCobro(valor) {
  if (valor == null) return { permite_parciales: false, detalle: '' };
  if (typeof valor !== 'object' || Array.isArray(valor) || (valor.permite_parciales !== undefined && typeof valor.permite_parciales !== 'boolean')) throw fallo(400, 'El acuerdo de cobro no es válido.');
  const permite = valor.permite_parciales === true;
  const detalle = typeof valor.detalle === 'string' ? valor.detalle.trim() : '';
  if (permite && (detalle.length < 10 || detalle.length > 500)) throw fallo(400, 'Describa el acuerdo de pagos fraccionados de la negociación (10 a 500 caracteres).');
  return { permite_parciales: permite, detalle: permite ? detalle : '' };
}

function condicionesCuenta(factura, cobros = {}) {
  const total = Math.round(Number(factura.totales?.total || 0) * 100);
  const abonos = Number(cobros.abonos_centimos || 0);
  const depositos = Number(cobros.detracciones_centimos || 0);
  const saldo = Math.max(0, total - abonos - depositos);
  const prevista = factura.detraccion?.aplica ? Math.min(total, Math.round(Number(factura.detraccion.monto || 0) * 100)) : 0;
  const acuerdo = normalizarAcuerdoCobro(factura.acuerdo_cobro);
  return { permite_parciales: acuerdo.permite_parciales, acuerdo: acuerdo.detalle,
    cliente_pendiente: Math.min(saldo, Math.max(0, total - prevista - abonos)) / 100,
    detraccion_pendiente: Math.min(saldo, Math.max(0, prevista - depositos)) / 100 };
}

function validarImportePactado(factura, cobros, clase, centimos) {
  const condiciones = condicionesCuenta(factura, cobros);
  const pendiente = Math.round((clase === 'DETRACCION' ? condiciones.detraccion_pendiente : condiciones.cliente_pendiente) * 100);
  if (pendiente <= 0) throw fallo(409, clase === 'DETRACCION' ? 'No hay detracción pendiente para registrar.' : 'El importe del cliente ya está completo. Revise el depósito de detracción pendiente.');
  if (centimos > pendiente) throw fallo(409, 'El importe supera el pendiente del tipo de cobro seleccionado.');
  if ((clase === 'DETRACCION' || !condiciones.permite_parciales) && centimos !== pendiente) throw fallo(409, clase === 'DETRACCION'
    ? 'Registre el importe completo de la detracción pendiente.'
    : 'Debe registrar el pago completo pendiente del cliente. El crédito define el plazo; solo un acuerdo expreso en la cotización permite pagos fraccionados.');
}

const CAUSAS_ANULACION = Object.freeze({ DUPLICADO: 'Registro duplicado', DATOS_INCORRECTOS: 'Datos registrados incorrectamente', NO_RECIBIDO: 'El cobro nunca se recibió' });
function validarCausaAnulacion(causa) {
  if (typeof causa !== 'string' || !Object.hasOwn(CAUSAS_ANULACION, causa)) throw fallo(400, 'Seleccione la causa de anulación del registro: duplicado, datos incorrectos o cobro nunca recibido.');
  return causa;
}
module.exports = { normalizarAcuerdoCobro, condicionesCuenta, validarImportePactado, validarCausaAnulacion, CAUSAS_ANULACION };
