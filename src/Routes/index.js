// src/Routes/index.js
const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const entidadController = require("../controllers/entidadController"); // Crea este controlador

router.post("/login", authController.login);
router.post("/entidades", entidadController.guardar); // Mucho más limpio

module.exports = router;
