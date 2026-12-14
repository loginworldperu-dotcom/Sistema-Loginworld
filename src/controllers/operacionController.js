const { guardarConAuditoria, crearConAuditoria } = require("../services/auditoriaService");
const mongoose = require("mongoose");
const Operacion = require("../models/operacionModel");
const Cotizacion = require("../models/cotizacionModel");
const Entidad = require("../models/entidadModel");
const GuiaRemision = require("../models/guiaRemisionModel");
const {
  asignarOrdenesServicioFaltantes,
  asegurarOrdenServicioCotizacion,
} = require("../services/ordenServicioService");

const {
  unidadesIndividualesDesdeServicio,
  normalizarAsignacionesUnidades,
  idsProveedoresAsignaciones,
} = require("../services/unidadesCargaService");

function errorSolicitud(mensaje) {
  const error = new Error(mensaje);
  error.status = 400;
  return error;
}

// Valida los proveedores de cada contenedor/unidad y completa sus datos.
// Si no se envía la lista, al crear se genera una fila por contenedor o
// vehículo cotizado con el proveedor principal.
async function resolverAsignacionesUnidades(lista, proveedorPrincipal, cotizacion, { generarSiFalta = false } = {}) {
  let asignaciones = lista;

  if (!Array.isArray(asignaciones)) {
    if (!generarSiFalta) return null;
    asignaciones = unidadesIndividualesDesdeServicio(
      subdocumentoPlano(cotizacion?.servicio)
    ).map((item) => ({ ...item, proveedor: proveedorPrincipal }));
  }

  const ids = [
    ...new Set([
      ...idsProveedoresAsignaciones(asignaciones),
      String(proveedorPrincipal?._id || proveedorPrincipal || ""),
    ].filter(Boolean)),
  ];

  if (ids.some((id) => !mongoose.isValidObjectId(id))) {
    throw errorSolicitud("Uno de los proveedores asignados no es válido.");
  }

  const entidades = await Entidad.find({ _id: { $in: ids } })
    .select("documento razon_social tipo")
    .lean();
  const proveedores = new Map(
    entidades
      .filter((entidad) => entidad.tipo?.includes("PROVEEDOR"))
      .map((entidad) => [String(entidad._id), entidad])
  );

  try {
    return normalizarAsignacionesUnidades(asignaciones, {
      proveedorPrincipal,
      proveedores,
    });
  } catch (error) {
    throw errorSolicitud(error.message);
  }
}

function subdocumentoPlano(valor) {
  return valor?.toObject?.() || valor || {};
}

function mezclarSubdocumento(actual, cambios) {
  return {
    ...subdocumentoPlano(actual),
    ...(cambios || {}),
  };
}

function trayectoOperacion(cotizacion, actual = {}, cambios = {}) {
  const rutaCotizacion = subdocumentoPlano(cotizacion?.ruta);
  const trayectoActual = subdocumentoPlano(actual);
  const trayectoSolicitado = subdocumentoPlano(cambios);
  const puntos = ["punto_inicio", "punto_final", "punto_devolucion"];

  return Object.fromEntries(puntos.map((punto) => [
    punto,
    String(Object.prototype.hasOwnProperty.call(trayectoSolicitado, punto)
      ? String(trayectoSolicitado[punto] || "").trim() || rutaCotizacion[punto] || ""
      : trayectoActual[punto] || rutaCotizacion[punto] || "").trim(),
  ]));
}

function numeroNoNegativo(valor) {
  const numero = Number(valor || 0);
  return Number.isFinite(numero) ? Math.max(0, numero) : 0;
}

function mensajeErrorFechas(fechas = {}) {
  if (!fechas.inicio || !fechas.fin) {
    return "";
  }

  const inicio = new Date(fechas.inicio);
  const fin = new Date(fechas.fin);

  if (
    Number.isNaN(inicio.getTime()) ||
    Number.isNaN(fin.getTime())
  ) {
    return "Las fechas de la operación no son válidas.";
  }

  return fin < inicio
    ? "La fecha de término no puede ser anterior a la fecha de inicio."
    : "";
}

function fechaInicioCotizada(cotizacion) {
  const fechaCarga = cotizacion?.fechas?.carga;

  if (!fechaCarga) {
    return null;
  }

  const fecha = new Date(fechaCarga);

  if (Number.isNaN(fecha.getTime())) {
    return null;
  }

  const dia = fecha.toISOString().slice(0, 10);
  const horaRegistrada = String(
    cotizacion?.ruta?.hora_inicio || "00:00"
  ).trim();
  const hora = /^\d{2}:\d{2}$/.test(horaRegistrada)
    ? horaRegistrada
    : "00:00";
  const inicio = new Date(`${dia}T${hora}:00-05:00`);

  return Number.isNaN(inicio.getTime()) ? null : inicio;
}

function normalizarIncidencias(incidencias) {
  if (!Array.isArray(incidencias)) {
    return [];
  }

  return incidencias
    .map((incidencia) => ({
      fecha: incidencia?.fecha || null,
      tipo: String(incidencia?.tipo || "OTRO").trim() || "OTRO",
      descripcion: String(incidencia?.descripcion || "")
        .trim()
        .slice(0, 1000),
    }))
    .filter((incidencia) => incidencia.descripcion);
}

function normalizarEstadoOperacion(estado) {
  const equivalencias = {
    POR_REVISAR: "POR_REVISAR",
    PENDIENTE: "POR_REVISAR",
    EN_CURSO: "EN_CURSO",
    EN_PROCESO: "EN_CURSO",
    FINALIZADA: "FINALIZADA",
    CERRADA: "FINALIZADA",
    CANCELADA: "FINALIZADA",
  };

  return equivalencias[String(estado || "").toUpperCase()] ||
    "POR_REVISAR";
}

function filtroEstadoOperacion(estado) {
  const estadoNormalizado = normalizarEstadoOperacion(estado);

  return {
    POR_REVISAR: { $in: ["POR_REVISAR", "PENDIENTE"] },
    EN_CURSO: { $in: ["EN_CURSO", "EN_PROCESO"] },
    FINALIZADA: {
      $in: ["FINALIZADA", "CERRADA", "CANCELADA"],
    },
  }[estadoNormalizado];
}


// ================================================================
// GUÍAS DE REMISIÓN VINCULADAS
// ================================================================

// Estos números los registra el módulo "Guías de remisión";
// Operaciones solo los muestra y nunca los sobrescribe.
const CAMPOS_DOCUMENTOS_DESDE_GUIAS = [
  "gr_remitente",
  "gr_transportista_logistc_world",
];
const ESTADOS_GRE_SIN_VALIDEZ = ["ANULADA", "CANCELADA"];

function documentosSinCamposDeGuias(documentos) {
  if (!documentos || typeof documentos !== "object") return documentos;
  const limpio = { ...documentos };
  CAMPOS_DOCUMENTOS_DESDE_GUIAS.forEach((campo) => delete limpio[campo]);
  return limpio;
}

function numeroOrdenServicioOperacion(operacion) {
  return String(
    operacion?.cotizacion?.numero_orden_servicio ||
    operacion?.datos_cotizados?.numero_orden_servicio ||
    ""
  ).trim();
}

function numerosDeGuia(guia) {
  const transportistaValida = guia?.transportista &&
    !ESTADOS_GRE_SIN_VALIDEZ.includes(guia.transportista.estado);
  return {
    gr_remitente: String(guia?.remitente?.numero || "").trim(),
    gr_transportista_logistc_world: transportistaValida
      ? String(guia.transportista.numero || "").trim()
      : "",
  };
}

// Completa los documentos de cada operación con las guías registradas en
// "Guías de remisión": la guía del servicio (vinculada a la operación) y,
// en su defecto, una guía manual con el mismo número de orden de servicio.
async function completarDocumentosDesdeGuias(operaciones = []) {
  if (!operaciones.length) return operaciones;

  const ids = operaciones.map((operacion) => operacion._id).filter(Boolean);
  const ordenes = [...new Set(operaciones.map(numeroOrdenServicioOperacion).filter(Boolean))];

  const guias = await GuiaRemision.find({
    $or: [
      { operacion: { $in: ids } },
      ...(ordenes.length ? [{ origen: "MANUAL", numero_orden_servicio: { $in: ordenes } }] : []),
    ],
  })
    .select("operacion origen numero_orden_servicio remitente.numero transportista.numero transportista.estado createdAt")
    .sort({ createdAt: -1 })
    .lean();

  const porOperacion = new Map();
  const porOrden = new Map();
  guias.forEach((guia) => {
    if (guia.operacion && !porOperacion.has(String(guia.operacion))) {
      porOperacion.set(String(guia.operacion), guia);
    }
    const orden = String(guia.numero_orden_servicio || "").trim();
    if (guia.origen === "MANUAL" && orden && !porOrden.has(orden)) {
      porOrden.set(orden, guia);
    }
  });

  return operaciones.map((operacion) => {
    const guiaServicio = porOperacion.get(String(operacion._id));
    const guiaManual = porOrden.get(numeroOrdenServicioOperacion(operacion));
    const deServicio = numerosDeGuia(guiaServicio);
    const deManual = numerosDeGuia(guiaManual);
    const documentos = { ...(operacion.documentos || {}) };

    CAMPOS_DOCUMENTOS_DESDE_GUIAS.forEach((campo) => {
      const numero = deServicio[campo] || deManual[campo];
      if (numero) documentos[campo] = numero;
    });

    return { ...operacion, documentos };
  });
}

function operacionParaRespuesta(operacion) {
  const datos = operacion?.toObject?.() || operacion;

  return {
    ...datos,
    fechas: {
      ...subdocumentoPlano(datos?.fechas),
      inicio: datos?.fechas?.inicio || fechaInicioCotizada(datos?.cotizacion) || null,
    },
    estado: normalizarEstadoOperacion(datos?.estado),
  };
}

function faltantesParaIniciarOperacion(cotizacion = {}) {
  const faltantes = [];
  if (!cotizacion.proveedor_sugerido) faltantes.push("proveedor");
  return faltantes;
}

function mensajeErrorFinalizacion(estado, fechas = {}) {
  if (normalizarEstadoOperacion(estado) !== "FINALIZADA") {
    return "";
  }

  if (!fechas.inicio) {
    return "Debe registrar el inicio antes de finalizar la operación.";
  }

  if (!fechas.fin) {
    return "Debe registrar el término antes de finalizar la operación.";
  }

  return mensajeErrorFechas(fechas);
}

function construirDatosCotizados(cotizacion, proveedor) {
  const cliente = cotizacion?.cliente || {};
  const solicitante = cotizacion?.solicitante || {};

  return {
    numero_orden_servicio:
      cotizacion?.numero_orden_servicio || "",
    numero_cotizacion: cotizacion?.numero_cotizacion || "",
    proveedor_nombre: proveedor?.razon_social || "",
    proveedor_ruc: proveedor?.documento || "",
    cliente_nombre: cliente?.razon_social || "",
    cliente_ruc: cliente?.documento || "",
    cliente_contacto: solicitante.nombre || "",
    cliente_celular: solicitante.telefono || "",
    servicio_empresa_nombre: cliente?.razon_social || "",
    tipo_carga: cotizacion?.servicio?.tipo_carga || "",
    tipo_servicio: cotizacion?.servicio?.tipo_servicio || "",
    carga_descripcion:
      cotizacion?.servicio?.descripcion_carga || "",
    peso_total: numeroNoNegativo(
      cotizacion?.servicio?.peso
    ),
  };
}

//Esta parte fue modificada//

exports.crearOperacion = async (req, res) => {
  try {
    const {
      cotizacion,
      proveedor,
      responsable,
      asignaciones_unidades,
      sub_proveedor_ruc_contratado,
      sub_proveedor_nombre_contratado,
      conductor,
      unidad,
      trayecto,
      fechas,
      trazabilidad,
      horas_extra,
      incidencias,
      observaciones,
      documentos,
      facturacion,
      estado,
    } = req.body;


    if (!cotizacion) {
      return res.status(400).json({
        mensaje: "Debe seleccionar una cotización.",
      });
    }


    if (!responsable) {
      return res.status(400).json({
        mensaje: "No se encontró el usuario responsable de la operación.",
      });
    }


    // ============================================================
    // VALIDAMOS QUE LA COTIZACIÓN EXISTA
    // ============================================================

    const referenciaCotizacion = String(cotizacion)
      .trim()
      .toUpperCase();

    const filtroCotizacion = /^LWD\d{4,}$/.test(
      referenciaCotizacion
    )
      ? { numero_orden_servicio: referenciaCotizacion }
      : mongoose.isValidObjectId(referenciaCotizacion)
        ? { _id: referenciaCotizacion }
        : null;

    if (!filtroCotizacion) {
      return res.status(400).json({
        mensaje: "El número de orden de servicio no es válido.",
      });
    }

    const cotizacionEncontrada = await Cotizacion.findOne(
      filtroCotizacion
    ).populate("cliente");

    if (!cotizacionEncontrada || cotizacionEncontrada.archivada || cotizacionEncontrada.eliminada) {
      return res.status(404).json({
        mensaje: "La cotización seleccionada no existe.",
      });
    }


    // ============================================================
    // SOLO COTIZACIONES ACEPTADAS PUEDEN PASAR A OPERACIONES
    // ============================================================

    if (cotizacionEncontrada.estado !== "ACEPTADA") {
      return res.status(400).json({
        mensaje:
          "Solo una cotización con estado ACEPTADA puede generar una operación.",
      });
    }

    const faltantesCotizacion = faltantesParaIniciarOperacion(
      cotizacionEncontrada
    );
    if (faltantesCotizacion.length) {
      return res.status(409).json({
        mensaje: `Cotizaciones debe completar: ${faltantesCotizacion.join(" y ")}.`,
        faltantes: faltantesCotizacion,
      });
    }

    const proveedorCotizacion = String(
      cotizacionEncontrada.proveedor_sugerido?._id ||
      cotizacionEncontrada.proveedor_sugerido ||
      ""
    );
    if (String(proveedor || "") !== proveedorCotizacion) {
      return res.status(400).json({
        mensaje: "El proveedor debe ser el registrado por Cotizaciones.",
      });
    }

    await asegurarOrdenServicioCotizacion(
      cotizacionEncontrada
    );


    const proveedorEncontrado = await Entidad.findById(proveedor);

    if (
      !proveedorEncontrado ||
      !proveedorEncontrado.tipo?.includes("PROVEEDOR")
    ) {
      return res.status(400).json({
        mensaje: "El proveedor seleccionado no es válido.",
      });
    }


    if (
      sub_proveedor_ruc_contratado &&
      !/^\d{11}$/.test(String(sub_proveedor_ruc_contratado))
    ) {
      return res.status(400).json({
        mensaje: "El RUC del subproveedor debe contener 11 dígitos.",
      });
    }


    const asignacionesUnidades = await resolverAsignacionesUnidades(
      asignaciones_unidades,
      proveedorEncontrado._id,
      cotizacionEncontrada,
      { generarSiFalta: true }
    );


    const fechasOperacion = {
      ...(fechas || {}),
      inicio: fechas?.inicio || fechaInicioCotizada(cotizacionEncontrada),
    };

    // El término del servicio ya no se registra a mano: se asigna
    // automáticamente cuando la operación se guarda como finalizada.
    if (
      normalizarEstadoOperacion(estado) === "FINALIZADA" &&
      !fechasOperacion.fin
    ) {
      fechasOperacion.fin = new Date();
    }
    const errorFechas = mensajeErrorFechas(fechasOperacion);

    if (errorFechas) {
      return res.status(400).json({
        mensaje: errorFechas,
      });
    }

    const estadoInicial = normalizarEstadoOperacion(estado);
    const errorFinalizacion = mensajeErrorFinalizacion(
      estadoInicial,
      fechasOperacion
    );

    if (errorFinalizacion) {
      return res.status(400).json({
        mensaje: errorFinalizacion,
      });
    }


    // ============================================================
    // EVITAMOS CREAR DOS OPERACIONES PARA LA MISMA COTIZACIÓN
    // ============================================================

    const operacionExistente = await Operacion.findOne({
      cotizacion: cotizacionEncontrada._id,
    });

    if (operacionExistente) {
      return res.status(400).json({
        mensaje:
          "Esta cotización ya tiene una operación registrada.",
      });
    }


    const nuevaOperacion = await crearConAuditoria(Operacion, {
      cotizacion: cotizacionEncontrada._id,
      proveedor,
      responsable,

      asignaciones_unidades: asignacionesUnidades || [],

      sub_proveedor_ruc_contratado:
        sub_proveedor_ruc_contratado || "",
      sub_proveedor_nombre_contratado:
        sub_proveedor_nombre_contratado || "",

      datos_cotizados: construirDatosCotizados(
        cotizacionEncontrada,
        proveedorEncontrado
      ),

      conductor: {
        nombre: conductor?.nombre || "",
        nombres: conductor?.nombres || "",
        apellidos: conductor?.apellidos || "",
        documento: conductor?.documento || "",
        licencia: conductor?.licencia || "",
        telefono: conductor?.telefono || "",
      },

      unidad: {
        placa: unidad?.placa || "",
        carreta_placa: unidad?.carreta_placa || "",
        tipo: unidad?.tipo || "",
        marca: unidad?.marca || "",
        color: unidad?.color || "",
        modelo: unidad?.modelo || "",
        marca_modelo: unidad?.marca_modelo || "",
        mtc_registro: unidad?.mtc_registro || "",
        gps_monitoreo: Boolean(unidad?.gps_monitoreo),
      },

      trayecto: trayectoOperacion(cotizacionEncontrada, {}, trayecto),

      fechas: {
        inicio: fechasOperacion.inicio,
        fin: fechasOperacion.fin || null,
      },

      trazabilidad: trazabilidad || {},

      horas_extra: numeroNoNegativo(horas_extra),

      incidencias: normalizarIncidencias(incidencias),

      observaciones: observaciones || "",

      documentos: documentosSinCamposDeGuias(documentos) || {},

      facturacion: facturacion || {},

      estado: estadoInicial,

      fecha_cierre:
        estadoInicial === "FINALIZADA"
          ? new Date()
          : null,
    });


    const operacionCompleta = await Operacion.findById(
      nuevaOperacion._id
    )
      .populate({
        path: "cotizacion",
        populate: {
          path: "cliente",
        },
      })
      .populate("proveedor")
      .populate("responsable");


    return res.status(201).json({
      mensaje: "Operación registrada correctamente.",
      operacion: operacionCompleta,
    });

  } catch (error) {

    console.error(
      "Error al crear operación:",
      error
    );

    return res.status(error.status || 500).json({
      mensaje:
        error.code === 11000
          ? "La cotización ya tiene una operación registrada."
          : error.status ? error.message : "No fue posible registrar la operación.",
    });
  }
};


// ================================================================
// LISTAR OPERACIONES
// ================================================================

exports.listarCotizacionesDisponibles = async (req, res) => {
  try {
    await asignarOrdenesServicioFaltantes(Cotizacion);

    const cotizaciones = await Cotizacion.find({
      estado: "ACEPTADA",
      archivada: { $ne: true },
      eliminada: { $ne: true },
    })
      .select([
        "numero_orden_servicio",
        "numero_cotizacion",
        "estado",
        "cliente",
        "proveedor_sugerido",
        "pago_proveedor",
        "solicitante",
        "servicio",
        "fechas",
        "ruta",
      ].join(" "))
      .populate("cliente", "documento razon_social")
      .populate("proveedor_sugerido", "documento razon_social")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json(cotizaciones);
  } catch (error) {
    console.error(
      "Error al listar cotizaciones disponibles para Operaciones:",
      error
    );

    return res.status(500).json({
      mensaje: "No fue posible cargar las cotizaciones disponibles.",
    });
  }
};

exports.listarOperaciones = async (req, res) => {
  try {

    await asignarOrdenesServicioFaltantes(
      Cotizacion
    );

    //Esta parte fue modificada//

    const filtro = {};


    if (req.query.estado) {
      filtro.estado = filtroEstadoOperacion(req.query.estado);
    }

    filtro.cotizacion = {
      $in: await Cotizacion.distinct("_id"),
    };


    const operaciones = await Operacion.find(filtro)
      .populate({
        path: "cotizacion",
        populate: {
          path: "cliente",
        },
      })
      .populate("proveedor")
      .populate("responsable");

    //Fin de parte modificada//


    return res.status(200).json(
      await completarDocumentosDesdeGuias(
        operaciones.map(operacionParaRespuesta)
      )
    );

  } catch (error) {

    console.error(
      "Error al listar operaciones:",
      error
    );

    return res.status(500).json({
      mensaje: "No fue posible listar las operaciones.",
    });
  }
};


// ================================================================
// CONSULTAR UNA OPERACIÓN
// ================================================================

exports.obtenerOperacion = async (req, res) => {
  try {

    await asignarOrdenesServicioFaltantes(
      Cotizacion
    );

    const operacion = await Operacion.findById(
      req.params.id
    )
      .populate({
        path: "cotizacion",
        populate: {
          path: "cliente",
        },
      })
      .populate("proveedor")
      .populate("responsable");


    if (!operacion || !operacion.cotizacion) {
      return res.status(404).json({
        mensaje: "La operación no existe.",
      });
    }


    const [respuesta] = await completarDocumentosDesdeGuias([
      operacionParaRespuesta(operacion),
    ]);

    return res.status(200).json(respuesta);

  } catch (error) {

    console.error(
      "Error al consultar operación:",
      error
    );

    return res.status(500).json({
      mensaje: "No fue posible consultar la operación.",
    });
  }
};


// ================================================================
// ACTUALIZAR OPERACIÓN
// ================================================================

exports.actualizarOperacion = async (req, res) => {
  try {

    const operacion = await Operacion.findById(
      req.params.id
    );


    if (!operacion) {
      return res.status(404).json({
        mensaje: "La operación no existe.",
      });
    }


    const estadoAnterior = normalizarEstadoOperacion(
      operacion.estado
    );

    // Convierte estados históricos al catálogo vigente cuando se editen.
    operacion.estado = estadoAnterior;


    const {
      proveedor,
      asignaciones_unidades,
      sub_proveedor_ruc_contratado,
      sub_proveedor_nombre_contratado,
      conductor,
      unidad,
      trayecto,
      fechas,
      trazabilidad,
      horas_extra,
      incidencias,
      observaciones,
      documentos,
      facturacion,
      estado,
    } = req.body;

    const cotizacionEncontrada = await Cotizacion.findById(
      operacion.cotizacion
    ).populate("cliente");

    let proveedorEncontrado = null;

    if (proveedor) {
      if (
        cotizacionEncontrada?.proveedor_sugerido &&
        String(proveedor) !== String(cotizacionEncontrada.proveedor_sugerido)
      ) {
        return res.status(400).json({
          mensaje: "El proveedor debe ser el registrado por Cotizaciones.",
        });
      }
      proveedorEncontrado = await Entidad.findById(proveedor);

      if (
        !proveedorEncontrado ||
        !proveedorEncontrado.tipo?.includes("PROVEEDOR")
      ) {
        return res.status(400).json({
          mensaje: "El proveedor seleccionado no es válido.",
        });
      }

      operacion.proveedor = proveedor;
    }

    const asignacionesUnidades = await resolverAsignacionesUnidades(
      asignaciones_unidades,
      operacion.proveedor,
      cotizacionEncontrada,
      // Operaciones anteriores sin asignaciones reciben las filas cotizadas.
      { generarSiFalta: !operacion.asignaciones_unidades?.length }
    );

    if (asignacionesUnidades) {
      operacion.asignaciones_unidades = asignacionesUnidades;
    }


    if (sub_proveedor_ruc_contratado !== undefined) {
      if (
        sub_proveedor_ruc_contratado &&
        !/^\d{11}$/.test(String(sub_proveedor_ruc_contratado))
      ) {
        return res.status(400).json({
          mensaje: "El RUC del subproveedor debe contener 11 dígitos.",
        });
      }

      operacion.sub_proveedor_ruc_contratado =
        sub_proveedor_ruc_contratado || "";
    }

    if (sub_proveedor_nombre_contratado !== undefined) {
      operacion.sub_proveedor_nombre_contratado =
        sub_proveedor_nombre_contratado || "";
    }


    const fechasCompletas = {
      ...subdocumentoPlano(operacion.fechas),
      ...(fechas || {}),
      inicio: fechas?.inicio !== undefined
        ? fechas.inicio
        : operacion.fechas?.inicio || fechaInicioCotizada(cotizacionEncontrada),
    };

    if (
      estado &&
      normalizarEstadoOperacion(estado) === "FINALIZADA" &&
      !fechasCompletas.fin
    ) {
      fechasCompletas.fin = new Date();
    }

    const errorFechas = mensajeErrorFechas(fechasCompletas);

    if (errorFechas) {
      return res.status(400).json({
        mensaje: errorFechas,
      });
    }


    //Esta parte fue modificada//

if (conductor) {

  operacion.conductor = {

    ...(
      operacion.conductor
        ?.toObject?.() ||
      {}
    ),

    ...conductor,

  };

}


if (unidad) {

  operacion.unidad = {

    ...(
      operacion.unidad
        ?.toObject?.() ||
      {}
    ),

    ...unidad,

  };

}

//Fin de parte modificada//


    if (trazabilidad) {
      operacion.trazabilidad = mezclarSubdocumento(
        operacion.trazabilidad,
        trazabilidad
      );
    }


    operacion.trayecto = trayectoOperacion(
      cotizacionEncontrada,
      operacion.trayecto,
      trayecto
    );


    operacion.fechas.inicio = fechasCompletas.inicio;

    if (fechas && fechas.fin !== undefined) {
      operacion.fechas.fin =
        fechas.fin || null;
    }

    if (fechasCompletas.fin && !operacion.fechas.fin) {
      operacion.fechas.fin = fechasCompletas.fin;
    }


    if (horas_extra !== undefined) {
      operacion.horas_extra =
        numeroNoNegativo(horas_extra);
    }


    if (Array.isArray(incidencias)) {
      operacion.incidencias = normalizarIncidencias(incidencias);
    }


    if (observaciones !== undefined) {
      operacion.observaciones =
        observaciones || "";
    }


    if (documentos) {
      operacion.documentos = mezclarSubdocumento(
        operacion.documentos,
        documentosSinCamposDeGuias(documentos)
      );
    }


    if (facturacion) {
      operacion.facturacion = mezclarSubdocumento(
        operacion.facturacion,
        facturacion
      );
    }


    const necesitaDatosCotizados =
      !operacion.datos_cotizados?.numero_cotizacion ||
      !operacion.datos_cotizados?.numero_orden_servicio;

    if (necesitaDatosCotizados) {
      const proveedorParaSnapshot =
        proveedorEncontrado ||
        await Entidad.findById(operacion.proveedor);

      if (cotizacionEncontrada && proveedorParaSnapshot) {
        await asegurarOrdenServicioCotizacion(
          cotizacionEncontrada
        );

        operacion.datos_cotizados = construirDatosCotizados(
          cotizacionEncontrada,
          proveedorParaSnapshot
        );
      }
    } else if (proveedorEncontrado) {
      operacion.datos_cotizados = mezclarSubdocumento(
        operacion.datos_cotizados,
        {
          proveedor_nombre:
            proveedorEncontrado.razon_social || "",
          proveedor_ruc:
            proveedorEncontrado.documento || "",
        }
      );
    }


    if (estado) {
      const estadoNormalizado = normalizarEstadoOperacion(estado);
      const errorFinalizacion = mensajeErrorFinalizacion(
        estadoNormalizado,
        fechasCompletas
      );

      if (errorFinalizacion) {
        return res.status(400).json({
          mensaje: errorFinalizacion,
        });
      }

      operacion.estado = estadoNormalizado;

      if (
        estadoNormalizado === "FINALIZADA" &&
        estadoAnterior !== "FINALIZADA"
      ) {
        operacion.fecha_cierre = new Date();
      } else if (estadoNormalizado !== "FINALIZADA") {
        operacion.fecha_cierre = null;
      }
    }


    await guardarConAuditoria(operacion);


    return res.status(200).json({
      mensaje: "Operación actualizada correctamente.",
      operacion,
    });

  } catch (error) {

    console.error(
      "Error al actualizar operación:",
      error
    );

    return res.status(error.status || 500).json({
      mensaje: error.status ? error.message : "No fue posible actualizar la operación.",
    });
  }
};


// ================================================================
// FINALIZAR OPERACIÓN
// ================================================================

exports.finalizarOperacion = async (req, res) => {
  try {

    const operacion = await Operacion.findById(
      req.params.id
    );


    if (!operacion) {
      return res.status(404).json({
        mensaje: "La operación no existe.",
      });
    }


    if (
      normalizarEstadoOperacion(operacion.estado) ===
      "FINALIZADA"
    ) {
      return res.status(400).json({
        mensaje: "La operación ya se encuentra finalizada.",
      });
    }


    if (!operacion.fechas.fin) {
      operacion.fechas.fin = new Date();
    }

    if (!operacion.fechas?.inicio) {
      return res.status(400).json({
        mensaje:
          "Debe registrar el inicio de la operación antes de finalizarla.",
      });
    }


    if (!operacion.fechas?.fin) {
      return res.status(400).json({
        mensaje:
          "Debe registrar el fin de la operación antes de finalizarla.",
      });
    }

    const errorFechas = mensajeErrorFechas(operacion.fechas);

    if (errorFechas) {
      return res.status(400).json({
        mensaje: errorFechas,
      });
    }


    operacion.estado = "FINALIZADA";
    operacion.fecha_cierre = new Date();

    await guardarConAuditoria(operacion);


    return res.status(200).json({
      mensaje:
        "Operación finalizada correctamente y disponible para Preliquidación.",
      operacion,
    });

  } catch (error) {

    console.error(
      "Error al finalizar operación:",
      error
    );

    return res.status(error.status || 500).json({
      mensaje: error.status ? error.message : "No fue posible finalizar la operación.",
    });
  }
};

// Alias temporal para clientes anteriores que aún usan /cerrar.
exports.cerrarOperacion = exports.finalizarOperacion;

exports._internals = {
  completarDocumentosDesdeGuias,
  documentosSinCamposDeGuias,
  trayectoOperacion,
  faltantesParaIniciarOperacion,
  fechaInicioCotizada,
  operacionParaRespuesta,
};

//Fin de parte modificada//
