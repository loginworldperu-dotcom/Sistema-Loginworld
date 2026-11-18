const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const mongoose = require("mongoose");

test("aprobación independiente y facturación transaccional", { skip: !process.env.LOGINWORLD_TEST_MONGO_URI }, async t => {
  assert.match(process.env.LOGINWORLD_TEST_MONGO_URI, /^mongodb:\/\/127\.0\.0\.1:\d+\/loginworld_test_historial(?:\?|$)/);
  const Cotizacion = require("../src/models/cotizacionModel");
  const Operacion = require("../src/models/operacionModel");
  const Preliquidacion = require("../src/models/preliquidacionModel");
  const Factura = require("../src/models/facturaModel");
  const User = require("../src/models/userModel");
  const Entidad = require("../src/models/entidadModel");
  const Auditoria = require("../src/models/auditoriaModel");
  const { crearConAuditoria, contexto } = require("../src/services/auditoriaService");
  const flujo = require("../src/services/preliquidacionWorkflowService");
  const { emitirToken } = require("../src/services/authService");
  await mongoose.connect(process.env.LOGINWORLD_TEST_MONGO_URI);
  t.after(() => mongoose.disconnect());
  await Promise.all([Cotizacion, Operacion, Preliquidacion, Factura, User, Entidad, Auditoria].map(m => m.init()));
  const operador = await User.create({ email: "pre-operador@test.invalid", pass: "Prueba-local", rol: "OPERACIONES", nombre: "Operador sin Finanzas" });
  const jefeOperaciones = await User.create({ email: "pre-jefe-operaciones@test.invalid", pass: "Prueba-local", rol: "JEFE_OPERACIONES", nombre: "Jefe sin Finanzas" });
  const ops = await User.create({ email: "pre-preparador@test.invalid", pass: "Prueba-local", rol: "ADMIN", nombre: "Preparador financiero" });
  const jefe = await User.create({ email: "pre-revisor@test.invalid", pass: "Prueba-local", rol: "ADMIN", nombre: "Revisor financiero" });
  const admin = await User.create({ email: "pre-admin@test.invalid", pass: "Prueba-local", rol: "ADMIN", nombre: "Admin revisor" });
  const cliente = new mongoose.Types.ObjectId();
  await Entidad.collection.insertOne({ _id: cliente, documento: "20123456789", razon_social: "Cliente ficticio de revisión", tipo: ["CLIENTE", "PROVEEDOR"] });
  let numero = 90000;
  async function operacion(campos = {}) {
    const cot = await crearConAuditoria(Cotizacion, { numero_cotizacion: `COT-REV-${++numero}`, numero_orden_servicio: `LWD${numero}`, vendedor: ops._id, cliente,
      estado: "ACEPTADA", servicio: { tipo_carga: "CARGA_SUELTA" }, valores: { cliente: { subtotal: 100 }, proveedor: { subtotal: 60 } } });
    return crearConAuditoria(Operacion, { cotizacion: cot._id, proveedor: cliente, responsable: ops._id, estado: "FINALIZADA", documentos: { gr_remitente: "T001-1", gr_transportista_proveedor: "V001-1" }, ...campos });
  }
  const app = require("../src/app");
  const servidor = app.listen(0, "127.0.0.1");
  await once(servidor, "listening");
  t.after(async () => { servidor.closeAllConnections(); await new Promise(resolve => servidor.close(resolve)); });
  const base = `http://127.0.0.1:${servidor.address().port}`;
  async function peticion(url, usuario = ops, method = "GET", body) {
    const res = await fetch(base + url, { method, headers: { Authorization: `Bearer ${emitirToken(usuario)}`, "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: res.status, body: await res.json() };
  }
  async function crear(usuario = ops) {
    const op = await operacion();
    const r = await peticion("/api/preliquidaciones", usuario, "POST", { operacion: String(op._id), ajustes: [] });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    return r.body.preliquidacion;
  }
  const accion = (p, a, usuario = ops, motivo = "Revisión verificada") => peticion(`/api/preliquidaciones/${p._id}/${a}`, usuario, "POST", { version: p.version, motivo, aprobado_por: String(ops._id) });

  await t.test("Operaciones y Jefe de operaciones no acceden a Preliquidación", async () => {
    const op = await operacion();
    for (const usuario of [operador, jefeOperaciones]) {
      assert.equal((await peticion("/api/preliquidaciones", usuario)).status, 403);
      assert.equal((await peticion("/api/preliquidaciones", usuario, "POST", { operacion: op._id, ajustes: [] })).status, 403);
    }
  });

  await t.test("Operaciones carga cotizaciones aceptadas sin abrir el módulo comercial", async () => {
    const op = await operacion();
    const respuesta = await peticion("/api/operaciones/cotizaciones-disponibles", operador);
    assert.equal(respuesta.status, 200, JSON.stringify(respuesta.body));
    const cotizacion = respuesta.body.find(item => String(item._id) === String(op.cotizacion));
    assert.ok(cotizacion);
    assert.equal(cotizacion.estado, "ACEPTADA");
    assert.equal(Object.hasOwn(cotizacion, "valores"), false);
    assert.equal((await peticion("/api/cotizaciones", operador)).status, 403);
  });

  await t.test("el inicio operativo termina el alcance antes de Preliquidación", async () => {
    const op = await operacion();
    const respuesta = await peticion("/api/inicio/servicios", operador);
    assert.equal(respuesta.status, 200, JSON.stringify(respuesta.body));
    assert.equal(respuesta.body.alcance, "OPERACIONES");
    assert.ok(respuesta.body.cotizaciones.every(cotizacion => cotizacion.estado === "ACEPTADA"));
    assert.ok(respuesta.body.operaciones.some(item => String(item._id) === String(op._id)));
    assert.deepEqual(respuesta.body.preliquidaciones, []);
    assert.deepEqual(respuesta.body.facturas, []);
  });

  await t.test("incidencias y nota obligan a cada actor a confirmar lectura antes de avanzar", async () => {
    const op = await operacion({ incidencias: [{ tipo: "DEMORA", descripcion: "Espera en puerto" }], observaciones: "Confirmar demora con cliente" });
    let p = (await peticion("/api/preliquidaciones", ops, "POST", { operacion: String(op._id), ajustes: [] })).body.preliquidacion;
    assert.equal(p.lectura_operativa.requerida, true);
    assert.equal((await accion(p, "presentar")).status, 409);
    assert.equal((await peticion(`/api/preliquidaciones/${p._id}/confirmar-lectura-operativa`, ops, "POST", { version: p.version, huella: "contenido-antiguo" })).status, 409);
    const lecturaOps = await peticion(`/api/preliquidaciones/${p._id}/confirmar-lectura-operativa`, ops, "POST", { version: p.version, huella: p.lectura_operativa.huella });
    assert.equal(lecturaOps.status, 200, JSON.stringify(lecturaOps.body));
    p = lecturaOps.body.preliquidacion;
    assert.equal(p.lectura_operativa.confirmada, true);
    p = (await accion(p, "presentar")).body.preliquidacion;
    assert.equal(p.estado, "PENDIENTE");
    assert.equal((await accion(p, "aprobar", jefe)).status, 409);
    const detalleJefe = (await peticion(`/api/preliquidaciones/${p._id}`, jefe)).body;
    const lecturaJefe = await peticion(`/api/preliquidaciones/${p._id}/confirmar-lectura-operativa`, jefe, "POST", { version: p.version, huella: detalleJefe.lectura_operativa.huella });
    assert.equal(lecturaJefe.status, 200, JSON.stringify(lecturaJefe.body));
    p = lecturaJefe.body.preliquidacion;
    assert.equal((await accion(p, "aprobar", jefe)).status, 200);
  });

  await t.test("crea solo borradores y obtiene la identidad desde la sesión", async () => {
    const op = await operacion();
    assert.equal((await peticion("/api/preliquidaciones", ops, "POST", { operacion: op._id, estado: "APROBADA" })).status, 400);
    assert.equal((await peticion("/api/preliquidaciones", ops, "POST", { operacion: op._id, responsable: admin._id })).status, 400);
    const r = await peticion("/api/preliquidaciones", ops, "POST", { operacion: op._id, ajustes: [] });
    assert.equal(r.status, 201);
    const p = r.body.preliquidacion;
    assert.equal(p.estado, "BORRADOR");
    assert.equal(p.responsable._id, String(ops._id));
    assert.equal(p.aprobado_por, null);
    assert.equal((await peticion(`/api/preliquidaciones/${p._id}`, ops, "PUT", { version: p.version, estado: "APROBADA", ajustes: [] })).status, 400);
  });

  await t.test("envía a revisión, bloquea edición y permite aprobar a otra persona", async () => {
    let p = await crear();
    p = (await accion(p, "presentar")).body.preliquidacion;
    assert.equal(p.estado, "PENDIENTE");
    assert.equal((await peticion(`/api/preliquidaciones/${p._id}`, ops, "PUT", { version: p.version, ajustes: [] })).status, 409);
    assert.equal((await accion(p, "aprobar", operador)).status, 403);
    const r = await accion(p, "aprobar", jefe);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    p = r.body.preliquidacion;
    assert.equal(p.aprobado_por._id, String(jefe._id));
    assert.equal(p.revision_aprobada, p.revision);
    assert.ok(p.fecha_aprobacion);
    const evento = await Auditoria.findOne({ registro: p._id, accion: "APROBAR" });
    assert.equal(String(evento.usuario.id), String(jefe._id));
  });

  await t.test("ADMIN puede aprobar lo que creó o editó y queda registrado como aprobador", async () => {
    let propia = await crear(admin);
    propia = (await accion(propia, "presentar", admin)).body.preliquidacion;
    const aprobada = await accion(propia, "aprobar", admin);
    assert.equal(aprobada.status, 200);
    assert.equal(aprobada.body.preliquidacion.aprobado_por._id, String(admin._id));
    assert.equal(String((await Auditoria.findOne({ registro: propia._id, accion: "APROBAR" })).usuario.id), String(admin._id));
    let ajena = await crear();
    ajena = (await peticion(`/api/preliquidaciones/${ajena._id}`, admin, "PUT", { version: ajena.version, ajustes: [], observaciones: "Editado por admin" })).body.preliquidacion;
    ajena = (await accion(ajena, "presentar")).body.preliquidacion;
    assert.equal((await accion(ajena, "aprobar", admin)).status, 200);
  });

  await t.test("ADMIN puede aceptar también una cotización asignada a sí mismo", async () => {
    const op = await operacion();
    const cot = await Cotizacion.findById(op.cotizacion);
    cot.vendedor = admin._id;
    cot.estado = "EN_NEGOCIACION";
    cot.condicion_pago = "CONTADO";
    await cot.save();
    const resultado = await peticion(`/api/cotizaciones/${cot._id}`, admin, "PUT", { estado: "ACEPTADA" });
    assert.equal(resultado.status, 200, JSON.stringify(resultado.body));
    assert.equal(resultado.body.cotizacion.estado, "ACEPTADA");
    assert.equal(resultado.body.cotizacion.vendedor._id, String(admin._id));
  });

  await t.test("observa con motivo, permite corregir y exige revisar la versión vigente", async () => {
    let p = await crear();
    p = (await accion(p, "presentar")).body.preliquidacion;
    assert.equal((await accion(p, "observar", jefe, "abc")).status, 400);
    p = (await accion(p, "observar", jefe, "Precisar horas adicionales")).body.preliquidacion;
    assert.equal(p.estado, "OBSERVADA");
    const antigua = { ...p };
    p = (await peticion(`/api/preliquidaciones/${p._id}`, ops, "PUT", { version: p.version, ajustes: [{ concepto: "Horas", cantidad: 2, precio_unitario: 20, naturaleza: "CARGO", aplica_cliente: true }] })).body.preliquidacion;
    assert.equal(p.resumen.venta_final, 140);
    assert.equal((await accion(antigua, "presentar")).status, 409);
    p = (await accion(p, "presentar")).body.preliquidacion;
    assert.equal((await accion(p, "aprobar", jefe)).status, 200);
  });

  await t.test("reabre solo con permiso y motivo, y retira la aprobación anterior", async () => {
    let p = await crear();
    p = (await accion(p, "presentar")).body.preliquidacion;
    p = (await accion(p, "aprobar", jefe)).body.preliquidacion;
    assert.equal((await accion(p, "reabrir", operador)).status, 403);
    assert.equal((await accion(p, "reabrir", jefe, "abc")).status, 400);
    p = (await accion(p, "reabrir", jefe, "Corregir sustento económico")).body.preliquidacion;
    assert.equal(p.estado, "BORRADOR");
    assert.equal(p.aprobado_por, null);
    assert.equal(p.revision_aprobada, null);
    assert.equal((await peticion("/api/facturas", admin, "POST", { preliquidacion: p._id })).status, 400);
  });

  await t.test("una factura incluso en borrador impide reabrir su preliquidación", async () => {
    let p = await crear();
    p = (await accion(p, "presentar")).body.preliquidacion;
    p = (await accion(p, "aprobar", jefe)).body.preliquidacion;
    const r = await peticion("/api/facturas", admin, "POST", { preliquidacion: p._id, detraccion: { aplica: false } });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.equal(r.body.factura.version_preliquidacion, p.version);
    assert.equal(r.body.factura.revision_preliquidacion, p.revision);
    assert.equal((await accion(p, "reabrir", jefe)).status, 409);
    const vista = (await peticion(`/api/preliquidaciones/${p._id}`, jefe)).body;
    assert.equal(vista.facturada, true);
    assert.equal(vista.acciones.reabrir, false);
  });

  await t.test("aprobar concurrentemente genera una sola aprobación", async () => {
    let p = await crear();
    p = (await accion(p, "presentar")).body.preliquidacion;
    const r = await Promise.all([accion(p, "aprobar", jefe), accion(p, "aprobar", admin)]);
    assert.deepEqual(r.map(x => x.status).sort(), [200, 409]);
    assert.equal(await Auditoria.countDocuments({ registro: p._id, accion: "APROBAR" }), 1);
  });

  await t.test("una factura no puede usar los importes de una aprobación reemplazada", async () => {
    let p = await crear();
    p = (await accion(p, "presentar")).body.preliquidacion;
    p = (await accion(p, "aprobar", jefe)).body.preliquidacion;
    const versionAnterior = p.version;
    p = (await accion(p, "reabrir", jefe, "Actualizar importes aprobados")).body.preliquidacion;
    p = (await accion(p, "presentar")).body.preliquidacion;
    p = (await accion(p, "aprobar", jefe)).body.preliquidacion;
    await assert.rejects(crearConAuditoria(Factura, { numero: `F002-${++numero}`, preliquidacion: p._id, operacion: p.operacion._id,
      cotizacion: p.cotizacion, responsable: admin._id, version_preliquidacion: versionAnterior, comprobante: { fecha_emision: new Date() } }), { status: 409 });
    assert.equal(await Factura.countDocuments({ preliquidacion: p._id }), 0);
  });

  await t.test("facturar y reabrir en simultáneo no dejan factura sobre un borrador", async () => {
    let p = await crear();
    p = (await accion(p, "presentar")).body.preliquidacion;
    p = (await accion(p, "aprobar", jefe)).body.preliquidacion;
    const resultados = await Promise.allSettled([
      contexto.run({ usuario: jefe }, () => flujo.transicionar({ id: p._id, accion: "reabrir", version: p.version, motivo: "Revisión de importes", usuario: jefe })),
      crearConAuditoria(Factura, { numero: `F002-${++numero}`, preliquidacion: p._id, operacion: p.operacion._id, cotizacion: p.cotizacion, responsable: admin._id, version_preliquidacion: p.version, comprobante: { fecha_emision: new Date() } }),
    ]);
    assert.equal(resultados.filter(r => r.status === "fulfilled").length, 1);
    const actual = await Preliquidacion.findById(p._id);
    const facturada = await Factura.exists({ preliquidacion: p._id });
    assert.ok(!(actual.estado !== "APROBADA" && facturada));
  });

  await t.test("si falla la auditoría, la aprobación se revierte", async () => {
    let p = await crear();
    p = (await accion(p, "presentar")).body.preliquidacion;
    const original = Auditoria.create;
    Auditoria.create = async () => { throw new Error("Auditoría no disponible"); };
    try { assert.equal((await accion(p, "aprobar", jefe)).status, 500); }
    finally { Auditoria.create = original; }
    assert.equal((await Preliquidacion.findById(p._id)).estado, "PENDIENTE");
  });
});
