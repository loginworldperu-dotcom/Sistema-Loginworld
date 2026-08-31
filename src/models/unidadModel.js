const mongoose = require("mongoose");

const campoTextoMayuscula = (obligatorio = false) => ({
  type: String,
  required: obligatorio,
  uppercase: true,
  trim: true,
  default: obligatorio ? undefined : "",
});

const unidadSchema = new mongoose.Schema(
  {
    proveedor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Entidad",
      default: null,
      index: true,
    },
    placa: {
      ...campoTextoMayuscula(true),
      unique: true,
    },
    carreta_placa: campoTextoMayuscula(),
    tipo: campoTextoMayuscula(true),
    marca: campoTextoMayuscula(),
    color: campoTextoMayuscula(),
    modelo: campoTextoMayuscula(),
    mtc_registro: campoTextoMayuscula(),
    gps_monitoreo: {
      type: Boolean,
      default: false,
    },
    activo: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: "unidades",
  }
);

module.exports = mongoose.model("Unidad", unidadSchema);
