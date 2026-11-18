const Cotizacion = require("../models/cotizacionModel");
const Operacion = require("../models/operacionModel");
const Preliquidacion = require("../models/preliquidacionModel");
const Factura = require("../models/facturaModel");
const { construirReporteBI } = require("../services/biService");

function fechaConsulta(valor, campo) {
  if (!valor) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(valor))) {
    const error = new Error(`${campo} debe tener el formato AAAA-MM-DD.`);
    error.status = 400;
    throw error;
  }

  const fecha = new Date(`${valor}T00:00:00.000Z`);
  if (
    Number.isNaN(fecha.getTime()) ||
    fecha.toISOString().slice(0, 10) !== String(valor)
  ) {
    const error = new Error(`${campo} no es una fecha válida.`);
    error.status = 400;
    throw error;
  }
  return fecha;
}

function rangoConsulta(query) {
  const hasta = fechaConsulta(query.hasta, "Hasta") || new Date();
  const desdePredeterminado = new Date(Date.UTC(
    hasta.getUTCFullYear() - 1,
    hasta.getUTCMonth(),
    hasta.getUTCDate()
  ));
  const desde = fechaConsulta(query.desde, "Desde") || desdePredeterminado;

  if (desde > hasta) {
    const error = new Error("La fecha inicial no puede ser posterior a la fecha final.");
    error.status = 400;
    throw error;
  }

  return { desde, hasta };
}

exports.resumen = async (req, res) => {
  try {
    const { desde, hasta } = rangoConsulta(req.query || {});
    const [cotizaciones, operaciones, preliquidaciones, facturas] =
      await Promise.all([
        Cotizacion.find({ eliminada: { $ne: true } })
          .populate("cliente", "razon_social documento")
          .lean(),
        Operacion.find().lean(),
        Preliquidacion.find().lean(),
        Factura.find().lean(),
      ]);
    const cotizacionesVigentes = new Set(
      cotizaciones.map((item) => String(item._id))
    );
    const operacionesVigentes = operaciones.filter((item) =>
      cotizacionesVigentes.has(String(item.cotizacion || ""))
    );
    const preliquidacionesVigentes = preliquidaciones.filter((item) =>
      cotizacionesVigentes.has(String(item.cotizacion || ""))
    );
    const facturasVigentes = facturas.filter((item) =>
      cotizacionesVigentes.has(String(item.cotizacion || ""))
    );

    return res.status(200).json(
      construirReporteBI({
        cotizaciones,
        operaciones: operacionesVigentes,
        preliquidaciones: preliquidacionesVigentes,
        facturas: facturasVigentes,
        desde,
        hasta,
      })
    );
  } catch (error) {
    console.error("No fue posible construir el reporte BI:", error);
    return res.status(error.status || 500).json({
      mensaje: error.message || "No fue posible construir el reporte BI.",
    });
  }
};

exports._internals = {
  fechaConsulta,
  rangoConsulta,
};
