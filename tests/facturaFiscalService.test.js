const test = require("node:test");
const assert = require("node:assert/strict");

const {
  canalFiscal,
  esDocumentoFiscalProduccion,
  filtroFacturaFiscalProduccion,
} = require("../src/services/facturaFiscalService");
const { esFacturaCobrable } = require("../src/services/cobroCalculoService");
const { construirReporteCredito } = require("../src/services/reporteCreditoService");

test("reconoce producción tanto por SUNAT directo como por Nubefact", () => {
  const directa = { estado: "ACEPTADA", sunat: { modo: "produccion" } };
  const nubefact = { estado: "OBSERVADA", nubefact: { modo: "produccion" } };
  const demo = { estado: "ACEPTADA", sunat: { modo: "produccion" }, nubefact: { modo: "demo" } };

  assert.equal(esDocumentoFiscalProduccion(directa), true);
  assert.equal(esDocumentoFiscalProduccion(nubefact), true);
  assert.equal(esFacturaCobrable(nubefact), true);
  assert.equal(esDocumentoFiscalProduccion(demo), false);
  assert.deepEqual(canalFiscal(nubefact), { proveedor: "nubefact", modo: "produccion" });
});

test("el filtro fiscal consulta ambos proveedores", () => {
  const filtro = filtroFacturaFiscalProduccion({ "comprobante.forma_pago": "CREDITO" });
  assert.deepEqual(filtro.$or, [
    { "nubefact.modo": "produccion" },
    { "sunat.modo": "produccion", "nubefact.modo": { $in: [null, ""] } },
  ]);
  assert.deepEqual(filtro.estado, { $in: ["ACEPTADA", "OBSERVADA"] });
});

test("una factura Nubefact de producción aparece en cuentas por cobrar", () => {
  const reporte = construirReporteCredito([{
    _id: "factura-nubefact",
    numero: "F001-1",
    estado: "ACEPTADA",
    nubefact: { modo: "produccion" },
    cliente: { razon_social: "CLIENTE" },
    comprobante: {
      forma_pago: "CREDITO",
      moneda: "PEN",
      fecha_emision: "2026-11-01",
      fecha_vencimiento: "2026-11-30",
    },
    totales: { total: 118 },
  }], { ahora: new Date("2026-11-04T12:00:00Z") });

  assert.equal(reporte.cuentas.length, 1);
  assert.equal(reporte.cuentas[0].factura, "F001-1");
});
