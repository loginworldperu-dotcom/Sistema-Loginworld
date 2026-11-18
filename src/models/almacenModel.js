const mongoose = require("mongoose");

const almacenSchema = new mongoose.Schema({
  nombre: { type: String, required: true, trim: true, maxlength: 150, unique: true },
  ubicacion: { type: String, required: true, trim: true, maxlength: 250 },
}, { timestamps: true, collection: "almacenes" });

module.exports = mongoose.model("Almacen", almacenSchema);
