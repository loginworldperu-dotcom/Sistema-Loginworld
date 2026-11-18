const test = require('node:test');
const assert = require('node:assert/strict');
const { aCentimos, hoyLima, validarFecha, validarSustento, saldoFactura, esFacturaCobrable } = require('../src/services/cobroCalculoService');

test('cobros: opera en céntimos y rechaza importes inválidos', () => {
  assert.equal(aCentimos('0.10') + aCentimos('0.20'), 30);
  assert.equal(aCentimos(1180.12), 118012);
  for (const monto of [0, -1, '1.234', NaN, Infinity, {}, null, '', ' 2', '1e3', '01.20']) assert.throws(() => aCentimos(monto), { status: 400 });
});

test('cobros: valida calendario, emisión y futuro con fecha peruana', () => {
  const ahora = new Date('2026-10-22T03:00:00Z');
  assert.equal(hoyLima(ahora), '2026-10-21');
  assert.equal(validarFecha('2026-10-21', '2026-10-21T10:00:00Z', ahora), '2026-10-21');
  for (const fecha of ['2026-10-22', '2026-02-30', '2026-13-01', '22/10/2026', '2026-10-20']) assert.throws(() => validarFecha(fecha, '2026-10-21T10:00:00Z', ahora), { status: 400 });
});

test('cobros: saldo real separa abonos y depósitos, sin descontar detracción prevista', () => {
  const factura = { totales: { total: 1180 }, detraccion: { aplica: true, monto: 48 } };
  assert.equal(saldoFactura(factura).saldo, 1180);
  const parcial = saldoFactura(factura, { abonos_centimos: 40000, detracciones_centimos: 4800 });
  assert.equal(parcial.saldo, 732);
  assert.equal(parcial.estado_cobro, 'PARCIAL');
  assert.equal(parcial.abonado, 400);
  assert.equal(parcial.detraccion_cobrada, 48);
  assert.equal(saldoFactura(factura, { abonos_centimos: 113200, detracciones_centimos: 4800 }).estado_cobro, 'PAGADA');
  assert.equal(esFacturaCobrable({ estado: 'ACEPTADA', sunat: { modo: 'beta' } }), false);
  assert.equal(esFacturaCobrable({ estado: 'OBSERVADA', sunat: { modo: 'produccion' } }), true);
});

test('cobros: valida bytes del sustento, tamaño y nombre seguro', () => {
  const pdf = Buffer.from('%PDF-1.4\nSustento ficticio de prueba');
  const sustento = validarSustento({ nombre: '../../recibo.html', base64: pdf.toString('base64') });
  assert.equal(sustento.sustento_nombre, 'recibo.pdf');
  assert.equal(sustento.sustento_mime, 'application/pdf');
  assert.equal(sustento.sustento_tamano, pdf.length);
  assert.deepEqual(sustento.archivo_sustento, pdf);
  assert.match(sustento.sustento_sha256, /^[a-f0-9]{64}$/);
  assert.deepEqual(validarSustento(), {});
  for (const base64 of ['', 'AB==', '%%%=', Buffer.from('<script>alert(1)</script>').toString('base64'), Buffer.concat([pdf, Buffer.alloc(5 * 1024 * 1024)]).toString('base64')]) assert.throws(() => validarSustento({ base64 }), { status: 400 });
});
