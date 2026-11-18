const mongoose = require("mongoose");
const Preliquidacion = require("../models/preliquidacionModel");
const Factura = require("../models/facturaModel");
const CuentaProveedor = require("../models/cuentaProveedorModel");
const flujo = require("../services/preliquidacionWorkflowService");

async function respuesta(id, usuario) {
  const documento = await Preliquidacion.findById(id)
    .populate({ path: "operacion", populate: [{ path: "cotizacion", populate: { path: "cliente" } }, { path: "proveedor" }] })
    .populate("responsable", "nombre email rol").populate("aprobado_por", "nombre email rol")
    .populate("presentado_por", "nombre email rol").populate("revisado_por", "nombre email rol");
  const facturada = Boolean(await Factura.exists({ preliquidacion: id }));
  const cuenta_proveedor = Boolean(await CuentaProveedor.exists({ preliquidacion: id }));
  return { ...documento.toObject(), version: Number(documento.__v || 0), facturada, cuenta_proveedor, acciones: flujo.accionesPreliquidacion(documento, usuario, facturada, cuenta_proveedor), lectura_operativa: flujo.estadoLecturaOperativa(documento, usuario) };
}

function controlador(accion) {
  return async (req, res) => {
    try {
      if (accion !== "crear" && !mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ mensaje: "La preliquidación no es válida." });
      const datos = { id: req.params.id, datos: req.body || {}, usuario: req.usuario };
      const id = accion === "crear" ? await flujo.crear(datos) : accion === "actualizar" ? await flujo.modificar(datos) : accion === "confirmarLecturaOperativa" ? await flujo.confirmarLecturaOperativa({ id: datos.id, version: req.body?.version, huella: req.body?.huella, usuario: req.usuario }) :
        await flujo.transicionar({ id: datos.id, accion, version: req.body?.version, motivo: req.body?.motivo, usuario: req.usuario });
      const mensajes = { crear: "Borrador creado. Envíelo a revisión cuando termine los ajustes.", actualizar: "Preliquidación guardada.", confirmarLecturaOperativa: "Lectura operativa confirmada.", presentar: "Preliquidación enviada a revisión.", aprobar: "Preliquidación aprobada por el usuario autenticado.", observar: "Preliquidación observada. El preparador puede corregirla y volver a enviarla.", reabrir: "Preliquidación reabierta como borrador. Requerirá una nueva aprobación." };
      return res.status(accion === "crear" ? 201 : 200).json({ mensaje: mensajes[accion], preliquidacion: await respuesta(id, req.usuario) });
    } catch (error) {
      if (error.code === 11000) return res.status(409).json({ mensaje: "La operación ya tiene una preliquidación." });
      return res.status(error.status || (error.name === "VersionError" ? 409 : error.name === "ValidationError" || error.name === "CastError" ? 400 : 500))
        .json({ mensaje: error.status || ["ValidationError", "VersionError", "CastError"].includes(error.name) ? error.message : "No fue posible guardar la preliquidación y su auditoría." });
    }
  };
}

for (const accion of ["crear", "actualizar", "confirmarLecturaOperativa", "presentar", "aprobar", "observar", "reabrir"]) exports[accion] = controlador(accion);
