// Aqui empieza la creación controlador Trabajador - LOGIN WORLD #004


const Trabajador = require("../models/trabajadorModel");



// =====================================
// GUARDAR TRABAJADOR
// =====================================

exports.guardar = async (req, res) => {


    try {


        console.log(
            "📦 Datos trabajador recibidos:",
            req.body
        );


        const nuevoTrabajador = new Trabajador(
            req.body
        );


        const guardado = await nuevoTrabajador.save();



        console.log(
            "✅ Trabajador guardado:",
            guardado
        );



        res.status(201).json({

            mensaje:
            "Trabajador registrado correctamente",

            trabajador:
            guardado

        });



    } catch(error){


        console.error(
            "❌ Error al guardar trabajador:",
            error.message
        );


        res.status(400).json({

            mensaje:
            "Error: " + error.message

        });


    }


};




// =====================================
// LISTAR TRABAJADORES
// =====================================

exports.listar = async (req,res)=>{


    try{


        const trabajadores =
        await Trabajador.find();



        res.status(200).json(
            trabajadores
        );



    }catch(error){


        console.error(
            "❌ Error al listar trabajadores:",
            error.message
        );


        res.status(400).json({

            mensaje:
            "Error: " + error.message

        });


    }


};



// =====================================
// OBTENER TRABAJADOR POR ID
// =====================================

exports.obtenerUno = async(req,res)=>{

    try{

        const trabajador =
        await Trabajador.findById(
            req.params.id
        );


        res.status(200).json(
            trabajador
        );


    }catch(error){

        console.error(
            "Error al obtener trabajador:",
            error.message
        );


        res.status(400).json({

            mensaje:
            error.message

        });

    }

};


// =====================================
// ELIMINAR TRABAJADOR
// =====================================

exports.eliminar = async(req,res)=>{


    try{


        await Trabajador.findByIdAndDelete(
            req.params.id
        );



        res.status(200).json({

            mensaje:
            "Trabajador eliminado correctamente"

        });



    }catch(error){


        console.error(
            "❌ Error al eliminar trabajador:",
            error.message
        );


        res.status(400).json({

            mensaje:
            "Error: " + error.message

        });


    }


};



// =====================================
// ACTUALIZAR TRABAJADOR
// =====================================


exports.actualizar = async (req, res) => {

    try {

        const trabajadorActualizado =
        await Trabajador.findByIdAndUpdate(
            req.params.id,
            req.body,
            {
                new: true,
                runValidators: true
            }
        );

        if (!trabajadorActualizado) {

            return res.status(404).json({

                mensaje:
                "Trabajador no encontrado"

            });

        }

        res.status(200).json({

            mensaje:
            "Trabajador actualizado correctamente",

            trabajador:
            trabajadorActualizado

        });

    } catch (error) {

        console.error(
            "❌ Error al actualizar trabajador:",
            error.message
        );

        res.status(400).json({

            mensaje:
            "Error: " + error.message

        });

    }

};



