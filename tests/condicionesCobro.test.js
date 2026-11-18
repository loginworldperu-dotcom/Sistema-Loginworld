const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizarAcuerdoCobro, condicionesCuenta, validarImportePactado, validarCausaAnulacion } = require('../src/services/condicionesCobroService');

test('contado y crédito exigen pago completo sin excepción expresa', () => {
  for (const forma_pago of ['CONTADO', 'CREDITO']) {
    const factura = { comprobante: { forma_pago }, totales: { total: 1180 } };
    assert.equal(condicionesCuenta(factura).permite_parciales, false);
    assert.throws(() => validarImportePactado(factura, {}, 'ABONO', 40000), { status: 409 });
    assert.doesNotThrow(() => validarImportePactado(factura, {}, 'ABONO', 118000));
  }
});

test('la excepción requiere un acuerdo documentado y conserva sus términos', () => {
  for (const valor of [{ permite_parciales: true }, { permite_parciales: 'true' }, [], 'sí']) assert.throws(() => normalizarAcuerdoCobro(valor), { status: 400 });
  const acuerdo_cobro = normalizarAcuerdoCobro({ permite_parciales: true, detalle: '  Se acuerdan dos pagos, a la carga y a la entrega.  ' });
  const factura = { totales: { total: 1180 }, acuerdo_cobro };
  assert.equal(condicionesCuenta(factura).acuerdo, 'Se acuerdan dos pagos, a la carga y a la entrega.');
  assert.doesNotThrow(() => validarImportePactado(factura, {}, 'ABONO', 40000));
  assert.throws(() => validarImportePactado(factura, {}, 'ABONO', 118001), { status: 409 });
});

test('pago completo del cliente y depósito de detracción son componentes separados', () => {
  const factura = { totales: { total: 1180 }, detraccion: { aplica: true, monto: 48 } };
  assert.equal(condicionesCuenta(factura).cliente_pendiente, 1132);
  assert.equal(condicionesCuenta(factura).detraccion_pendiente, 48);
  assert.doesNotThrow(() => validarImportePactado(factura, {}, 'ABONO', 113200));
  assert.throws(() => validarImportePactado(factura, {}, 'ABONO', 118000), { status: 409 });
  assert.throws(() => validarImportePactado(factura, {}, 'DETRACCION', 2400), { status: 409 });
  assert.doesNotThrow(() => validarImportePactado(factura, { abonos_centimos: 113200 }, 'DETRACCION', 4800));
  assert.equal(condicionesCuenta(factura, { abonos_centimos: 113200 }).cliente_pendiente, 0);
  // Los cobros históricos conservan su importe y permiten completar lo pendiente.
  assert.doesNotThrow(() => validarImportePactado(factura, { abonos_centimos: 40000 }, 'ABONO', 73200));
});

test('anular un registro requiere una causa de corrección y excluye devolución de dinero', () => {
  for (const causa of ['DUPLICADO', 'DATOS_INCORRECTOS', 'NO_RECIBIDO']) assert.equal(validarCausaAnulacion(causa), causa);
  for (const causa of ['', undefined, 'DEVOLUCION', 'ANULAR_FACTURA', {}]) assert.throws(() => validarCausaAnulacion(causa), { status: 400 });
});
