const User = require("../models/userModel");

// src/controllers/authController.js
exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        // 1. Buscamos al usuario en MongoDB
        const user = await User.findOne({ email: email });

        // 2. Si no existe o la contraseña no coincide
        if (!user || user.pass !== password) {
            return res.status(401).json({ mensaje: "Credenciales inválidas" });
        }

        // 3. SI TODO ESTÁ BIEN: Enviamos los datos para que main.js trabaje
        // Es vital enviar el campo 'usuario' con su 'rol'
        res.json({ 
            mensaje: "Éxito", 
            usuario: { 
                email: user.email, 
                rol: user.rol 
            } 
        });

    } catch (error) {
        console.log("❌ Error en Login:", error);
        res.status(500).json({ mensaje: "Error interno del servidor" });
    }
};
