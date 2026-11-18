const express = require("express");
const controller = require("../controllers/conductorController");

const router = express.Router();
const { autorizar } = require("../middlewares/authMiddleware");
const { PERMISOS } = require("../services/authService");

router.post("/", autorizar(PERMISOS.CONDUCTORES_GESTIONAR), controller.crear);
router.get("/", autorizar(PERMISOS.CONDUCTORES_VER), controller.listar);
router.get("/:id", autorizar(PERMISOS.CONDUCTORES_VER), controller.obtener);
router.put("/:id", autorizar(PERMISOS.CONDUCTORES_GESTIONAR), controller.actualizar);
router.delete("/:id", autorizar(PERMISOS.CONDUCTORES_GESTIONAR), controller.eliminar);

module.exports = router;
