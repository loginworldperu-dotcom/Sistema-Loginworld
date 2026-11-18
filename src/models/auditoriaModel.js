const mongoose = require("mongoose");

const auditoriaSchema = new mongoose.Schema({
  fecha: { type: Date, default: Date.now, required: true, immutable: true },
  modulo: { type: String, required: true, immutable: true },
  registro: { type: mongoose.Schema.Types.ObjectId, required: true, immutable: true },
  referencia: { type: String, default: "", immutable: true },
  accion: { type: String, enum: ["CREAR", "MODIFICAR", "ARCHIVAR", "ELIMINAR", "RESTAURAR", "PRESENTAR", "APROBAR", "OBSERVAR", "REABRIR", "REGISTRAR_COBRO", "REVERTIR_COBRO", "REGISTRAR_CUENTA_PROVEEDOR", "CORREGIR_CUENTA_PROVEEDOR", "REGISTRAR_PAGO_PROVEEDOR", "ANULAR_PAGO_PROVEEDOR"], required: true, immutable: true },
  usuario: {
    id: { type: mongoose.Schema.Types.ObjectId, default: null },
    nombre: { type: String, default: "Sistema" },
    rol: { type: String, default: "SISTEMA" },
  },
  motivo: { type: String, default: "", maxlength: 500 },
  cambios: { type: [mongoose.Schema.Types.Mixed], required: true },
}, { collection: "auditoria", versionKey: false });

auditoriaSchema.index({ fecha: -1, _id: -1 });
auditoriaSchema.index({ modulo: 1, registro: 1, fecha: -1 });
// La aplicación ofrece únicamente consulta. No se permite reescribir el historial.
for (const operacion of ["updateOne", "updateMany", "findOneAndUpdate", "replaceOne", "findOneAndReplace", "deleteOne", "deleteMany", "findOneAndDelete"]) {
  auditoriaSchema.pre(operacion, function () { throw new Error("El historial de auditoría es de solo lectura."); });
}
auditoriaSchema.pre("save", function () {
  if (!this.isNew) throw new Error("El historial de auditoría es de solo lectura.");
});

module.exports = mongoose.models.Auditoria || mongoose.model("Auditoria", auditoriaSchema);
