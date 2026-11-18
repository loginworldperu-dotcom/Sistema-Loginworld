// Aqui empieza la creación rutas Trabajador - LOGIN WORLD #005


const express = require("express");

const router = express.Router();


const trabajadorController = require("../controllers/trabajadorController");
const { autorizar } = require("../middlewares/authMiddleware");
const { PERMISOS } = require("../services/authService");



// Registrar trabajador

router.post(
    "/",
    autorizar(
        PERMISOS.TRABAJADORES_GESTIONAR,
        PERMISOS.COTIZACIONES_GESTIONAR,
        PERMISOS.OPERACIONES_GESTIONAR
    ),
    trabajadorController.guardar
);



// Listar trabajadores

router.get(
    "/",
    autorizar(PERMISOS.TRABAJADORES_VER),
    trabajadorController.listar
);



// Obtener trabajador por ID

router.get(
    "/:id",
    autorizar(PERMISOS.TRABAJADORES_VER),
    trabajadorController.obtenerUno
);



// Eliminar trabajador

router.delete(
    "/:id",
    autorizar(PERMISOS.TRABAJADORES_GESTIONAR),
    trabajadorController.eliminar
);


//  Editar trabajador

router.put(
 "/:id",
 autorizar(PERMISOS.TRABAJADORES_GESTIONAR),
 trabajadorController.actualizar
);



module.exports = router;


// Aqui acaba
