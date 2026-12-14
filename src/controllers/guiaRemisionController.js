const { guardarConAuditoria, auditarConsulta } = require("../services/auditoriaService");
const mongoose = require("mongoose");
const crypto = require("node:crypto");

const Correlativo = require("../models/correlativoModel");
const Cotizacion = require("../models/cotizacionModel");
const GuiaRemision = require("../models/guiaRemisionModel");
const Operacion = require("../models/operacionModel");
const { generarGuiaTransportistaPdf } = require(
  "../services/guiaTransportistaPdfService"
);
const {
  configuracionSunat,
  exigirConfiguracion,
} = require("../services/sunatConfigService");
const {
  firmarXml,
  generarGreTransportistaXml,
} = require("../services/sunatXmlService");
const {
  consultarGre,
  enviarGre,
} = require("../services/sunatSubmissionService");
const {
  consultarGreTransportistaNubefact,
  emitirGreTransportistaNubefact,
} = require("../services/nubefactClientService");
const {
  configuracionNubefact,
  exigirConfiguracionNubefact,
} = require("../services/nubefactConfigService");
const { mapearGreTransportistaNubefact } = require("../services/nubefactMapperService");
const {
  ESTADOS_ENVIABLES_NUBEFACT,
  aplicarConsultaNubefact,
  aplicarErrorNubefact,
  aplicarResultadoNubefact,
  crearIntentoNubefact,
  resolverArtefactoNubefact,
  resultadoPublicoNubefact,
} = require("../services/nubefactDocumentService");
const {
  ESTADOS_GRE_VIGENTES,
  construirObservaciones,
  diaLimaGre,
  huellaTraslado,
  normalizarNumeroGuia,
  numeroGuiaRemitenteValido,
  redondearPeso,
} = require("../services/guiaRemisionService");
const { validarRuc } = require("../services/sunatService");
const { esUbigeoValido } = require("../services/ubigeoService");
const {
  ORIGEN_MANUAL,
  construirGuiaManual,
} = require("../services/documentoManualService");

const texto = (valor) =>
  typeof valor === "string" ? valor.trim() : "";

const validarId = (id, campo) => {
  if (!mongoose.isValidObjectId(id)) {
    const error = new Error(`${campo} no es valido.`);
    error.status = 400;
    throw error;
  }
};

const fechaValida = (valor, campo, obligatoria = false) => {
  if (!valor && !obligatoria) return null;
  const entrada = String(valor || "").trim();
  const fechaLocal = entrada.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  const fecha = fechaLocal
    ? new Date(Date.UTC(
      Number(fechaLocal[1]), Number(fechaLocal[2]) - 1, Number(fechaLocal[3]),
      Number(fechaLocal[4] || 12) + 5, Number(fechaLocal[5] || 0), Number(fechaLocal[6] || 0)
    ))
    : new Date(valor);
  if (Number.isNaN(fecha.getTime())) {
    const error = new Error(`${campo} no es valida.`);
    error.status = 400;
    throw error;
  }
  return fecha;
};

// SUNAT exige que el inicio del traslado sea igual o posterior a la fecha de
// emisión y rechaza guías emitidas hace más de un día. Al enviar, la emisión se
// fija en el momento real del envío y las fechas opcionales vacías o pasadas se
// ajustan a ese mismo día.
const fechasEfectivasGre = (transportista = {}, fechaEnvio = new Date()) => {
  const diaEnvio = diaLimaGre(fechaEnvio);
  const ajustar = (valor, respaldo) => {
    const dia = diaLimaGre(valor);
    return dia && dia >= diaEnvio ? new Date(valor) : respaldo;
  };
  const inicio = ajustar(transportista.fecha_inicio_traslado, fechaEnvio);
  const entrega = ajustar(transportista.fecha_entrega_transportista, inicio);
  return {
    fecha_emision: fechaEnvio,
    fecha_inicio_traslado: inicio,
    fecha_entrega_transportista: entrega,
  };
};

const emisorTransportista = () => ({
  ruc: texto(process.env.FACTURA_EMISOR_RUC),
  razon_social: texto(process.env.FACTURA_EMISOR_RAZON_SOCIAL),
  direccion: texto(process.env.FACTURA_EMISOR_DIRECCION),
});

const popularOperacion = (consulta) =>
  consulta
    .populate({
      path: "cotizacion",
      populate: { path: "cliente" },
    })
    .populate("proveedor")
    .populate("responsable");

function responderError(res, error, mensajePredeterminado) {
  if (error?.guiaRegistrada) {
    return res.status(409).json({ mensaje: error.message, guia_registrada: error.guiaRegistrada });
  }
  console.error(mensajePredeterminado, error);

  if (error?.code === 11000) {
    if (error.keyPattern?.huella_traslado) {
      return res.status(409).json({ mensaje: "Ya existe una GRE Transportista vigente para este traslado. Consulte el listado de guías registradas." });
    }
    if (error.keyPattern?.["transportista.numero"]) {
      return res.status(409).json({ mensaje: "El correlativo de la GRE Transportista ya está registrado." });
    }
    return res.status(409).json({
      mensaje: "La operacion ya tiene una guia de remision registrada.",
    });
  }

  return res.status(error?.status || 400).json({
    mensaje: error?.message || mensajePredeterminado,
  });
}

async function descargarArtefactoNubefact(req, res, tipo) {
  try {
    validarId(req.params.id, "La guia");
    const guia = await GuiaRemision.findById(req.params.id)
      .select("+transportista.nubefact.archivos.pdf_zip_base64 +transportista.nubefact.archivos.xml_zip_base64 +transportista.nubefact.archivos.cdr_zip_base64")
      .lean();
    if (!guia?.transportista?.numero) {
      return res.status(404).json({ mensaje: "La GRE Transportista no existe." });
    }
    const artefacto = resolverArtefactoNubefact(
      guia.transportista.nubefact,
      tipo,
      guia.transportista.numero
    );
    if (!artefacto) {
      return res.status(404).json({ mensaje: `Nubefact todavía no entregó el archivo ${tipo.toUpperCase()} de esta GRE.` });
    }
    if (artefacto.enlace) return res.redirect(302, artefacto.enlace);
    res.setHeader("Content-Type", artefacto.contentType);
    res.setHeader("Content-Disposition", `attachment; filename="${artefacto.nombre}"`);
    return res.send(artefacto.buffer);
  } catch (error) {
    return responderError(res, error, `No fue posible descargar el ${tipo.toUpperCase()} desde Nubefact.`);
  }
}

async function obtenerOperacion(id) {
  validarId(id, "La operacion");
  const operacion = await popularOperacion(Operacion.findById(id));
  if (!operacion) {
    const error = new Error("La operacion seleccionada no existe.");
    error.status = 404;
    throw error;
  }
  if (!operacion.cotizacion) {
    const error = new Error("La operacion no tiene una cotizacion vinculada.");
    error.status = 400;
    throw error;
  }
  return operacion;
}

function entidadCliente(operacion) {
  const cliente = operacion.cotizacion?.cliente || {};
  return {
    ruc: texto(cliente.documento) || texto(operacion.datos_cotizados?.cliente_ruc),
    razon_social:
      texto(cliente.razon_social) || texto(operacion.datos_cotizados?.cliente_nombre),
    direccion: texto(cliente.direccion_fiscal),
  };
}

function entidadDestinatario(operacion, datos = {}) {
  const cliente = entidadCliente(operacion);
  return {
    ruc: texto(datos.ruc) || cliente.ruc,
    razon_social: texto(datos.razon_social) || cliente.razon_social,
    direccion: texto(datos.direccion) || cliente.direccion,
  };
}

function datosCarga(operacion, datos = {}) {
  const cotizacion = operacion.cotizacion || {};
  const servicio = cotizacion.servicio || {};
  const documentos = operacion.documentos || {};
  return {
    descripcion: datos.descripcion !== undefined ? texto(datos.descripcion) :
      texto(servicio.descripcion_carga) ||
      texto(operacion.datos_cotizados?.carga_descripcion) ||
      texto(servicio.tipo_servicio) ||
      "CARGA GENERAL",
    cantidad: Math.max(0, Number(datos.cantidad ?? servicio.cantidad ?? 1)),
    unidad_medida:
      datos.unidad_medida !== undefined ? texto(datos.unidad_medida) : texto(servicio.unidad_medida) || "UNIDAD",
    peso_bruto: redondearPeso(datos.peso_bruto ?? servicio.peso ?? 0),
    unidad_peso: "KGM",
    contenedor_numero: datos.contenedor_numero !== undefined
      ? texto(datos.contenedor_numero) : texto(documentos.contenedor_numero),
    precinto_numero: texto(datos.precinto_numero),
  };
}

function documentoRelacionado(operacion, reqBody = {}) {
  const documentos = operacion.documentos || {};
  const numero =
    texto(reqBody.documento_relacionado_numero) ||
    texto(documentos.dam_numero) ||
    texto(documentos.dua_numero);
  return {
    tipo:
      texto(reqBody.documento_relacionado_tipo) ||
      (documentos.dam_numero ? "DAM" : documentos.dua_numero ? "DUA" : ""),
    numero,
  };
}

function datosCorrelativoTransportista(configNubefact) {
  if (configNubefact || configuracionNubefact().principal) {
    const config = configNubefact || exigirConfiguracionNubefact();
    const serie = config.series.greTransportista;
    return {
      serie,
      id: `guia-transportista-nubefact-${config.modo}-${serie.toLowerCase()}`,
      inicial: config.correlativosIniciales.greTransportista,
    };
  }
  const serie = configuracionSunat().gre.serieTransportista;
  return { serie, id: `guia-transportista-sunat-${serie.toLowerCase()}`, inicial: 0 };
}

async function prepararCorrelativoTransportista(configNubefact) {
  const datos = datosCorrelativoTransportista(configNubefact);
  try {
    await Correlativo.updateOne(
      { _id: datos.id },
      { $setOnInsert: { valor: datos.inicial } },
      { upsert: true, timestamps: { updatedAt: false } }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  return datos;
}

async function siguienteNumeroTransportista({ id, serie }, session) {
  const correlativo = await Correlativo.findByIdAndUpdate(
    id,
    { $inc: { valor: 1 } },
    { returnDocument: "after", session }
  );
  return `${serie}-${String(correlativo.valor).padStart(4, "0")}`;
}

async function buscarGuiaDelTraslado(guia, huella, session) {
  const filtro = {
    _id: { $ne: guia._id },
    "transportista.estado": { $in: ESTADOS_GRE_VIGENTES },
    "transportista.numero": { $type: "string", $ne: "" },
  };
  const registrada = await GuiaRemision.findOne({ ...filtro, huella_traslado: huella }).session(session);
  if (registrada) return registrada;

  // Las guías anteriores no tienen huella. Se comparan los datos de traslado guardados.
  const anteriores = GuiaRemision.find({
    ...filtro,
    huella_traslado: { $exists: false },
    "remitente.emisor.ruc": guia.remitente.emisor?.ruc || "",
    "remitente.destinatario.ruc": guia.remitente.destinatario?.ruc || "",
    "remitente.punto_partida_ubigeo": guia.remitente.punto_partida_ubigeo,
    "remitente.punto_llegada_ubigeo": guia.remitente.punto_llegada_ubigeo,
  }).sort({ createdAt: 1 }).session(session).cursor();
  for await (const anterior of anteriores) {
    if (huellaTraslado(anterior) === huella) return anterior;
  }
  return null;
}

function errorTrasladoDuplicado(guia) {
  return Object.assign(new Error(
    `El traslado ya está registrado en la GRE Transportista ${guia.transportista.numero}. Consulte esa guía en el listado.`
  ), { guiaRegistrada: guia._id });
}

function validarDatosTransporte(operacion, guia, entrada = {}) {
  const errores = [];
  const pagadorFlete = texto(entrada.pagador_flete).toUpperCase();
  const transporteSubcontratado = Boolean(entrada.transporte_subcontratado);
  if (!guia.remitente?.numero) errores.push("GRE Remitente");
  if (!guia.remitente?.punto_partida) errores.push("punto de partida");
  if (!esUbigeoValido(guia.remitente?.punto_partida_ubigeo)) errores.push("ubigeo de partida válido según el catálogo del INEI");
  if (!guia.remitente?.punto_llegada) errores.push("punto de llegada");
  if (!esUbigeoValido(guia.remitente?.punto_llegada_ubigeo)) errores.push("ubigeo de llegada válido según el catálogo del INEI");
  if (!["REMITENTE", "SUBCONTRATADOR", "TERCERO"].includes(pagadorFlete)) {
    errores.push("pagador del flete (remitente, subcontratador o tercero)");
  }
  if (transporteSubcontratado && (
    !validarRuc(operacion.sub_proveedor_ruc_contratado) ||
    !texto(operacion.sub_proveedor_nombre_contratado) ||
    String(operacion.sub_proveedor_ruc_contratado) === String(emisorTransportista().ruc)
  )) {
    errores.push("RUC y razón social válidos del subcontratador, distintos del transportista");
  }
  if (pagadorFlete === "SUBCONTRATADOR" && !transporteSubcontratado) {
    errores.push("marque el transporte subcontratado si el subcontratador paga el flete");
  }
  if (pagadorFlete === "TERCERO") {
    const documento = texto(entrada.pagador?.ruc);
    if (!( /^\d{8}$/.test(documento) || validarRuc(documento) )) {
      errores.push("DNI de 8 dígitos o RUC válido del tercero pagador");
    }
    if (!texto(entrada.pagador?.razon_social)) errores.push("nombre o razón social del tercero pagador");
  }

  if (errores.length) {
    const error = new Error(
      `Complete los siguientes datos antes de emitir la GRE Transportista: ${errores.join(", ")}.`
    );
    error.status = 400;
    throw error;
  }
}

exports.listarOperaciones = async (req, res) => {
  try {
    const cotizacionIds = await Cotizacion.distinct("_id");
    const operaciones = await popularOperacion(
      Operacion.find({
        cotizacion: { $in: cotizacionIds },
      }).sort({ updatedAt: -1 })
    );
    const guias = await GuiaRemision.find({
      operacion: { $in: operaciones.map((operacion) => operacion._id) },
    }).lean();
    const guiaPorOperacion = new Map(
      guias.map((guia) => [String(guia.operacion), guia])
    );

    return res.status(200).json(
      operaciones.map((operacion) => ({
        operacion,
        guia: guiaPorOperacion.get(String(operacion._id)) || null,
      }))
    );
  } catch (error) {
    return responderError(res, error, "No fue posible cargar las operaciones para guias.");
  }
};

exports.listar = async (req, res) => {
  try {
    const filtro = req.query?.origen === ORIGEN_MANUAL
      ? { origen: ORIGEN_MANUAL }
      : {
        $or: [
          { origen: ORIGEN_MANUAL },
          { cotizacion: { $in: await Cotizacion.distinct("_id") } },
        ],
      };
    const guias = await GuiaRemision.find(filtro).sort({ updatedAt: -1 }).lean();
    return res.status(200).json(guias);
  } catch (error) {
    return responderError(res, error, "No fue posible listar las guias de remision.");
  }
};

// ----------------------------------------------------------------
// GRE TRANSPORTISTA MANUAL: sin operación vinculada.
// ----------------------------------------------------------------

const ESTADOS_GRE_BLOQUEADOS = ["ENVIANDO", "INCIERTO", "ACEPTADA", "OBSERVADA", "ANULADA", "CANCELADA"];

exports.crearManual = async (req, res) => {
  try {
    if (!req.usuario?._id) throw Object.assign(new Error("La sesión no tiene un usuario responsable válido."), { status: 401 });
    const datos = construirGuiaManual(req.body || {}, { emisor: emisorTransportista() });
    const contador = await prepararCorrelativoTransportista();
    const { guia, creada } = await GuiaRemision.db.transaction(async (session) => {
      const nueva = new GuiaRemision({
        origen: ORIGEN_MANUAL,
        numero_orden_servicio: datos.numero_orden_servicio,
        remitente: {
          ...datos.remitente,
          registrado_por: req.usuario._id,
          fecha_registro: new Date(),
        },
        transportista: {
          ...datos.transportista,
          emitido_por: req.usuario._id,
          sunat: { modo: configuracionSunat().modo },
        },
      });
      const huella = huellaTraslado(nueva);
      const existente = await buscarGuiaDelTraslado(nueva, huella, session);
      if (existente) return { guia: existente, creada: false };

      nueva.huella_traslado = huella;
      nueva.transportista.numero = await siguienteNumeroTransportista(contador, session);
      await guardarConAuditoria(nueva, { session });
      return { guia: nueva, creada: true };
    });

    const numero = guia.transportista.numero;
    return res.status(creada ? 201 : 200).json({
      mensaje: creada
        ? `GRE Transportista manual ${numero} preparada. Puede enviarla desde la tabla.`
        : `El traslado ya está registrado en la GRE Transportista ${numero}.`,
      guia,
    });
  } catch (error) {
    return responderError(res, error, "No fue posible preparar la GRE manual.");
  }
};

exports.actualizarManual = async (req, res) => {
  try {
    validarId(req.params.id, "La guia");
    if (!req.usuario?._id) throw Object.assign(new Error("La sesión no tiene un usuario responsable válido."), { status: 401 });
    const guia = await GuiaRemision.findById(req.params.id)
      .select("+transportista.sunat.archivo_xml_base64 +transportista.sunat.cdr_zip_base64 +transportista.historial");
    if (!guia || guia.origen !== ORIGEN_MANUAL) {
      return res.status(404).json({ mensaje: "La GRE manual no existe." });
    }
    const actual = guia.transportista || {};
    if (ESTADOS_GRE_BLOQUEADOS.includes(actual.estado) ||
      (actual.estado !== "RECHAZADA" && (actual.sunat?.enviado_en || actual.nubefact?.enviado_en))) {
      return res.status(409).json({ mensaje: "La GRE ya fue enviada y no puede modificarse." });
    }

    const datos = construirGuiaManual(req.body || {}, { emisor: emisorTransportista() });
    const fueRechazada = actual.estado === "RECHAZADA";
    const historial = [...(actual.historial || [])];
    if (fueRechazada) {
      const anterior = actual.toObject?.() || { ...actual };
      delete anterior.historial;
      historial.push({ ...anterior, archivado_en: new Date() });
    }
    const contador = fueRechazada ? await prepararCorrelativoTransportista() : null;

    guia.numero_orden_servicio = datos.numero_orden_servicio;
    guia.remitente = {
      ...datos.remitente,
      registrado_por: guia.remitente?.registrado_por || req.usuario._id,
      fecha_registro: guia.remitente?.fecha_registro || new Date(),
    };
    guia.transportista = {
      ...datos.transportista,
      numero: actual.numero,
      emitido_por: actual.emitido_por || req.usuario._id,
      historial,
      sunat: fueRechazada ? { modo: configuracionSunat().modo } : actual.sunat || { modo: configuracionSunat().modo },
      nubefact: fueRechazada ? {} : actual.nubefact || {},
    };
    const huella = huellaTraslado(guia);
    await GuiaRemision.db.transaction(async (session) => {
      const existente = await buscarGuiaDelTraslado(guia, huella, session);
      if (existente) throw errorTrasladoDuplicado(existente);
      guia.huella_traslado = huella;
      guia.transportista.numero = contador ? await siguienteNumeroTransportista(contador, session) : actual.numero;
      await guardarConAuditoria(guia, { session });
    });

    const numero = guia.transportista.numero;
    return res.status(200).json({
      mensaje: fueRechazada
        ? `La GRE anterior fue rechazada y quedó en el historial. Se preparó la nueva guía ${numero}.`
        : `GRE manual ${numero} actualizada.`,
      guia,
    });
  } catch (error) {
    return responderError(res, error, "No fue posible actualizar la GRE manual.");
  }
};

exports.registrarRemitente = async (req, res) => {
  try {
    if (!req.usuario?._id) throw Object.assign(new Error("La sesión no tiene un usuario responsable válido."), { status: 401 });
    const operacion = await obtenerOperacion(req.body?.operacion);
    const numero = normalizarNumeroGuia(req.body?.numero);

    if (!numeroGuiaRemitenteValido(numero)) {
      return res.status(400).json({
        mensaje:
          "El numero de GRE Remitente debe tener una serie de cuatro caracteres y correlativo, por ejemplo EG07-4517 o T001-123.",
      });
    }

    const existente = await GuiaRemision.findOne({ operacion: operacion._id });
    const anterior = existente?.transportista;
    const fueRechazada = anterior?.estado === "RECHAZADA";
    if (!fueRechazada && (ESTADOS_GRE_BLOQUEADOS.includes(anterior?.estado) ||
      anterior?.sunat?.enviado_en || anterior?.nubefact?.enviado_en)) {
      return res.status(409).json({ mensaje: "La GRE Transportista está enviada o aceptada; su información vinculada no se puede modificar." });
    }

    const remitenteIngresado = req.body?.remitente;
    const emisorRegistrado = existente?.remitente?.emisor;
    const datosEmisor = remitenteIngresado === undefined
      ? emisorRegistrado?.ruc ? emisorRegistrado : entidadCliente(operacion)
      : remitenteIngresado;
    const emisor = {
      ruc: texto(datosEmisor?.ruc),
      razon_social: texto(datosEmisor?.razon_social),
      direccion: texto(datosEmisor?.direccion),
    };
    const destinatario = entidadDestinatario(
      operacion,
      req.body?.destinatario || {}
    );
    const relacionado = documentoRelacionado(operacion, req.body);
    const cotizacion = operacion.cotizacion || {};
    const trayecto = operacion.trayecto || cotizacion.ruta || {};
    const carga = datosCarga(operacion, req.body?.carga || {});
    const fechaEmision = fechaValida(
      req.body?.fecha_emision,
      "La fecha de emision de la GRE Remitente",
      true
    );
    const puntoPartida =
      texto(req.body?.punto_partida) || texto(trayecto.punto_inicio);
    const puntoLlegada =
      texto(req.body?.punto_llegada) || texto(trayecto.punto_final);
    const puntoPartidaUbigeo = texto(req.body?.punto_partida_ubigeo);
    const puntoLlegadaUbigeo = texto(req.body?.punto_llegada_ubigeo);

    if (!emisor.ruc || !emisor.razon_social) {
      return res.status(400).json({
        mensaje: "Registre el RUC o DNI y el nombre o razón social del remitente.",
      });
    }
    if (remitenteIngresado !== undefined && !validarRuc(emisor.ruc) && !/^\d{8}$/.test(emisor.ruc)) {
      return res.status(400).json({ mensaje: "El remitente debe tener un RUC válido o un DNI de 8 dígitos." });
    }
    if (remitenteIngresado !== undefined && (emisor.razon_social.length > 100 || emisor.direccion.length > 100)) {
      return res.status(400).json({ mensaje: "El nombre y la dirección del remitente admiten hasta 100 caracteres cada uno." });
    }
    if (!destinatario.ruc || !destinatario.razon_social) {
      return res.status(400).json({
        mensaje: "Registre el RUC y la razón social del destinatario.",
      });
    }
    if (!puntoPartida || !puntoLlegada) {
      return res.status(400).json({
        mensaje: "Registre el punto de partida y el punto de llegada.",
      });
    }
    if (
      (puntoPartidaUbigeo && !esUbigeoValido(puntoPartidaUbigeo)) ||
      (puntoLlegadaUbigeo && !esUbigeoValido(puntoLlegadaUbigeo))
    ) {
      return res.status(400).json({
        mensaje: "El ubigeo de partida o llegada no existe en el catálogo oficial del INEI.",
      });
    }

    const remitente = {
      estado: "REGISTRADA",
      numero,
      fecha_emision: fechaEmision,
      motivo_traslado: texto(req.body?.motivo_traslado) || "IMPORTACION",
      modalidad_traslado: "PUBLICO",
      punto_partida: puntoPartida,
      punto_partida_ubigeo: puntoPartidaUbigeo,
      punto_partida_codigo_local: texto(req.body?.punto_partida_codigo_local) || "0000",
      punto_llegada: puntoLlegada,
      punto_llegada_ubigeo: puntoLlegadaUbigeo,
      punto_llegada_codigo_local: texto(req.body?.punto_llegada_codigo_local) || "0000",
      emisor,
      destinatario,
      documento_relacionado_tipo: relacionado.tipo,
      documento_relacionado_numero: relacionado.numero,
      carga,
      observaciones: "",
      registrado_por: req.usuario._id,
      fecha_registro: new Date(),
    };

    const actualizaciones = {
      cotizacion: cotizacion._id,
      numero_orden_servicio:
        texto(cotizacion.numero_orden_servicio) ||
        texto(operacion.datos_cotizados?.numero_orden_servicio),
      numero_cotizacion:
        texto(cotizacion.numero_cotizacion) ||
        texto(operacion.datos_cotizados?.numero_cotizacion),
      remitente,
    };

    // Una corrección del remitente se aplica a la nueva GRE al prepararla.
    if (anterior?.numero && !fueRechazada) {
      actualizaciones["transportista.punto_partida"] = puntoPartida;
      actualizaciones["transportista.punto_partida_ubigeo"] = puntoPartidaUbigeo;
      actualizaciones["transportista.punto_partida_codigo_local"] = remitente.punto_partida_codigo_local;
      actualizaciones["transportista.punto_llegada"] = puntoLlegada;
      actualizaciones["transportista.punto_llegada_ubigeo"] = puntoLlegadaUbigeo;
      actualizaciones["transportista.punto_llegada_codigo_local"] = remitente.punto_llegada_codigo_local;
      actualizaciones["transportista.remitente"] = emisor;
      actualizaciones["transportista.destinatario"] = destinatario;
      actualizaciones["transportista.guia_remitente_numero"] = numero;
      actualizaciones["transportista.carga"] = carga;
      const traslado = {
        _id: existente._id,
        numero_orden_servicio: actualizaciones.numero_orden_servicio,
        remitente,
        transportista: { ...anterior.toObject(), carga },
      };
      const huella = huellaTraslado(traslado);
      const duplicada = await buscarGuiaDelTraslado(traslado, huella, null);
      if (duplicada) throw errorTrasladoDuplicado(duplicada);
      actualizaciones.huella_traslado = huella;
    }

    const filtro = existente
      ? { _id: existente._id, __v: existente.__v ?? null }
      : { operacion: operacion._id, "transportista.numero": { $in: [null, ""] } };
    const guia = await GuiaRemision.db.transaction(async (session) => {
      const actualizada = await auditarConsulta(GuiaRemision.findOneAndUpdate(
        filtro,
        {
          $set: actualizaciones,
          $setOnInsert: { operacion: operacion._id },
        },
        { returnDocument: "after", upsert: !existente, runValidators: true }
      ), undefined, session);
      if (actualizada) {
        await auditarConsulta(Operacion.findByIdAndUpdate(operacion._id, {
          $set: { "documentos.gr_remitente": numero },
        }), undefined, session);
      }
      return actualizada;
    });
    if (!guia) {
      return res.status(409).json({ mensaje: "La guía cambió mientras editaba. Actualice el listado antes de guardar." });
    }

    return res.status(existente ? 200 : 201).json({
      mensaje: fueRechazada
        ? "GRE Remitente actualizada. Prepare una nueva GRE Transportista para usar los datos corregidos."
        : existente
        ? "GRE Remitente actualizada correctamente."
        : "GRE Remitente registrada correctamente.",
      guia,
    });
  } catch (error) {
    return responderError(res, error, "No fue posible registrar la GRE Remitente.");
  }
};

exports.emitirTransportista = async (req, res) => {
  try {
    if (!req.usuario?._id) throw Object.assign(new Error("La sesión no tiene un usuario responsable válido."), { status: 401 });
    const operacion = await obtenerOperacion(req.body?.operacion);
    const contador = await prepararCorrelativoTransportista();
    const { guia, yaEmitida, fueRechazada } = await GuiaRemision.db.transaction(async (session) => {
      const guia = await GuiaRemision.findOne({ operacion: operacion._id })
        .select("+transportista.sunat.archivo_xml_base64 +transportista.sunat.cdr_zip_base64 +transportista.nubefact.intentos +transportista.nubefact.archivos.pdf_zip_base64 +transportista.nubefact.archivos.xml_zip_base64 +transportista.nubefact.archivos.cdr_zip_base64 +transportista.historial")
        .session(session);
      if (!guia?.remitente?.numero) {
        throw Object.assign(new Error("Primero registre la GRE Remitente de la operación."), { status: 400 });
      }
      const anterior = guia.transportista;
      const yaEmitida = Boolean(anterior?.numero);
      const fueRechazada = anterior?.estado === "RECHAZADA";
      if (ESTADOS_GRE_BLOQUEADOS.includes(anterior?.estado) ||
        (!fueRechazada && (anterior?.sunat?.enviado_en || anterior?.nubefact?.enviado_en))) {
        throw Object.assign(new Error("La GRE Transportista ya fue enviada a SUNAT y no puede modificarse."), { status: 409 });
      }

      validarDatosTransporte(operacion, guia, req.body);
      guia.transportista = datosTransportistaOperacion(guia, operacion, req.body, req.usuario._id);
      const huella = huellaTraslado(guia);
      const duplicada = await buscarGuiaDelTraslado(guia, huella, session);
      if (duplicada) throw errorTrasladoDuplicado(duplicada);

      guia.huella_traslado = huella;
      guia.transportista.numero = yaEmitida && !fueRechazada
        ? anterior.numero
        : await siguienteNumeroTransportista(contador, session);
      await guardarConAuditoria(guia, { session });
      await auditarConsulta(Operacion.findByIdAndUpdate(operacion._id, {
        $set: { "documentos.gr_transportista_logistc_world": guia.transportista.numero },
      }), undefined, session);
      return { guia, yaEmitida, fueRechazada };
    });

    return res.status(yaEmitida && !fueRechazada ? 200 : 201).json({
      mensaje: yaEmitida && !fueRechazada
        ? "GRE Transportista actualizada correctamente."
        : fueRechazada
          ? "La GRE anterior fue rechazada y se conservó en el historial. Se preparó una nueva guía con numeración distinta."
          : "GRE Transportista preparada correctamente. Puede enviarla mediante Nubefact desde la tabla.",
      guia,
    });
  } catch (error) {
    return responderError(res, error, "No fue posible emitir la GRE Transportista.");
  }
};

function datosTransportistaOperacion(guia, operacion, entrada, usuario) {
  const anterior = guia.transportista;
  const fueRechazada = anterior?.estado === "RECHAZADA";
  const fechaInicio = fechaValida(
    entrada.fecha_inicio_traslado,
    "La fecha de inicio del traslado"
  );
  const fechaEntregaTransportista = fechaValida(
    entrada.fecha_entrega_transportista,
    "La fecha de entrega al transportista"
  );
  const historialTransportista = [...(anterior?.historial || [])];
  if (fueRechazada) {
    const previo = anterior.toObject();
    delete previo.historial;
    historialTransportista.push({ ...previo, archivado_en: new Date() });
  }
  const unidad = operacion.unidad || {};
  const conductor = operacion.conductor || {};
  const observacionAdicional = texto(entrada.observaciones);

  return {
    estado: "BORRADOR",
    fecha_emision: anterior?.fecha_emision || new Date(),
    fecha_inicio_traslado: fechaInicio,
    fecha_entrega_transportista: fechaEntregaTransportista,
    punto_partida: guia.remitente.punto_partida,
    punto_partida_ubigeo: guia.remitente.punto_partida_ubigeo,
    punto_partida_codigo_local: guia.remitente.punto_partida_codigo_local || "0000",
    punto_llegada: guia.remitente.punto_llegada,
    punto_llegada_ubigeo: guia.remitente.punto_llegada_ubigeo,
    punto_llegada_codigo_local: guia.remitente.punto_llegada_codigo_local || "0000",
    emisor: emisorTransportista(),
    remitente: guia.remitente.emisor,
    destinatario: guia.remitente.destinatario,
    guia_remitente_numero: guia.remitente.numero,
    carga: guia.remitente.carga,
    traslado: {
      transbordo_programado: Boolean(entrada.transbordo_programado),
      retorno_vehiculo_vacio: Boolean(entrada.retorno_vehiculo_vacio),
      retorno_envases_vacios: Boolean(entrada.retorno_envases_vacios),
      transporte_subcontratado: Boolean(entrada.transporte_subcontratado),
      pagador_flete: texto(entrada.pagador_flete).toUpperCase(),
    },
    vehiculo: entrada.incluir_vehiculo === false ? {} : {
      placa_principal: texto(unidad.placa),
      placa_secundaria: texto(unidad.carreta_placa),
      tipo: texto(unidad.tipo),
      marca: texto(unidad.marca),
      modelo: texto(unidad.modelo) || texto(unidad.marca_modelo),
      registro_mtc: texto(unidad.mtc_registro),
    },
    conductor: entrada.incluir_conductor === false ? {} : {
      nombre: texto(conductor.nombre),
      nombres: texto(conductor.nombres),
      apellidos: texto(conductor.apellidos),
      documento: texto(conductor.documento),
      licencia: texto(conductor.licencia),
    },
    subcontratador: {
      ruc: texto(operacion.sub_proveedor_ruc_contratado),
      razon_social: texto(operacion.sub_proveedor_nombre_contratado),
    },
    pagador: {
      ruc: texto(entrada.pagador?.ruc),
      razon_social: texto(entrada.pagador?.razon_social),
    },
    historial: historialTransportista,
    numero_orden_servicio: guia.numero_orden_servicio,
    observaciones: construirObservaciones({
      observacion: observacionAdicional,
    }),
    observacion_adicional: "",
    emitido_por: anterior?.emitido_por || usuario,
    sunat: fueRechazada
      ? { modo: configuracionSunat().modo }
      : anterior?.sunat || { modo: configuracionSunat().modo },
    nubefact: fueRechazada ? {} : anterior?.nubefact || {},
  };
}

exports.descargarPdf = async (req, res) => {
  try {
    validarId(req.params.id, "La guia");
    const guia = await GuiaRemision.findById(req.params.id).lean();
    if (!guia) {
      return res.status(404).json({ mensaje: "La guia de remision no existe." });
    }
    if (!guia.transportista?.numero) {
      return res.status(400).json({
        mensaje: "La GRE Transportista todavia no ha sido emitida.",
      });
    }

    const descargar = req.query.descargar === "1";
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("X-GRE-PDF-Format", "v2");
    res.setHeader(
      "Content-Disposition",
      `${descargar ? "attachment" : "inline"}; filename="${guia.transportista.numero}.pdf"`
    );
    await generarGuiaTransportistaPdf(guia, res);
  } catch (error) {
    if (res.headersSent) return res.end();
    return responderError(res, error, "No fue posible generar el PDF de la guia.");
  }
};

exports.descargarXml = async (req, res) => {
  try {
    validarId(req.params.id, "La guia");
    const guia = await GuiaRemision.findById(req.params.id)
      .select("+transportista.sunat.archivo_xml_base64")
      .lean();
    if (!guia) return res.status(404).json({ mensaje: "La guia de remision no existe." });
    if (!guia.transportista?.numero) {
      return res.status(400).json({ mensaje: "La GRE Transportista todavía no fue preparada." });
    }
    const config = configuracionSunat();
    const guardado = guia.transportista.sunat?.archivo_xml_base64
      ? Buffer.from(guia.transportista.sunat.archivo_xml_base64, "base64").toString("utf8")
      : "";
    const xml = guardado || generarGreTransportistaXml(guia, config);
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("X-SUNAT-Signature", guardado ? "signed" : "draft-unsigned");
    res.setHeader("Content-Disposition", `attachment; filename="${config.emisor.ruc || "RUC"}-31-${guia.transportista.numero}.xml"`);
    return res.send(xml);
  } catch (error) {
    return responderError(res, error, "No fue posible generar el XML de la GRE.");
  }
};

exports.enviarSunat = async (req, res) => {
  let guia;
  try {
    validarId(req.params.id, "La guia");
    const config = exigirConfiguracion("gre");
    guia = await GuiaRemision.findById(req.params.id)
      .select("+transportista.sunat.archivo_xml_base64 +transportista.sunat.cdr_zip_base64 +transportista.sunat.intentos");
    if (!guia?.transportista?.numero) {
      return res.status(404).json({ mensaje: "La GRE Transportista no existe." });
    }
    if (guia.transportista.nubefact?.enviado_en) {
      return res.status(409).json({
        mensaje: "La GRE ya fue enviada mediante Nubefact. No se puede reenviar el mismo número por la conexión directa a SUNAT.",
      });
    }
    if (["ACEPTADA", "OBSERVADA", "ANULADA", "CANCELADA"].includes(guia.transportista.estado)) {
      return res.status(409).json({ mensaje: "La GRE ya tiene un estado final en SUNAT y no puede reenviarse." });
    }
    if (["ENVIANDO", "INCIERTO"].includes(guia.transportista.estado)) {
      return res.status(409).json({ mensaje: "El envío de esta GRE está en curso o su resultado es incierto. Consulte el ticket o concilie el resultado antes de reintentar." });
    }
    if (guia.transportista.sunat?.modo && guia.transportista.sunat.modo !== config.modo) {
      return res.status(409).json({ mensaje: `La GRE pertenece al ambiente ${guia.transportista.sunat.modo}; no se puede reutilizar en ${config.modo}.` });
    }

    const numero = guia.transportista.numero;
    const xmlGuardado = guia.transportista.sunat?.archivo_xml_base64
      ? Buffer.from(guia.transportista.sunat.archivo_xml_base64, "base64").toString("utf8")
      : "";
    const xml = xmlGuardado || firmarXml(generarGreTransportistaXml(guia.toObject(), config), config);
    const base = `${config.emisor.ruc}-31-${numero}`;
    const fechaIntento = new Date();
    const intento = {
      modo: config.modo,
      endpoint: `${config.gre.apiBase}/comprobantes/${base}`,
      nombre_xml: `${base}.xml`,
      hash_xml: crypto.createHash("sha256").update(xml).digest("hex"),
      estado: "ENVIANDO",
      iniciado_en: fechaIntento,
    };
    const reservada = await auditarConsulta(GuiaRemision.findOneAndUpdate(
      {
        _id: guia._id,
        "transportista.numero": numero,
        "transportista.estado": { $in: ["BORRADOR", "ERROR"] },
        "transportista.nubefact.enviado_en": null,
      },
      {
        $set: {
          "transportista.estado": "ENVIANDO",
          "transportista.sunat.modo": config.modo,
          "transportista.sunat.enviado_en": fechaIntento,
          "transportista.sunat.descripcion": "XML firmado guardado; envío a SUNAT en curso.",
          "transportista.sunat.nombre_xml": intento.nombre_xml,
          "transportista.sunat.hash_xml": intento.hash_xml,
          "transportista.sunat.resumen_firma": xml.match(/<DigestValue>([^<]+)<\/DigestValue>/)?.[1] || "",
          "transportista.sunat.valor_firma": xml.match(/<SignatureValue>([^<]+)<\/SignatureValue>/)?.[1] || "",
          "transportista.sunat.archivo_xml_base64": Buffer.from(xml, "utf8").toString("base64"),
        },
        $push: { "transportista.sunat.intentos": intento },
      },
      { new: true }
    ).select("+transportista.sunat.archivo_xml_base64 +transportista.sunat.cdr_zip_base64 +transportista.sunat.intentos"));
    if (!reservada) {
      return res.status(409).json({ mensaje: "Otra solicitud reservó esta GRE o su estado ya cambió." });
    }
    guia = reservada;

    const resultado = await enviarGre({ xml, numero, config });
    guia.transportista.estado = resultado.estado;
    guia.transportista.sunat.ticket = resultado.ticket;
    guia.transportista.sunat.nombre_xml = resultado.nombreXml;
    guia.transportista.sunat.hash_xml = resultado.hashXml;
    guia.transportista.sunat.resumen_firma = resultado.resumenFirma;
    guia.transportista.sunat.valor_firma = resultado.valorFirma;
    guia.transportista.sunat.archivo_xml_base64 = resultado.xmlBase64;
    const ultimoIntento = guia.transportista.sunat.intentos?.[guia.transportista.sunat.intentos.length - 1];
    if (ultimoIntento) {
      ultimoIntento.estado = "ENVIANDO";
      ultimoIntento.ticket = resultado.ticket;
      ultimoIntento.respondido_en = new Date();
    }
    await guardarConAuditoria(guia);
    return res.status(202).json({
      mensaje: `GRE recibida por SUNAT. Ticket ${resultado.ticket}. Consulte el estado para obtener la CDR.`,
      ticket: resultado.ticket,
      estado: resultado.estado,
    });
  } catch (error) {
    if (guia?.transportista && guia.transportista.estado === "ENVIANDO" && !guia.transportista.sunat?.ticket) {
      guia.transportista.estado = error.resultadoDefinitivo ? "ERROR" : "INCIERTO";
      guia.transportista.sunat.codigo = error.codigo || "ENVIO_FALLIDO";
      guia.transportista.sunat.descripcion = error.resultadoDefinitivo
        ? error.message
        : `No se pudo confirmar la respuesta de SUNAT: ${error.message}. Se conservó el XML; consulte antes de reintentar.`;
      const ultimoIntento = guia.transportista.sunat.intentos?.[guia.transportista.sunat.intentos.length - 1];
      if (ultimoIntento) {
        ultimoIntento.estado = guia.transportista.estado;
        ultimoIntento.codigo = guia.transportista.sunat.codigo;
        ultimoIntento.descripcion = guia.transportista.sunat.descripcion;
      }
      await guardarConAuditoria(guia).catch(() => {});
    }
    return responderError(res, error, "No fue posible enviar la GRE a SUNAT.");
  }
};

exports.enviarNubefact = async (req, res) => {
  let guia;
  try {
    validarId(req.params.id, "La guia");
    const config = exigirConfiguracionNubefact();
    guia = await GuiaRemision.findById(req.params.id)
      .select("+transportista.nubefact.intentos +transportista.nubefact.archivos.pdf_zip_base64 +transportista.nubefact.archivos.xml_zip_base64 +transportista.nubefact.archivos.cdr_zip_base64");
    if (!guia?.transportista?.numero) {
      return res.status(404).json({ mensaje: "La GRE Transportista no existe." });
    }
    if (guia.transportista.sunat?.enviado_en) {
      return res.status(409).json({
        mensaje: "La GRE ya tiene un envío por la conexión directa a SUNAT. No se puede cambiar de proveedor para el mismo número.",
      });
    }
    if (["ACEPTADA", "OBSERVADA", "ANULADA", "CANCELADA"].includes(guia.transportista.estado)) {
      return res.status(409).json({ mensaje: "La GRE ya tiene un estado final en SUNAT y no puede reenviarse." });
    }
    if (guia.transportista.estado === "RECHAZADA") {
      return res.status(409).json({
        mensaje: "La GRE fue rechazada. Prepare una nueva guía para obtener otro correlativo antes de enviarla.",
      });
    }
    if (["ENVIANDO", "INCIERTO"].includes(guia.transportista.estado)) {
      return res.status(409).json({
        mensaje: "La GRE tiene un envío pendiente. Consulte su estado en Nubefact antes de reintentar.",
      });
    }
    if (guia.transportista.nubefact?.modo && guia.transportista.nubefact.modo !== config.modo) {
      return res.status(409).json({
        mensaje: `La GRE pertenece al ambiente Nubefact ${guia.transportista.nubefact.modo}; no se puede reutilizar en ${config.modo}.`,
      });
    }

    const numeroActual = guia.transportista.numero;
    const requiereNuevoNumero = !guia.transportista.nubefact?.enviado_en &&
      !numeroActual.startsWith(`${config.series.greTransportista}-`);
    const contador = requiereNuevoNumero ? await prepararCorrelativoTransportista(config) : null;
    const fechaIntento = new Date();
    const reservada = await auditarConsulta(GuiaRemision.findOneAndUpdate(
      {
        _id: guia._id,
        __v: guia.__v ?? null,
        "transportista.numero": numeroActual,
        "transportista.estado": { $in: ESTADOS_ENVIABLES_NUBEFACT },
        "transportista.sunat.enviado_en": null,
      },
      {
        $set: {
          "transportista.estado": "ENVIANDO",
          "transportista.nubefact.modo": config.modo,
          "transportista.nubefact.codigo": "",
          "transportista.nubefact.descripcion": "Envío a Nubefact en curso.",
          "transportista.nubefact.enviado_en": fechaIntento,
        },
      },
      { new: true }
    ).select("+transportista.nubefact.intentos +transportista.nubefact.archivos.pdf_zip_base64 +transportista.nubefact.archivos.xml_zip_base64 +transportista.nubefact.archivos.cdr_zip_base64"), async (actualizacion, session) => {
      const numero = contador ? await siguienteNumeroTransportista(contador, session) : numeroActual;
      const datos = guia.toObject();
      datos.transportista.numero = numero;
      const fechas = fechasEfectivasGre(datos.transportista, fechaIntento);
      Object.assign(datos.transportista, fechas);
      const payload = mapearGreTransportistaNubefact(datos);
      actualizacion.$set["transportista.numero"] = numero;
      actualizacion.$set["transportista.fecha_emision"] = fechas.fecha_emision;
      actualizacion.$set["transportista.fecha_inicio_traslado"] = fechas.fecha_inicio_traslado;
      actualizacion.$set["transportista.fecha_entrega_transportista"] = fechas.fecha_entrega_transportista;
      actualizacion.$push = { "transportista.nubefact.intentos": crearIntentoNubefact({ config, payload, fecha: fechaIntento }) };
      if (numero !== numeroActual && guia.operacion) {
        await auditarConsulta(Operacion.findByIdAndUpdate(guia.operacion, {
          $set: { "documentos.gr_transportista_logistc_world": numero },
        }), undefined, session);
      }
      return actualizacion;
    });
    if (!reservada) {
      return res.status(409).json({ mensaje: "Otra solicitud reservó esta GRE o su estado ya cambió." });
    }
    guia = reservada;

    const { resultado } = await emitirGreTransportistaNubefact(guia.toObject(), { config });
    guia.transportista.estado = resultado.estado;
    aplicarResultadoNubefact(guia.transportista.nubefact, resultado, config);
    await guardarConAuditoria(guia);
    return res.status(resultado.estado === "ENVIANDO" ? 202 : 200).json({
      mensaje: resultado.descripcion || `Nubefact respondió: ${resultado.estado}.`,
      ...resultadoPublicoNubefact(resultado, config.modo),
    });
  } catch (error) {
    if (guia?.transportista?.estado === "ENVIANDO" && guia.transportista.nubefact?.enviado_en) {
      try {
        const config = exigirConfiguracionNubefact();
        const { resultado } = await consultarGreTransportistaNubefact(guia.transportista.numero);
        guia.transportista.estado = resultado.estado;
        aplicarResultadoNubefact(guia.transportista.nubefact, resultado, config);
        await guardarConAuditoria(guia);
        return res.status(200).json({
          mensaje: `El envío inicial no fue concluyente; Nubefact confirmó después: ${resultado.descripcion || resultado.estado}.`,
          ...resultadoPublicoNubefact(resultado, config.modo),
        });
      } catch {
        // La consulta de conciliación tampoco obtuvo un documento confirmado.
      }
      guia.transportista.estado = aplicarErrorNubefact(guia.transportista.nubefact, error);
      await guardarConAuditoria(guia).catch(() => {});
    }
    return responderError(res, error, "No fue posible enviar la GRE mediante Nubefact.");
  }
};

exports.consultarNubefact = async (req, res) => {
  try {
    validarId(req.params.id, "La guia");
    const config = exigirConfiguracionNubefact();
    const guia = await GuiaRemision.findById(req.params.id)
      .select("+transportista.nubefact.intentos +transportista.nubefact.archivos.pdf_zip_base64 +transportista.nubefact.archivos.xml_zip_base64 +transportista.nubefact.archivos.cdr_zip_base64");
    if (!guia?.transportista?.numero) {
      return res.status(404).json({ mensaje: "La GRE Transportista no existe." });
    }
    if (!guia.transportista.nubefact?.enviado_en) {
      return res.status(400).json({ mensaje: "La GRE todavía no fue enviada mediante Nubefact." });
    }
    if (guia.transportista.nubefact.modo !== config.modo) {
      return res.status(409).json({
        mensaje: `La GRE fue enviada en Nubefact ${guia.transportista.nubefact.modo}; la configuración actual usa ${config.modo}.`,
      });
    }

    const consulta = await consultarGreTransportistaNubefact(guia.transportista.numero, { config });
    if (consulta.resultado.estado === "RECHAZADA" &&
      ["ACEPTADA", "OBSERVADA", "ANULADA", "CANCELADA"].includes(guia.transportista.estado)) {
      return res.status(409).json({
        mensaje: "La consulta de Nubefact contradice el estado fiscal registrado de la GRE.",
      });
    }
    const resultado = aplicarConsultaNubefact(guia.transportista, consulta.resultado, config);
    await guardarConAuditoria(guia);
    return res.status(200).json({
      mensaje: resultado.descripcion || `Nubefact respondió: ${resultado.estado}.`,
      ...resultadoPublicoNubefact(resultado, config.modo),
    });
  } catch (error) {
    return responderError(res, error, "No fue posible consultar la GRE en Nubefact.");
  }
};

exports.descargarNubefactPdf = (req, res) => descargarArtefactoNubefact(req, res, "pdf");
exports.descargarNubefactXml = (req, res) => descargarArtefactoNubefact(req, res, "xml");
exports.descargarNubefactCdr = (req, res) => descargarArtefactoNubefact(req, res, "cdr");

exports.consultarSunat = async (req, res) => {
  try {
    validarId(req.params.id, "La guia");
    const config = exigirConfiguracion("gre");
    const guia = await GuiaRemision.findById(req.params.id)
      .select("+transportista.sunat.cdr_zip_base64");
    if (!guia?.transportista?.sunat?.ticket) {
      return res.status(400).json({ mensaje: "La GRE no tiene un ticket de SUNAT." });
    }
    const resultado = await consultarGre({
      ticket: guia.transportista.sunat.ticket,
      numero: guia.transportista.numero,
      config,
    });
    guia.transportista.estado = resultado.estado;
    guia.transportista.sunat.codigo = resultado.codigo;
    guia.transportista.sunat.descripcion = resultado.descripcion;
    guia.transportista.sunat.observaciones = resultado.observaciones;
    if (resultado.cdrZipBase64) {
      guia.transportista.sunat.cdr_zip_base64 = resultado.cdrZipBase64;
      guia.transportista.sunat.respondido_en = new Date();
    }
    const ultimoIntento = guia.transportista.sunat.intentos?.[guia.transportista.sunat.intentos.length - 1];
    if (ultimoIntento && resultado.estado !== "ENVIANDO") {
      ultimoIntento.estado = resultado.estado;
      ultimoIntento.codigo = resultado.codigo;
      ultimoIntento.respondido_en = guia.transportista.sunat.respondido_en || new Date();
    }
    await guardarConAuditoria(guia);
    return res.status(200).json({ mensaje: resultado.descripcion, ...resultado, cdrZipBase64: undefined });
  } catch (error) {
    return responderError(res, error, "No fue posible consultar la GRE en SUNAT.");
  }
};

exports.descargarCdr = async (req, res) => {
  try {
    validarId(req.params.id, "La guia");
    const guia = await GuiaRemision.findById(req.params.id)
      .select("+transportista.sunat.cdr_zip_base64")
      .lean();
    const cdr = guia?.transportista?.sunat?.cdr_zip_base64;
    if (!cdr) return res.status(404).json({ mensaje: "La GRE todavía no tiene una CDR de SUNAT." });
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", `attachment; filename="R-${guia.transportista.sunat.nombre_xml?.replace(/\.xml$/i, ".zip") || guia.transportista.numero + ".zip"}"`);
    return res.send(Buffer.from(cdr, "base64"));
  } catch (error) {
    return responderError(res, error, "No fue posible descargar la CDR de la GRE.");
  }
};

exports._internals = {
  datosCarga,
  documentoRelacionado,
  entidadCliente,
  entidadDestinatario,
  validarDatosTransporte,
};
