const test = require("node:test");
const assert = require("node:assert/strict");

const {
  construirReporteCredito,
  estadoCuenta,
} = require("../src/services/reporteCreditoService");

const HOY = new Date("2026-09-22T12:00:00.000Z");

function factura({ id, numero, formaPago = "CREDITO", vencimiento, total }) {
  return {
    _id: id,
    numero,
    cliente: { razon_social: `CLIENTE ${id}`, ruc: `20${id.padStart(9, "0")}` },
    comprobante: {
      forma_pago: formaPago,
      fecha_emision: "2026-09-01T12:00:00.000Z",
      fecha_vencimiento: vencimiento,
      dias_credito: 30,
      moneda: "PEN",
    },
    referencias: {
      numero_orden_servicio: `LWD${id.padStart(4, "0")}`,
      numero_cotizacion: `COT-${id}`,
      tipo_servicio: "TRANSPORTE",
    },
    totales: { total },
    estado: "ACEPTADA",
    sunat: { modo: "produccion" },
  };
}

test("clasifica cuentas por cobrar según su vencimiento", () => {
  assert.equal(estadoCuenta("2026-09-20T12:00:00.000Z", HOY).codigo, "VENCIDA");
  assert.equal(estadoCuenta("2026-09-22T12:00:00.000Z", HOY).codigo, "VENCE_HOY");
  assert.equal(estadoCuenta("2026-09-27T12:00:00.000Z", HOY).codigo, "POR_VENCER");
  assert.equal(estadoCuenta("2026-10-10T12:00:00.000Z", HOY).codigo, "VIGENTE");
});

test("incluye solo ventas a crédito y calcula la cartera", () => {
  const reporte = construirReporteCredito([
    factura({ id: "1", numero: "SIM-E001-000001", vencimiento: "2026-09-20T12:00:00.000Z", total: 1180 }),
    factura({ id: "2", numero: "SIM-E001-000002", vencimiento: "2026-09-25T12:00:00.000Z", total: 590 }),
    factura({ id: "3", numero: "SIM-E001-000003", vencimiento: "2026-10-30T12:00:00.000Z", total: 236 }),
    factura({ id: "4", numero: "SIM-E001-000004", formaPago: "CONTADO", vencimiento: null, total: 999 }),
  ], { ahora: HOY });

  assert.equal(reporte.cuentas.length, 3);
  assert.equal(reporte.resumen.saldo_total, 2006);
  assert.equal(reporte.resumen.saldo_vencido, 1180);
  assert.equal(reporte.resumen.saldo_por_vencer, 590);
  assert.equal(reporte.resumen.saldo_vigente, 826);
  assert.equal(reporte.resumen.cuentas_vencidas, 1);
  assert.deepEqual(
    reporte.cuentas.map((cuenta) => cuenta.estado),
    ["VENCIDA", "POR_VENCER", "VIGENTE"]
  );
});

test('descuenta cobros reales y excluye pagadas de cartera vencida sin perder historial', () => {
  const facturas = [
    factura({ id: '1', numero: 'F001-1', vencimiento: '2026-09-20T12:00:00Z', total: 1180 }),
    factura({ id: '2', numero: 'F001-2', vencimiento: '2026-09-20T12:00:00Z', total: 590 }),
    factura({ id: '3', numero: 'F001-3', formaPago: 'CONTADO', vencimiento: null, total: 236 }),
  ];
  const cobrosPorFactura = new Map([
    ['1', { abonos_centimos: 40000, detracciones_centimos: 4800 }],
    ['2', { abonos_centimos: 59000 }],
  ]);
  const reporte = construirReporteCredito(facturas, { ahora: HOY, cobrosPorFactura });
  assert.equal(reporte.resumen.saldo_vencido, 732);
  assert.equal(reporte.resumen.cuentas_vencidas, 1);
  assert.equal(reporte.resumen.cuentas, 1);
  assert.equal(reporte.resumen.cuentas_pagadas, 1);
  assert.equal(reporte.cuentas.find(c => c.id === '2').estado, 'PAGADA');
  const completo = construirReporteCredito(facturas, { ahora: HOY, cobrosPorFactura, incluirContado: true });
  assert.equal(completo.resumen.saldo_total, 968);
  assert.equal(completo.cuentas.find(c => c.id === '3').estado, 'SIN_VENCIMIENTO');
  cobrosPorFactura.set('1', { abonos_centimos: 0, detracciones_centimos: 4800 });
  assert.equal(construirReporteCredito(facturas, { ahora: HOY, cobrosPorFactura }).resumen.saldo_vencido, 1132);
});
