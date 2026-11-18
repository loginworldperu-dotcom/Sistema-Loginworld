const express = require("express");

const solicitanteController = require(
    "../controllers/solicitanteController"
);


const router = express.Router();
const { autorizar } = require("../middlewares/authMiddleware");
const { PERMISOS } = require("../services/authService");


router.post(
    "/",
    autorizar(
        PERMISOS.SOLICITANTES_GESTIONAR,
        PERMISOS.OPERACIONES_GESTIONAR
    ),
    solicitanteController.guardar
);
router.get("/", autorizar(PERMISOS.SOLICITANTES_VER), solicitanteController.listar);
router.get("/:id", autorizar(PERMISOS.SOLICITANTES_VER), solicitanteController.obtenerUno);
router.put("/:id", autorizar(PERMISOS.SOLICITANTES_GESTIONAR), solicitanteController.actualizar);
router.delete("/:id", autorizar(PERMISOS.SOLICITANTES_GESTIONAR), solicitanteController.eliminar);


module.exports = router;
