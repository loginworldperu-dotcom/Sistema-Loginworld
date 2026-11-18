const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  cuenta: { type: mongoose.Schema.Types.ObjectId, ref: 'CuentaProveedor', required: true, index: true },
  referencia_factura: { type: String, required: true },
  tipo: { type: String, enum: ['PAGO', 'ANULACION'], required: true },
  clase: { type: String, enum: ['PROVEEDOR', 'DETRACCION'], required: true },
  monto_centimos: { type: Number, min: 1, required: true, validate: Number.isSafeInteger },
  fecha: { type: String, required: true },
  banco: { type: String, required: true, maxlength: 100 },
  referencia: { type: String, required: true, maxlength: 120 },
  banco_clave: String, referencia_clave: String,
  observaciones: { type: String, maxlength: 500, default: '' },
  motivo: { type: String, maxlength: 500, default: '' },
  causa_anulacion: { type: String, enum: ['', 'DUPLICADO', 'DATOS_INCORRECTOS', 'NO_REALIZADO'], default: '' },
  usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  revierte_a: { type: mongoose.Schema.Types.ObjectId, ref: 'PagoProveedor' },
  clave_idempotencia: { type: String, required: true, maxlength: 80 },
  huella_solicitud: { type: String, required: true, select: false },
  sustento_nombre: { type: String, default: '' }, sustento_mime: { type: String, default: '' },
  sustento_tamano: { type: Number, default: 0 }, sustento_sha256: { type: String, default: '' },
  archivo_sustento: { type: Buffer, select: false },
}, { collection: 'pagos_proveedores', timestamps: { createdAt: 'registrado_en', updatedAt: false }, versionKey: false });
schema.index({ cuenta: 1, _id: -1 });
schema.index({ cuenta: 1, clave_idempotencia: 1 }, { unique: true });
schema.index({ revierte_a: 1 }, { unique: true, partialFilterExpression: { revierte_a: { $exists: true } } });
schema.pre('save', function () { if (!this.isNew) throw Object.assign(new Error('El pago registrado se conserva. Use Anular registro de pago para corregirlo.'), { status: 409 }); });
for (const accion of ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace', 'deleteOne', 'deleteMany', 'findOneAndDelete']) {
  schema.pre(accion, { query: true, document: true }, function () { throw Object.assign(new Error('Los movimientos de pago no se modifican ni se borran.'), { status: 409 }); });
}
schema.pre(['insertMany', 'bulkWrite'], function () { throw Object.assign(new Error('Registre cada pago con su auditoría.'), { status: 409 }); });
module.exports = mongoose.models.PagoProveedor || mongoose.model('PagoProveedor', schema);
