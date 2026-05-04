const mongoose = require("mongoose");

const operacionSchema = new mongoose.Schema({
    guia: String,
    cliente: String,
    origen: String,
    destino: String,
    estado: { type: String, enum: ['En Ruta', 'Entregado', 'Pendiente'], default: 'En Ruta' }
});

module.exports = mongoose.model("Operacion", operacionSchema);
