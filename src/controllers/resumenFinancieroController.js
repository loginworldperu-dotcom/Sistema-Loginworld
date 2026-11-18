const mongoose = require('mongoose');
const Cotizacion = require('../models/cotizacionModel');
const Preliquidacion = require('../models/preliquidacionModel');
const Factura = require('../models/facturaModel');
const Cuenta = require('../models/cuentaProveedorModel');
const { resumenPorFacturas } = require('../services/cobroService');
const { resumenPorCuentas } = require('../services/pagoProveedorService');
const { construirResumenFinanciero } = require('../services/resumenFinancieroService');
const { filtroFacturaFiscalProduccion } = require('../services/facturaFiscalService');

exports.resumen = async (_req, res) => {
  try {
    const resultado = await mongoose.connection.transaction(async session => {
      // Lecturas secuenciales en una misma instantánea: un cobro/pago y su
      // anulación no pueden mezclarse entre diferentes momentos del reporte.
      const cotizaciones = await Cotizacion.find({ eliminada: { $ne:true } }).select('numero_cotizacion numero_orden_servicio cliente servicio.tipo_servicio archivada eliminada').populate('cliente','razon_social').session(session).lean();
      const ids = cotizaciones.map(c=>c._id);
      const preliquidaciones = await Preliquidacion.find({ cotizacion:{ $in:ids } }).select('cotizacion estado resumen revision flujo_aprobacion aprobado_por fecha_aprobacion revision_aprobada').session(session).lean();
      const facturas = await Factura.find(filtroFacturaFiscalProduccion({ cotizacion:{ $in:ids } })).select('cotizacion numero estado sunat.modo nubefact.modo comprobante cliente.razon_social totales.total').session(session).lean();
      const cuentas = await Cuenta.find({ cotizacion:{ $in:ids } }).select('cotizacion numero proveedor.razon_social fecha_vencimiento total_centimos moneda').session(session).lean();
      const cobrosPorFactura = await resumenPorFacturas(facturas.map(f=>f._id), session);
      const pagosPorCuenta = await resumenPorCuentas(cuentas.map(c=>c._id), session);
      return construirResumenFinanciero({ cotizaciones, preliquidaciones, facturas, cuentas, cobrosPorFactura, pagosPorCuenta });
    }, { readConcern:{ level:'snapshot' } });
    res.set('Cache-Control','private, no-store');
    return res.json(resultado);
  } catch(error) { return res.status(500).json({ mensaje:'No fue posible consultar el resumen financiero. Actualice e intente nuevamente.' }); }
};
