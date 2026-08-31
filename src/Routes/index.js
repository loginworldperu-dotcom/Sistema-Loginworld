const express = require("express");
const router = express.Router();

const authController = require("../controllers/authController");
const entidadController = require("../controllers/entidadController");



//Esta parte fue modificada//
// Importamos el controlador correspondiente a la Fase 1 - Cotizaciones
const cotizacionController = require("../controllers/cotizacionController");
//Fin de parte modificada//

const Entidad = require("../models/entidadModel");
const operacionController = require(
  "../controllers/operacionController"
);
const preliquidacionController = require(
  "../controllers/preliquidacionController"
);


// Aqui empieza la conexión controlador Trabajador - LOGIN WORLD #005

const trabajadorController = require(
    "../controllers/trabajadorController"
);


const trabajadorRoutes = require("./trabajadorRoutes");
const solicitanteRoutes = require("./solicitanteRoutes");
const conductorRoutes = require("./conductorRoutes");
const unidadRoutes = require("./unidadRoutes");



// Aqui acaba

// =========================================================
// AUTENTICACIÓN
// =========================================================

router.post("/login", authController.login);


// =========================================================
// MAESTROS - ENTIDADES
// =========================================================

router.post("/entidades", entidadController.guardar);


router.get("/entidades", async (req, res) => {

    try {

        const filtro = {};

        if (req.query.tipo) {

            filtro.tipo =
                req.query.tipo.toUpperCase();
        }


        const listado =
            await Entidad
                .find(filtro)
                .sort({
                    createdAt: -1
                });


        res.status(200).json(
            listado
        );


    } catch (error) {

        console.error(
            "Error al leer entidades de Atlas:",
            error
        );


        res.status(500).json({

            mensaje:
                "Error al cargar la lista"
        });
    }
});


router.delete("/entidades/:id", async (req, res) => {

    try {

        const eliminado =
            await Entidad.findByIdAndDelete(
                req.params.id
            );


        if (!eliminado) {

            return res.status(404).json({

                mensaje:
                    "No se encontró el registro"
            });
        }


        res.status(200).json({

            mensaje:
                "✅ Registro eliminado con éxito"
        });


    } catch (error) {

        console.error(error);


        res.status(500).json({

            mensaje:
                "Error en el servidor al eliminar"
        });
    }
});


//Esta parte fue modificada//

// =====================================================
// MAESTROS - TRABAJADORES
// =====================================================


// Registrar trabajador

router.post(
    "/trabajadores",
    trabajadorController.guardar
);


// Listar trabajadores

router.get(
    "/trabajadores",
    trabajadorController.listar
);


// Eliminar trabajador

router.delete(
    "/trabajadores/:id",
    trabajadorController.eliminar
);

router.use(
    "/trabajadores",
    trabajadorRoutes
);


// Solicitantes externos vinculados a clientes.
router.use(
    "/solicitantes",
    solicitanteRoutes
);

router.use("/conductores", conductorRoutes);
router.use("/unidades", unidadRoutes);



// =========================================================
// FASE 1 - COTIZACIONES
// =========================================================

/*
---------------------------------------------------------
CREAR COTIZACIÓN
---------------------------------------------------------

La interfaz enviará los datos de una nueva cotización
al controlador.

POST /api/cotizaciones
*/

router.post(
    "/cotizaciones",
    cotizacionController.crear
);


/*
---------------------------------------------------------
LISTAR COTIZACIONES
---------------------------------------------------------

Permite obtener todas las cotizaciones registradas.

GET /api/cotizaciones
*/

router.get(
    "/cotizaciones",
    cotizacionController.listar
);


/*
---------------------------------------------------------
CONSULTAR UNA COTIZACIÓN
---------------------------------------------------------

Permite abrir una cotización específica utilizando
su identificador de MongoDB.

Ejemplo:

GET /api/cotizaciones/68a123456789...
*/

router.get(
    "/cotizaciones/:id",
    cotizacionController.obtenerPorId
);


/*
---------------------------------------------------------
ACTUALIZAR UNA COTIZACIÓN
---------------------------------------------------------

Permite modificar una cotización existente.

PUT /api/cotizaciones/68a123456789...
*/

router.put(
    "/cotizaciones/:id",
    cotizacionController.actualizar
);

//Fin de parte modificada//


// =========================================================
// EXPORTAMOS LAS RUTAS
// =========================================================

//Esta parte fue modificada//
router.delete(
  "/cotizaciones/:id",
  cotizacionController.eliminarCotizacion
);
//Fin de parte modificada//

// ================================================================
// FASE 2 - OPERACIONES
// ================================================================

//Esta parte fue modificada//

router.post(
  "/operaciones",
  operacionController.crearOperacion
);

router.get(
  "/operaciones",
  operacionController.listarOperaciones
);

router.get(
  "/operaciones/:id",
  operacionController.obtenerOperacion
);

router.put(
  "/operaciones/:id",
  operacionController.actualizarOperacion
);

router.put(
  "/operaciones/:id/finalizar",
  operacionController.finalizarOperacion
);

// Compatibilidad con versiones anteriores de la interfaz.
router.put(
  "/operaciones/:id/cerrar",
  operacionController.cerrarOperacion
);

//Fin de parte modificada//


// ================================================================
// FASE 3 - PRELIQUIDACIÓN
// ================================================================

router.get(
  "/preliquidaciones/operaciones-disponibles",
  preliquidacionController.listarOperacionesDisponibles
);

router.post(
  "/preliquidaciones",
  preliquidacionController.crear
);

router.get(
  "/preliquidaciones",
  preliquidacionController.listar
);

router.get(
  "/preliquidaciones/:id",
  preliquidacionController.obtenerPorId
);

router.put(
  "/preliquidaciones/:id",
  preliquidacionController.actualizar
);




module.exports = router;
