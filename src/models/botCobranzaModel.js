const mongoose = require("mongoose");

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Configuración única del bot de cobranza (un solo documento, clave "principal").
const destinatarioSchema = new mongoose.Schema({
  ruc: { type: String, required: true, match: /^\d{11}$/ },
  razon_social: { type: String, trim: true, default: "" },
  correos: { type: [{ type: String, trim: true, lowercase: true, match: CORREO }], default: [] },
  excluido: { type: Boolean, default: false },
}, { _id: false });

const configSchema = new mongoose.Schema({
  clave: { type: String, default: "principal", unique: true },
  activo: { type: Boolean, default: false },
  hora_envio: { type: String, default: "09:00", match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  dias_semana: { type: [Number], default: [1, 2, 3, 4, 5] }, // 0 = domingo (Lima)
  frecuencia_dias: { type: Number, default: 7, min: 1, max: 90 },
  estados_objetivo: { type: [String], default: ["VENCIDA", "VENCE_HOY"] },
  remitente: {
    nombre: { type: String, trim: true, maxlength: 120, default: "Cobranzas LoginWorld" },
    correo: { type: String, trim: true, lowercase: true, default: "" },
    responder_a: { type: String, trim: true, lowercase: true, default: "" },
  },
  // La conexión SMTP no se guarda aquí: se lee de variables de entorno (SMTP_*).
  copia: { type: [{ type: String, trim: true, lowercase: true, match: CORREO }], default: [] },
  asunto: { type: String, trim: true, maxlength: 200, default: "Recordatorio de pago pendiente - {cliente}" },
  mensaje: { type: String, maxlength: 5000, default: "" },
  destinatarios: { type: [destinatarioSchema], default: [] },
  ultima_ejecucion_fecha: { type: String, default: "" },
  ultima_ejecucion_en: { type: Date },
  ultima_ejecucion_resumen: { type: String, default: "" },
  actualizado_por: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
}, { collection: "bot_cobranza_config", timestamps: true });

const envioSchema = new mongoose.Schema({
  ruc: { type: String, required: true, index: true },
  cliente: { type: String, default: "" },
  facturas: { type: [String], default: [] },
  saldo_total: { type: Number, default: 0 },
  destinatarios: { type: [String], default: [] },
  copia: { type: [String], default: [] },
  remitente: { type: String, default: "" },
  asunto: { type: String, default: "" },
  estado: { type: String, enum: ["ENVIADO", "ERROR", "PRUEBA"], required: true },
  error: { type: String, default: "" },
  origen: { type: String, enum: ["AUTOMATICO", "MANUAL", "PRUEBA"], required: true },
  usuario: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
}, { collection: "bot_cobranza_envios", timestamps: { createdAt: "enviado_en", updatedAt: false }, versionKey: false });
envioSchema.index({ ruc: 1, estado: 1, enviado_en: -1 });

module.exports = {
  CORREO,
  BotCobranzaConfig: mongoose.models.BotCobranzaConfig || mongoose.model("BotCobranzaConfig", configSchema),
  EnvioCobranza: mongoose.models.EnvioCobranza || mongoose.model("EnvioCobranza", envioSchema),
};
