const test = require('node:test');
const assert = require('node:assert/strict');
const { construirResumenFinanciero } = require('../src/services/resumenFinancieroService');
const ahora = new Date('2026-10-28T12:00:00Z');
const cot = { _id:'c1',numero_orden_servicio:'LWD0001',cliente:{razon_social:'Cliente de prueba'} };
const pre = { _id:'p1',cotizacion:'c1',estado:'APROBADA',resumen:{venta_final:1000,costo_final:600},revision:1 };
const factura = { _id:'f1',cotizacion:'c1',numero:'F001-1',estado:'ACEPTADA',sunat:{modo:'produccion'},comprobante:{moneda:'PEN',fecha_vencimiento:'2026-10-27T12:00:00Z'},totales:{total:1180} };
const cuenta = { _id:'q1',cotizacion:'c1',numero:'FP01-1',proveedor:{razon_social:'Proveedor'},moneda:'PEN',total_centimos:70800,fecha_vencimiento:'2026-10-29' };
const construir = extra=>construirResumenFinanciero({cotizaciones:[cot],preliquidaciones:[pre],facturas:[factura],cuentas:[cuenta],ahora,...extra});

test('separa resultado sin impuestos, saldos de documentos y movimientos directos',()=>{
  const r=construir({cobrosPorFactura:new Map([['f1',{abonos_centimos:113200,detracciones_centimos:4800}]]),pagosPorCuenta:new Map([['q1',{proveedor_centimos:68000,detraccion_centimos:0}]])});
  assert.equal(r.resumen.resultado_aprobado,400);assert.equal(r.resumen.neto_directo,452);assert.equal(r.resumen.por_cobrar,0);assert.equal(r.resumen.por_pagar,28);
  assert.equal(r.resumen.detraccion_cliente,48);assert.equal(r.resumen.detraccion_proveedor,0);
  assert.equal(r.vencimientos.length,1);assert.equal(r.vencimientos[0].tipo,'PAGAR');assert.equal(r.vencimientos[0].dias,1);
});
test('las anulaciones neteadas restituyen los saldos y conservan el resultado aprobado',()=>{
  const r=construir({cobrosPorFactura:new Map([['f1',{abonos_centimos:0,detracciones_centimos:4800}]]),pagosPorCuenta:new Map([['q1',{proveedor_centimos:0,detraccion_centimos:2800}]])});
  assert.equal(r.resumen.por_cobrar,1132);assert.equal(r.resumen.por_pagar,680);assert.equal(r.resumen.neto_directo,0);assert.equal(r.resumen.resultado_aprobado,400);assert.equal(r.resumen.cobros_vencidos,1132);
});
test('suma varios comprobantes por servicio y excluye beta, rechazados y otras monedas',()=>{
  const r=construir({facturas:[factura,{...factura,_id:'f2',numero:'F001-2',estado:'OBSERVADA',totales:{total:100}},{...factura,_id:'beta',sunat:{modo:'beta'}},{...factura,_id:'no',estado:'RECHAZADA'},{...factura,_id:'usd',comprobante:{moneda:'USD'}}]});
  assert.equal(r.resumen.por_cobrar,1280);assert.equal(r.servicios[0].facturas.length,2);
});
test('incluye archivo, excluye papelera y no confunde falta de comprobante con obligación registrada',()=>{
  const r=construir({cotizaciones:[{...cot,archivada:true},{...cot,_id:'borrada',eliminada:true}],facturas:[],cuentas:[]});
  assert.equal(r.servicios.length,1);assert.equal(r.servicios[0].archivado,true);assert.equal(r.resumen.por_cobrar,0);assert.equal(r.resumen.por_pagar,0);assert.equal(r.resumen.sin_factura,1);assert.equal(r.resumen.sin_comprobante_proveedor,1);assert.equal(r.resumen.servicios_documentacion_pendiente,1);
});
test('no usa estimaciones ni revisiones sin aprobación vigente como resultado aprobado',()=>{
  for (const p of [{...pre,estado:'BORRADOR'},{...pre,flujo_aprobacion:1,aprobado_por:'u',fecha_aprobacion:ahora,revision_aprobada:2}]) {
    const r=construir({preliquidaciones:[p]});assert.equal(r.resumen.resultado_aprobado,0);assert.equal(r.servicios[0].resultado,null);assert.equal(r.resumen.por_cobrar,1180);
  }
});
test('vencimientos usan calendario de Lima y respetan hoy, siete días y cuentas sin fecha',()=>{
  const r=construir({ahora:new Date('2026-10-28T03:00:00Z'),cuentas:[{...cuenta,fecha_vencimiento:'2026-11-03'}]});
  assert.equal(r.fecha_lima,'2026-10-27');assert.equal(r.vencimientos.find(v=>v.tipo==='COBRAR').dias,0);assert.equal(r.vencimientos.find(v=>v.tipo==='PAGAR').dias,7);assert.equal(r.resumen.cobros_vencidos,0);
  assert.equal(construir({facturas:[{...factura,comprobante:{moneda:'PEN'}}],cuentas:[]}).vencimientos.length,0);
});
test('un resultado negativo y un reporte vacío se representan sin importes indefinidos',()=>{
  assert.ok(construir({preliquidaciones:[{...pre,resumen:{venta_final:100,costo_final:600}}]}).servicios[0].alertas.includes('RESULTADO_NEGATIVO'));
  const r=construirResumenFinanciero({ahora});assert.equal(r.resumen.servicios,0);assert.equal(r.resumen.por_cobrar,0);assert.deepEqual(r.vencimientos,[]);
});
