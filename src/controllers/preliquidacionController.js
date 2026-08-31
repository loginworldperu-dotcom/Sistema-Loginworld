const mongoose = require("mongoose");

const Preliquidacion = require("../models/preliquidacionModel");
const Operacion = require("../models/operacionModel");

const texto = (valor) =>
  typeof valor === "string" ? valor.trim() : "";

const numeroNoNegativo = (valor, valorPredeterminado = 0) => {
  const numero = Number(valor);
  return Number.isFinite(numero) && numero >= 0
    ? numero
    : valorPredeterminado;
};

const estadosPermitidos = [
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

const normalizarAjustes = (ajustes) =>
  (Array.isArray(ajustes) ? ajustes : [])
    .map((ajuste) => ({
      concepto: texto(ajuste?.concepto),
      descripcion: texto(ajuste?.descripcion),
      naturaleza:
        ajuste?.naturaleza === "DESCUENTO"
          ? "DESCUENTO"
          : "CARGO",
      cantidad: numeroNoNegativo(ajuste?.cantidad, 1),
      precio_unitario: numeroNoNegativo(ajuste?.precio_unitario),
      aplica_cliente: Boolean(ajuste?.aplica_cliente),
      aplica_proveedor: Boolean(ajuste?.aplica_proveedor),
    }))
    .filter(
      (ajuste) =>
        ajuste.concepto &&
        (ajuste.aplica_cliente || ajuste.aplica_proveedor)
    );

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
    .populate("responsable")
    .populate("aprobado_por");

function resumenEntidad(entidad) {
  return {
    referencia: entidad?._id || null,
    documento: texto(entidad?.documento),
    razon_social: texto(entidad?.razon_social),
  };
}

function construirDatosBase(operacion) {
  const cotizacion = operacion.cotizacion || {};
  const ventaCotizada = numeroNoNegativo(
    cotizacion.valores?.cliente?.subtotal
  );
  const costoCotizado = numeroNoNegativo(
    cotizacion.valores?.proveedor?.subtotal
  );

  return {
    numero_orden_servicio:
      texto(cotizacion.numero_orden_servicio) ||
      texto(operacion.datos_cotizados?.numero_orden_servicio),
    numero_cotizacion:
      texto(cotizacion.numero_cotizacion) ||
      texto(operacion.datos_cotizados?.numero_cotizacion),
    tipo_servicio:
      texto(cotizacion.servicio?.tipo_servicio) ||
      texto(operacion.datos_cotizados?.tipo_servicio),
    origen: texto(cotizacion.ruta?.punto_inicio),
    destino: texto(cotizacion.ruta?.punto_final),
    fecha_inicio: operacion.fechas?.inicio || null,
    fecha_fin: operacion.fechas?.fin || null,
    horas_extra: numeroNoNegativo(operacion.horas_extra),
    incidencias: Array.isArray(operacion.incidencias)
      ? operacion.incidencias.length
      : 0,
    venta_cotizada: ventaCotizada,
    costo_cotizado: costoCotizado,
    margen_cotizado: ventaCotizada - costoCotizado,
  };
}

function preliquidacionParaRespuesta(preliquidacion) {
  const datos = preliquidacion?.toObject?.() || preliquidacion;
  const operacion = datos?.operacion;
  const cantidadIncidencias = Array.isArray(operacion?.incidencias)
    ? operacion.incidencias.length
    : Number(datos?.datos_base?.incidencias || 0);

  return {
    ...datos,
    datos_base: {
      ...(datos?.datos_base || {}),
      incidencias: cantidadIncidencias,
    },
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

    if (req.query.estado) {
      const estado = texto(req.query.estado).toUpperCase();
      if (estadosPermitidos.includes(estado)) {
        filtro.estado = estado;
      }
    }

    const preliquidaciones = await popularPreliquidacion(
      Preliquidacion.find(filtro).sort({ updatedAt: -1 })
    );

    return res.status(200).json(
      preliquidaciones.map(preliquidacionParaRespuesta)
    );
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

    if (!preliquidacion) {
      return res.status(404).json({
        mensaje: "La preliquidación no existe.",
      });
    }

    return res.status(200).json(
      preliquidacionParaRespuesta(preliquidacion)
    );
  } catch (error) {
    return responderError(
      res,
      error,
      "No fue posible consultar la preliquidación."
    );
  }
};

exports.crear = async (req, res) => {
  try {
    validarId(req.body?.operacion, "La operación");
    validarId(req.body?.responsable, "El responsable");

    const operacion = await popularOperacion(
      Operacion.findById(req.body.operacion)
    );

    if (!operacion) {
      return res.status(404).json({
        mensaje: "La operación seleccionada no existe.",
      });
    }

    if (!["FINALIZADA", "CERRADA"].includes(operacion.estado)) {
      return res.status(400).json({
        mensaje: "Solo puede preliquidar operaciones finalizadas.",
      });
    }

    if (!operacion.cotizacion) {
      return res.status(400).json({
        mensaje: "La operación no tiene una cotización vinculada.",
      });
    }

    const estadoSolicitado = texto(req.body?.estado).toUpperCase();
    const estado = estadosPermitidos.includes(estadoSolicitado)
      ? estadoSolicitado
      : "BORRADOR";

    const preliquidacion = new Preliquidacion({
      operacion: operacion._id,
      cotizacion: operacion.cotizacion._id,
      responsable: req.body.responsable,
      cliente: resumenEntidad(operacion.cotizacion.cliente),
      proveedor: resumenEntidad(operacion.proveedor),
      datos_base: construirDatosBase(operacion),
      ajustes: normalizarAjustes(req.body?.ajustes),
      estado,
      observaciones: texto(req.body?.observaciones),
      aprobado_por:
        estado === "APROBADA" ? req.body.responsable : null,
      fecha_aprobacion: estado === "APROBADA" ? new Date() : null,
    });

    await preliquidacion.save();

    const guardada = await popularPreliquidacion(
      Preliquidacion.findById(preliquidacion._id)
    );

    return res.status(201).json({
      mensaje: "Preliquidación guardada correctamente.",
      preliquidacion: preliquidacionParaRespuesta(guardada),
    });
  } catch (error) {
    return responderError(
      res,
      error,
      "No fue posible crear la preliquidación."
    );
  }
};

exports.actualizar = async (req, res) => {
  try {
    validarId(req.params.id, "La preliquidación");
    validarId(req.body?.responsable, "El responsable");

    const preliquidacion = await Preliquidacion.findById(req.params.id);

    if (!preliquidacion) {
      return res.status(404).json({
        mensaje: "La preliquidación no existe.",
      });
    }

    const estadoSolicitado = texto(req.body?.estado).toUpperCase();

    if (!estadosPermitidos.includes(estadoSolicitado)) {
      return res.status(400).json({
        mensaje: "El estado de la preliquidación no es válido.",
      });
    }

    preliquidacion.ajustes = normalizarAjustes(req.body?.ajustes);
    preliquidacion.estado = estadoSolicitado;
    preliquidacion.observaciones = texto(req.body?.observaciones);
    preliquidacion.responsable = req.body.responsable;

    const operacion = await popularOperacion(
      Operacion.findById(preliquidacion.operacion)
    );

    if (operacion) {
      preliquidacion.datos_base = construirDatosBase(operacion);
    }

    if (estadoSolicitado === "APROBADA") {
      preliquidacion.aprobado_por = req.body.responsable;
      preliquidacion.fecha_aprobacion = new Date();
    } else {
      preliquidacion.aprobado_por = null;
      preliquidacion.fecha_aprobacion = null;
    }

    await preliquidacion.save();

    const actualizada = await popularPreliquidacion(
      Preliquidacion.findById(preliquidacion._id)
    );

    return res.status(200).json({
      mensaje: "Preliquidación actualizada correctamente.",
      preliquidacion: preliquidacionParaRespuesta(actualizada),
    });
  } catch (error) {
    return responderError(
      res,
      error,
      "No fue posible actualizar la preliquidación."
    );
  }
};
