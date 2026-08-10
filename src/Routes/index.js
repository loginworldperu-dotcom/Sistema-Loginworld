// src/Routes/index.js
const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const entidadController = require("../controllers/entidadController"); // Crea este controlador

router.post("/login", authController.login);
router.post("/entidades", entidadController.guardar); // Mucho más limpio

// Ruta para leer (GET) todas las entidades registradas
router.get("/entidades", async (req, res) => {
    try {
        const Entidad = require("../models/entidadModel");
        // Busca todo en Atlas y trae el último registrado primero
        const listado = await Entidad.find().sort({ createdAt: -1 }); 
        res.status(200).json(listado);
    } catch (error) {
        console.error("Error al leer de Atlas:", error);
        res.status(500).json({ mensaje: "Error al cargar la lista" });
    }
});

// DELETE: Eliminar un Cliente o Proveedor por ID
router.delete("/entidades/:id", async (req, res) => {
    try {
        const Entidad = require("../models/entidadModel");
        const eliminado = await Entidad.findByIdAndDelete(req.params.id);
        
        if (!eliminado) return res.status(404).json({ mensaje: "No se encontró el registro" });
        
        res.status(200).json({ mensaje: "✅ Registro eliminado con éxito" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ mensaje: "Error en el servidor al eliminar" });
    }
});


module.exports = router;
