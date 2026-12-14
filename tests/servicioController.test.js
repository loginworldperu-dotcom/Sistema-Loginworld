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

test("el expediente separa cotización, guía de transportista y factura respetando permisos", () => {
  const cotizacion = {
    _id: "cot-1", numero_cotizacion: "COT-1", numero_orden_servicio: "LWD0001", estado: "ACEPTADA",
    cliente: { razon_social: "CLIENTE SAC", documento: "20111111111" },
    proveedor_sugerido: { razon_social: "PROVEEDOR SAC" },
    servicio: { tipo_carga: "CONTENEDOR", contenedores: [{ tamano: "40_FT", modelo: "HIGH_CUBE", cantidad: 2 }] },
    ruta: { punto_inicio: "Callao", punto_final: "Lurín" },
    valores: { cliente: { subtotal: 1000, igv: 180, total: 1180 }, proveedor: { total: 800 }, margen_monto: 322, margen_porcentaje: 27.3 },
  };
  const guias = [
    { _id: "g-1", remitente: { numero: "EG01-1" }, transportista: { numero: "V001-15", estado: "ACEPTADA", vehiculo: { placa_principal: "ABC123" }, conductor: { nombres: "JUAN", apellidos: "PÉREZ" }, nubefact: { enviado_en: new Date(), codigo: "0", descripcion: "Aceptada" }, estado: "ACEPTADA" } },
    { _id: "g-2", remitente: { numero: "EG01-2" }, transportista: null },
  ];
  const facturas = [{ _id: "f-1", numero: "F001-20", estado: "ACEPTADA", comprobante: { forma_pago: "CREDITO", dias_credito: 30 }, totales: { subtotal: 1000, igv: 180, total: 1180 }, detraccion: { aplica: true, porcentaje: 4, monto: 47 } }];

  const completo = _internals.seccionesParaExpediente({ cotizacion, guias, facturas }, { verGuias: true, verFacturas: true, verValores: true, verCostos: true });
  assert.equal(completo.cotizacion.numero_cotizacion, "COT-1");
  assert.equal(completo.cotizacion.valores.cliente.total, 1180);
  assert.equal(completo.cotizacion.valores.proveedor.total, 800);
  assert.equal(completo.guias_transportista.total, 1);
  assert.equal(completo.guias_transportista.registros[0].numero, "V001-15");
  assert.equal(completo.guias_transportista.registros[0].guia_remitente, "EG01-1");
  assert.equal(completo.guias_transportista.registros[0].conductor.nombre, "JUAN PÉREZ");
  assert.equal(completo.guias_transportista.registros[0].respuesta.canal, "NUBEFACT");
  assert.equal(completo.facturas.registros[0].totales.total, 1180);
  assert.equal(completo.facturas.registros[0].detraccion.monto, 47);

  const operaciones = _internals.seccionesParaExpediente({ cotizacion, guias, facturas }, { verGuias: true });
  assert.equal(operaciones.cotizacion.valores, null);
  assert.equal(operaciones.cotizacion.proveedor_sugerido, "");
  assert.equal(operaciones.facturas.permitido, false);
  assert.equal(operaciones.facturas.total, 1);
  assert.deepEqual(operaciones.facturas.registros, []);

  facturas[0].referencias = { guia_remision_transportista: "V001-15" };
  const finanzas = _internals.seccionesParaExpediente({ cotizacion, guias, facturas }, { verFacturas: true, verValores: true });
  assert.equal(finanzas.guias_transportista.permitido, false);
  assert.equal(finanzas.guias_transportista.total, 0);
  assert.equal(finanzas.facturas.registros[0].referencias.guia_remision_transportista, "");
  assert.equal(finanzas.cotizacion.valores.cliente.total, 1180);
  assert.equal(finanzas.cotizacion.valores.proveedor, undefined);
  assert.deepEqual(finanzas.guias_transportista.registros, []);
});

test("solo ADMIN, DEVELOPER y JEFE_OPERACIONES visualizan la guía de transportista", () => {
  const puede = rol => _internals.puedeVerGuiaTransportista({ usuario: { rol } });
  for (const rol of ["ADMIN", "DEVELOPER", "JEFE_OPERACIONES"]) assert.equal(puede(rol), true, rol);
  for (const rol of ["OPERACIONES", "VENDEDOR", "FINANZAS", "", undefined]) assert.equal(puede(rol), false, String(rol));
});
