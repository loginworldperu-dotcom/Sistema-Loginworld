const { guardarConAuditoria } = require("./auditoriaService");
const Correlativo = require("../models/correlativoModel");

const CLAVE_ORDEN_SERVICIO = "orden_servicio";
const PATRON_ORDEN_SERVICIO = /^LWD\d+$/;

function formatearNumeroOrdenServicio(valor) {
  return `LWD${String(valor).padStart(4, "0")}`;
}

function valorNumericoOrdenServicio(numeroOrden = "") {
  const coincidencia = String(numeroOrden).match(/^LWD(\d+)$/);
  return coincidencia ? Number(coincidencia[1]) : 0;
}

async function obtenerMayorCorrelativoExistente(Cotizacion) {
  const cotizaciones = await Cotizacion.find({
    numero_orden_servicio: PATRON_ORDEN_SERVICIO,
  })
    .select("numero_orden_servicio")
    .lean();

  return cotizaciones.reduce(
    (mayor, cotizacion) =>
      Math.max(
        mayor,
        valorNumericoOrdenServicio(
          cotizacion.numero_orden_servicio
        )
      ),
    0
  );
}

async function sincronizarContador(Cotizacion) {
  await Correlativo.findOneAndUpdate(
    { _id: CLAVE_ORDEN_SERVICIO },
    { $setOnInsert: { valor: 0 } },
    { upsert: true, new: true }
  );

  const mayorExistente =
    await obtenerMayorCorrelativoExistente(Cotizacion);

  if (mayorExistente > 0) {
    await Correlativo.updateOne(
      { _id: CLAVE_ORDEN_SERVICIO },
      { $max: { valor: mayorExistente } }
    );
  }
}

async function generarNumeroOrdenServicio(Cotizacion) {
  await sincronizarContador(Cotizacion);

  const correlativo = await Correlativo.findOneAndUpdate(
    { _id: CLAVE_ORDEN_SERVICIO },
    { $inc: { valor: 1 } },
    { new: true }
  );

  return formatearNumeroOrdenServicio(correlativo.valor);
}

async function asegurarOrdenServicioCotizacion(cotizacion) {
  if (!cotizacion || cotizacion.numero_orden_servicio) {
    return cotizacion;
  }

  cotizacion.numero_orden_servicio =
    await generarNumeroOrdenServicio(cotizacion.constructor);

  await guardarConAuditoria(cotizacion);
  return cotizacion;
}

async function asignarOrdenesServicioFaltantes(Cotizacion) {
  const cotizacionesSinOrden = await Cotizacion.find({
    archivada: { $ne: true },
    eliminada: { $ne: true },
    $or: [
      { numero_orden_servicio: { $exists: false } },
      { numero_orden_servicio: null },
      { numero_orden_servicio: "" },
    ],
  }).sort({ createdAt: 1, _id: 1 });

  for (const cotizacion of cotizacionesSinOrden) {
    await asegurarOrdenServicioCotizacion(cotizacion);
  }
}

module.exports = {
  asignarOrdenesServicioFaltantes,
  asegurarOrdenServicioCotizacion,
  formatearNumeroOrdenServicio,
  generarNumeroOrdenServicio,
  valorNumericoOrdenServicio,
};
