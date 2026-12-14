const mongoose = require("mongoose");

// Archivos adjuntados al expediente de un servicio (cotización):
// - CARGO: copias firmadas de guías y facturas (registro opcional).
// - EVIDENCIA: fotos de seguimiento operativo, con título editable.
// Cada archivo es un documento propio para no acercarse al límite de 16 MB
// de MongoDB por registro y permitir fotos ilimitadas por servicio.
const archivoServicioSchema = new mongoose.Schema({
  cotizacion: { type: mongoose.Schema.Types.ObjectId, ref: "Cotizacion", required: true, index: true },
  categoria: { type: String, enum: ["CARGO", "EVIDENCIA"], required: true },
  tipo_cargo: { type: String, enum: ["", "GUIA", "FACTURA"], default: "" },
  referencia: { type: String, trim: true, maxlength: 40, default: "" },
  titulo: { type: String, trim: true, maxlength: 120, default: "" },
  observaciones: { type: String, trim: true, maxlength: 500, default: "" },

  archivo: { type: Buffer, required: true, select: false },
  nombre: { type: String, required: true },
  mime: { type: String, enum: ["application/pdf", "image/jpeg", "image/png", "image/webp"], required: true },
  tamano: { type: Number, required: true, min: 1 },
  sha256: { type: String, required: true },

  registrado_por: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  titulo_editado: {
    fecha: { type: Date },
    usuario: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  retirado: { type: Boolean, default: false },
  retiro: {
    fecha: { type: Date },
    usuario: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    motivo: { type: String, trim: true, maxlength: 500 },
  },
}, { collection: "archivos_servicio", timestamps: true });

archivoServicioSchema.index({ cotizacion: 1, categoria: 1, createdAt: 1 });

// El archivo y sus datos no se editan. Solo se permite cambiar el título de
// una foto de evidencia y retirar el registro con un motivo.
archivoServicioSchema.pre("save", function () {
  if (this.isNew) return;
  const permitidos = ["titulo", "titulo_editado", "titulo_editado.fecha", "titulo_editado.usuario",
    "retirado", "retiro", "retiro.fecha", "retiro.usuario", "retiro.motivo", "updatedAt"];
  const modificados = this.modifiedPaths().filter(campo => !permitidos.includes(campo));
  if (modificados.length || (this.isModified("titulo") && this.categoria !== "EVIDENCIA")) {
    throw Object.assign(new Error("El archivo adjuntado no se edita. Retírelo con un motivo y vuelva a subirlo."), { status: 409 });
  }
});

for (const accion of ["updateOne", "updateMany", "findOneAndUpdate", "replaceOne", "findOneAndReplace"]) {
  archivoServicioSchema.pre(accion, { query: true, document: true }, function () {
    throw Object.assign(new Error("Los archivos del servicio solo se gestionan desde el expediente."), { status: 409 });
  });
}

module.exports = mongoose.models.ArchivoServicio || mongoose.model("ArchivoServicio", archivoServicioSchema);
