const mongoose = require("mongoose");


const solicitanteSchema = new mongoose.Schema(
    {
        cliente: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Entidad",
            required: true,
            index: true
        },

        nombre: {
            type: String,
            required: true,
            uppercase: true,
            trim: true
        },

        dni: {
            type: String,
            trim: true,
            uppercase: true,
            maxlength: 40,
            default: undefined,
            validate: {
                validator: (valor) => !valor || /^\d{8}$/.test(valor),
                message: "El DNI debe contener 8 dígitos"
            }
        },

        telefono: {
            type: String,
            required: true,
            trim: true
        },

        correo: {
            type: String,
            required: true,
            lowercase: true,
            trim: true,
            match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Ingrese un correo electrónico válido"]
        }
    },
    {
        timestamps: true
    }
);


// Una misma persona se registra una sola vez por cliente.
solicitanteSchema.index(
    { cliente: 1, dni: 1 },
    {
        unique: true,
        partialFilterExpression: { dni: { $type: "string", $gt: "" } }
    }
);


module.exports = mongoose.model(
    "Solicitante",
    solicitanteSchema
);
