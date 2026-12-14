const Cotizacion = require("../models/cotizacionModel");
const Factura = require("../models/facturaModel");
const { construirReporteCredito } = require("../services/reporteCreditoService");
const { resumenPorFacturas } = require("../services/cobroService");
const { filtroFacturaFiscalProduccion } = require("../services/facturaFiscalService");

exports.listar = async (req, res) => {
  try {
    const facturas = await Factura.find(filtroFacturaFiscalProduccion({
      "comprobante.forma_pago": "CREDITO",
      $and: [{
        $or: [
          { origen: "MANUAL" },
          { cotizacion: { $in: await Cotizacion.distinct("_id") } },
        ],
      }],
    }))
      .select([
        "numero",
        "estado",
        "sunat.modo",
        "nubefact.modo",
        "cliente",
        "comprobante",
        "servicio.descripcion",
        "referencias.numero_orden_servicio",
        "referencias.numero_cotizacion",
        "referencias.tipo_servicio",
        "totales.total",
      ].join(" "))
      .lean();

    const cobrosPorFactura = await resumenPorFacturas(facturas.map(f => f._id));
    return res.status(200).json(construirReporteCredito(facturas, { cobrosPorFactura }));
  } catch (error) {
    console.error("No fue posible cargar las cuentas por cobrar:", error);
    return res.status(500).json({
      mensaje: "No fue posible cargar el reporte de ventas a crédito.",
    });
  }
};
