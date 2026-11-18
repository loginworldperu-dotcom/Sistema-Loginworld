const mongoose = require("mongoose");

const puntoPartidaSchema = new mongoose.Schema(
    {
        nombre: {
            type: String,
            required: true,
            trim: true,
            uppercase: true,
            maxlength: 250,
            unique: true
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("PuntoPartida", puntoPartidaSchema);
