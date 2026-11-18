const mongoose = require("mongoose");

const texto = () => ({ type: String, trim: true, default: "" });

const nubefactSchema = new mongoose.Schema(
  {
    modo: texto(),
    codigo: texto(),
    descripcion: texto(),
    observaciones: { type: [String], default: [] },
    enlace: texto(),
    enlaces: {
      pdf: texto(),
      xml: texto(),
      cdr: texto(),
    },
    cadena_qr: texto(),
    archivos: {
      pdf_zip_base64: { type: String, default: "", select: false },
      xml_zip_base64: { type: String, default: "", select: false },
      cdr_zip_base64: { type: String, default: "", select: false },
    },
    enviado_en: { type: Date, default: null },
    respondido_en: { type: Date, default: null },
    intentos: { type: [mongoose.Schema.Types.Mixed], default: [], select: false },
  },
  { _id: false }
);

module.exports = nubefactSchema;
