// Aqui empieza la creación rutas Trabajador - LOGIN WORLD #005


const express = require("express");

const router = express.Router();


const trabajadorController = require("../controllers/trabajadorController");



// Registrar trabajador

router.post(
    "/",
    trabajadorController.guardar
);



// Listar trabajadores

router.get(
    "/",
    trabajadorController.listar
);



// Obtener trabajador por ID

router.get(
    "/:id",
    trabajadorController.obtenerUno
);



// Eliminar trabajador

router.delete(
    "/:id",
    trabajadorController.eliminar
);


//  Editar trabajador

router.put(
 "/:id",
 trabajadorController.actualizar
);



module.exports = router;


// Aqui acaba