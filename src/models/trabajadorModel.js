// Aqui empieza la creación modelo Trabajador - LOGIN WORLD #003


const mongoose = require("mongoose");


const trabajadorSchema = new mongoose.Schema({

    nombres_completos: {

        type: String,
        uppercase: true,
        trim: true

    },


    dni: {

        type: String,
        trim: true

    },


    telefono: {

        type: String,
        trim: true

    },


    correo: {

        type: String,
        lowercase: true,
        trim: true

    },


    cargo: {

        type: String,

        enum: [
            "VENDEDOR",
            "COORDINADOR",
            "CONTABILIDAD"
        ]

    }


},{

    timestamps:true

});



module.exports = mongoose.model(
    "Trabajador",
    trabajadorSchema
);


// Aqui acaba