const User = require("../models/userModel");
const mongoose = require("mongoose");
const {
    passwordEstaProtegido,
    protegerPasswordExistente,
    verificarPassword
} = require("../services/passwordService");
const {
    construirUsuarioPublico,
    emitirToken
} = require("../services/authService");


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
                email: String(email).trim().toLowerCase()
            }).select("+pass");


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

        // Las cuentas nuevas usan scrypt. Una cuenta histórica que todavía
        // tenga texto plano se migra automáticamente después de un login válido.

        const passwordCorrecto =
            await verificarPassword(
                password,
                user.pass
            );


        if (!passwordCorrecto || user.activo === false) {

            return res.status(401).json({

                mensaje:
                    "Credenciales inválidas"

            });

        }


        // =================================================
        // 6. LOGIN CORRECTO
        // =================================================

        if (!passwordEstaProtegido(user.pass)) {
            user.pass = await protegerPasswordExistente(password);
        }

        user.ultimo_acceso = new Date();
        await user.save();

        return res.status(200).json({

            mensaje:
                "Login correcto",

            token:
                emitirToken(user),

            usuario:
                construirUsuarioPublico(user)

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

exports.me = async (req, res) => {
    return res.status(200).json({
        usuario: req.usuarioPublico
    });
};

//Fin de parte modificada//
