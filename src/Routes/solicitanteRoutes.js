const express = require("express");

const solicitanteController = require(
    "../controllers/solicitanteController"
);


const router = express.Router();


router.post("/", solicitanteController.guardar);
router.get("/", solicitanteController.listar);
router.get("/:id", solicitanteController.obtenerUno);
router.put("/:id", solicitanteController.actualizar);
router.delete("/:id", solicitanteController.eliminar);


module.exports = router;
