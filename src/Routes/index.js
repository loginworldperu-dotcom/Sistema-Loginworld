const express = require("express");
const router = express.Router();
const auditoriaController = require("../controllers/auditoriaController");
const { contextoAuditoria } = require("../services/auditoriaService");
const servicioController = require("../controllers/servicioController");
const documentoSunatController = require("../controllers/documentoSunatController");
const archivoServicioController = require("../controllers/archivoServicioController");
const condicionPagoServicioController = require("../controllers/condicionPagoServicioController");
const cobroController = require("../controllers/cobroController");
const pagoProveedorController = require("../controllers/pagoProveedorController");
const resumenFinancieroController = require('../controllers/resumenFinancieroController');
const alertaController = require("../controllers/alertaController");
const botCobranzaController = require("../controllers/botCobranzaController");

const authController = require("../controllers/authController");
const usuarioController = require("../controllers/usuarioController");
const entidadController = require("../controllers/entidadController");
const puntoPartidaController = require("../controllers/puntoPartidaController");
const almacenController = require("../controllers/almacenController");
const sunatController = require("../controllers/sunatController");
const nubefactController = require("../controllers/nubefactController");
const {
  autenticar,
  autorizar
} = require("../middlewares/authMiddleware");
const { PERMISOS } = require("../services/authService");



//Esta parte fue modificada//
// Importamos el controlador correspondiente a la Fase 1 - Cotizaciones
const cotizacionController = require("../controllers/cotizacionController");
//Fin de parte modificada//

const operacionController = require(
  "../controllers/operacionController"
);
const preliquidacionController = require(
  "../controllers/preliquidacionController"
);
const facturaController = require(
  "../controllers/facturaController"
);
const guiaRemisionController = require(
  "../controllers/guiaRemisionController"
);
const biController = require(
  "../controllers/biController"
);
const inicioController = require(
  "../controllers/inicioController"
);
const reporteCreditoController = require(
  "../controllers/reporteCreditoController"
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
router.get("/me", autenticar, authController.me);

// Todas las rutas declaradas debajo requieren una sesión válida.
router.use(autenticar);
router.use(contextoAuditoria);
router.get(
  "/alertas",
  autorizar(PERMISOS.OPERACIONES_VER),
  alertaController.listar
);
router.patch(
  "/alertas/:id/leida",
  autorizar(PERMISOS.OPERACIONES_VER),
  alertaController.marcarLeida
);
router.get("/usuarios", autorizar(PERMISOS.USUARIOS_GESTIONAR), usuarioController.listar);
router.post("/usuarios", autorizar(PERMISOS.USUARIOS_GESTIONAR), usuarioController.crear);
router.put("/usuarios/:id", autorizar(PERMISOS.USUARIOS_GESTIONAR), usuarioController.actualizar);
router.delete("/usuarios/:id", autorizar(PERMISOS.USUARIOS_GESTIONAR), usuarioController.eliminar);
router.get('/bi/finanzas-por-servicio', autorizar(PERMISOS.RESUMEN_FINANCIERO_VER), resumenFinancieroController.resumen);
router.get('/pagos-proveedores/cuentas', autorizar(PERMISOS.PAGOS_PROVEEDORES_VER), pagoProveedorController.listar);
router.post('/pagos-proveedores/cuentas', autorizar(PERMISOS.PAGOS_PROVEEDORES_GESTIONAR), pagoProveedorController.crearCuenta);
router.get('/pagos-proveedores/cuentas/:id', autorizar(PERMISOS.PAGOS_PROVEEDORES_VER), pagoProveedorController.consultar);
router.put('/pagos-proveedores/cuentas/:id', autorizar(PERMISOS.PAGOS_PROVEEDORES_GESTIONAR), pagoProveedorController.corregirCuenta);
router.post('/pagos-proveedores/cuentas/:id/pagos', autorizar(PERMISOS.PAGOS_PROVEEDORES_GESTIONAR), pagoProveedorController.registrarPago);
router.post('/pagos-proveedores/movimientos/:id/anular', autorizar(PERMISOS.PAGOS_PROVEEDORES_ANULAR), pagoProveedorController.anularPago);
router.get('/pagos-proveedores/movimientos/:id/sustento', autorizar(PERMISOS.PAGOS_PROVEEDORES_VER), pagoProveedorController.sustento);
router.get("/cobros/cuentas", autorizar(PERMISOS.COBROS_VER), cobroController.cuentas);
router.get("/facturas/:id/cobros", autorizar(PERMISOS.COBROS_VER), cobroController.movimientos);
router.post("/facturas/:id/cobros", autorizar(PERMISOS.COBROS_GESTIONAR), cobroController.registrar);
router.post("/cobros/:id/revertir", autorizar(PERMISOS.COBROS_REVERTIR), cobroController.revertir);
router.get("/cobros/:id/sustento", autorizar(PERMISOS.COBROS_VER), cobroController.sustento);
// Bot de cobranza: recordatorios por correo a clientes con saldo pendiente.
router.get("/bot-cobranza/configuracion", autorizar(PERMISOS.BOT_COBRANZA_VER), botCobranzaController.obtenerConfig);
router.put("/bot-cobranza/configuracion", autorizar(PERMISOS.BOT_COBRANZA_GESTIONAR), botCobranzaController.guardarConfig);
router.get("/bot-cobranza/pendientes", autorizar(PERMISOS.BOT_COBRANZA_VER), botCobranzaController.pendientes);
router.post("/bot-cobranza/vista-previa", autorizar(PERMISOS.BOT_COBRANZA_VER), botCobranzaController.vistaPrevia);
router.post("/bot-cobranza/prueba", autorizar(PERMISOS.BOT_COBRANZA_GESTIONAR), botCobranzaController.prueba);
router.post("/bot-cobranza/enviar", autorizar(PERMISOS.BOT_COBRANZA_GESTIONAR), botCobranzaController.enviar);
router.get("/bot-cobranza/historial", autorizar(PERMISOS.BOT_COBRANZA_VER), botCobranzaController.historial);
router.get("/servicios", autorizar(PERMISOS.SERVICIOS_VER), servicioController.listar);
router.get("/servicios/:id", autorizar(PERMISOS.SERVICIOS_VER), servicioController.obtener);
router.post("/servicios/:id/archivar", autorizar(PERMISOS.COTIZACIONES_ELIMINAR), servicioController.archivar);
router.post("/servicios/:id/desarchivar", autorizar(PERMISOS.COTIZACIONES_ELIMINAR), servicioController.desarchivar);
router.post("/servicios/:id/eliminar", autorizar(PERMISOS.COTIZACIONES_ELIMINAR), servicioController.eliminar);
router.post("/servicios/:id/recuperar", autorizar(PERMISOS.COTIZACIONES_ELIMINAR), servicioController.recuperar);
// Guías y facturas emitidas en SUNAT adjuntadas al servicio de la cotización.
// El controlador valida además el permiso según el tipo de documento.
router.post("/servicios/:id/documentos-sunat", autorizar(PERMISOS.GUIAS_GESTIONAR, PERMISOS.FACTURACION_GESTIONAR), documentoSunatController.subir);
router.get("/documentos-sunat/:id/archivo/:formato", autorizar(PERMISOS.GUIAS_VER, PERMISOS.FACTURACION_VER), documentoSunatController.archivo);
router.post("/documentos-sunat/:id/retirar", autorizar(PERMISOS.GUIAS_GESTIONAR, PERMISOS.FACTURACION_GESTIONAR), documentoSunatController.retirar);
// Cargos (guías y facturas firmadas) y evidencia fotográfica del expediente.
// Los permisos de subida por categoría se validan en el controlador.
router.get("/servicios/:id/archivos", autorizar(PERMISOS.SERVICIOS_VER), archivoServicioController.listar);
router.post("/servicios/:id/archivos", autorizar(PERMISOS.SERVICIOS_VER), archivoServicioController.subir);
router.get("/archivos-servicio/:id/contenido", autorizar(PERMISOS.SERVICIOS_VER), archivoServicioController.contenido);
router.patch("/archivos-servicio/:id/titulo", autorizar(PERMISOS.SERVICIOS_VER), archivoServicioController.actualizarTitulo);
router.post("/archivos-servicio/:id/retirar", autorizar(PERMISOS.SERVICIOS_VER), archivoServicioController.retirar);
// Condición de pago del servicio: nace en Contado y se corrige aquí antes de facturar.
router.get("/servicios/:id/condicion-pago", autorizar(PERMISOS.SERVICIOS_VER), condicionPagoServicioController.obtener);
router.post("/servicios/:id/condicion-pago", autorizar(PERMISOS.COTIZACIONES_GESTIONAR, PERMISOS.FACTURACION_GESTIONAR), condicionPagoServicioController.cambiar);
router.get("/auditoria", autorizar(PERMISOS.AUDITORIA_VER), auditoriaController.listar);
router.get("/auditoria/:id", autorizar(PERMISOS.AUDITORIA_VER), auditoriaController.obtener);
router.get("/historial/cotizaciones-archivadas", autorizar(PERMISOS.AUDITORIA_VER), auditoriaController.archivadas);
router.post("/cotizaciones/:id/archivar", autorizar(PERMISOS.COTIZACIONES_ELIMINAR), cotizacionController.archivar);
router.post("/cotizaciones/:id/restaurar", autorizar(PERMISOS.COTIZACIONES_ELIMINAR), cotizacionController.restaurar);


// =========================================================
// INICIO - RESUMEN TRANSVERSAL DE SERVICIOS
// =========================================================

router.get(
  "/inicio/servicios",
  autorizar(PERMISOS.INICIO_VER),
  inicioController.listarServicios
);


// =========================================================
// MAESTROS - ENTIDADES
// =========================================================

router.post(
    "/entidades",
    autorizar(PERMISOS.ENTIDADES_CREAR),
    entidadController.guardar
);


router.get(
  "/entidades",
  autorizar(PERMISOS.ENTIDADES_VER),
  entidadController.listar
);


router.put(
  "/entidades/:id",
  autorizar(PERMISOS.ENTIDADES_CREAR),
  entidadController.actualizar
);


router.delete(
  "/entidades/:id",
  autorizar(PERMISOS.ENTIDADES_ELIMINAR),
  entidadController.eliminar
);


router.get(
  "/sunat/ruc/:ruc",
  autorizar(PERMISOS.ENTIDADES_CREAR),
  sunatController.consultarRuc
);

router.get(
  "/sunat/configuracion",
  autorizar(PERMISOS.FACTURACION_VER, PERMISOS.GUIAS_VER),
  sunatController.estadoConfiguracion
);

router.get(
  "/nubefact/configuracion",
  autorizar(PERMISOS.FACTURACION_VER, PERMISOS.GUIAS_VER),
  nubefactController.estadoConfiguracion
);

router.get(
  "/sunat/ubigeos",
  autorizar(PERMISOS.GUIAS_VER, PERMISOS.FACTURACION_VER),
  sunatController.listarUbigeos
);

// Datos del emisor para la vista previa de documentos manuales.
router.get(
  "/documentos-manuales/emisor",
  autorizar(PERMISOS.FACTURACION_VER, PERMISOS.GUIAS_VER),
  facturaController.emisor
);


// =========================================================
// MAESTROS - PUNTOS DE PARTIDA
// =========================================================

router.get("/almacenes", autorizar(PERMISOS.ENTIDADES_VER, PERMISOS.COTIZACIONES_VER, PERMISOS.OPERACIONES_VER), almacenController.listar);
router.post("/almacenes", autorizar(PERMISOS.ENTIDADES_CREAR), almacenController.crear);
router.put("/almacenes/:id", autorizar(PERMISOS.ENTIDADES_CREAR), almacenController.actualizar);
router.delete("/almacenes/:id", autorizar(PERMISOS.ENTIDADES_ELIMINAR), almacenController.eliminar);

router.post(
  "/puntos-partida",
  autorizar(PERMISOS.ENTIDADES_CREAR),
  puntoPartidaController.guardar
);

router.get(
  "/puntos-partida",
  autorizar(PERMISOS.ENTIDADES_VER, PERMISOS.COTIZACIONES_VER, PERMISOS.OPERACIONES_VER),
  puntoPartidaController.listar
);

router.put(
  "/puntos-partida/:id",
  autorizar(PERMISOS.ENTIDADES_CREAR),
  puntoPartidaController.guardar
);

router.delete(
  "/puntos-partida/:id",
  autorizar(PERMISOS.ENTIDADES_ELIMINAR),
  puntoPartidaController.eliminar
);


//Esta parte fue modificada//

// =====================================================
// MAESTROS - TRABAJADORES
// =====================================================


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
    autorizar(PERMISOS.COTIZACIONES_GESTIONAR),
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
    autorizar(PERMISOS.COTIZACIONES_VER),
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
    autorizar(PERMISOS.COTIZACIONES_VER),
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
    autorizar(PERMISOS.COTIZACIONES_GESTIONAR),
    cotizacionController.actualizar
);

//Fin de parte modificada//


// =========================================================
// EXPORTAMOS LAS RUTAS
// =========================================================

//Esta parte fue modificada//
router.delete(
  "/cotizaciones/:id",
  autorizar(PERMISOS.COTIZACIONES_ELIMINAR),
  cotizacionController.eliminarCotizacion
);
//Fin de parte modificada//

// ================================================================
// FASE 2 - OPERACIONES
// ================================================================

//Esta parte fue modificada//

router.post(
  "/operaciones",
  autorizar(PERMISOS.OPERACIONES_GESTIONAR),
  operacionController.crearOperacion
);

router.get(
  "/operaciones",
  autorizar(PERMISOS.OPERACIONES_VER),
  operacionController.listarOperaciones
);

router.get(
  "/operaciones/cotizaciones-disponibles",
  autorizar(PERMISOS.OPERACIONES_VER),
  operacionController.listarCotizacionesDisponibles
);

router.get(
  "/operaciones/:id",
  autorizar(PERMISOS.OPERACIONES_VER),
  operacionController.obtenerOperacion
);

router.put(
  "/operaciones/:id",
  autorizar(PERMISOS.OPERACIONES_GESTIONAR),
  operacionController.actualizarOperacion
);

router.put(
  "/operaciones/:id/finalizar",
  autorizar(PERMISOS.OPERACIONES_GESTIONAR),
  operacionController.finalizarOperacion
);

// Compatibilidad con versiones anteriores de la interfaz.
router.put(
  "/operaciones/:id/cerrar",
  autorizar(PERMISOS.OPERACIONES_GESTIONAR),
  operacionController.cerrarOperacion
);


// ================================================================
// FASE 2B - GUIAS DE REMISION
// ================================================================

router.get(
  "/guias-remision/operaciones",
  autorizar(PERMISOS.GUIAS_VER),
  guiaRemisionController.listarOperaciones
);

router.get(
  "/guias-remision",
  autorizar(PERMISOS.GUIAS_VER),
  guiaRemisionController.listar
);

router.post(
  "/guias-remision/manual",
  autorizar(PERMISOS.GUIAS_GESTIONAR),
  guiaRemisionController.crearManual
);

router.put(
  "/guias-remision/manual/:id",
  autorizar(PERMISOS.GUIAS_GESTIONAR),
  guiaRemisionController.actualizarManual
);

router.post(
  "/guias-remision/remitente",
  autorizar(PERMISOS.GUIAS_GESTIONAR),
  guiaRemisionController.registrarRemitente
);

router.post(
  "/guias-remision/transportista",
  autorizar(PERMISOS.GUIAS_GESTIONAR),
  guiaRemisionController.emitirTransportista
);

router.get(
  "/guias-remision/:id/pdf",
  autorizar(PERMISOS.GUIAS_VER),
  guiaRemisionController.descargarPdf
);

router.get(
  "/guias-remision/:id/xml",
  autorizar(PERMISOS.GUIAS_VER),
  guiaRemisionController.descargarXml
);

router.post(
  "/guias-remision/:id/sunat/enviar",
  autorizar(PERMISOS.GUIAS_GESTIONAR),
  guiaRemisionController.enviarSunat
);

router.get(
  "/guias-remision/:id/sunat/estado",
  autorizar(PERMISOS.GUIAS_VER),
  guiaRemisionController.consultarSunat
);

router.get(
  "/guias-remision/:id/sunat/cdr",
  autorizar(PERMISOS.GUIAS_VER),
  guiaRemisionController.descargarCdr
);

router.post(
  "/guias-remision/:id/nubefact/enviar",
  autorizar(PERMISOS.GUIAS_GESTIONAR),
  guiaRemisionController.enviarNubefact
);

router.get(
  "/guias-remision/:id/nubefact/estado",
  autorizar(PERMISOS.GUIAS_VER),
  guiaRemisionController.consultarNubefact
);

router.get(
  "/guias-remision/:id/nubefact/pdf",
  autorizar(PERMISOS.GUIAS_VER),
  guiaRemisionController.descargarNubefactPdf
);

router.get(
  "/guias-remision/:id/nubefact/xml",
  autorizar(PERMISOS.GUIAS_VER),
  guiaRemisionController.descargarNubefactXml
);

router.get(
  "/guias-remision/:id/nubefact/cdr",
  autorizar(PERMISOS.GUIAS_VER),
  guiaRemisionController.descargarNubefactCdr
);

//Fin de parte modificada//


// ================================================================
// FASE 3 - PRELIQUIDACIÓN
// ================================================================

router.get(
  "/preliquidaciones/operaciones-disponibles",
  autorizar(PERMISOS.PRELIQUIDACIONES_VER),
  preliquidacionController.listarOperacionesDisponibles
);

router.post(
  "/preliquidaciones",
  autorizar(PERMISOS.PRELIQUIDACIONES_GESTIONAR),
  preliquidacionController.crear
);

router.get(
  "/preliquidaciones",
  autorizar(PERMISOS.PRELIQUIDACIONES_VER),
  preliquidacionController.listar
);

router.get(
  "/preliquidaciones/:id",
  autorizar(PERMISOS.PRELIQUIDACIONES_VER),
  preliquidacionController.obtenerPorId
);

router.put(
  "/preliquidaciones/:id",
  autorizar(PERMISOS.PRELIQUIDACIONES_GESTIONAR),
  preliquidacionController.actualizar
);

router.post("/preliquidaciones/:id/presentar", autorizar(PERMISOS.PRELIQUIDACIONES_GESTIONAR), preliquidacionController.presentar);
router.post("/preliquidaciones/:id/confirmar-lectura-operativa", autorizar(PERMISOS.PRELIQUIDACIONES_VER), preliquidacionController.confirmarLecturaOperativa);
router.post("/preliquidaciones/:id/aprobar", autorizar(PERMISOS.PRELIQUIDACIONES_APROBAR), preliquidacionController.aprobar);
router.post("/preliquidaciones/:id/observar", autorizar(PERMISOS.PRELIQUIDACIONES_APROBAR), preliquidacionController.observar);
router.post("/preliquidaciones/:id/reabrir", autorizar(PERMISOS.PRELIQUIDACIONES_REABRIR), preliquidacionController.reabrir);


// ================================================================
// FASE 4 - FACTURACION SIMULADA
// ================================================================

router.get(
  "/facturas/preliquidaciones-disponibles",
  autorizar(PERMISOS.FACTURACION_VER),
  facturaController.listarPreliquidacionesDisponibles
);

router.post(
  "/facturas",
  autorizar(PERMISOS.FACTURACION_GESTIONAR),
  facturaController.crear
);

router.post(
  "/facturas/manual",
  autorizar(PERMISOS.FACTURACION_GESTIONAR),
  facturaController.crearManual
);

router.put(
  "/facturas/manual/:id",
  autorizar(PERMISOS.FACTURACION_GESTIONAR),
  facturaController.actualizarManual
);

router.put(
  "/facturas/:id",
  autorizar(PERMISOS.FACTURACION_GESTIONAR),
  facturaController.actualizar
);

router.get(
  "/facturas",
  autorizar(PERMISOS.FACTURACION_VER),
  facturaController.listar
);

router.get(
  "/facturas/:id/pdf",
  autorizar(PERMISOS.FACTURACION_VER),
  facturaController.descargarPdf
);

router.get(
  "/facturas/:id/xml",
  autorizar(PERMISOS.FACTURACION_VER),
  facturaController.descargarXml
);

router.post(
  "/facturas/:id/sunat/enviar",
  autorizar(PERMISOS.FACTURACION_GESTIONAR),
  facturaController.enviarSunat
);

router.get(
  "/facturas/:id/sunat/cdr",
  autorizar(PERMISOS.FACTURACION_VER),
  facturaController.descargarCdr
);

router.post(
  "/facturas/:id/nubefact/enviar",
  autorizar(PERMISOS.FACTURACION_GESTIONAR),
  facturaController.enviarNubefact
);

router.get(
  "/facturas/:id/nubefact/estado",
  autorizar(PERMISOS.FACTURACION_VER),
  facturaController.consultarNubefact
);

router.get(
  "/facturas/:id/nubefact/pdf",
  autorizar(PERMISOS.FACTURACION_VER),
  facturaController.descargarNubefactPdf
);

router.get(
  "/facturas/:id/nubefact/xml",
  autorizar(PERMISOS.FACTURACION_VER),
  facturaController.descargarNubefactXml
);

router.get(
  "/facturas/:id/nubefact/cdr",
  autorizar(PERMISOS.FACTURACION_VER),
  facturaController.descargarNubefactCdr
);

router.get(
  "/facturas/:id",
  autorizar(PERMISOS.FACTURACION_VER),
  facturaController.obtenerPorId
);


// ================================================================
// FASE 5 - BI / REPORTES
// ================================================================

router.get(
  "/reportes/ventas-credito",
  autorizar(PERMISOS.BI_VER),
  reporteCreditoController.listar
);

router.get(
  "/bi/resumen",
  autorizar(PERMISOS.BI_VER),
  biController.resumen
);




module.exports = router;
