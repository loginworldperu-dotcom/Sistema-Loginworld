const mongoose = require('mongoose');

const entidadSchema = new mongoose.Schema({
    // 1. Identidad de la Empresa
    documento: { type: String, required: true, unique: true, minlength: 11, maxlength: 11 },
    razon_social: { type: String, required: true },
    direccion_fiscal: { type: String },
    tipo: { type: [String], enum: ['CLIENTE', 'PROVEEDOR'] },
    dias_credito: { type: Number, default: 0 },
    cuenta_detraccion: { type: String },
    capacidad_flota: { type: Number, default: 0 }, // Solo para proveedores

    // 2. Personal de Contacto (Aquí se centraliza TODO el contacto, sin duplicados)
    personal_contacto: [{
        nombre: { type: String, uppercase: true },
        puesto: { type: String, enum: ['VENDEDOR', 'COORDINADOR', 'CONTABILIDAD'] },
        telefono: { type: String },
        email: { type: String, lowercase: true } // Agregamos email aquí adentro por eficiencia
    }],

    // 3. Finanzas
    cuentas_bancarias: [{
        banco: { type: String, enum: ['BCP', 'INTERBANK', 'BBVA'] },
        moneda: { type: String, enum: ['PEN', 'USD'] },
        nro_cuenta: String,
        cci: String
    }]
}, { timestamps: true });

module.exports = mongoose.model('Entidad', entidadSchema);
