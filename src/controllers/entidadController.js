const Entidad = require("../models/entidadModel");

exports.guardar = async (req, res) => {
    try {
        console.log("📥 ¿Llegó algo del celular?:", req.body); // <-- AGREGA ESTO
        
        const nuevaEntidad = new Entidad(req.body);
        const guardado = await nuevaEntidad.save();
        
        console.log("💾 ¡Guardado en Atlas!:", guardado);
        res.status(201).json({ mensaje: '¡Entidad guardada con éxito!' });
    } catch (error) {
        console.error("❌ Error al guardar:", error.message);
        res.status(400).json({ mensaje: 'Error: ' + error.message });
    }
};

