const mongoose = require("mongoose");

const conductorSchema = new mongoose.Schema(
  {
    proveedor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Entidad",
      default: null,
      index: true,
    },
    nombre: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    nombres: { type: String, trim: true, uppercase: true, default: "" },
    apellidos: { type: String, trim: true, uppercase: true, default: "" },
    documento: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    licencia: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    telefono: {
      type: String,
      trim: true,
      default: "",
    },
    activo: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: "conductores",
  }
);

module.exports = mongoose.model("Conductor", conductorSchema);
