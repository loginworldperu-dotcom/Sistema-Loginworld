const crypto = require("node:crypto");
const mongoose = require("mongoose");
const Cobro = require("../models/cobroModel");
const Factura = require("../models/facturaModel");
const { registrarCambio } = require("./auditoriaService");
const { tienePermiso, PERMISOS } = require("./authService");
const { aCentimos, hoyLima, validarFecha, validarSustento, saldoFactura, esFacturaCobrable, fallo } = require("./cobroCalculoService");
const { condicionesCuenta, validarImportePactado, validarCausaAnulacion } = require("./condicionesCobroService");

function texto(valor, campo, maximo, obligatorio = false) {
  const salida = typeof valor === "string" ? valor.trim() : "";
  if ((obligatorio && !salida) || salida.length > maximo) throw fallo(400, `${campo}: complete un valor de hasta ${maximo} caracteres.`);
  return salida;
}

function exigir(usuario, permiso) {
  if (!usuario?._id) throw fallo(401, "Debe iniciar sesión.");
  if (!tienePermiso(usuario.rol, permiso)) throw fallo(403, "No tiene permiso para gestionar cobros.");
}

function clave(datos) {
  if (typeof datos.clave_idempotencia !== "string" || !/^[A-Za-z0-9_-]{16,80}$/.test(datos.clave_idempotencia)) throw fallo(400, "La solicitud debe incluir una clave válida para evitar duplicados.");
  return datos.clave_idempotencia;
}

function version(factura, esperada) {
  if (!Number.isInteger(esperada) || esperada < 0) throw fallo(400, "Debe indicar la versión de la cuenta.");
  if (esperada !== Number(factura.revision_cobranza || 0)) throw fallo(409, "El saldo cambió. Actualice los movimientos antes de registrar la operación.");
}

async function cargarFactura(id, session) {
  if (!mongoose.isValidObjectId(id)) throw fallo(400, "La factura no es válida.");
  const factura = await Factura.findById(id).select("+revision_cobranza").session(session);
  if (!factura) throw fallo(404, "La factura no existe.");
  if (!esFacturaCobrable(factura)) throw fallo(409, "Solo se registran cobros de facturas aceptadas en producción o aceptadas con observaciones.");
  if (factura.comprobante.moneda !== "PEN") throw fallo(409, "La moneda de esta cuenta no está habilitada.");
  return factura;
}

async function resumenPorFacturas(ids, session = null) {
  const pipeline = Cobro.aggregate([
    { $match: { factura: { $in: ids.map(id => new mongoose.Types.ObjectId(String(id))) } } },
    { $group: { _id: { factura: "$factura", clase: "$clase" }, centimos: { $sum: { $cond: [{ $eq: ["$tipo", "REVERSO"] }, { $multiply: ["$monto_centimos", -1] }, "$monto_centimos"] } } } },
  ]);
  if (session) pipeline.session(session);
  const resultados = new Map();
  for (const fila of await pipeline) {
    const id = String(fila._id.factura);
    const total = resultados.get(id) || { abonos_centimos: 0, detracciones_centimos: 0 };
    total[fila._id.clase === "DETRACCION" ? "detracciones_centimos" : "abonos_centimos"] = fila.centimos;
    resultados.set(id, total);
  }
  return resultados;
}

function cuenta(factura, resumen) {
  return { id: String(factura._id), numero: factura.numero, cliente: factura.cliente?.razon_social || "Cliente no identificado", moneda: factura.comprobante.moneda,
    version: Number(factura.revision_cobranza || 0), fecha_emision: factura.comprobante.fecha_emision, forma_pago: factura.comprobante.forma_pago,
    detraccion_esperada: factura.detraccion?.aplica ? Number(factura.detraccion.monto || 0) : 0, ...saldoFactura(factura, resumen), ...condicionesCuenta(factura, resumen) };
}

async function registrar({ facturaId, datos, usuario }) {
  exigir(usuario, PERMISOS.COBROS_GESTIONAR);
  const idempotencia = clave(datos);
  if (!["ABONO", "DETRACCION"].includes(datos.clase)) throw fallo(400, "Seleccione abono o depósito de detracción.");
  const centimos = aCentimos(datos.monto);
  const banco = texto(datos.banco, "Banco", 100, true);
  const referencia = texto(datos.referencia, "Referencia de operación", 120, true);
  const observaciones = texto(datos.observaciones, "Observaciones", 500);
  const sustento = validarSustento(datos.sustento);
  const huella = crypto.createHash("sha256").update(JSON.stringify([String(usuario._id), facturaId, datos.clase, centimos, datos.fecha, banco, referencia, observaciones, sustento.sustento_sha256 || ""])).digest("hex");
  return Factura.db.transaction(async session => {
    const factura = await cargarFactura(facturaId, session);
    const anterior = await Cobro.findOne({ factura: factura._id, clave_idempotencia: idempotencia }).select("+huella_solicitud").session(session);
    if (anterior) {
      if (anterior.huella_solicitud !== huella) throw fallo(409, "Esta clave ya fue utilizada con otros datos.");
      return { movimiento: String(anterior._id), repetida: true };
    }
    version(factura, datos.version);
    validarFecha(datos.fecha, factura.comprobante.fecha_emision);
    const duplicados = await Cobro.find({ factura: factura._id, tipo: "COBRO", clase: datos.clase, banco_clave: banco.toUpperCase(), referencia_clave: referencia.toUpperCase() }).select("_id").session(session);
    const corregidos = new Set((await Cobro.distinct("revierte_a", { revierte_a: { $in: duplicados.map(c => c._id) } }, { session })).map(String));
    if (duplicados.some(c => !corregidos.has(String(c._id)))) throw fallo(409, "Ya existe un cobro vigente con ese banco y referencia para esta factura.");
    const resumen = (await resumenPorFacturas([factura._id], session)).get(String(factura._id));
    const saldo = saldoFactura(factura, resumen);
    if (centimos > Math.round(saldo.saldo * 100)) throw fallo(409, "El importe supera el saldo pendiente de la factura.");
    validarImportePactado(factura, resumen, datos.clase, centimos);
    if (datos.clase === "DETRACCION" && (!factura.detraccion?.aplica || centimos + Number(resumen?.detracciones_centimos || 0) > Math.round(Number(factura.detraccion.monto || 0) * 100))) {
      throw fallo(409, "El depósito supera la detracción pendiente o la factura no tiene detracción.");
    }
    const movimiento = new Cobro({ factura: factura._id, referencia_factura: factura.numero, tipo: "COBRO", clase: datos.clase, monto_centimos: centimos, moneda: factura.comprobante.moneda,
      fecha: datos.fecha, banco, referencia, banco_clave: banco.toUpperCase(), referencia_clave: referencia.toUpperCase(), observaciones, usuario: usuario._id, clave_idempotencia: idempotencia, huella_solicitud: huella, ...sustento });
    await Factura.updateOne({ _id: factura._id }, { $inc: { revision_cobranza: 1 } }, { session });
    await movimiento.save({ session });
    await registrarCambio(Cobro, null, movimiento.toObject(), session, { accion: "REGISTRAR_COBRO" });
    return { movimiento: String(movimiento._id), repetida: false };
  });
}

async function revertir({ cobroId, datos, usuario }) {
  exigir(usuario, PERMISOS.COBROS_REVERTIR);
  if (!mongoose.isValidObjectId(cobroId)) throw fallo(400, "El movimiento no es válido.");
  const idempotencia = clave(datos);
  const motivo = texto(datos.motivo, "Motivo", 500, true);
  const causa_anulacion = validarCausaAnulacion(datos.causa_anulacion);
  if (motivo.length < 5) throw fallo(400, "El motivo debe tener entre 5 y 500 caracteres.");
  const huella = crypto.createHash("sha256").update(JSON.stringify([String(usuario._id), cobroId, causa_anulacion, motivo])).digest("hex");
  return Factura.db.transaction(async session => {
    const original = await Cobro.findById(cobroId).session(session);
    if (!original) throw fallo(404, "El cobro no existe.");
    if (original.tipo !== "COBRO") throw fallo(409, "Este movimiento ya es una anulación. Registre un nuevo cobro correcto si corresponde.");
    const factura = await cargarFactura(original.factura, session);
    const anterior = await Cobro.findOne({ factura: factura._id, clave_idempotencia: idempotencia }).select("+huella_solicitud").session(session);
    if (anterior) {
      if (anterior.huella_solicitud !== huella) throw fallo(409, "Esta clave ya fue utilizada con otros datos.");
      return { movimiento: String(anterior._id), repetida: true };
    }
    version(factura, datos.version);
    if (await Cobro.exists({ revierte_a: original._id }).session(session)) throw fallo(409, "Este registro de cobro ya fue anulado.");
    const movimiento = new Cobro({ factura: factura._id, referencia_factura: factura.numero, tipo: "REVERSO", clase: original.clase, monto_centimos: original.monto_centimos,
      moneda: original.moneda, fecha: hoyLima(), banco: original.banco, referencia: original.referencia, motivo, causa_anulacion, revierte_a: original._id,
      usuario: usuario._id, clave_idempotencia: idempotencia, huella_solicitud: huella });
    await Factura.updateOne({ _id: factura._id }, { $inc: { revision_cobranza: 1 } }, { session });
    await movimiento.save({ session });
    await registrarCambio(Cobro, null, movimiento.toObject(), session, { accion: "REVERTIR_COBRO", motivo });
    return { movimiento: String(movimiento._id), repetida: false };
  });
}

async function consultar({ facturaId, antes, usuario }) {
  exigir(usuario, PERMISOS.COBROS_VER);
  const factura = await cargarFactura(facturaId, null);
  const filtro = { factura: factura._id };
  if (antes) {
    if (typeof antes !== "string" || !/^[a-f\d]{24}$/i.test(antes)) throw fallo(400, "El cursor no es válido.");
    filtro._id = { $lt: new mongoose.Types.ObjectId(antes) };
  }
  const resumen = (await resumenPorFacturas([factura._id])).get(String(factura._id));
  const filas = await Cobro.find(filtro).populate("usuario", "nombre email").sort({ _id: -1 }).limit(31).lean();
  const pagina = filas.slice(0, 30);
  const revertidos = new Set((await Cobro.distinct("revierte_a", { revierte_a: { $in: pagina.map(m => m._id) } })).map(String));
  const movimientos = pagina.map(m => ({ ...m, monto: m.monto_centimos / 100, revertido: revertidos.has(String(m._id)),
    puede_revertir: tienePermiso(usuario.rol, PERMISOS.COBROS_REVERTIR) && m.tipo === "COBRO" && !revertidos.has(String(m._id)) }));
  return { factura: cuenta(factura, resumen), movimientos, siguiente: filas.length > 30 ? String(pagina.at(-1)._id) : null };
}

module.exports = { registrar, revertir, consultar, resumenPorFacturas, cuenta };
