const mongoose = require("mongoose");

const entidadSchema = new mongoose.Schema({
    // 1. Identidad de la Empresa
    documento: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        match: [/^\d{11}$/, "El RUC debe contener 11 dígitos"]
    },
    razon_social: { type: String, required: true, uppercase: true, trim: true },
    direccion_fiscal: { type: String, trim: true },
    fecha_inicio_actividades: { type: Date, default: null },
    actividades_economicas: { type: String, trim: true, default: "" },
    tipo: {
        type: [{
            type: String,
            enum: ["CLIENTE", "PROVEEDOR", "SUBPROVEEDOR"]
        }],
        validate: {
            validator: (tipos) => Array.isArray(tipos) && tipos.length > 0,
            message: "Seleccione Cliente, Proveedor o Subproveedor"
        }
    },
    creado_por: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
        index: true
    },
    condicion_pago: {
        type: String,
        enum: ["CONTADO", "CREDITO"]
    },
    dias_credito: { type: Number, default: 0, min: 0 },
    cuenta_detraccion: { type: String, trim: true },
    capacidad_flota: { type: Number, default: 0 }, // Solo para proveedores

    // 2. Finanzas de la entidad
    cuentas_bancarias: [{
        banco: {
            type: String,
            enum: ["BCP", "INTERBANK", "BBVA"]
        },
        moneda: {
            type: String,
            enum: ["PEN", "USD"]
        },
        nro_cuenta: {
            type: String,
            trim: true
        },
        cci: {
            type: String,
            trim: true
        }
    }]

}, { timestamps: true });

module.exports = mongoose.model("Entidad", entidadSchema);
