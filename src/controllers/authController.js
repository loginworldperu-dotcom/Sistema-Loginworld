const User = require("../models/userModel");
const mongoose = require("mongoose");


//Esta parte fue modificada//

// =========================================================
// CONTROLADOR DE AUTENTICACIÓN
// =========================================================

exports.login = async (req, res) => {

    try {

        // =================================================
        // 1. RECIBIMOS LOS DATOS DEL LOGIN
        // =================================================

        const {
            email,
            password
        } = req.body;


        // =================================================
        // 2. VALIDAMOS QUE SE HAYAN ENVIADO LOS CAMPOS
        // =================================================

        if (!email || !password) {

            return res.status(400).json({

                mensaje:
                    "Debe ingresar correo y contraseña"

            });

        }


        // =================================================
        // 3. BUSCAMOS AL USUARIO EN MONGODB
        // =================================================

        const user =
            await User.findOne({
                email: email
            });


        // =================================================
        // 4. VALIDAMOS QUE EL USUARIO EXISTA
        // =================================================

        if (!user) {

            return res.status(401).json({

                mensaje:
                    "Credenciales inválidas"

            });

        }


        // =================================================
        // 5. VALIDAMOS LA CONTRASEÑA
        // =================================================

        /*
        IMPORTANTE:

        Actualmente tu proyecto guarda la contraseña
        en el campo:

        user.pass

        y la compara directamente.

        Más adelante mejoraremos esto utilizando
        contraseñas cifradas/hash.
        */

        if (user.pass !== password) {

            return res.status(401).json({

                mensaje:
                    "Credenciales inválidas"

            });

        }


        // =================================================
        // 6. LOGIN CORRECTO
        // =================================================

        /*
        AQUÍ ESTABA EL PROBLEMA.

        Antes solamente devolvíamos:

        email
        rol

        Ahora también devolvemos:

        id

        Este ID corresponde al _id generado por MongoDB.
        */

        return res.status(200).json({

            mensaje:
                "Login correcto",

            usuario: {

                id:
                    user._id.toString(),

                email:
                    user.email,

                rol:
                    user.rol

            }

        });


    } catch (error) {

        console.error(
            "❌ Error en Login:",
            error
        );


        const baseDatosNoDisponible =
            mongoose.connection.readyState !== 1 ||
            [
                "MongooseServerSelectionError",
                "MongoServerSelectionError",
                "MongoNetworkError"
            ].includes(error.name);


        return res.status(baseDatosNoDisponible ? 503 : 500).json({

            mensaje:
                baseDatosNoDisponible
                    ? "La base de datos no está disponible. Intente nuevamente en unos segundos."
                    : "Error interno del servidor"

        });

    }

};

//Fin de parte modificada//
