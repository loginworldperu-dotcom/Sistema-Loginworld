const test = require("node:test");
const assert = require("node:assert/strict");
const { _internals } = require("../src/controllers/servicioController");
const filtro = (query = {}, rol = "ADMIN") => _internals.filtroServicios({ query, usuario: { _id: "vendedor-1", rol } });

test("las vistas separan activos, archivos y papelera", () => {
  assert.deepEqual(filtro(), { eliminada: { $ne: true }, archivada: { $ne: true } });
  assert.deepEqual(filtro({ vista: "archivados" }), { eliminada: { $ne: true }, archivada: true });
  assert.deepEqual(filtro({ vista: "papelera" }), { eliminada: true });
  assert.throws(() => filtro({ vista: "cancelados" }), { status: 400 });
});

test("el vendedor solo consulta sus servicios y no accede a la papelera", () => {
  assert.equal(filtro({}, "VENDEDOR").vendedor, "vendedor-1");
  assert.throws(() => filtro({ vista: "papelera" }, "VENDEDOR"), { status: 403 });
});

test("la búsqueda trata expresiones regulares como texto y limita su longitud", () => {
  assert.ok(filtro({ q: "(A)+" }).$or[0].numero_orden_servicio.test("servicio (A)+"));
  assert.equal(filtro({ q: "(A)+" }).$or[0].numero_orden_servicio.test("AAAA"), false);
  assert.throws(() => filtro({ q: "A".repeat(101) }), { status: 400 });
  assert.throws(() => filtro({ q: { $gt: "" } }), { status: 400 });
});

test("la búsqueda enlaza los documentos operativos con su servicio", () => {
  const patron = /DOC-123/i;
  const consulta = _internals.filtroDocumentosOperacion(patron);
  const campos = consulta.$or.map(condicion => Object.keys(condicion)[0]);

  assert.deepEqual(campos, [
    "documentos.documento_bl",
    "documentos.documento_bk",
    "documentos.gr_transportista_proveedor",
    "documentos.gr_remitente",
    "documentos.factura_cliente",
    "documentos.gr_transportista_logistc_world",
  ]);
  for (const condicion of consulta.$or) {
    assert.equal(Object.values(condicion)[0], patron);
  }
});

test("el expediente conserva todos los bloques registrados en la operación", () => {
  const operacion = _internals.operacionParaExpediente({
    _id: "operacion-1",
    cotizacion: "cotizacion-1",
    estado: "EN_CURSO",
    proveedor: { _id: "proveedor-1", documento: "20123456789", razon_social: "PROVEEDOR", direccion_fiscal: "CALLAO", tipo: ["PROVEEDOR"] },
    responsable: { _id: "usuario-1", nombre: "RESPONSABLE", email: "ops@example.test", rol: "OPERACIONES" },
    sub_proveedor_ruc_contratado: "20999999991",
    sub_proveedor_nombre_contratado: "SUBPROVEEDOR",
    datos_cotizados: { numero_orden_servicio: "LWD0001", cliente_nombre: "CLIENTE" },
    conductor: { nombre: "CONDUCTOR", documento: "12345678" },
    unidad: { placa: "ABC123", gps_monitoreo: true },
    trayecto: { punto_inicio: "Callao", punto_final: "Lima" },
    fechas: { inicio: new Date("2026-11-01T15:00:00Z"), fin: null },
    trazabilidad: { ruta_tipo: "PUERTO", puerto_recojo_h_cita: "10:00" },
    horas_extra: 2,
    incidencias: [{ tipo: "DEMORA", descripcion: "Espera en puerto" }],
    observaciones: "Seguimiento activo",
    documentos: { documento_bl: "BL-001", contenedor_numero: "CONT-1" },
    facturacion: { nro_factura_proveedor: "F001-1", total_factura_proveedor: 118 },
    fecha_cierre: null,
    createdAt: new Date("2026-11-01T12:00:00Z"),
    updatedAt: new Date("2026-11-01T16:00:00Z"),
  });

  for (const bloque of ["datos_cotizados", "conductor", "unidad", "trayecto", "fechas", "trazabilidad", "incidencias", "documentos", "facturacion"]) {
    assert.ok(Object.hasOwn(operacion, bloque), bloque);
  }
  assert.equal(operacion.documentos.documento_bl, "BL-001");
  assert.equal(operacion.facturacion.total_factura_proveedor, 118);
  assert.equal(operacion.trazabilidad.puerto_recojo_h_cita, "10:00");
  assert.equal(operacion.trayecto.punto_final, "Lima");
});
