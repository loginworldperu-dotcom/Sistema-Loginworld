const mongoose = require("mongoose");

const cobroSchema = new mongoose.Schema({
  factura: { type: mongoose.Schema.Types.ObjectId, ref: "Factura", required: true, index: true },
  referencia_factura: { type: String, required: true },
  tipo: { type: String, enum: ["COBRO", "REVERSO"], required: true },
  clase: { type: String, enum: ["ABONO", "DETRACCION"], required: true },
  monto_centimos: { type: Number, min: 1, max: Number.MAX_SAFE_INTEGER, required: true, validate: Number.isSafeInteger },
  moneda: { type: String, enum: ["PEN"], required: true },
  fecha: { type: String, required: true },
  banco: { type: String, trim: true, maxlength: 100, default: "" },
  referencia: { type: String, trim: true, maxlength: 120, required: true },
  banco_clave: { type: String },
  referencia_clave: { type: String },
  observaciones: { type: String, trim: true, maxlength: 500, default: "" },
  motivo: { type: String, trim: true, maxlength: 500, default: "" },
  causa_anulacion: { type: String, enum: ["", "DUPLICADO", "DATOS_INCORRECTOS", "NO_RECIBIDO"], default: "" },
  usuario: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  revierte_a: { type: mongoose.Schema.Types.ObjectId, ref: "Cobro" },
  clave_idempotencia: { type: String, required: true, maxlength: 80 },
  huella_solicitud: { type: String, required: true, select: false },
  sustento_nombre: { type: String, default: "" },
  sustento_mime: { type: String, default: "" },
  sustento_tamano: { type: Number, default: 0 },
  sustento_sha256: { type: String, default: "" },
  archivo_sustento: { type: Buffer, select: false },
}, { collection: "cobros", timestamps: { createdAt: "registrado_en", updatedAt: false }, versionKey: false });

cobroSchema.index({ factura: 1, _id: -1 });
cobroSchema.index({ factura: 1, clave_idempotencia: 1 }, { unique: true });
cobroSchema.index({ revierte_a: 1 }, { unique: true, partialFilterExpression: { revierte_a: { $exists: true } } });
cobroSchema.pre("save", function () {
  if (!this.isNew) throw Object.assign(new Error("Los cobros no se editan. Anule el registro con una causa y explicación para corregirlo."), { status: 409 });
});
for (const accion of ["updateOne", "updateMany", "findOneAndUpdate", "replaceOne", "findOneAndReplace", "deleteOne", "deleteMany", "findOneAndDelete"]) {
  cobroSchema.pre(accion, { query: true, document: true }, function () {
    throw Object.assign(new Error("Los movimientos de cobro se conservan. Use Anular registro de cobro para corregir un error."), { status: 409 });
  });
}
cobroSchema.pre(["insertMany", "bulkWrite"], function () {
  throw Object.assign(new Error("Los cobros deben registrarse individualmente con su auditoría."), { status: 409 });
});
module.exports = mongoose.models.Cobro || mongoose.model("Cobro", cobroSchema);
