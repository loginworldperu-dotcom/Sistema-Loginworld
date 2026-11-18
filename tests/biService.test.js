const test = require("node:test");
const assert = require("node:assert/strict");

const { construirReporteBI } = require("../src/services/biService");

function datosBI() {
  const cotizaciones = [
    {
      _id: "cot-1",
      numero_orden_servicio: "LWD0001",
      numero_cotizacion: "COT-001",
      createdAt: "2026-09-01T12:00:00.000Z",
      estado: "ACEPTADA",
      cliente: { razon_social: "CLIENTE UNO" },
      servicio: { tipo_servicio: "TRANSPORTE" },
      ruta: { punto_inicio: "CALLAO", punto_final: "LIMA" },
      valores: {
        cliente: { subtotal: 900 },
        proveedor: { subtotal: 650 },
      },
    },
    {
      _id: "cot-2",
      numero_orden_servicio: "LWD0002",
      numero_cotizacion: "COT-002",
      createdAt: "2026-09-02T12:00:00.000Z",
      estado: "ACEPTADA",
      cliente: { razon_social: "CLIENTE DOS" },
      servicio: { tipo_servicio: "CARGA" },
      ruta: { punto_inicio: "LIMA", punto_final: "ICA" },
      valores: {
        cliente: { subtotal: 500 },
        proveedor: { subtotal: 600 },
      },
    },
    {
      _id: "cot-3",
      numero_orden_servicio: "LWD0003",
      numero_cotizacion: "COT-003",
      createdAt: "2026-09-03T12:00:00.000Z",
      estado: "RECHAZADA",
      cliente: { razon_social: "CLIENTE TRES" },
      valores: { cliente: { subtotal: 200 }, proveedor: { subtotal: 100 } },
    },
  ];

  const operaciones = [
    {
      _id: "op-1",
      cotizacion: "cot-1",
      createdAt: "2026-09-04T12:00:00.000Z",
      estado: "FINALIZADA",
      fechas: {
        inicio: "2026-09-04T08:00:00.000Z",
        fin: "2026-09-06T08:00:00.000Z",
      },
      incidencias: [{ tipo: "DEMORA" }],
      documentos: {
        gr_remitente: "GR-001",
        gr_transportista_logistc_world: "GT-001",
      },
    },
  ];

  const preliquidaciones = [
    {
      _id: "pre-1",
      operacion: "op-1",
      cotizacion: "cot-1",
      createdAt: "2026-09-07T12:00:00.000Z",
      fecha_aprobacion: "2026-09-07T12:00:00.000Z",
      estado: "APROBADA",
      cliente: { razon_social: "CLIENTE UNO" },
      resumen: {
        venta_final: 1000,
        costo_final: 700,
        utilidad_final: 300,
      },
    },
  ];

  const facturas = [
    {
      _id: "fac-1",
      preliquidacion: "pre-1",
      cotizacion: "cot-1",
      numero: "SIM-E001-000001",
      comprobante: { fecha_emision: "2026-09-08T12:00:00.000Z" },
      cliente: { razon_social: "CLIENTE UNO" },
      totales: { subtotal: 1000, total: 1180 },
      detraccion: { monto: 47 },
      estado: "ACEPTADA",
      sunat: { modo: "produccion" },
    },
  ];

  return { cotizaciones, operaciones, preliquidaciones, facturas };
}

test("construye KPIs y embudo enlazando todo el flujo operativo", () => {
  const reporte = construirReporteBI({
    ...datosBI(),
    desde: "2026-09-01",
    hasta: "2026-09-30",
  });

  assert.equal(reporte.kpis.cotizaciones, 3);
  assert.equal(reporte.kpis.cotizaciones_aceptadas, 2);
  assert.equal(reporte.kpis.conversion_porcentaje, 66.7);
  assert.equal(reporte.kpis.operaciones_finalizadas, 1);
  assert.equal(reporte.kpis.tiempo_promedio_dias, 2);
  assert.equal(reporte.kpis.venta_final, 1000);
  assert.equal(reporte.kpis.costo_final, 700);
  assert.equal(reporte.kpis.utilidad_final, 300);
  assert.equal(reporte.kpis.margen_porcentaje, 30);
  assert.equal(reporte.kpis.facturado_subtotal, 1000);
  assert.equal(reporte.kpis.facturado_total, 1180);
  assert.deepEqual(
    reporte.embudo.map((item) => item.valor),
    [3, 2, 1, 1, 1]
  );
});

test("genera alertas, rankings y detalle exportable", () => {
  const reporte = construirReporteBI({
    ...datosBI(),
    desde: "2026-09-01",
    hasta: "2026-09-30",
  });

  const alertas = Object.fromEntries(
    reporte.alertas.map((item) => [item.clave, item.valor])
  );
  assert.equal(alertas.SIN_OPERACION, 1);
  assert.equal(alertas.SIN_PRELIQUIDAR, 0);
  assert.equal(alertas.SIN_FACTURA, 0);
  assert.equal(alertas.DOCUMENTOS, 0);
  assert.equal(alertas.MARGEN_NEGATIVO, 1);
  assert.equal(reporte.top_clientes[0].nombre, "CLIENTE UNO");
  assert.equal(reporte.top_clientes[0].venta, 1000);
  assert.equal(reporte.detalle.length, 3);
  assert.equal(reporte.detalle[0].orden, "LWD0003");
  assert.equal(reporte.detalle[0].venta, 0);
  assert.equal(reporte.serie_mensual.at(-1).facturado, 1000);
  assert.equal(reporte.serie_mensual.at(-1).utilidad, 300);
});

test("devuelve indicadores seguros cuando el período no tiene información", () => {
  const reporte = construirReporteBI({
    desde: "2026-10-01",
    hasta: "2026-10-31",
  });

  assert.equal(reporte.kpis.cotizaciones, 0);
  assert.equal(reporte.kpis.conversion_porcentaje, 0);
  assert.equal(reporte.kpis.margen_porcentaje, 0);
  assert.equal(reporte.kpis.ticket_promedio, 0);
  assert.deepEqual(reporte.embudo.map((item) => item.valor), [0, 0, 0, 0, 0]);
  assert.ok(reporte.alertas.every((item) => item.nivel === "OK"));
  assert.deepEqual(reporte.detalle, []);
});
