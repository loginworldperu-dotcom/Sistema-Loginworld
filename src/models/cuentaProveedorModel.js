const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  // Una cuenta por proveedor dentro de cada preliquidación (índice compuesto abajo).
  preliquidacion: { type: mongoose.Schema.Types.ObjectId, ref: 'Preliquidacion', required: true },
  operacion: { type: mongoose.Schema.Types.ObjectId, ref: 'Operacion', required: true },
  cotizacion: { type: mongoose.Schema.Types.ObjectId, ref: 'Cotizacion', required: true },
  proveedor: {
    referencia: { type: mongoose.Schema.Types.ObjectId, ref: 'Entidad', required: true },
    documento: { type: String, required: true }, razon_social: { type: String, required: true },
  },
  orden: { type: String, default: '' },
  revision_aprobada: { type: Number, required: true },
  numero: { type: String, required: true, maxlength: 40 },
  fecha_emision: { type: String, required: true },
  fecha_vencimiento: { type: String, required: true },
  subtotal_centimos: { type: Number, required: true, min: 1 },
  impuesto_centimos: { type: Number, required: true, min: 0 },
  total_centimos: { type: Number, required: true, min: 1 },
  detraccion_centimos: { type: Number, required: true, min: 0, default: 0 },
  moneda: { type: String, enum: ['PEN'], default: 'PEN' },
  observaciones: { type: String, maxlength: 500, default: '' },
  usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  version: { type: Number, default: 0 },
  clave_alta: { type: String, required: true, unique: true, select: false },
  huella_solicitud: { type: String, required: true, select: false },
}, { collection: 'cuentas_proveedores', timestamps: true });
schema.index({ 'proveedor.referencia': 1, numero: 1 }, { unique: true });
schema.index({ preliquidacion: 1, 'proveedor.referencia': 1 }, { unique: true, name: 'preliquidacion_proveedor_unico' });
schema.plugin(require('./plugins/protegerHistorial'));
module.exports = mongoose.models.CuentaProveedor || mongoose.model('CuentaProveedor', schema);
