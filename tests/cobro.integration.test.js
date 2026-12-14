const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');

test('cobros y reversiones transaccionales sobre base temporal', { skip: !process.env.LOGINWORLD_TEST_MONGO_URI }, async t => {
  assert.match(process.env.LOGINWORLD_TEST_MONGO_URI, /^mongodb:\/\/127\.0\.0\.1:\d+\/loginworld_test_historial(?:\?|$)/);
  const Cotizacion = require('../src/models/cotizacionModel');
  const Operacion = require('../src/models/operacionModel');
  const Preliquidacion = require('../src/models/preliquidacionModel');
  const Factura = require('../src/models/facturaModel');
  const Cobro = require('../src/models/cobroModel');
  const User = require('../src/models/userModel');
  const Auditoria = require('../src/models/auditoriaModel');
  const Alerta = require('../src/models/alertaModel');
  const GuiaRemision = require('../src/models/guiaRemisionModel');
  const { crearConAuditoria, contexto } = require('../src/services/auditoriaService');
  const { cambiarArchivoCotizacion } = require('../src/services/archivoCotizacionService');
  const { emitirToken } = require('../src/services/authService');
  const cobros = require('../src/services/cobroService');
  await mongoose.connect(process.env.LOGINWORLD_TEST_MONGO_URI);
  t.after(() => mongoose.disconnect());
  await Promise.all([Cotizacion, Operacion, Preliquidacion, Factura, Cobro, User, Auditoria, Alerta, GuiaRemision].map(m => m.init()));
  const admin = await User.create({ email: 'cobros-admin@test.invalid', pass: 'Temporal-local', rol: 'ADMIN', nombre: 'Administrador de cobros' });
  const jefe = await User.create({ email: 'cobros-jefe@test.invalid', pass: 'Temporal-local', rol: 'JEFE_OPERACIONES', nombre: 'Jefe sin permiso financiero' });
  const ops = await User.create({ email: 'cobros-ops@test.invalid', pass: 'Temporal-local', rol: 'OPERACIONES', nombre: 'Operaciones' });
  let numero = 80000;
  const nuevaFactura = (opciones = {}) => contexto.run({ usuario: admin }, async () => {
    const n = ++numero;
    const cot = await crearConAuditoria(Cotizacion, { numero_cotizacion: `COT-COBRO-${n}`, numero_orden_servicio: `LWD${n}`, vendedor: admin._id, cliente: new mongoose.Types.ObjectId(), estado: 'ACEPTADA', servicio: { tipo_carga: 'CARGA_SUELTA' },
      acuerdo_cobro: opciones.fraccionado === false ? { permite_parciales: false } : { permite_parciales: true, detalle: 'Acuerdo expreso de negociación: primer pago de 400 y saldo según entrega.' } });
    const op = await crearConAuditoria(Operacion, { cotizacion: cot._id, proveedor: new mongoose.Types.ObjectId(), responsable: ops._id, estado: 'FINALIZADA' });
    const pre = await crearConAuditoria(Preliquidacion, { cotizacion: cot._id, operacion: op._id, responsable: ops._id, estado: 'APROBADA', datos_base: { venta_cotizada: 1000, costo_cotizado: 700 } });
    return crearConAuditoria(Factura, { numero: `F800-${n}`, cotizacion: cot._id, operacion: op._id, preliquidacion: pre._id, responsable: admin._id,
      estado: opciones.estado || 'ACEPTADA', sunat: { modo: opciones.modo || 'produccion' }, cliente: { razon_social: 'Cliente ficticio de cobros', ruc: '20123456789' },
      comprobante: { fecha_emision: new Date('2026-01-01T12:00:00Z'), fecha_vencimiento: new Date('2026-01-31T12:00:00Z'), forma_pago: opciones.forma || 'CREDITO', dias_credito: 30 },
      totales: { subtotal: 1000, igv: 180, total: 1180 }, detraccion: { aplica: opciones.detraccion !== false, monto: opciones.detraccion === false ? 0 : 48 }, referencias: { numero_orden_servicio: `LWD${n}` } });
  });
  const servidor = require('../src/app').listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  t.after(async () => { servidor.closeAllConnections(); await new Promise(resolve => servidor.close(resolve)); });
  const base = `http://127.0.0.1:${servidor.address().port}`;
  async function pedir(url, method = 'GET', body, usuario = admin) {
    const res = await fetch(base + url, { method, headers: { ...(usuario ? { Authorization: `Bearer ${emitirToken(usuario)}` } : {}), 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: res.status, body: await res.json() };
  }
  const datos = (extras = {}) => ({ clase: 'ABONO', monto: '400.00', fecha: '2026-01-10', banco: 'BCP', referencia: randomUUID(), version: 0, clave_idempotencia: randomUUID(), ...extras });
  const registrar = (f, body, usuario) => pedir(`/api/facturas/${f._id}/cobros`, 'POST', body, usuario);
  const consultar = f => pedir(`/api/facturas/${f._id}/cobros`);
  const revertir = (id, version, extras = {}) => pedir(`/api/cobros/${id}/revertir`, 'POST', { version, causa_anulacion: 'DATOS_INCORRECTOS', motivo: 'Error en la referencia de operación', clave_idempotencia: randomUUID(), ...extras });

  await t.test('solo ADMIN accede a cuentas, cobros, reversiones y sustentos', async () => {
    const f = await nuevaFactura();
    assert.equal((await pedir('/api/cobros/cuentas', 'GET', undefined, null)).status, 401);
    for (const usuario of [jefe, ops]) {
      assert.equal((await pedir('/api/cobros/cuentas', 'GET', undefined, usuario)).status, 403);
      assert.equal((await pedir(`/api/facturas/${f._id}/cobros`, 'GET', undefined, usuario)).status, 403);
      assert.equal((await registrar(f, datos(), usuario)).status, 403);
      assert.equal((await pedir(`/api/cobros/${f._id}/revertir`, 'POST', datos(), usuario)).status, 403);
      assert.equal((await pedir(`/api/cobros/${f._id}/sustento`, 'GET', undefined, usuario)).status, 403);
    }
    assert.equal(await Cobro.countDocuments({ factura: f._id }), 0);
  });

  await t.test('respeta el fraccionamiento negociado y el depósito completo, conservando la factura fiscal', async () => {
    const f = await nuevaFactura();
    assert.equal((await consultar(f)).body.factura.saldo, 1180);
    let r = await registrar(f, datos());
    assert.equal(r.status, 201, JSON.stringify(r.body));
    r = await registrar(f, datos({ clase: 'DETRACCION', monto: '48', version: 1, banco: 'Banco de la Nación' }));
    assert.equal(r.status, 201, JSON.stringify(r.body));
    const parcial = (await consultar(f)).body;
    assert.equal(parcial.factura.saldo, 732);
    assert.equal(parcial.factura.abonado, 400);
    assert.equal(parcial.factura.detraccion_cobrada, 48);
    const reporte = await pedir('/api/reportes/ventas-credito');
    assert.equal(reporte.body.cuentas.find(c => c.id === String(f._id)).saldo, 732);
    assert.equal((await registrar(f, datos({ monto: '732', version: 2 }))).status, 201);
    assert.equal((await consultar(f)).body.factura.estado_cobro, 'PAGADA');
    const pagada = (await pedir('/api/cobros/cuentas')).body.cuentas.find(c => c.id === String(f._id));
    assert.equal(pagada.estado, 'PAGADA');
    assert.equal(pagada.saldo, 0);
    const persistida = await Factura.findById(f._id);
    assert.equal(persistida.estado, 'ACEPTADA');
    assert.equal(persistida.totales.total, 1180);
    const evento = await Auditoria.findOne({ registro: r.body.movimiento, accion: 'REGISTRAR_COBRO' });
    assert.equal(evento.modulo, 'COBROS');
    assert.equal(String(evento.usuario.id), String(admin._id));
  });

  await t.test('contado y crédito rechazan abonos libres y registran solo el pago completo pactado', async () => {
    for (const forma of ['CONTADO', 'CREDITO']) {
      const f = await nuevaFactura({ forma, fraccionado: false, detraccion: false });
      const rechazo = await registrar(f, datos({ permite_parciales: true, acuerdo_cobro: { permite_parciales: true } }));
      assert.equal(rechazo.status, 409);
      assert.match(rechazo.body.mensaje, /pago completo/);
      assert.equal((await consultar(f)).body.factura.saldo, 1180);
      assert.equal((await registrar(f, datos({ monto: '1180' }))).status, 201);
      assert.equal((await consultar(f)).body.factura.estado_cobro, 'PAGADA');
    }
    const f = await nuevaFactura({ fraccionado: false });
    assert.equal((await registrar(f, datos({ clase: 'DETRACCION', monto: '24' }))).status, 409);
    assert.equal((await registrar(f, datos({ monto: '1132' }))).status, 201);
    const pendiente = (await consultar(f)).body.factura;
    assert.equal(pendiente.saldo, 48);
    assert.equal(pendiente.cliente_pendiente, 0);
    assert.equal(pendiente.detraccion_pendiente, 48);
    assert.equal((await registrar(f, datos({ clase: 'DETRACCION', monto: '48', version: 1 }))).status, 201);
    assert.equal((await consultar(f)).body.factura.saldo, 0);
  });

  await t.test('el acuerdo viene de la cotización, queda congelado y no se habilita después de aceptar', async () => {
    const { guardarConAuditoria } = require('../src/services/auditoriaService');
    const f = await nuevaFactura();
    const detalle = (await consultar(f)).body.factura;
    assert.equal(detalle.permite_parciales, true);
    assert.match(detalle.acuerdo, /Acuerdo expreso/);
    const cot = await Cotizacion.findById(f.cotizacion);
    cot.acuerdo_cobro = { permite_parciales: false };
    await assert.rejects(guardarConAuditoria(cot), { status: 409 });
    const documento = await Factura.findById(f._id);
    documento.acuerdo_cobro = { permite_parciales: false };
    await assert.rejects(guardarConAuditoria(documento), { status: 409 });
    const negociada = await crearConAuditoria(Cotizacion, { numero_cotizacion: `COT-ACUERDO-${++numero}`, numero_orden_servicio: `LWD${numero}`, vendedor: admin._id, cliente: new mongoose.Types.ObjectId(), estado: 'EN_NEGOCIACION', servicio: { tipo_carga: 'CARGA_SUELTA' } });
    negociada.acuerdo_cobro = { permite_parciales: true, detalle: 'Dos pagos expresamente acordados durante la negociación.' };
    await guardarConAuditoria(negociada);
    assert.equal((await Cotizacion.findById(negociada._id)).acuerdo_cobro.permite_parciales, true);
    assert.equal((await consultar(f)).body.factura.permite_parciales, true);
  });

  await t.test('evita duplicados en reintentos, claves reutilizadas y referencias vigentes', async () => {
    const f = await nuevaFactura();
    const body = datos();
    const primero = await registrar(f, body);
    assert.equal(primero.status, 201);
    const repetido = await registrar(f, body);
    assert.equal(repetido.status, 200);
    assert.equal(repetido.body.movimiento, primero.body.movimiento);
    assert.equal(await Auditoria.countDocuments({ registro: primero.body.movimiento }), 1);
    assert.equal((await registrar(f, { ...body, monto: '401' })).status, 409);
    assert.equal((await registrar(f, { ...body, clave_idempotencia: randomUUID(), banco: ' bcp ', referencia: body.referencia.toUpperCase(), version: 1 })).status, 409);
    assert.equal(await Cobro.countDocuments({ factura: f._id }), 1);
    assert.equal((await revertir(primero.body.movimiento, 1)).status, 201);
    assert.equal((await registrar(f, { ...body, clave_idempotencia: randomUUID(), version: 2 })).status, 201);
  });

  await t.test('rechaza exceso, versiones antiguas, fechas e importes inválidos y facturas no fiscales', async () => {
    const f = await nuevaFactura();
    for (const extras of [{ monto: '1180.01' }, { monto: '-1' }, { monto: '1.001' }, { fecha: '2099-01-01' }, { fecha: '2025-12-31' }, { fecha: '2026-02-30' }, { banco: '' }, { referencia: '' }, { version: '0' }, { clase: 'DETRACCION', monto: '49' }]) {
      const r = await registrar(f, datos(extras));
      assert.ok([400, 409].includes(r.status), JSON.stringify(r));
    }
    assert.equal(await Cobro.countDocuments({ factura: f._id }), 0);
    for (const opciones of [{ estado: 'BORRADOR' }, { modo: 'beta' }, { estado: 'RECHAZADA' }]) assert.equal((await registrar(await nuevaFactura(opciones), datos())).status, 409);
    assert.equal((await registrar(f, datos())).status, 201);
    assert.equal((await registrar(f, datos())).status, 409);
    assert.equal((await consultar(f)).body.factura.saldo, 780);
  });

  await t.test('dos registros simultáneos solo pueden aplicar una versión del saldo', async () => {
    const f = await nuevaFactura();
    const resultados = await Promise.all([registrar(f, datos({ monto: '800' })), registrar(f, datos({ monto: '800' }))]);
    assert.deepEqual(resultados.map(r => r.status).sort(), [201, 409]);
    assert.equal((await consultar(f)).body.factura.saldo, 380);
    assert.equal(await Cobro.countDocuments({ factura: f._id }), 1);
  });

  await t.test('reintentos simultáneos de la misma solicitud producen un único movimiento', async () => {
    const f = await nuevaFactura();
    const body = datos();
    const resultados = await Promise.all([registrar(f, body), registrar(f, body)]);
    assert.deepEqual(resultados.map(r => r.status).sort(), [200, 201]);
    assert.equal(resultados[0].body.movimiento, resultados[1].body.movimiento);
    assert.equal(await Cobro.countDocuments({ factura: f._id }), 1);
    assert.equal((await consultar(f)).body.factura.saldo, 780);
  });

  await t.test('revierte una vez con motivo, conserva el original y permite reintentar sin duplicar', async () => {
    const f = await nuevaFactura();
    const registro = await registrar(f, datos());
    assert.equal((await revertir(registro.body.movimiento, 1, { causa_anulacion: '' })).status, 400);
    assert.equal((await revertir(registro.body.movimiento, 1, { causa_anulacion: 'DEVOLUCION' })).status, 400);
    assert.equal((await revertir(registro.body.movimiento, 1, { motivo: 'abc' })).status, 400);
    assert.equal((await revertir(registro.body.movimiento, 0)).status, 409);
    const clave = randomUUID();
    const reverso = await revertir(registro.body.movimiento, 1, { clave_idempotencia: clave });
    assert.equal(reverso.status, 201, JSON.stringify(reverso.body));
    assert.equal((await revertir(registro.body.movimiento, 1, { clave_idempotencia: clave })).status, 200);
    assert.equal((await revertir(registro.body.movimiento, 2)).status, 409);
    assert.equal((await revertir(reverso.body.movimiento, 2)).status, 409);
    const detalle = (await consultar(f)).body;
    assert.equal(detalle.factura.saldo, 1180);
    assert.equal(detalle.movimientos.length, 2);
    assert.equal(detalle.movimientos.find(m => m._id === registro.body.movimiento).revertido, true);
    assert.equal(detalle.movimientos.find(m => m._id === registro.body.movimiento).puede_revertir, false);
    assert.equal((await Cobro.findById(registro.body.movimiento)).tipo, 'COBRO');
    assert.equal((await Cobro.findById(reverso.body.movimiento)).causa_anulacion, 'DATOS_INCORRECTOS');
    assert.equal((await Auditoria.findOne({ registro: reverso.body.movimiento })).accion, 'REVERTIR_COBRO');
  });

  await t.test('adjunta y descarga sustento autenticado sin exponer binario en JSON ni auditoría', async () => {
    const f = await nuevaFactura();
    const bytes = Buffer.from('%PDF-1.4\nSustento ficticio, solo prueba');
    const registro = await registrar(f, datos({ sustento: { nombre: '../../operacion.html', base64: bytes.toString('base64') } }));
    assert.equal(registro.status, 201, JSON.stringify(registro.body));
    const detalle = (await consultar(f)).body;
    assert.equal(detalle.movimientos[0].sustento_nombre, 'operacion.pdf');
    assert.equal(detalle.movimientos[0].archivo_sustento, undefined);
    assert.equal(detalle.movimientos[0].huella_solicitud, undefined);
    const respuesta = await fetch(`${base}/api/cobros/${registro.body.movimiento}/sustento`, { headers: { Authorization: `Bearer ${emitirToken(admin)}` } });
    assert.equal(respuesta.status, 200);
    assert.match(respuesta.headers.get('content-type'), /application\/pdf/);
    assert.match(respuesta.headers.get('content-disposition'), /attachment; filename="operacion.pdf"/);
    assert.equal(respuesta.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(Buffer.from(await respuesta.arrayBuffer()), bytes);
    const evento = JSON.stringify(await Auditoria.findOne({ registro: registro.body.movimiento }));
    assert.ok(!evento.includes('archivo_sustento'));
    assert.ok(!evento.includes('huella_solicitud'));
    assert.equal((await registrar(f, datos({ version: 1, sustento: { nombre: 'x.pdf', base64: Buffer.from('<script>').toString('base64') } }))).status, 400);
  });

  await t.test('si falla auditoría revierte el cobro y la revisión de la cuenta', async () => {
    const f = await nuevaFactura();
    const original = Auditoria.create;
    Auditoria.create = async () => { throw new Error('Fallo simulado de auditoría de cobros'); };
    try { assert.equal((await registrar(f, datos())).status, 500); }
    finally { Auditoria.create = original; }
    assert.equal(await Cobro.countDocuments({ factura: f._id }), 0);
    assert.equal((await consultar(f)).body.factura.version, 0);
    assert.equal((await consultar(f)).body.factura.saldo, 1180);
    assert.equal((await registrar(f, datos())).status, 201);
  });

  await t.test('el libro de cobros impide editar o borrar movimientos', async () => {
    const f = await nuevaFactura();
    const registro = await registrar(f, datos());
    const movimiento = await Cobro.findById(registro.body.movimiento);
    movimiento.referencia = 'Otro dato';
    await assert.rejects(movimiento.save(), { status: 409 });
    await assert.rejects(Cobro.updateOne({ _id: movimiento._id }, { $set: { monto_centimos: 1 } }), { status: 409 });
    await assert.rejects(Cobro.deleteMany({ factura: f._id }), { status: 409 });
    await assert.rejects(Cobro.bulkWrite([{ deleteOne: { filter: { _id: movimiento._id } } }]), { status: 409 });
    assert.equal((await consultar(f)).body.factura.saldo, 780);
  });

  await t.test('archivar conserva saldos y movimientos; contado aparece solo en el módulo de cobros', async () => {
    const f = await nuevaFactura({ forma: 'CONTADO' });
    assert.equal((await registrar(f, datos())).status, 201);
    await contexto.run({ usuario: admin }, () => cambiarArchivoCotizacion({ cotizacionId: f.cotizacion, modelos: { Cotizacion, Operacion, GuiaRemision, Preliquidacion, Factura }, archivar: true, motivo: 'Archivar servicio terminado de prueba' }));
    assert.equal((await consultar(f)).body.factura.saldo, 780);
    const todas = await pedir('/api/cobros/cuentas');
    assert.equal(todas.body.cuentas.find(c => c.id === String(f._id)).saldo, 780);
    assert.ok(!(await pedir('/api/reportes/ventas-credito')).body.cuentas.some(c => c.id === String(f._id)));
    assert.equal((await cobros.resumenPorFacturas([f._id])).get(String(f._id)).abonos_centimos, 40000);
  });

  await t.test('pagina movimientos sin perder el saldo completo ni repetir registros', async () => {
    const f = await nuevaFactura();
    for (let version = 0; version < 31; version++) assert.equal((await registrar(f, datos({ monto: '0.01', version }))).status, 201);
    const primera = (await consultar(f)).body;
    assert.equal(primera.movimientos.length, 30);
    assert.equal(primera.factura.saldo, 1179.69);
    assert.ok(primera.siguiente);
    const segunda = (await pedir(`/api/facturas/${f._id}/cobros?antes=${primera.siguiente}`)).body;
    assert.equal(segunda.movimientos.length, 1);
    assert.equal(segunda.siguiente, null);
    assert.equal(segunda.factura.saldo, primera.factura.saldo);
    assert.ok(!primera.movimientos.some(m => m._id === segunda.movimientos[0]._id));
    assert.equal((await pedir(`/api/facturas/${f._id}/cobros?antes=invalido`)).status, 400);
  });
});
