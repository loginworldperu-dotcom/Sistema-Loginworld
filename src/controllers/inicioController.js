const Cotizacion = require("../models/cotizacionModel");
const Operacion = require("../models/operacionModel");
const Preliquidacion = require("../models/preliquidacionModel");
const Factura = require("../models/facturaModel");

function esVistaOperativa(req) {
  return ["OPERACIONES", "JEFE_OPERACIONES"].includes(
    String(req.usuario?.rol || "").toUpperCase()
  );
}

exports.listarServicios = async (req, res) => {
  try {
    const cotizaciones = await Cotizacion.find({ estado: "ACEPTADA", archivada: { $ne: true }, eliminada: { $ne: true } })
      .select([
        "numero_orden_servicio",
        "numero_cotizacion",
        "estado",
        "cliente",
        "proveedor_sugerido",
        "pago_proveedor",
        "fechas.carga",
        "ruta.hora_inicio",
        "ruta.punto_inicio",
        "ruta.punto_final",
        "servicio.tipo_servicio",
        "servicio.tipo_carga",
      ].join(" "))
      .populate("cliente", "razon_social")
      .sort({ updatedAt: -1 })
      .lean();

    const cotizacionIds = cotizaciones.map((item) => item._id);
    const operaciones = await Operacion.find({
      cotizacion: { $in: cotizacionIds },
    })
      .select("cotizacion estado fechas.inicio fechas.fin fecha_cierre trayecto")
      .lean();

    const vistaOperativa = esVistaOperativa(req);
    let preliquidaciones = [];
    let facturas = [];

    if (!vistaOperativa) {
      const operacionIds = operaciones.map((item) => item._id);
      preliquidaciones = await Preliquidacion.find({
        operacion: { $in: operacionIds },
      })
        .select("operacion cotizacion estado fecha_aprobacion")
        .lean();

      const preliquidacionIds = preliquidaciones.map((item) => item._id);
      facturas = await Factura.find({
        preliquidacion: { $in: preliquidacionIds },
      })
        .select([
          "numero",
          "estado",
          "preliquidacion",
          "operacion",
          "cotizacion",
          "comprobante.fecha_emision",
        ].join(" "))
        .lean();
    }

    return res.status(200).json({
      alcance: vistaOperativa ? "OPERACIONES" : "COMPLETO",
      cotizaciones,
      operaciones,
      preliquidaciones,
      facturas,
    });
  } catch (error) {
    console.error("No fue posible cargar los servicios del inicio:", error);
    return res.status(500).json({
      mensaje: "No fue posible cargar el resumen de servicios.",
    });
  }
};

exports._internals = { esVistaOperativa };
