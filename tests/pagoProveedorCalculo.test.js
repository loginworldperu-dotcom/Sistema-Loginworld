const test = require('node:test');
const assert = require('node:assert/strict');
const { documentoCuenta, saldoCuenta, validarPago } = require('../src/services/pagoProveedorCalculoService');
const datos = { numero:'F001-123', fecha_emision:'2026-01-01', fecha_vencimiento:'2026-01-31', impuesto:'180', detraccion:'48' };

test('la cuenta usa el costo aprobado y los importes expresos del comprobante', () => {
  const cuenta = documentoCuenta({ ...datos, subtotal:99999, total:1 },1000);
  assert.equal(cuenta.subtotal_centimos,100000);
  assert.equal(cuenta.total_centimos,118000);
  assert.equal(cuenta.detraccion_centimos,4800);
  assert.equal(documentoCuenta({ ...datos, impuesto:'0', detraccion:'0' },1000).total_centimos,100000);
  for (const extra of [{ impuesto:'-1' },{ impuesto:'1.001' },{ detraccion:'1180.01' },{ fecha_emision:'2099-01-01' },{ fecha_vencimiento:'2025-12-31' },{ fecha_vencimiento:'2026-02-30' },{ numero:'<script>' }]) assert.throws(()=>documentoCuenta({...datos,...extra},1000),{status:400});
});
test('el proveedor y la detracción requieren cada uno su importe completo', () => {
  const cuenta = documentoCuenta(datos,1000);
  const pago = { clase:'PROVEEDOR', monto:'1132', fecha:'2026-01-10' };
  assert.equal(validarPago(cuenta,{},pago),113200);
  assert.throws(()=>validarPago(cuenta,{}, {...pago,monto:'400'}),{status:409});
  assert.throws(()=>validarPago(cuenta,{}, {...pago,monto:'1180'}),{status:409});
  assert.throws(()=>validarPago(cuenta,{}, {...pago,clase:'DETRACCION',monto:'24'}),{status:409});
  const parcial = saldoCuenta(cuenta,{proveedor_centimos:113200});
  assert.equal(parcial.estado,'DETRACCION_PENDIENTE'); assert.equal(parcial.saldo,48);
  assert.equal(validarPago(cuenta,{proveedor_centimos:113200},{...pago,clase:'DETRACCION',monto:'48'}),4800);
  assert.equal(saldoCuenta(cuenta,{proveedor_centimos:113200,detraccion_centimos:4800}).estado,'PAGADA');
  assert.equal(saldoCuenta(cuenta,{proveedor_centimos:0,detraccion_centimos:4800}).saldo,1132);
  for (const fecha of ['2099-01-01','2025-12-31']) assert.throws(()=>validarPago(cuenta,{}, {...pago,fecha}),{status:400});
});
