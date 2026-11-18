const mongoose = require("mongoose");

const lecturaSchema = new mongoose.Schema(
  {
    usuario: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    fecha: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  { _id: false }
);

const alertaSchema = new mongoose.Schema(
  {
    tipo: {
      type: String,
      enum: ["COTIZACION_ACEPTADA"],
      required: true,
      index: true,
    },
    cotizacion: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Cotizacion",
      required: true,
      index: true,
    },
    destinatarios_roles: {
      type: [String],
      enum: ["DEVELOPER", "ADMIN", "JEFE_OPERACIONES", "OPERACIONES"],
      default: ["DEVELOPER", "ADMIN", "JEFE_OPERACIONES", "OPERACIONES"],
      required: true,
      index: true,
    },
    titulo: {
      type: String,
      trim: true,
      required: true,
      maxlength: 160,
    },
    mensaje: {
      type: String,
      trim: true,
      required: true,
      maxlength: 500,
    },
    creada_por: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    fecha_evento: {
      type: Date,
      default: Date.now,
      required: true,
      index: true,
    },
    leida_por: {
      type: [lecturaSchema],
      default: [],
    },
    activa: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: "alertas",
  }
);

// Una misma cotización mantiene una sola alerta accionable. Si vuelve a ser
// aceptada, la alerta se reactiva y recupera su estado no leído.
alertaSchema.index(
  { tipo: 1, cotizacion: 1 },
  { unique: true, name: "alerta_tipo_cotizacion_unica" }
);

module.exports =
  mongoose.models.Alerta || mongoose.model("Alerta", alertaSchema);
