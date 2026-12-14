const mongoose = require("mongoose");
const Cotizacion = require("../models/cotizacionModel");
const Factura = require("../models/facturaModel");
const auditoria = require("../services/auditoriaService");
const {
  ESTADOS_FACTURA_SIN_EFECTO,
  condicionActual,
  motivoBloqueo,
  puedeCambiarCondicion,
  validarCambioCondicion,
} = require("../services/condicionPagoServicioService");

function responderError(res, error, mensaje) {
  return res.status(error?.status || 500).json({ mensaje: error?.status ? error.message : mensaje });
}

function filtroVisible(id, usuario) {
  const filtro = { _id: id, eliminada: { $ne: true } };
  if (String(usuario?.rol || "").toUpperCase() === "VENDEDOR") filtro.vendedor = usuario._id;
  return filtro;
}

const contarFacturasEmitidas = (cotizacionId, session) => {
  const consulta = Factura.countDocuments({ cotizacion: cotizacionId, estado: { $nin: ESTADOS_FACTURA_SIN_EFECTO } });
  return session ? consulta.session(session) : consulta;
};

// GET /api/servicios/:id/condicion-pago
exports.obtener = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ mensaje: "Identificador no válido." });
    const cotizacion = await Cotizacion.findOne(filtroVisible(req.params.id, req.usuario))
      .select("condicion_pago dias_credito vendedor archivada eliminada").lean();
    if (!cotizacion) return res.status(404).json({ mensaje: "El servicio no existe o no está disponible para su cuenta." });
    const bloqueo = motivoBloqueo({ cotizacion, facturasEmitidas: await contarFacturasEmitidas(cotizacion._id) });
    return res.json({
      ...condicionActual(cotizacion),
      puede_cambiar: puedeCambiarCondicion(req.usuario, cotizacion) && !bloqueo,
      motivo_bloqueo: puedeCambiarCondicion(req.usuario, cotizacion) ? bloqueo : "Su rol no puede cambiar la condición de pago.",
    });
  } catch (error) {
    return responderError(res, error, "No fue posible consultar la condición de pago.");
  }
};

// POST /api/servicios/:id/condicion-pago { condicion_pago, dias_credito, motivo }
exports.cambiar = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ mensaje: "Identificador no válido." });
    const datos = validarCambioCondicion(req.body || {});
    const resultado = await Cotizacion.db.transaction(async (session) => {
      const cotizacion = await Cotizacion.findOne(filtroVisible(req.params.id, req.usuario)).session(session);
      if (!cotizacion) throw Object.assign(new Error("El servicio no existe o no está disponible para su cuenta."), { status: 404 });
      if (!puedeCambiarCondicion(req.usuario, cotizacion)) throw Object.assign(new Error("Su rol no puede cambiar la condición de pago."), { status: 403 });
      // Se vuelve a comprobar dentro de la transacción por si se facturó mientras tanto.
      const bloqueo = motivoBloqueo({ cotizacion, facturasEmitidas: await contarFacturasEmitidas(cotizacion._id, session) });
      if (bloqueo) throw auditoria.errorConflicto(bloqueo);
      const actual = condicionActual(cotizacion);
      if (actual.condicion_pago === datos.condicion_pago && actual.dias_credito === datos.dias_credito) {
        throw Object.assign(new Error("La condición de pago ya tiene ese valor."), { status: 400 });
      }
      cotizacion.condicion_pago = datos.condicion_pago;
      cotizacion.dias_credito = datos.dias_credito;
      // El motivo queda en Historial y auditoría (módulo Cotizaciones).
      await auditoria.guardarConAuditoria(cotizacion, { session, motivo: datos.motivo });
      return condicionActual(cotizacion);
    });
    const texto = resultado.condicion_pago === "CREDITO" ? `Crédito a ${resultado.dias_credito} días` : "Contado";
    return res.json({ mensaje: `Condición de pago actualizada: ${texto}.`, ...resultado });
  } catch (error) {
    return responderError(res, error, "No fue posible cambiar la condición de pago.");
  }
};
