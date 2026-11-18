const express = require("express");
const controller = require("../controllers/unidadController");

const router = express.Router();
const { autorizar } = require("../middlewares/authMiddleware");
const { PERMISOS } = require("../services/authService");

router.post(
  "/",
  autorizar(
    PERMISOS.UNIDADES_GESTIONAR,
    PERMISOS.COTIZACIONES_GESTIONAR
  ),
  controller.crear
);
router.get("/", autorizar(PERMISOS.UNIDADES_VER), controller.listar);
router.get("/:id", autorizar(PERMISOS.UNIDADES_VER), controller.obtener);
router.put("/:id", autorizar(PERMISOS.UNIDADES_GESTIONAR), controller.actualizar);
router.delete("/:id", autorizar(PERMISOS.UNIDADES_GESTIONAR), controller.eliminar);

module.exports = router;
