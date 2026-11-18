const { accionesPreliquidacion, estadoLecturaOperativa } = require("../services/preliquidacionWorkflowService");
const mongoose = require("mongoose");

const Cotizacion = require("../models/cotizacionModel");
const Preliquidacion = require("../models/preliquidacionModel");
const Operacion = require("../models/operacionModel");
const Factura = require("../models/facturaModel");
const CuentaProveedor = require("../models/cuentaProveedorModel");

const texto = (valor) =>
  typeof valor === "string" ? valor.trim() : "";

const estadosPermitidos = [
  "BORRADOR",
  "PENDIENTE",
  "OBSERVADA",
  "APROBADA",
];

const validarId = (id, campo) => {
  if (!mongoose.isValidObjectId(id)) {
    const error = new Error(`${campo} no es válido.`);
    error.status = 400;
    throw error;
  }
};

const popularOperacion = (consulta) =>
  consulta
    .populate({
      path: "cotizacion",
      populate: {
        path: "cliente",
      },
    })
    .populate("proveedor")
    .populate("responsable");

const popularPreliquidacion = (consulta) =>
  consulta
    .populate({
      path: "operacion",
      populate: [
        {
          path: "cotizacion",
          populate: { path: "cliente" },
        },
        { path: "proveedor" },
      ],
    })
    .populate("responsable", "nombre email rol")
    .populate("aprobado_por", "nombre email rol")
    .populate("presentado_por", "nombre email rol")
    .populate("revisado_por", "nombre email rol");

function preliquidacionParaRespuesta(preliquidacion, usuario, facturada, cuentaProveedor = false) {
  const datos = preliquidacion?.toObject?.() || preliquidacion;
  return {
    ...datos,
    version: Number(datos.__v || 0),
    facturada,
    cuenta_proveedor: cuentaProveedor,
    acciones: accionesPreliquidacion(datos, usuario, facturada, cuentaProveedor),
    lectura_operativa: estadoLecturaOperativa(datos, usuario),
  };
}

function responderError(res, error, mensajePredeterminado) {
  console.error(mensajePredeterminado, error);

  if (error?.code === 11000) {
    return res.status(409).json({
      mensaje: "La operación ya tiene una preliquidación registrada.",
    });
  }

  return res.status(error?.status || 400).json({
    mensaje: error?.message || mensajePredeterminado,
  });
}

exports.listarOperacionesDisponibles = async (req, res) => {
  try {
    const operacionesOcupadas = await Preliquidacion.distinct("operacion");

    const operaciones = await popularOperacion(
      Operacion.find({
        estado: { $in: ["FINALIZADA", "CERRADA"] },
        _id: { $nin: operacionesOcupadas },
        cotizacion: { $in: await Cotizacion.distinct("_id") },
      }).sort({ fecha_cierre: -1, createdAt: -1 })
    );

    return res.status(200).json(operaciones);
  } catch (error) {
    return responderError(
      res,
      error,
      "No fue posible cargar las operaciones disponibles."
    );
  }
};

exports.listar = async (req, res) => {
  try {
    const filtro = {};
    filtro.cotizacion = {
      $in: await Cotizacion.distinct("_id"),
    };

    if (req.query.estado) {
      const estado = texto(req.query.estado).toUpperCase();
      if (estadosPermitidos.includes(estado)) {
        filtro.estado = estado;
      }
    }

    const preliquidaciones = await popularPreliquidacion(
      Preliquidacion.find(filtro).sort({ updatedAt: -1 })
    );

    const facturadas = new Set((await Factura.distinct("preliquidacion", { preliquidacion: { $in: preliquidaciones.map(p => p._id) } })).map(String));
    const conCuenta = new Set((await CuentaProveedor.distinct('preliquidacion', { preliquidacion: { $in: preliquidaciones.map(p => p._id) } })).map(String));
    return res.status(200).json(preliquidaciones.map(p => preliquidacionParaRespuesta(p, req.usuario, facturadas.has(String(p._id)), conCuenta.has(String(p._id)))));
  } catch (error) {
    return responderError(
      res,
      error,
      "No fue posible listar las preliquidaciones."
    );
  }
};

exports.obtenerPorId = async (req, res) => {
  try {
    validarId(req.params.id, "La preliquidación");

    const preliquidacion = await popularPreliquidacion(
      Preliquidacion.findById(req.params.id)
    );

    if (!preliquidacion || !preliquidacion.operacion?.cotizacion) {
      return res.status(404).json({
        mensaje: "La preliquidación no existe.",
      });
    }

    return res.status(200).json(
      preliquidacionParaRespuesta(preliquidacion, req.usuario, Boolean(await Factura.exists({ preliquidacion: preliquidacion._id })), Boolean(await CuentaProveedor.exists({ preliquidacion: preliquidacion._id })))
    );
  } catch (error) {
    return responderError(
      res,
      error,
      "No fue posible consultar la preliquidación."
    );
  }
};

Object.assign(exports, require("./preliquidacionWorkflowController"));
