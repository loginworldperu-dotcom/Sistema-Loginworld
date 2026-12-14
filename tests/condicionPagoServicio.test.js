const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const mongoose = require("mongoose");
const { once } = require("node:events");

process.env.AUTH_TOKEN_SECRET = process.env.AUTH_TOKEN_SECRET || crypto.randomBytes(64).toString("hex");

const {
  condicionActual,
  motivoBloqueo,
  puedeCambiarCondicion,
  validarCambioCondicion,
} = require("../src/services/condicionPagoServicioService");

test("valida la nueva condición de pago", () => {
  assert.deepEqual(validarCambioCondicion({ condicion_pago: "credito", dias_credito: 30, motivo: " Crédito aprobado " }), { condicion_pago: "CREDITO", dias_credito: 30, motivo: "Crédito aprobado" });
  assert.deepEqual(validarCambioCondicion({ condicion_pago: "CONTADO", dias_credito: 30, motivo: "Pago adelantado" }), { condicion_pago: "CONTADO", dias_credito: 0, motivo: "Pago adelantado" });
  assert.throws(() => validarCambioCondicion({ condicion_pago: "OTRA", motivo: "motivo largo" }), /Contado o Crédito/);
  assert.throws(() => validarCambioCondicion({ condicion_pago: "CREDITO", dias_credito: 0, motivo: "motivo largo" }), /días de crédito/);
  assert.throws(() => validarCambioCondicion({ condicion_pago: "CREDITO", dias_credito: 7.5, motivo: "motivo largo" }), /días de crédito/);
  assert.throws(() => validarCambioCondicion({ condicion_pago: "CREDITO", dias_credito: 400, motivo: "motivo largo" }), /365/);
  assert.throws(() => validarCambioCondicion({ condicion_pago: "CONTADO", motivo: "no" }), /motivo/);
});

test("condición actual, permisos y bloqueos", () => {
  assert.deepEqual(condicionActual({}), { condicion_pago: "CONTADO", dias_credito: 0 });
  assert.deepEqual(condicionActual({ dias_credito: 15 }), { condicion_pago: "CREDITO", dias_credito: 15 });
  const vendedor = { _id: new mongoose.Types.ObjectId(), rol: "VENDEDOR" };
  assert.equal(puedeCambiarCondicion(vendedor, { vendedor: vendedor._id }), true);
  assert.equal(puedeCambiarCondicion(vendedor, { vendedor: new mongoose.Types.ObjectId() }), false);
  for (const rol of ["ADMIN", "DEVELOPER", "FINANZAS"]) assert.equal(puedeCambiarCondicion({ rol }, {}), true, rol);
  for (const rol of ["OPERACIONES", "JEFE_OPERACIONES"]) assert.equal(puedeCambiarCondicion({ rol }, {}), false, rol);
  assert.match(motivoBloqueo({ cotizacion: {}, facturasEmitidas: 1 }), /factura emitida/);
  assert.match(motivoBloqueo({ cotizacion: { archivada: true } }), /archivado/);
  assert.equal(motivoBloqueo({ cotizacion: {}, facturasEmitidas: 0 }), "");
});

// API completa sobre Express con consultas simuladas en memoria.
test("API de cambio de condición de pago", async t => {
  const app = require("../src/app");
  const User = require("../src/models/userModel");
  const Cotizacion = require("../src/models/cotizacionModel");
  const Factura = require("../src/models/facturaModel");
  const auditoria = require("../src/services/auditoriaService");
  const { emitirToken } = require("../src/services/authService");
  const { ConsultaSimulada } = require("./helpers/archivosServicioSimulados");

  const usuarios = new Map();
  const usuario = (rol) => { const u = { _id: new mongoose.Types.ObjectId(), rol, nombre: rol, email: `${rol}@test.invalid`, activo: true }; usuarios.set(String(u._id), u); return u; };
  const admin = usuario("ADMIN");
  const finanzas = usuario("FINANZAS");
  const ops = usuario("OPERACIONES");
  const vendedor = usuario("VENDEDOR");
  const cotizaciones = new Map();
  const facturas = [];
  const cambios = [];
  const cotizacion = (datos = {}) => { const c = { _id: new mongoose.Types.ObjectId(), condicion_pago: "CONTADO", dias_credito: 0, vendedor: vendedor._id, archivada: false, eliminada: false, ...datos }; cotizaciones.set(String(c._id), c); return c; };
  const coincide = (c, filtro) => String(c._id) === String(filtro._id) && (!filtro.vendedor || String(c.vendedor) === String(filtro.vendedor)) && (!filtro.eliminada || !c.eliminada);

  t.mock.method(User, "findById", (id) => Promise.resolve(usuarios.get(String(id)) || null));
  t.mock.method(Cotizacion, "findOne", (filtro) => new ConsultaSimulada(({ lean }) => {
    const c = [...cotizaciones.values()].find(x => coincide(x, filtro));
    if (!c) return null;
    return lean ? { ...c } : Cotizacion.hydrate({ ...c });
  }));
  t.mock.method(Factura, "countDocuments", (filtro) => new ConsultaSimulada(() =>
    facturas.filter(f => String(f.cotizacion) === String(filtro.cotizacion) && !filtro.estado.$nin.includes(f.estado)).length));
  t.mock.method(Cotizacion.db, "transaction", (fn) => fn(null));
  t.mock.method(auditoria, "guardarConAuditoria", async (doc, opciones) => {
    cambios.push({ id: String(doc._id), condicion_pago: doc.condicion_pago, dias_credito: doc.dias_credito, motivo: opciones.motivo });
    Object.assign(cotizaciones.get(String(doc._id)), { condicion_pago: doc.condicion_pago, dias_credito: doc.dias_credito });
    return doc;
  });

  const servidor = app.listen(0, "127.0.0.1");
  await once(servidor, "listening");
  t.after(() => servidor.close());
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const pedir = (url, u, method = "GET", body) => fetch(base + url, { method, headers: { Authorization: `Bearer ${emitirToken(u)}`, "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });

  await t.test("finanzas pasa un servicio de Contado a Crédito con motivo auditado", async () => {
    const c = cotizacion();
    const estado = await (await pedir(`/api/servicios/${c._id}/condicion-pago`, finanzas)).json();
    assert.deepEqual(estado, { condicion_pago: "CONTADO", dias_credito: 0, puede_cambiar: true, motivo_bloqueo: "" });
    const r = await pedir(`/api/servicios/${c._id}/condicion-pago`, finanzas, "POST", { condicion_pago: "CREDITO", dias_credito: 30, motivo: "Crédito aprobado por gerencia" });
    assert.equal(r.status, 200, await r.clone().text());
    assert.match((await r.json()).mensaje, /Crédito a 30 días/);
    assert.deepEqual(cambios.at(-1), { id: String(c._id), condicion_pago: "CREDITO", dias_credito: 30, motivo: "Crédito aprobado por gerencia" });
  });

  await t.test("no se cambia después de emitir la factura", async () => {
    const c = cotizacion();
    facturas.push({ cotizacion: c._id, estado: "ACEPTADA" });
    const estado = await (await pedir(`/api/servicios/${c._id}/condicion-pago`, admin)).json();
    assert.equal(estado.puede_cambiar, false);
    assert.match(estado.motivo_bloqueo, /factura emitida/);
    const r = await pedir(`/api/servicios/${c._id}/condicion-pago`, admin, "POST", { condicion_pago: "CREDITO", dias_credito: 15, motivo: "Intento tardío" });
    assert.equal(r.status, 409);
  });

  await t.test("una factura anulada o rechazada no bloquea", async () => {
    const c = cotizacion();
    facturas.push({ cotizacion: c._id, estado: "ANULADA" }, { cotizacion: c._id, estado: "RECHAZADA" });
    const r = await pedir(`/api/servicios/${c._id}/condicion-pago`, admin, "POST", { condicion_pago: "CREDITO", dias_credito: 15, motivo: "Se refactura a crédito" });
    assert.equal(r.status, 200);
  });

  await t.test("permisos por rol y por vendedor", async () => {
    const propia = cotizacion();
    const ajena = cotizacion({ vendedor: new mongoose.Types.ObjectId() });
    assert.equal((await pedir(`/api/servicios/${propia._id}/condicion-pago`, ops, "POST", { condicion_pago: "CREDITO", dias_credito: 15, motivo: "Sin permiso" })).status, 403);
    const estadoOps = await (await pedir(`/api/servicios/${propia._id}/condicion-pago`, ops)).json();
    assert.equal(estadoOps.puede_cambiar, false);
    assert.equal((await pedir(`/api/servicios/${propia._id}/condicion-pago`, vendedor, "POST", { condicion_pago: "CREDITO", dias_credito: 10, motivo: "Cliente frecuente" })).status, 200);
    assert.equal((await pedir(`/api/servicios/${ajena._id}/condicion-pago`, vendedor, "POST", { condicion_pago: "CREDITO", dias_credito: 10, motivo: "Cliente ajeno" })).status, 404);
  });

  await t.test("valida datos, servicios archivados y cambios sin efecto", async () => {
    const c = cotizacion({ condicion_pago: "CREDITO", dias_credito: 30 });
    assert.equal((await pedir(`/api/servicios/${c._id}/condicion-pago`, admin, "POST", { condicion_pago: "CREDITO", dias_credito: 30, motivo: "Mismo valor" })).status, 400);
    assert.equal((await pedir(`/api/servicios/${c._id}/condicion-pago`, admin, "POST", { condicion_pago: "CREDITO", dias_credito: 0, motivo: "Días inválidos" })).status, 400);
    const archivada = cotizacion({ archivada: true });
    assert.equal((await pedir(`/api/servicios/${archivada._id}/condicion-pago`, admin, "POST", { condicion_pago: "CREDITO", dias_credito: 30, motivo: "Archivado" })).status, 409);
    assert.equal((await pedir(`/api/servicios/no-valido/condicion-pago`, admin)).status, 400);
  });
});
