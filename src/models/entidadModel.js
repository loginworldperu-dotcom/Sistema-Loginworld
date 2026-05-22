const mongoose = require('mongoose');

const entidadSchema = new mongoose.Schema({
    documento: { type: String, required: true, unique: true },
    razon_social: { type: String, required: true },
    direccion_fiscal: { type: String },
    contacto_nombre: { type: String },
    telefono_contacto: { type: String },
    email_cobranza_pagos: { type: String },
    tipo: { type: [String], enum: ['CLIENTE', 'PROVEEDOR'] },
    dias_credito: { type: Number, default: 0 },
    cuenta_detraccion: { type: String },
    cuentas_bancarias: [{
        banco: { type: String, enum: ['BCP', 'INTERBANK', 'BBVA'] },
        moneda: { type: String, enum: ['PEN', 'USD'] },
        nro_cuenta: String
    }]
}, { timestamps: true });

module.exports = mongoose.model('Entidad', entidadSchema);
