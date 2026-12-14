const { guardarConAuditoria } = require("../services/auditoriaService");
const { normalizarAcuerdoCobro } = require("../services/condicionesCobroService");
//Esta parte fue modificada//

const mongoose = require("mongoose");

const Cotizacion = require("../models/cotizacionModel");
const Operacion = require("../models/operacionModel");
const GuiaRemision = require("../models/guiaRemisionModel");
const Preliquidacion = require("../models/preliquidacionModel");
const Factura = require("../models/facturaModel");
const {
    normalizarServicioCargaSuelta
} = require("../services/cargaSueltaService");
const {
    normalizarServicioUnidades
} = require("../services/unidadesCargaService");

function normalizarServicioCotizacion(servicio) {
    return normalizarServicioUnidades(
        normalizarServicioCargaSuelta(servicio)
    );
}
const Entidad = require("../models/entidadModel");
const Solicitante = require("../models/solicitanteModel");
const User = require("../models/userModel");
const {
    asignarOrdenesServicioFaltantes
} = require("../services/ordenServicioService");
const {
    cambiarArchivoCotizacion
} = require("../services/archivoCotizacionService");

function esVendedorAutenticado(req) {
    return req.usuario?.rol === "VENDEDOR";
}

function filtroCotizacionesPermitidas(req, filtro = {}) {
    filtro = { eliminada: { $ne: true }, ...filtro };
    return esVendedorAutenticado(req)
        ? { ...filtro, vendedor: req.usuario._id }
        : filtro;
}


/*
=========================================================
FASE 1 - CONTROLADOR DE COTIZACIONES
=========================================================

Este controlador se encargará de:

1. Crear cotizaciones.
2. Validar que el cliente exista.
3. Validar que el proveedor exista.
4. Validar que el usuario/vendedor exista.
5. Calcular los valores económicos.
6. Consultar cotizaciones.
7. Consultar una cotización específica.
8. Actualizar una cotización.

IMPORTANTE:

Por ahora NO se creará automáticamente una operación
cuando una cotización sea aceptada.

Ese proceso se definirá cuando trabajemos la transición:

FASE 1 -> FASE 2
*/


// =========================================================
// 1. FUNCIÓN AUXILIAR PARA TRABAJAR CON NÚMEROS
// =========================================================

function convertirNumero(valor, valorPorDefecto = 0) {

    const numero = Number(valor);

    if (!Number.isFinite(numero)) {
        return valorPorDefecto;
    }

    return numero;
}


// =========================================================
// 2. FUNCIÓN PARA REDONDEAR MONTOS
// =========================================================

function redondear(valor) {

    return Math.round(
        (valor + Number.EPSILON) * 100
    ) / 100;
}


// =========================================================
// 3. CALCULAR LOS VALORES DE LA COTIZACIÓN
// =========================================================

//Esta parte fue modificada//

function calcularValores(valores = {}) {

    // Subtotal escrito por el vendedor (sin percnote). En cotizaciones
    // anteriores a este campo, `subtotal` ya era el valor base.
    const subtotalClienteBase =
        Math.max(
            0,
            convertirNumero(
                valores.cliente?.subtotal_base ??
                valores.cliente?.subtotal
            )
        );

    // Percnote: monto opcional en soles (entero) que se carga al cliente
    // sobre el subtotal base, antes del IGV.
    const percnoteActivo =
        valores.percnote?.activo === true ||
        valores.percnote?.activo === "true";

    const percnoteMonto =
        percnoteActivo
            ? Math.max(
                0,
                Math.round(
                    convertirNumero(valores.percnote?.monto)
                )
              )
            : 0;

    const subtotalCliente =
        redondear(
            subtotalClienteBase +
            percnoteMonto
        );


    const igvClientePorcentaje = 18;


    const subtotalProveedor =
        convertirNumero(
            valores.proveedor?.subtotal
        );


    const igvProveedorPorcentaje = 18;


    const comisionVenta =
        convertirNumero(
            valores.comision_venta
        );


    // =====================================================
    // CLIENTE
    // =====================================================

    const igvClienteMonto =
        redondear(
            subtotalCliente *
            (
                igvClientePorcentaje /
                100
            )
        );


    const totalClienteBruto =
        redondear(
            subtotalCliente +
            igvClienteMonto
        );


    // =====================================================
    // DETRACCIÓN AUTOMÁTICA
    //
    // Total con IGV >= S/ 400
    // => 4%
    //
    // Según el documento:
    // 70.8 => 71
    // =====================================================

    const detraccionCliente =
        totalClienteBruto >= 400
            ? Math.round(
                totalClienteBruto *
                0.04
              )
            : 0;


    // =====================================================
    // TOTAL DE VENTA DESPUÉS DE DETRACCIÓN
    // =====================================================

    const totalVentaNeta =
        redondear(
            totalClienteBruto -
            detraccionCliente
        );


    // =====================================================
    // PROVEEDOR
    // =====================================================

    const igvProveedorMonto =
        redondear(
            subtotalProveedor *
            (
                igvProveedorPorcentaje /
                100
            )
        );


    const totalProveedor =
        redondear(
            subtotalProveedor +
            igvProveedorMonto
        );


    // =====================================================
    // UTILIDAD NETA
    // =====================================================

    const utilidadNeta =
        redondear(
            totalVentaNeta -
            comisionVenta -
            totalProveedor
        );


    // =====================================================
    // RENTABILIDAD
    //
    // El documento no especifica esta fórmula.
    // Se mantiene el criterio existente.
    // =====================================================

    const margenPorcentaje =
        totalClienteBruto > 0
            ? redondear(
                (
                    utilidadNeta /
                    totalClienteBruto
                ) * 100
              )
            : 0;


    // =====================================================
    // RESULTADO A GUARDAR
    // =====================================================

    return {

        percnote: {
            activo: percnoteActivo && percnoteMonto > 0,
            monto: percnoteMonto
        },


        cliente: {

            subtotal_base:
                redondear(
                    subtotalClienteBase
                ),

            // Subtotal final de venta (base + percnote).
            subtotal:
                redondear(
                    subtotalCliente
                ),

            igv_porcentaje:
                redondear(
                    igvClientePorcentaje
                ),

            igv_monto:
                igvClienteMonto,

            // Total antes de detracción.
            total:
                totalClienteBruto,

            // Total después de detracción.
            total_neto:
                totalVentaNeta

        },


        proveedor: {

            subtotal:
                redondear(
                    subtotalProveedor
                ),

            igv_porcentaje:
                redondear(
                    igvProveedorPorcentaje
                ),

            igv_monto:
                igvProveedorMonto,

            total:
                totalProveedor

        },


        detraccion_cliente:
            detraccionCliente,


        // No se aplica según el documento.
        detraccion_proveedor:
            0,


        comision_venta:
            redondear(
                comisionVenta
            ),


        margen_monto:
            utilidadNeta,


        margen_porcentaje:
            margenPorcentaje

    };

}

//Fin de parte modificada//


// =========================================================
// 4. VALIDAR OBJECT ID
// =========================================================

function validarObjectId(id, nombreCampo) {

    if (!mongoose.isValidObjectId(id)) {

        throw new Error(
            `${nombreCampo} no contiene un ID válido`
        );
    }
}


// =========================================================
// 5. VALIDAR USUARIO, CLIENTE Y PROVEEDOR
// =========================================================

async function validarReferencias({
    vendedor,
    cliente,
    proveedor_sugerido,
    usuarioAutenticado
}) {

    /*
    ---------------------------------------------------------
    VALIDAMOS LOS ID
    ---------------------------------------------------------
    */

    validarObjectId(
        vendedor,
        "El vendedor"
    );

    validarObjectId(
        cliente,
        "El cliente"
    );


    if (proveedor_sugerido) {

        validarObjectId(
            proveedor_sugerido,
            "El proveedor"
        );
    }


    /*
    ---------------------------------------------------------
    BUSCAMOS USUARIO Y CLIENTE
    ---------------------------------------------------------
    */

    const [
        usuarioEncontrado,
        clienteEncontrado
    ] = await Promise.all([

        User.findById(vendedor),

        Entidad.findById(cliente)
    ]);


    /*
    ---------------------------------------------------------
    VALIDAR USUARIO
    ---------------------------------------------------------
    */

    if (!usuarioEncontrado) {

        throw new Error(
            "El usuario seleccionado no existe"
        );
    }


    if (
        usuarioEncontrado.activo === false
    ) {

        throw new Error(
            "El usuario seleccionado se encuentra inactivo"
        );
    }


    /*
    ---------------------------------------------------------
    VALIDAR CLIENTE
    ---------------------------------------------------------
    */

    if (!clienteEncontrado) {

        throw new Error(
            "El cliente seleccionado no existe"
        );
    }


    if (
        !clienteEncontrado.tipo ||
        !clienteEncontrado.tipo.includes("CLIENTE")
    ) {

        throw new Error(
            "La entidad seleccionada no está registrada como CLIENTE"
        );
    }

    if (
        usuarioAutenticado?.rol === "VENDEDOR" &&
        String(clienteEncontrado.creado_por || "") !==
            String(usuarioAutenticado._id)
    ) {
        const error = new Error(
            "El cliente seleccionado no pertenece a su cartera"
        );
        error.status = 403;
        throw error;
    }


    /*
    ---------------------------------------------------------
    VALIDAR PROVEEDOR
    ---------------------------------------------------------
    */

    if (proveedor_sugerido) {

        const proveedorEncontrado =
            await Entidad.findById(
                proveedor_sugerido
            );


        if (!proveedorEncontrado) {

            throw new Error(
                "El proveedor seleccionado no existe"
            );
        }


        if (
            !proveedorEncontrado.tipo ||
            !proveedorEncontrado.tipo.includes(
                "PROVEEDOR"
            )
        ) {

            throw new Error(
                "La entidad seleccionada no está registrada como PROVEEDOR"
            );
        }

        if (
            usuarioAutenticado?.rol === "VENDEDOR" &&
            proveedorEncontrado.tipo.includes("CLIENTE") &&
            String(proveedorEncontrado.creado_por || "") !==
                String(usuarioAutenticado._id)
        ) {
            const error = new Error(
                "El proveedor seleccionado también es un cliente ajeno a su cartera"
            );
            error.status = 403;
            throw error;
        }
    }
}

function normalizarCondicionPago(
    condicionSolicitada,
    diasSolicitados,
    condicionAnterior = "",
    diasAnteriores = 0
) {
    const diasBase = convertirNumero(diasAnteriores, 0);
    const condicionBase = String(condicionAnterior || "").toUpperCase() ||
        (diasBase > 0 ? "CREDITO" : "CONTADO");
    const condicionPago = String(
        condicionSolicitada !== undefined
            ? condicionSolicitada
            : condicionBase
    ).trim().toUpperCase();

    if (!["CONTADO", "CREDITO"].includes(condicionPago)) {
        throw new Error("Seleccione una condición de pago válida.");
    }

    const diasCredito = condicionPago === "CREDITO"
        ? convertirNumero(
            diasSolicitados !== undefined ? diasSolicitados : diasBase,
            Number.NaN
          )
        : 0;

    if (!Number.isInteger(diasCredito) || diasCredito < 1) {
        if (condicionPago === "CREDITO") {
            throw new Error("Ingrese una cantidad válida de días de crédito.");
        }
    }

    return {
        condicion_pago: condicionPago,
        dias_credito: diasCredito
    };
}

function normalizarPagoProveedor(valorSolicitado, valorAnterior = "") {
    const valor = String(
        valorSolicitado !== undefined ? valorSolicitado : valorAnterior
    ).trim().toUpperCase();

    if (!["", "CONTADO", "CREDITO"].includes(valor)) {
        throw new Error("Seleccione un pago de proveedor válido.");
    }

    return valor;
}


// El formulario envía únicamente la referencia seleccionada. Los demás
// datos se heredan del registro maestro para evitar información distinta
// entre la razón social, el solicitante y la cotización.
async function construirSolicitanteHeredado(
    clienteId,
    datosSolicitante = {}
) {
    datosSolicitante = datosSolicitante || {};

    const solicitanteId =
        datosSolicitante.referencia ||
        datosSolicitante.id ||
        datosSolicitante._id;

    validarObjectId(
        solicitanteId,
        "El solicitante"
    );

    const solicitante = await Solicitante.findById(
        solicitanteId
    );

    if (!solicitante) {
        throw new Error(
            "El solicitante seleccionado no existe"
        );
    }

    if (
        String(solicitante.cliente) !==
        String(clienteId)
    ) {
        throw new Error(
            "El solicitante seleccionado no pertenece a la razón social del cliente"
        );
    }

    return {
        referencia: solicitante._id,
        nombre: solicitante.nombre,
        dni: solicitante.dni,
        telefono: solicitante.telefono,
        email: solicitante.correo
    };
}


// =========================================================
// 6. CREAR UNA COTIZACIÓN
// =========================================================

exports.crear = async (req, res) => {

    try {

        const vendedorAsignado =
            esVendedorAutenticado(req)
                ? req.usuario._id
                : req.body.vendedor;

        /*
        -----------------------------------------------------
        VALIDAMOS LAS RELACIONES
        -----------------------------------------------------
        */

        await validarReferencias({

            vendedor:
                vendedorAsignado,

            cliente:
                req.body.cliente,

            proveedor_sugerido:
                req.body.proveedor_sugerido,

            usuarioAutenticado:
                req.usuario
        });


        const solicitanteHeredado =
            await construirSolicitanteHeredado(
                req.body.cliente,
                req.body.solicitante
            );


        /*
        -----------------------------------------------------
        CALCULAMOS LOS IMPORTES
        -----------------------------------------------------
        */

        const valoresCalculados =
            calcularValores(
                req.body.valores
            );

        const condicionPago = normalizarCondicionPago(
            req.body.condicion_pago,
            req.body.dias_credito
        );
        const pagoProveedor = normalizarPagoProveedor(
            req.body.pago_proveedor
        );


        /*
        -----------------------------------------------------
        CREAMOS LA COTIZACIÓN
        -----------------------------------------------------
        */

        const nuevaCotizacion =
            new Cotizacion({

                vendedor:
                    vendedorAsignado,

                cliente:
                    req.body.cliente,

                proveedor_sugerido:
                    req.body.proveedor_sugerido || null,

                solicitante:
                    solicitanteHeredado,

                condicion_pago:
                    condicionPago.condicion_pago,

                dias_credito:
                    condicionPago.dias_credito,

                pago_proveedor:
                    pagoProveedor,

                acuerdo_cobro: normalizarAcuerdoCobro(req.body.acuerdo_cobro),

                pagador_flete:
                    req.body.pagador_flete || "",

                fechas:
                    req.body.fechas,

                servicio:
                    normalizarServicioCotizacion(
                        req.body.servicio
                    ),

                ruta:
                    req.body.ruta,

                valores:
                    valoresCalculados,

                estado:
                    req.body.estado ||
                    "EN_NEGOCIACION",

                observaciones:
                    req.body.observaciones
            });


        /*
        -----------------------------------------------------
        GUARDAMOS EN MONGODB ATLAS
        -----------------------------------------------------
        */

        const cotizacionGuardada =
            await guardarConAuditoria(nuevaCotizacion);


        /*
        -----------------------------------------------------
        CONSULTAMOS NUEVAMENTE LA COTIZACIÓN
        PARA MOSTRAR INFORMACIÓN DEL CLIENTE,
        PROVEEDOR Y USUARIO
        -----------------------------------------------------
        */

        const cotizacionCompleta =
            await Cotizacion
                .findById(
                    cotizacionGuardada._id
                )

                .populate(
                    "cliente",
                    "documento razon_social direccion_fiscal condicion_pago dias_credito"
                )

                .populate(
                    "proveedor_sugerido",
                    "documento razon_social"
                )

                .populate(
                    "vendedor",
                    "email rol"
                );


        /*
        -----------------------------------------------------
        RESPUESTA CORRECTA
        -----------------------------------------------------
        */

        return res.status(201).json({

            mensaje:
                "Cotización registrada correctamente",

            cotizacion:
                cotizacionCompleta
        });


    } catch (error) {

        console.error(
            "❌ Error al crear cotización:",
            error.message
        );


        return res.status(error.status || 400).json({

            mensaje:
                error.message
        });
    }
};


// =========================================================
// 7. LISTAR TODAS LAS COTIZACIONES
// =========================================================

exports.listar = async (req, res) => {

    try {

        await asignarOrdenesServicioFaltantes(
            Cotizacion
        );

        const cotizaciones =
            await Cotizacion
                .find(
                    filtroCotizacionesPermitidas(req, { archivada: { $ne: true } })
                )

                .populate(
                    "cliente",
                    "documento razon_social condicion_pago dias_credito"
                )

                .populate(
                    "proveedor_sugerido",
                    "documento razon_social"
                )

                .populate(
                    "vendedor",
                    "email rol"
                )

                .sort({
                    createdAt: -1
                });


        return res.status(200).json(
            cotizaciones
        );


    } catch (error) {

        console.error(
            "❌ Error al listar cotizaciones:",
            error.message
        );


        return res.status(500).json({

            mensaje:
                "No se pudieron cargar las cotizaciones"
        });
    }
};


// =========================================================
// 8. OBTENER UNA COTIZACIÓN POR ID
// =========================================================

exports.obtenerPorId = async (req, res) => {

    try {

        await asignarOrdenesServicioFaltantes(
            Cotizacion
        );

        const id =
            req.params.id;


        /*
        -----------------------------------------------------
        VALIDAMOS EL ID
        -----------------------------------------------------
        */

        validarObjectId(
            id,
            "La cotización"
        );


        /*
        -----------------------------------------------------
        BUSCAMOS LA COTIZACIÓN
        -----------------------------------------------------
        */

        const cotizacion =
            await Cotizacion
                .findOne(
                    filtroCotizacionesPermitidas(
                        req,
                        { _id: id }
                    )
                )

                .populate(
                    "cliente"
                )

                .populate(
                    "proveedor_sugerido"
                )

                .populate(
                    "vendedor",
                    "email rol"
                );


        /*
        -----------------------------------------------------
        SI NO EXISTE
        -----------------------------------------------------
        */

        if (!cotizacion) {

            return res.status(404).json({

                mensaje:
                    "Cotización no encontrada"
            });
        }


        /*
        -----------------------------------------------------
        RESPUESTA
        -----------------------------------------------------
        */

        return res.status(200).json(
            cotizacion
        );


    } catch (error) {

        console.error(
            "❌ Error al consultar cotización:",
            error.message
        );


        return res.status(error.status || 400).json({

            mensaje:
                error.message
        });
    }
};


// =========================================================
// 9. ACTUALIZAR UNA COTIZACIÓN
// =========================================================

exports.actualizar = async (req, res) => {

    try {

        const id =
            req.params.id;


        /*
        -----------------------------------------------------
        VALIDAR ID
        -----------------------------------------------------
        */

        validarObjectId(
            id,
            "La cotización"
        );


        /*
        -----------------------------------------------------
        BUSCAR COTIZACIÓN ACTUAL
        -----------------------------------------------------
        */

        const cotizacionActual =
            await Cotizacion.findById(id);


        if (!cotizacionActual) {

            return res.status(404).json({

                mensaje:
                    "Cotización no encontrada"
            });
        }


        if (
            esVendedorAutenticado(req) &&
            String(cotizacionActual.vendedor) !== String(req.usuario._id)
        ) {
            return res.status(403).json({
                mensaje:
                    "No tiene permisos para modificar esta cotización."
            });
        }


        /*
        -----------------------------------------------------
        DETERMINAMOS LAS REFERENCIAS FINALES
        -----------------------------------------------------
        */

        const vendedorFinal =
            esVendedorAutenticado(req)
                ? req.usuario._id
                : req.body.vendedor || cotizacionActual.vendedor;


        const clienteFinal =
            req.body.cliente ||
            cotizacionActual.cliente;


        const proveedorFinal =
            req.body.proveedor_sugerido !== undefined
                ? req.body.proveedor_sugerido
                : cotizacionActual.proveedor_sugerido;


        /*
        -----------------------------------------------------
        VALIDAMOS LAS REFERENCIAS
        -----------------------------------------------------
        */

        await validarReferencias({

            vendedor:
                vendedorFinal,

            cliente:
                clienteFinal,

            proveedor_sugerido:
                proveedorFinal,

            usuarioAutenticado:
                req.usuario
        });


        const solicitanteFinal =
            req.body.solicitante !== undefined
                ? await construirSolicitanteHeredado(
                    clienteFinal,
                    req.body.solicitante
                  )
                : null;


        /*
        -----------------------------------------------------
        CONSERVAMOS LOS VALORES ANTERIORES
        Y LOS COMBINAMOS CON LOS NUEVOS
        -----------------------------------------------------
        */

        const valoresActuales =
            cotizacionActual.valores
                ? cotizacionActual.valores.toObject()
                : {};


        const nuevosValores =
            req.body.valores || {};


        const valoresCombinados = {

            ...valoresActuales,

            ...nuevosValores,

            cliente: {

                ...(valoresActuales.cliente || {}),

                ...(nuevosValores.cliente || {})
            },

            proveedor: {

                ...(valoresActuales.proveedor || {}),

                ...(nuevosValores.proveedor || {})
            }
        };


        /*
        -----------------------------------------------------
        RECALCULAMOS LOS IMPORTES
        -----------------------------------------------------
        */

        const valoresCalculados =
            calcularValores(
                valoresCombinados
            );

        const condicionPago = normalizarCondicionPago(
            req.body.condicion_pago,
            req.body.dias_credito,
            cotizacionActual.condicion_pago,
            cotizacionActual.dias_credito
        );
        const pagoProveedor = normalizarPagoProveedor(
            req.body.pago_proveedor,
            cotizacionActual.pago_proveedor
        );


        /*
        -----------------------------------------------------
        ACTUALIZAMOS LOS CAMPOS
        -----------------------------------------------------
        */

        cotizacionActual.vendedor =
            vendedorFinal;


        cotizacionActual.cliente =
            clienteFinal;


        cotizacionActual.proveedor_sugerido =
            proveedorFinal || null;


        if (
            req.body.solicitante !== undefined
        ) {

            cotizacionActual.solicitante =
                solicitanteFinal;
        }


        if (
            req.body.condicion_pago !== undefined ||
            req.body.dias_credito !== undefined
        ) {
            cotizacionActual.condicion_pago =
                condicionPago.condicion_pago;
            cotizacionActual.dias_credito =
                condicionPago.dias_credito;
        }

        if (req.body.pago_proveedor !== undefined) {
            cotizacionActual.pago_proveedor = pagoProveedor;
        }


        if (req.body.acuerdo_cobro !== undefined) {
            cotizacionActual.acuerdo_cobro = normalizarAcuerdoCobro(req.body.acuerdo_cobro);
        }

        if (
            req.body.pagador_flete !== undefined
        ) {

            cotizacionActual.pagador_flete =
                req.body.pagador_flete;
        }


        if (
            req.body.fechas !== undefined
        ) {

            cotizacionActual.fechas = {

                ...(cotizacionActual.fechas?.toObject
                    ? cotizacionActual.fechas.toObject()
                    : {}),

                ...req.body.fechas
            };
        }


        if (
            req.body.servicio !== undefined
        ) {

            cotizacionActual.servicio = normalizarServicioCotizacion({

                ...(cotizacionActual.servicio?.toObject
                    ? cotizacionActual.servicio.toObject()
                    : {}),

                ...req.body.servicio
            });
        }


        if (
            req.body.ruta !== undefined
        ) {

            cotizacionActual.ruta = {

                ...(cotizacionActual.ruta?.toObject
                    ? cotizacionActual.ruta.toObject()
                    : {}),

                ...req.body.ruta
            };
        }


        cotizacionActual.valores =
            valoresCalculados;


        if (
            req.body.estado !== undefined
        ) {

            cotizacionActual.estado =
                req.body.estado;
        }


        if (
            req.body.observaciones !== undefined
        ) {

            cotizacionActual.observaciones =
                req.body.observaciones;
        }


        /*
        -----------------------------------------------------
        GUARDAMOS
        -----------------------------------------------------
        */

        await guardarConAuditoria(cotizacionActual);


        /*
        -----------------------------------------------------
        MOSTRAMOS LA INFORMACIÓN COMPLETA
        -----------------------------------------------------
        */

        const cotizacionActualizada =
            await Cotizacion
                .findById(id)

                .populate(
                    "cliente",
                    "documento razon_social direccion_fiscal condicion_pago dias_credito"
                )

                .populate(
                    "proveedor_sugerido",
                    "documento razon_social"
                )

                .populate(
                    "vendedor",
                    "email rol"
                );


        return res.status(200).json({

            mensaje:
                "Cotización actualizada correctamente",

            cotizacion:
                cotizacionActualizada
        });


    } catch (error) {

        console.error(
            "❌ Error al actualizar cotización:",
            error.message
        );


        return res.status(error.status || 400).json({

            mensaje:
                error.message
        });
    }
};


//Fin de la parte modificada//


//CONTROLADOR DE BOTON ELIMINAR//

// Compatibilidad: la antigua ruta destructiva queda bloqueada.
exports.eliminarCotizacion = (_req, res) => res.status(409).json({
  mensaje: "La eliminación permanente fue deshabilitada. Use Archivar para conservar el historial.",
});

function controladorArchivo(archivar) {
  return async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ mensaje: "El identificador de la cotización no es válido." });
      }
      const cotizacion = await cambiarArchivoCotizacion({
        cotizacionId: req.params.id,
        modelos: { Cotizacion, Operacion, GuiaRemision, Preliquidacion, Factura },
        archivar, motivo: req.body?.motivo,
      });
      return res.json({ mensaje: archivar ? "Cotización archivada. Sus datos se conservan." : "Cotización restaurada correctamente.", cotizacion });
    } catch (error) {
      return res.status(error.status || (error.name === "ValidationError" ? 400 : 500)).json({ mensaje: error.message });
    }
  };
}
exports.archivar = controladorArchivo(true);
exports.restaurar = controladorArchivo(false);

exports._internals = { calcularValores };
