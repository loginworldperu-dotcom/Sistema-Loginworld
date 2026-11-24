const crypto = require('node:crypto');
const mongoose = require('mongoose');
const Cuenta = require('../models/cuentaProveedorModel');
const Pago = require('../models/pagoProveedorModel');
const Preliquidacion = require('../models/preliquidacionModel');
const Entidad = require('../models/entidadModel');
require('../models/operacionModel');
const { registrarCambio } = require('./auditoriaService');
const { tienePermiso, PERMISOS } = require('./authService');
const { validarSustento, hoyLima, fallo } = require('./cobroCalculoService');
const { texto, clave, version, documentoCuenta, saldoCuenta, validarPago } = require('./pagoProveedorCalculoService');
const huella = datos => crypto.createHash('sha256').update(JSON.stringify(datos)).digest('hex');
// Las bases existentes tienen un índice único por preliquidación de la versión
// anterior (una sola cuenta por servicio). Se retira una vez para permitir una
// cuenta por proveedor; el índice compuesto mantiene la unicidad.
let migracionIndices = null;
async function retirarIndiceCuentaUnica() {
  try {
    const indices = await Cuenta.collection.indexes();
    if (indices.some(i => i.name === 'preliquidacion_1' && i.unique)) await Cuenta.collection.dropIndex('preliquidacion_1');
  } catch (error) {
    if (error?.codeName !== 'NamespaceNotFound' && error?.code !== 26) throw error;
  }
}
async function prepararModelos() {
  if (!migracionIndices) migracionIndices = retirarIndiceCuentaUnica().catch(error => { migracionIndices = null; throw error; });
  await migracionIndices;
  await Promise.all([Cuenta.init(), Pago.init()]);
}
const idDe = valor => String(valor?._id || valor || '');
// Lo que se debe a cada proveedor según la preliquidación aprobada.
function costosPorProveedor(pre) {
  if (pre.costos_proveedores?.length) {
    return pre.costos_proveedores.map(c => ({ referencia: idDe(c.referencia), documento: c.documento || '', razon_social: c.razon_social || '', unidades: Number(c.unidades || 0), costo: Number(c.costo_final || 0) }));
  }
  const p = pre.proveedor?.referencia ? pre.proveedor : { referencia: pre.operacion?.proveedor?._id, documento: pre.operacion?.proveedor?.documento, razon_social: pre.operacion?.proveedor?.razon_social };
  return [{ referencia: idDe(p.referencia), documento: p.documento || '', razon_social: p.razon_social || '', unidades: 0, costo: Number(pre.resumen?.costo_final || 0) }];
}
function exigir(usuario, permiso) {
  if (!usuario?._id) throw fallo(401, 'Debe iniciar sesión.');
  if (!tienePermiso(usuario.rol, permiso)) throw fallo(403, 'No tiene permiso para gestionar pagos a proveedores.');
}
function idValido(id) { if (!mongoose.isValidObjectId(id)) throw fallo(400, 'El identificador no es válido.'); }
async function cargarCuenta(id, session = null) {
  idValido(id);
  const cuenta = await Cuenta.findById(id).session(session);
  if (!cuenta) throw fallo(404, 'La cuenta por pagar no existe.');
  return cuenta;
}
async function fuente(id, session) {
  idValido(id);
  const pre = await Preliquidacion.findById(id).populate({ path: 'operacion', populate: { path: 'proveedor' } }).session(session);
  if (!pre || pre.estado !== 'APROBADA') throw fallo(409, 'La cuenta requiere una preliquidación aprobada.');
  if (pre.flujo_aprobacion === 1 && (!pre.aprobado_por || !pre.fecha_aprobacion || pre.revision_aprobada !== pre.revision)) throw fallo(409, 'La revisión económica no tiene una aprobación vigente.');
  if (!pre.operacion || !['FINALIZADA', 'CERRADA'].includes(pre.operacion.estado)) throw fallo(409, 'La operación debe estar finalizada.');
  if (!(pre.resumen?.costo_final > 0)) throw fallo(409, 'La preliquidación no tiene un costo aprobado por pagar.');
  return pre;
}
// Una fila por proveedor de la preliquidación que aún no tiene cuenta.
function origenParaRespuesta(p, fila, totalProveedores = 1) {
  return { id: `${p._id}:${fila.referencia}`, preliquidacion: String(p._id), proveedor_id: fila.referencia, version: Number(p.__v || 0), revision: p.revision || 1,
    orden: p.datos_base?.numero_orden_servicio || '', proveedor: fila.razon_social || 'Proveedor sin datos', documento: fila.documento || '', costo: fila.costo,
    unidades: fila.unidades, proveedores_servicio: totalProveedores };
}
async function crearCuenta({ datos, usuario }) {
  exigir(usuario, PERMISOS.PAGOS_PROVEEDORES_GESTIONAR);
  await prepararModelos();
  const llave = clave(datos);
  idValido(datos.preliquidacion);
  // El costo y el proveedor nunca se toman del formulario.
  if (datos.proveedor !== undefined && datos.proveedor !== null && datos.proveedor !== '') idValido(datos.proveedor);
  const solicitud = huella([String(usuario._id), datos.preliquidacion, idDe(datos.proveedor), datos.numero, datos.fecha_emision, datos.fecha_vencimiento, datos.impuesto, datos.detraccion ?? 0, datos.observaciones || '']);
  return Cuenta.db.transaction(async session => {
    const anterior = await Cuenta.findOne({ clave_alta: llave }).select('+huella_solicitud').session(session);
    if (anterior) {
      if (anterior.huella_solicitud !== solicitud) throw fallo(409, 'Esta clave ya fue utilizada con otros datos.');
      return { cuenta: String(anterior._id), repetida: true };
    }
    const pre = await fuente(datos.preliquidacion, session);
    version(Number(pre.__v || 0), datos.version);
    // El proveedor se elige entre los aprobados; su costo sale de la preliquidación.
    // Con un solo proveedor, lo enviado por el formulario se ignora; con varios,
    // solo sirve para elegir uno de los aprobados.
    const costos = costosPorProveedor(pre);
    const pedido = idDe(datos.proveedor);
    if (!pedido && costos.length > 1) throw fallo(400, 'Seleccione a qué proveedor corresponde el comprobante.');
    const fila = costos.length === 1 ? costos[0] : costos.find(c => c.referencia === pedido);
    if (!fila) throw fallo(409, 'El proveedor no forma parte de la preliquidación aprobada.');
    if (!(fila.costo > 0)) throw fallo(409, 'Este proveedor no tiene un costo aprobado por pagar.');
    if (await Cuenta.exists({ preliquidacion: pre._id, 'proveedor.referencia': fila.referencia }).session(session)) throw fallo(409, 'Este proveedor ya tiene una cuenta por pagar para esta preliquidación.');
    const entidad = await Entidad.findById(fila.referencia).session(session);
    if (!entidad || !entidad.tipo.some(t => ['PROVEEDOR', 'SUBPROVEEDOR'].includes(t))) throw fallo(409, 'El proveedor aprobado debe existir en el maestro de proveedores.');
    const proveedor = { referencia: entidad._id, documento: fila.documento || entidad.documento, razon_social: fila.razon_social || entidad.razon_social };
    const cuenta = new Cuenta({ preliquidacion: pre._id, operacion: pre.operacion._id, cotizacion: pre.cotizacion, proveedor,
      orden: pre.datos_base?.numero_orden_servicio || '', revision_aprobada: pre.revision || 1, usuario: usuario._id,
      clave_alta: llave, huella_solicitud: solicitud, ...documentoCuenta(datos, fila.costo) });
    // Crear cuenta y reabrir escriben la misma preliquidación: la segunda
    // transacción vuelve a comprobar que la aprobación siga siendo válida.
    await Preliquidacion.updateOne({ _id: pre._id }, { $inc: { revision_pagos: 1 } }, { session });
    await cuenta.save({ session });
    await registrarCambio(Cuenta, null, cuenta.toObject(), session, { accion: 'REGISTRAR_CUENTA_PROVEEDOR' });
    return { cuenta: String(cuenta._id), repetida: false };
  });
}
async function resumenPorCuentas(ids, session = null) {
  const consulta = Pago.aggregate([
    { $match: { cuenta: { $in: ids.map(id => new mongoose.Types.ObjectId(String(id))) } } },
    { $group: { _id: { cuenta: '$cuenta', clase: '$clase' }, centimos: { $sum: { $cond: [{ $eq: ['$tipo', 'ANULACION'] }, { $multiply: ['$monto_centimos', -1] }, '$monto_centimos'] } } } },
  ]);
  if (session) consulta.session(session);
  const mapa = new Map();
  for (const fila of await consulta) {
    const id = String(fila._id.cuenta);
    const total = mapa.get(id) || { proveedor_centimos: 0, detraccion_centimos: 0 };
    total[fila._id.clase === 'DETRACCION' ? 'detraccion_centimos' : 'proveedor_centimos'] = fila.centimos;
    mapa.set(id, total);
  }
  return mapa;
}
function cuentaParaRespuesta(cuenta, resumen) {
  return { id: String(cuenta._id), proveedor: cuenta.proveedor, orden: cuenta.orden, numero: cuenta.numero, moneda: cuenta.moneda,
    preliquidacion: String(cuenta.preliquidacion), revision_aprobada: cuenta.revision_aprobada, version: cuenta.version,
    fecha_emision: cuenta.fecha_emision, fecha_vencimiento: cuenta.fecha_vencimiento, observaciones: cuenta.observaciones, ...saldoCuenta(cuenta, resumen) };
}
async function listar({ usuario }) {
  exigir(usuario, PERMISOS.PAGOS_PROVEEDORES_VER);
  const cuentas = await Cuenta.find().sort({ fecha_vencimiento: 1, _id: -1 }).lean();
  const resumenes = await resumenPorCuentas(cuentas.map(c => c._id));
  const filas = cuentas.map(c => cuentaParaRespuesta(c, resumenes.get(String(c._id))));
  // Una preliquidación puede tener varios proveedores: se listan los que aún
  // no tienen cuenta registrada.
  const registradas = new Set(cuentas.map(c => `${c.preliquidacion}:${idDe(c.proveedor?.referencia)}`));
  const pendientes = await Preliquidacion.find({ estado: 'APROBADA', 'resumen.costo_final': { $gt: 0 } })
    .populate({ path: 'operacion', populate: { path: 'proveedor' } }).sort({ updatedAt: -1 }).lean();
  const pendientesRegistro = pendientes
    .filter(p => p.operacion && ['FINALIZADA', 'CERRADA'].includes(p.operacion.estado) && (p.flujo_aprobacion !== 1 || (p.aprobado_por && p.fecha_aprobacion && p.revision_aprobada === p.revision)))
    .flatMap(p => {
      const costos = costosPorProveedor(p);
      return costos.filter(c => c.costo > 0 && !registradas.has(`${p._id}:${c.referencia}`)).map(c => origenParaRespuesta(p, c, costos.length));
    });
  const suma = lista => Math.round(lista.reduce((t, c) => t + Math.round(c.saldo * 100), 0)) / 100;
  return { cuentas: filas, pendientes_registro: pendientesRegistro,
    resumen: { saldo: suma(filas), vencido: suma(filas.filter(c => c.vencida)), cuentas_pendientes: filas.filter(c => c.saldo > 0).length,
      cuentas_pagadas: filas.filter(c => c.saldo === 0).length, aplicado: Math.round(filas.reduce((t,c) => t + Math.round(c.aplicado * 100), 0)) / 100 } };
}
async function registrarPago({ cuentaId, datos, usuario }) {
  exigir(usuario, PERMISOS.PAGOS_PROVEEDORES_GESTIONAR);
  await prepararModelos();
  const llave = clave(datos);
  const banco = texto(datos.banco, 'Banco o medio de pago', 100, true);
  const referencia = texto(datos.referencia, 'Referencia de operación', 120, true);
  const observaciones = texto(datos.observaciones, 'Observaciones');
  const sustento = validarSustento(datos.sustento);
  const solicitud = huella([String(usuario._id), cuentaId, datos.clase, datos.monto, datos.fecha, banco, referencia, observaciones, sustento.sustento_sha256 || '']);
  return Cuenta.db.transaction(async session => {
    const cuenta = await cargarCuenta(cuentaId, session);
    const anterior = await Pago.findOne({ cuenta: cuenta._id, clave_idempotencia: llave }).select('+huella_solicitud').session(session);
    if (anterior) {
      if (anterior.huella_solicitud !== solicitud) throw fallo(409, 'Esta clave ya fue utilizada con otros datos.');
      return { movimiento: String(anterior._id), cuenta: String(cuenta._id), repetida: true };
    }
    version(cuenta.version, datos.version);
    const resumen = (await resumenPorCuentas([cuenta._id], session)).get(String(cuenta._id));
    const monto = validarPago(cuenta, resumen, datos);
    const duplicados = await Pago.find({ cuenta: cuenta._id, tipo: 'PAGO', clase: datos.clase, banco_clave: banco.toUpperCase(), referencia_clave: referencia.toUpperCase() }).select('_id').session(session);
    const anulados = new Set((await Pago.distinct('revierte_a', { revierte_a: { $in: duplicados.map(p => p._id) } }, { session })).map(String));
    if (duplicados.some(p => !anulados.has(String(p._id)))) throw fallo(409, 'Ya existe un pago vigente con este banco y referencia.');
    const movimiento = new Pago({ cuenta: cuenta._id, referencia_factura: cuenta.numero, tipo: 'PAGO', clase: datos.clase, monto_centimos: monto,
      fecha: datos.fecha, banco, referencia, banco_clave: banco.toUpperCase(), referencia_clave: referencia.toUpperCase(), usuario: usuario._id,
      clave_idempotencia: llave, huella_solicitud: solicitud, observaciones, ...sustento });
    await Cuenta.updateOne({ _id: cuenta._id }, { $inc: { version: 1 } }, { session });
    await movimiento.save({ session });
    await registrarCambio(Pago, null, movimiento.toObject(), session, { accion: 'REGISTRAR_PAGO_PROVEEDOR' });
    return { movimiento: String(movimiento._id), cuenta: String(cuenta._id), repetida: false };
  });
}
async function anularPago({ pagoId, datos, usuario }) {
  exigir(usuario, PERMISOS.PAGOS_PROVEEDORES_ANULAR);
  await prepararModelos();
  idValido(pagoId);
  const llave = clave(datos);
  const motivo = texto(datos.motivo, 'Detalle de la corrección', 500, true);
  if (motivo.length < 5 || !['DUPLICADO', 'DATOS_INCORRECTOS', 'NO_REALIZADO'].includes(datos.causa_anulacion)) throw fallo(400, 'Seleccione una causa de corrección y explique el motivo (5 a 500 caracteres).');
  const solicitud = huella([String(usuario._id), pagoId, datos.causa_anulacion, motivo]);
  return Cuenta.db.transaction(async session => {
    const original = await Pago.findById(pagoId).session(session);
    if (!original) throw fallo(404, 'El registro de pago no existe.');
    if (original.tipo !== 'PAGO') throw fallo(409, 'Este movimiento ya es una anulación.');
    const cuenta = await cargarCuenta(original.cuenta, session);
    const anterior = await Pago.findOne({ cuenta: cuenta._id, clave_idempotencia: llave }).select('+huella_solicitud').session(session);
    if (anterior) {
      if (anterior.huella_solicitud !== solicitud) throw fallo(409, 'Esta clave ya fue utilizada con otros datos.');
      return { movimiento: String(anterior._id), cuenta: String(cuenta._id), repetida: true };
    }
    version(cuenta.version, datos.version);
    if (await Pago.exists({ revierte_a: original._id }).session(session)) throw fallo(409, 'Este registro ya fue anulado.');
    const movimiento = new Pago({ cuenta: cuenta._id, referencia_factura: original.referencia_factura, tipo: 'ANULACION', clase: original.clase, monto_centimos: original.monto_centimos,
      fecha: hoyLima(), banco: original.banco, referencia: original.referencia, causa_anulacion: datos.causa_anulacion, motivo, revierte_a: original._id,
      usuario: usuario._id, clave_idempotencia: llave, huella_solicitud: solicitud });
    await Cuenta.updateOne({ _id: cuenta._id }, { $inc: { version: 1 } }, { session });
    await movimiento.save({ session });
    await registrarCambio(Pago, null, movimiento.toObject(), session, { accion: 'ANULAR_PAGO_PROVEEDOR', motivo });
    return { movimiento: String(movimiento._id), cuenta: String(cuenta._id), repetida: false };
  });
}
async function corregirCuenta({ cuentaId, datos, usuario }) {
  exigir(usuario, PERMISOS.PAGOS_PROVEEDORES_GESTIONAR);
  await prepararModelos();
  const motivo = texto(datos.motivo, 'Motivo de la corrección', 500, true);
  if (motivo.length < 5) throw fallo(400, 'Explique el motivo de la corrección (5 a 500 caracteres).');
  return Cuenta.db.transaction(async session => {
    const cuenta = await cargarCuenta(cuentaId, session);
    version(cuenta.version, datos.version);
    const resumen = (await resumenPorCuentas([cuenta._id], session)).get(String(cuenta._id));
    if (saldoCuenta(cuenta, resumen).aplicado > 0) throw fallo(409, 'Hay pagos vigentes. Corrija primero sus registros antes de cambiar el comprobante.');
    const anterior = cuenta.toObject();
    Object.assign(cuenta, documentoCuenta(datos, cuenta.subtotal_centimos / 100));
    cuenta.version += 1;
    await cuenta.save({ session });
    await registrarCambio(Cuenta, anterior, cuenta.toObject(), session, { accion: 'CORREGIR_CUENTA_PROVEEDOR', motivo });
    return { cuenta: String(cuenta._id) };
  });
}
async function consultar({ cuentaId, antes, usuario }) {
  exigir(usuario, PERMISOS.PAGOS_PROVEEDORES_VER);
  const cuenta = await cargarCuenta(cuentaId);
  const filtro = { cuenta: cuenta._id };
  if (antes) { idValido(antes); filtro._id = { $lt: new mongoose.Types.ObjectId(antes) }; }
  const resumen = (await resumenPorCuentas([cuenta._id])).get(String(cuenta._id));
  const filas = await Pago.find(filtro).populate('usuario', 'nombre email').sort({ _id: -1 }).limit(31).lean();
  const pagina = filas.slice(0,30);
  const anulados = new Set((await Pago.distinct('revierte_a', { revierte_a: { $in: pagina.map(p => p._id) } })).map(String));
  return { cuenta: cuentaParaRespuesta(cuenta, resumen), movimientos: pagina.map(p => ({ ...p, monto: p.monto_centimos / 100, anulado: anulados.has(String(p._id)),
    puede_anular: tienePermiso(usuario.rol, PERMISOS.PAGOS_PROVEEDORES_ANULAR) && p.tipo === 'PAGO' && !anulados.has(String(p._id)) })), siguiente: filas.length > 30 ? String(pagina.at(-1)._id) : null };
}
module.exports = { crearCuenta, listar, consultar, corregirCuenta, registrarPago, anularPago, resumenPorCuentas, _internals: { costosPorProveedor, origenParaRespuesta } };
