const mongoose = require("mongoose");
const protegerHistorial = require("./plugins/protegerHistorial");

// Guías y facturas emitidas en SUNAT (fuera del sistema) adjuntadas al
// servicio de una cotización. Los archivos se guardan en el registro y no
// se devuelven en las consultas salvo que se pidan explícitamente.
const documentoSunatSchema = new mongoose.Schema({
  cotizacion: { type: mongoose.Schema.Types.ObjectId, ref: "Cotizacion", required: true, index: true },
  tipo: { type: String, enum: ["FACTURA", "GRE_TRANSPORTISTA", "GRE_REMITENTE"], required: true },
  serie: { type: String, required: true, uppercase: true, trim: true, match: /^[A-Z0-9]{4}$/ },
  correlativo: { type: String, required: true, match: /^[1-9]\d{0,7}$/ },
  numero: { type: String, required: true, uppercase: true, trim: true },
  fecha_emision: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  emisor: {
    ruc: { type: String, required: true, match: /^\d{11}$/ },
    razon_social: { type: String, trim: true, maxlength: 200, default: "" },
  },
  moneda: { type: String, enum: ["", "PEN", "USD"], default: "" },
  total: { type: Number, min: 0, default: null },
  observaciones: { type: String, trim: true, maxlength: 500, default: "" },

  archivo_pdf: { type: Buffer, required: true, select: false },
  pdf_nombre: { type: String, required: true },
  pdf_tamano: { type: Number, required: true },
  pdf_sha256: { type: String, required: true },

  archivo_xml: { type: Buffer, select: false },
  xml_nombre: { type: String, default: "" },
  xml_tamano: { type: Number, default: 0 },
  xml_sha256: { type: String, default: "" },
  xml_verificado: { type: Boolean, default: false },

  registrado_por: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  retirado: { type: Boolean, default: false },
  retiro: {
    fecha: { type: Date },
    usuario: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    motivo: { type: String, trim: true, maxlength: 500 },
  },
}, { collection: "documentos_sunat", timestamps: true });

documentoSunatSchema.plugin(protegerHistorial);
documentoSunatSchema.index({ cotizacion: 1, tipo: 1, createdAt: 1 });
documentoSunatSchema.index({ numero: 1 });
// Un mismo comprobante (tipo + emisor + número) solo puede estar vigente una vez.
documentoSunatSchema.index(
  { tipo: 1, "emisor.ruc": 1, numero: 1 },
  { unique: true, partialFilterExpression: { retirado: false }, name: "documento_sunat_vigente_unico" }
);

documentoSunatSchema.pre("save", function () {
  if (this.isNew) return;
  const permitidos = ["retirado", "retiro", "retiro.fecha", "retiro.usuario", "retiro.motivo", "updatedAt"];
  const modificados = this.modifiedPaths().filter(campo => !permitidos.includes(campo));
  if (modificados.length) {
    throw Object.assign(new Error("Los documentos SUNAT adjuntados no se editan. Retírelo con un motivo y vuelva a subirlo."), { status: 409 });
  }
});

for (const accion of ["updateOne", "updateMany", "findOneAndUpdate", "replaceOne", "findOneAndReplace"]) {
  documentoSunatSchema.pre(accion, { query: true, document: true }, function () {
    throw Object.assign(new Error("Los documentos SUNAT adjuntados solo se retiran desde el expediente del servicio."), { status: 409 });
  });
}

module.exports = mongoose.models.DocumentoSunat || mongoose.model("DocumentoSunat", documentoSunatSchema);
