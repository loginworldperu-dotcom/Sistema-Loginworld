const { guardarConAuditoria, crearConAuditoria, auditarConsulta } = require("../services/auditoriaService");
const mongoose = require("mongoose");
const crypto = require("node:crypto");

const Correlativo = require("../models/correlativoModel");
const Cotizacion = require("../models/cotizacionModel");
const Factura = require("../models/facturaModel");
const GuiaRemision = require("../models/guiaRemisionModel");
const Operacion = require("../models/operacionModel");
const Preliquidacion = require("../models/preliquidacionModel");
const { generarFacturaPdf } = require("../services/facturaPdfService");
const {
  configuracionSunat,
  exigirConfiguracion,
} = require("../services/sunatConfigService");
const {
  firmarXml,
  generarFacturaXml,
} = require("../services/sunatXmlService");
const { enviarFactura } = require("../services/sunatSubmissionService");
const {
  consultarFacturaNubefact,
  emitirFacturaNubefact,
} = require("../services/nubefactClientService");
const {
  configuracionNubefact,
  exigirConfiguracionNubefact,
} = require("../services/nubefactConfigService");
const { mapearFacturaNubefact } = require("../services/nubefactMapperService");
const {
  aplicarErrorNubefact,
  aplicarResultadoNubefact,
  crearIntentoNubefact,
  resolverArtefactoNubefact,
  resultadoPublicoNubefact,
} = require("../services/nubefactDocumentService");
const {
  calcularDetraccion,
  calcularTotales,
  fechaVencimiento,
} = require("../services/facturacionService");
const { esUbigeoValido } = require("../services/ubigeoService");

const texto = (valor) =>
  typeof valor === "string" ? valor.trim() : "";

const validarId = (id, campo) => {
  if (!mongoose.isValidObjectId(id)) {
    const error = new Error(`${campo} no es valido.`);
    error.status = 400;
    throw error;
  }
};

const emisorConfigurado = () => ({
  ruc: texto(process.env.FACTURA_EMISOR_RUC),
  razon_social: texto(process.env.FACTURA_EMISOR_RAZON_SOCIAL),
  nombre_comercial: texto(process.env.FACTURA_EMISOR_NOMBRE_COMERCIAL),
  direccion_fiscal: texto(process.env.FACTURA_EMISOR_DIRECCION),
  cuenta_detraccion: texto(process.env.FACTURA_EMISOR_CUENTA_DETRACCION),
});

const popularPreliquidacion = (consulta) =>
  consulta
    .populate({
      path: "operacion",
      populate: {
        path: "cotizacion",
        populate: { path: "cliente" },
      },
    })
    .populate({
      path: "cotizacion",
      populate: { path: "cliente" },
    });

const popularFactura = (consulta) =>
  consulta
    .populate("responsable", "email rol")
    .populate("preliquidacion", "estado")
    .populate("cotizacion", "solicitante")
    .populate("operacion", "estado");

function responderError(res, error, mensajePredeterminado) {
  console.error(mensajePredeterminado, error);

  if (error?.code === 11000) {
    return res.status(409).json({
      mensaje: "La operacion ya tiene una factura simulada.",
    });
  }

  return res.status(error?.status || 400).json({
    mensaje: error?.message || mensajePredeterminado,
  });
}

async function descargarArtefactoNubefact(req, res, tipo) {
  try {
    validarId(req.params.id, "La factura");
    const factura = await Factura.findById(req.params.id)
      .select("+nubefact.archivos.pdf_zip_base64 +nubefact.archivos.xml_zip_base64 +nubefact.archivos.cdr_zip_base64")
      .lean();
    if (!factura) return res.status(404).json({ mensaje: "La factura no existe." });
    const artefacto = resolverArtefactoNubefact(factura.nubefact, tipo, factura.numero);
    if (!artefacto) {
      return res.status(404).json({ mensaje: `Nubefact todavía no entregó el archivo ${tipo.toUpperCase()} de esta factura.` });
    }
    if (artefacto.enlace) return res.redirect(302, artefacto.enlace);
    res.setHeader("Content-Type", artefacto.contentType);
    res.setHeader("Content-Disposition", `attachment; filename="${artefacto.nombre}"`);
    return res.send(artefacto.buffer);
  } catch (error) {
    return responderError(res, error, `No fue posible descargar el ${tipo.toUpperCase()} desde Nubefact.`);
  }
}

function guiasOperacion(operacion) {
  const documentos = operacion?.documentos || {};
  return {
    remitente: texto(documentos.gr_remitente),
    transportista:
      texto(documentos.gr_transportista_logistc_world) ||
      texto(documentos.gr_transportista_proveedor),
  };
}

async function sincronizarFacturaNubefactAceptada(factura, config, resultado) {
  if (config.modo !== "produccion" || !["ACEPTADA", "OBSERVADA"].includes(resultado.estado)) return;
  try {
    await auditarConsulta(Operacion.findByIdAndUpdate(factura.operacion, {
      $set: {
        "facturacion.fecha_facturacion_logistc": factura.comprobante.fecha_emision,
        "facturacion.nro_factura_logistc": factura.numero,
      },
    }));
  } catch (error) {
    console.warn("Nubefact aceptó la factura, pero no se sincronizó su resumen operativo:", error.message);
  }
}

function descripcionServicio(preliquidacion) {
  const datos = preliquidacion.datos_base || {};
  const operacion = preliquidacion.operacion || {};
  const documentos = operacion.documentos || {};
  const partes = [
    texto(datos.tipo_servicio) || "TRASLADO DE CARGA",
    datos.origen || datos.destino
      ? `RUTA: ${texto(datos.origen) || "-"} - ${texto(datos.destino) || "-"}`
      : "",
    documentos.contenedor_numero
      ? `CONTENEDOR: ${texto(documentos.contenedor_numero)}`
      : "",
    datos.numero_orden_servicio
      ? `ORDEN: ${texto(datos.numero_orden_servicio)}`
      : "",
  ].filter(Boolean);

  return partes.join(" // ").toUpperCase();
}

async function siguienteNumero() {
  const nubefact = configuracionNubefact();
  if (nubefact.principal) {
    const config = exigirConfiguracionNubefact();
    const serie = config.series.factura;
    const id = `factura-nubefact-${config.modo}-${serie.toLowerCase()}`;
    await Correlativo.updateOne(
      { _id: id },
      { $setOnInsert: { valor: config.correlativosIniciales.factura } },
      { upsert: true }
    );
    const correlativo = await Correlativo.findByIdAndUpdate(
      id,
      { $inc: { valor: 1 } },
      { new: true }
    );
    return `${serie}-${String(correlativo.valor).padStart(4, "0")}`;
  }
  const config = configuracionSunat();
  const serie = config.factura.serie;
  const correlativo = await Correlativo.findByIdAndUpdate(
    `factura-sunat-${config.modo}-${serie.toLowerCase()}`,
    { $inc: { valor: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  return `${serie}-${String(correlativo.valor).padStart(4, "0")}`;
}

exports.listarPreliquidacionesDisponibles = async (req, res) => {
  try {
    const ocupadas = await Factura.distinct("preliquidacion");
    const preliquidaciones = await popularPreliquidacion(
      Preliquidacion.find({
        estado: "APROBADA",
        _id: { $nin: ocupadas },
        cotizacion: { $in: await Cotizacion.distinct("_id") },
      }).sort({ fecha_aprobacion: -1, updatedAt: -1 })
    );

    return res.status(200).json(preliquidaciones);
  } catch (error) {
    return responderError(
      res,
      error,
      "No fue posible cargar los servicios disponibles para facturar."
    );
  }
};

exports.listar = async (req, res) => {
  try {
    const facturas = await popularFactura(
      Factura.find({
        cotizacion: { $in: await Cotizacion.distinct("_id") },
      }).sort({ createdAt: -1 })
    );
    return res.status(200).json(facturas);
  } catch (error) {
    return responderError(res, error, "No fue posible listar las facturas simuladas.");
  }
};

exports.obtenerPorId = async (req, res) => {
  try {
    validarId(req.params.id, "La factura");
    const factura = await popularFactura(Factura.findOne({
      _id: req.params.id,
      cotizacion: { $in: await Cotizacion.distinct("_id") },
    }));
    if (!factura) {
      return res.status(404).json({ mensaje: "La factura simulada no existe." });
    }
    return res.status(200).json(factura);
  } catch (error) {
    return responderError(res, error, "No fue posible consultar la factura simulada.");
  }
};

exports.crear = async (req, res) => {
  try {
    validarId(req.body?.preliquidacion, "La preliquidacion");
    if (!req.usuario?._id) return res.status(401).json({ mensaje: "La sesión no tiene un usuario responsable válido." });

    const preliquidacion = await popularPreliquidacion(
      Preliquidacion.findById(req.body.preliquidacion)
    );

    if (!preliquidacion) {
      return res.status(404).json({ mensaje: "La preliquidacion no existe." });
    }
    if (preliquidacion.estado !== "APROBADA") {
      return res.status(400).json({
        mensaje: "Solo se pueden facturar preliquidaciones aprobadas.",
      });
    }
    if (!preliquidacion.operacion) {
      return res.status(400).json({
        mensaje: "La preliquidacion no tiene una operacion vinculada.",
      });
    }

    const guias = guiasOperacion(preliquidacion.operacion);
    if (!guias.remitente || !guias.transportista) {
      return res.status(400).json({
        mensaje:
          "Registre la guia remitente y una guia transportista en la operacion antes de facturar.",
      });
    }

    const cotizacion = preliquidacion.cotizacion || preliquidacion.operacion.cotizacion;
    const cliente = cotizacion?.cliente || {};
    const diasCredito = Math.max(
      0,
      Number(cotizacion?.dias_credito ?? cliente?.dias_credito ?? 0)
    );
    const fechaEmision = req.body?.fecha_emision
      ? new Date(`${req.body.fecha_emision}T12:00:00.000Z`)
      : new Date();
    if (Number.isNaN(fechaEmision.getTime())) {
      return res.status(400).json({ mensaje: "La fecha de emision no es valida." });
    }

    const subtotal = Number(preliquidacion.resumen?.venta_final || 0);
    if (!(subtotal > 0)) {
      return res.status(400).json({
        mensaje: "La venta final aprobada debe ser mayor a cero.",
      });
    }

    const totales = calcularTotales(subtotal, 18);
    const detraccion = calcularDetraccion({
      total: totales.total,
      valorReferencial: req.body?.detraccion?.valor_referencial,
      porcentaje: req.body?.detraccion?.porcentaje ?? 4,
      aplica:
        typeof req.body?.detraccion?.aplica === "boolean"
          ? req.body.detraccion.aplica
          : undefined,
    });
    detraccion.valor_referencial_servicio = Number(
      req.body?.detraccion?.valor_referencial || 0
    );
    detraccion.valor_referencial_carga_efectiva = Number(
      req.body?.detraccion?.valor_referencial_carga_efectiva || 0
    );
    detraccion.valor_referencial_carga_util_nominal = Number(
      req.body?.detraccion?.valor_referencial_carga_util_nominal || 0
    );
    detraccion.detalle_viaje = texto(req.body?.detraccion?.detalle_viaje) ||
      `Transporte de carga: ${texto(preliquidacion.datos_base?.origen) || "origen registrado"} a ${texto(preliquidacion.datos_base?.destino) || "destino registrado"}`;
    const documentos = preliquidacion.operacion.documentos || {};
    const guia = await GuiaRemision.findOne({ operacion: preliquidacion.operacion._id }).lean();
    const datosOrigen = guia?.remitente || {};
    if (detraccion.aplica && (
      !esUbigeoValido(datosOrigen.punto_partida_ubigeo) ||
      !texto(datosOrigen.punto_partida) ||
      !esUbigeoValido(datosOrigen.punto_llegada_ubigeo) ||
      !texto(datosOrigen.punto_llegada)
    )) {
      return res.status(400).json({
        mensaje: "Complete en la GRE Remitente las direcciones y ubigeos de partida y llegada antes de preparar la factura con detracción.",
      });
    }
    const numero = await siguienteNumero();

    const factura = await crearConAuditoria(Factura, {
      numero,
      preliquidacion: preliquidacion._id,
      version_preliquidacion: Number(preliquidacion.__v || 0),
      revision_preliquidacion: Number(preliquidacion.revision || 1),
      operacion: preliquidacion.operacion._id,
      cotizacion: cotizacion._id,
      responsable: req.usuario._id,
      emisor: emisorConfigurado(),
      cliente: {
        referencia: cliente._id || preliquidacion.cliente?.referencia || null,
        ruc: texto(cliente.documento) || texto(preliquidacion.cliente?.documento),
        razon_social:
          texto(cliente.razon_social) || texto(preliquidacion.cliente?.razon_social),
        direccion_fiscal: texto(cliente.direccion_fiscal),
      },
      comprobante: {
        fecha_emision: fechaEmision,
        fecha_vencimiento: fechaVencimiento(fechaEmision, diasCredito),
        forma_pago: diasCredito > 0 ? "CREDITO" : "CONTADO",
        dias_credito: diasCredito,
        observacion: texto(req.body?.observacion),
      },
      servicio: {
        cantidad: 1,
        unidad_medida: "UNIDAD",
        descripcion: descripcionServicio(preliquidacion),
        valor_unitario: totales.subtotal,
      },
      referencias: {
        numero_orden_servicio: texto(preliquidacion.datos_base?.numero_orden_servicio),
        numero_cotizacion: texto(preliquidacion.datos_base?.numero_cotizacion),
        tipo_servicio: texto(preliquidacion.datos_base?.tipo_servicio),
        origen: texto(preliquidacion.datos_base?.origen),
        destino: texto(preliquidacion.datos_base?.destino),
        punto_partida_ubigeo: texto(datosOrigen.punto_partida_ubigeo),
        punto_partida_direccion: texto(datosOrigen.punto_partida),
        punto_llegada_ubigeo: texto(datosOrigen.punto_llegada_ubigeo),
        punto_llegada_direccion: texto(datosOrigen.punto_llegada),
        contenedor_numero: texto(documentos.contenedor_numero),
        guia_remision_remitente: guias.remitente,
        guia_remision_transportista: guias.transportista,
        registro_mtc: texto(preliquidacion.operacion?.unidad?.mtc_registro),
      },
      totales,
      detraccion,
      estado: "BORRADOR",
      sunat: {
        modo: configuracionSunat().modo,
      },
    });

    return res.status(201).json({
      mensaje: "Factura preparada. Su aceptación tributaria solo se confirma con una CDR aceptada en producción.",
      factura,
    });
  } catch (error) {
    return responderError(res, error, "No fue posible generar la factura simulada.");
  }
};

exports.actualizar = async (req, res) => {
  try {
    validarId(req.params.id, "La factura");

    const factura = await Factura.findById(req.params.id);
    if (!factura) {
      return res.status(404).json({ mensaje: "La factura simulada no existe." });
    }
    if (["ENVIANDO", "INCIERTO", "ACEPTADA", "OBSERVADA", "RECHAZADA", "ANULADA", "CANCELADA"].includes(factura.estado) || factura.sunat?.enviado_en) {
      return res.status(409).json({
        mensaje: "La factura ya fue enviada a SUNAT y no puede modificarse.",
      });
    }

    const fechaEmision = req.body?.fecha_emision
      ? new Date(`${req.body.fecha_emision}T12:00:00.000Z`)
      : new Date(factura.comprobante.fecha_emision);

    if (Number.isNaN(fechaEmision.getTime())) {
      return res.status(400).json({ mensaje: "La fecha de emision no es valida." });
    }

    const diasCredito = Math.max(
      0,
      Number(factura.comprobante?.dias_credito || 0)
    );
    const total = Number(factura.totales?.total || 0);
    const detraccionEntrada = req.body?.detraccion || {};

    factura.comprobante.fecha_emision = fechaEmision;
    factura.comprobante.fecha_vencimiento = fechaVencimiento(
      fechaEmision,
      diasCredito
    );
    factura.comprobante.observacion = texto(req.body?.observacion);
    factura.detraccion = calcularDetraccion({
      total,
      valorReferencial:
        detraccionEntrada.valor_referencial ??
        factura.detraccion?.valor_referencial,
      porcentaje:
        detraccionEntrada.porcentaje ?? factura.detraccion?.porcentaje ?? 4,
      aplica: typeof detraccionEntrada.aplica === "boolean"
        ? detraccionEntrada.aplica
        : Boolean(factura.detraccion?.aplica),
    });
    factura.detraccion.valor_referencial_servicio = Number(
      detraccionEntrada.valor_referencial || factura.detraccion.valor_referencial || 0
    );
    factura.detraccion.valor_referencial_carga_efectiva = Number(
      detraccionEntrada.valor_referencial_carga_efectiva || 0
    );
    factura.detraccion.valor_referencial_carga_util_nominal = Number(
      detraccionEntrada.valor_referencial_carga_util_nominal || 0
    );
    factura.detraccion.detalle_viaje = texto(detraccionEntrada.detalle_viaje) ||
      `${texto(factura.referencias?.origen) || "origen registrado"} a ${texto(factura.referencias?.destino) || "destino registrado"}`;

    await guardarConAuditoria(factura);

    const facturaActualizada = await popularFactura(
      Factura.findById(factura._id)
    );

    return res.status(200).json({
      mensaje: "Factura simulada actualizada correctamente.",
      factura: facturaActualizada,
    });
  } catch (error) {
    return responderError(res, error, "No fue posible actualizar la factura simulada.");
  }
};


exports.descargarPdf = async (req, res) => {
  try {
    validarId(req.params.id, "La factura");
    const factura = await Factura.findById(req.params.id).lean();
    if (!factura) {
      return res.status(404).json({ mensaje: "La factura simulada no existe." });
    }

    const descargar = req.query.descargar === "1";
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `${descargar ? "attachment" : "inline"}; filename="${factura.numero}.pdf"`
    );
    await generarFacturaPdf(factura, res);
  } catch (error) {
    if (res.headersSent) {
      return res.end();
    }
    return responderError(res, error, "No fue posible generar el PDF de la factura.");
  }
};

exports.descargarXml = async (req, res) => {
  try {
    validarId(req.params.id, "La factura");
    const factura = await Factura.findById(req.params.id)
      .select("+sunat.archivo_xml_base64")
      .lean();
    if (!factura) {
      return res.status(404).json({ mensaje: "La factura no existe." });
    }

    const config = configuracionSunat();
    const xmlGuardado = factura.sunat?.archivo_xml_base64
      ? Buffer.from(factura.sunat.archivo_xml_base64, "base64").toString("utf8")
      : "";
    const xml = xmlGuardado || firmarXml(generarFacturaXml(factura, config), config);
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    const firmaPresente = /<SignatureValue>[^<]+<\/SignatureValue>/.test(xml) && /<X509Certificate>[^<]+<\/X509Certificate>/.test(xml);
    res.setHeader(
      "X-SUNAT-Signature",
      firmaPresente ? "signed" : factura.sunat?.modo === "beta" ? "beta-unsigned" : "draft-unsigned"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${config.emisor.ruc || "RUC"}-01-${factura.numero}.xml"`
    );
    return res.send(xml);
  } catch (error) {
    return responderError(res, error, "No fue posible generar el XML de la factura.");
  }
};

exports.enviarSunat = async (req, res) => {
  let factura;
  try {
    validarId(req.params.id, "La factura");
    const config = exigirConfiguracion("factura");
    factura = await Factura.findById(req.params.id)
      .select("+sunat.archivo_xml_base64 +sunat.cdr_zip_base64 +sunat.intentos");
    if (!factura) return res.status(404).json({ mensaje: "La factura no existe." });
    if (factura.nubefact?.enviado_en) {
      return res.status(409).json({
        mensaje: "La factura ya fue enviada mediante Nubefact. No se puede reenviar el mismo número por la conexión directa a SUNAT.",
      });
    }
    if (["ACEPTADA", "OBSERVADA", "ANULADA", "CANCELADA"].includes(factura.estado)) {
      return res.status(409).json({ mensaje: "La factura ya tiene un estado final en SUNAT y no puede reenviarse." });
    }
    if (factura.estado === "ENVIANDO") {
      return res.status(409).json({ mensaje: "La factura ya tiene un envío en curso." });
    }

    if (["ENVIANDO", "INCIERTO"].includes(factura.estado)) {
      return res.status(409).json({ mensaje: "El resultado del envío está pendiente de conciliar. No vuelva a enviar el mismo comprobante." });
    }

    if (factura.sunat?.modo && factura.sunat.modo !== config.modo) {
      return res.status(409).json({
        mensaje: `Este comprobante pertenece al ambiente ${factura.sunat.modo}. No se puede reutilizar en ${config.modo}; prepare uno nuevo en su serie y base de datos propias.`,
      });
    }

    const xmlExistente = factura.sunat?.archivo_xml_base64
      ? Buffer.from(factura.sunat.archivo_xml_base64, "base64").toString("utf8")
      : "";
    if (xmlExistente && !(/<SignatureValue>[^<]+<\/SignatureValue>/.test(xmlExistente) && /<X509Certificate>[^<]+<\/X509Certificate>/.test(xmlExistente))) {
      return res.status(409).json({
        mensaje: "El intento anterior conserva un XML sin firma. No se modificó el archivo archivado; prepare un comprobante nuevo con serie/correlativo de ensayo antes de volver a validar.",
      });
    }
    const xml = xmlExistente || (() => {
      const generado = generarFacturaXml(factura.toObject(), config);
      return firmarXml(generado, config);
    })();
    const hashXml = crypto.createHash("sha256").update(xml).digest("hex");
    const fechaIntento = new Date();
    const resumenFirma = xml.match(/<DigestValue>([^<]+)<\/DigestValue>/)?.[1] || "";
    const valorFirma = xml.match(/<SignatureValue>([^<]+)<\/SignatureValue>/)?.[1] || "";
    const intento = {
      modo: config.modo,
      endpoint: config.factura.endpoint,
      nombre_xml: `${config.emisor.ruc}-01-${factura.numero}.xml`,
      hash_xml: hashXml,
      estado: "ENVIANDO",
      iniciado_en: fechaIntento,
    };
    const reservada = await auditarConsulta(Factura.findOneAndUpdate(
      { _id: factura._id, estado: { $in: ["BORRADOR", "ERROR"] } },
      {
        $set: {
          estado: "ENVIANDO",
          "sunat.modo": config.modo,
          "sunat.enviado_en": fechaIntento,
          "sunat.descripcion": "XML firmado guardado; envío a SUNAT en curso.",
          "sunat.nombre_xml": intento.nombre_xml,
          "sunat.hash_xml": hashXml,
          "sunat.resumen_firma": resumenFirma,
          "sunat.valor_firma": valorFirma,
          "sunat.archivo_xml_base64": Buffer.from(xml, "utf8").toString("base64"),
        },
        $push: { "sunat.intentos": intento },
      },
      { new: true }
    ).select("+sunat.archivo_xml_base64 +sunat.cdr_zip_base64 +sunat.intentos"));
    if (!reservada) {
      return res.status(409).json({ mensaje: "Otra solicitud reservó este comprobante o su estado ya cambió." });
    }
    factura = reservada;

    const resultado = await enviarFactura({ xml, numero: factura.numero, config });
    factura.estado = resultado.estado;
    factura.sunat.codigo = resultado.codigo;
    factura.sunat.descripcion = config.modo === "beta"
      ? `BETA (solo estructura XML; sin validación de datos ni validez tributaria): ${resultado.descripcion}`
      : resultado.descripcion;
    factura.sunat.observaciones = resultado.observaciones;
    factura.sunat.nombre_xml = resultado.nombreXml;
    factura.sunat.hash_xml = resultado.hashXml;
    factura.sunat.resumen_firma = resultado.resumenFirma;
    factura.sunat.valor_firma = resultado.valorFirma;
    factura.sunat.archivo_xml_base64 = resultado.xmlBase64;
    factura.sunat.cdr_zip_base64 = resultado.cdrZipBase64;
    factura.sunat.respondido_en = new Date();
    const ultimoIntento = factura.sunat.intentos?.[factura.sunat.intentos.length - 1];
    if (ultimoIntento) {
      ultimoIntento.estado = resultado.estado;
      ultimoIntento.codigo = resultado.codigo;
      ultimoIntento.respondido_en = factura.sunat.respondido_en;
    }
    await guardarConAuditoria(factura);

    if (config.modo === "produccion" && ["ACEPTADA", "OBSERVADA"].includes(resultado.estado)) {
      try {
        await auditarConsulta(Operacion.findByIdAndUpdate(factura.operacion, {
          $set: {
            "facturacion.fecha_facturacion_logistc": factura.comprobante.fecha_emision,
            "facturacion.nro_factura_logistc": factura.numero,
          },
        }));
      } catch (errorActualizacion) {
        console.warn("La factura fue aceptada, pero no se sincronizó su resumen operativo:", errorActualizacion.message);
      }
    }

    return res.status(200).json({
      mensaje: config.modo === "beta"
        ? `Respuesta del servicio BETA (solo estructura XML; sin validez tributaria): ${resultado.descripcion || resultado.estado}.`
        : resultado.descripcion || `SUNAT respondió: ${resultado.estado}.`,
      estado: resultado.estado,
      codigo: resultado.codigo,
      observaciones: resultado.observaciones,
      modo: config.modo,
    });
  } catch (error) {
    if (factura && factura.estado === "ENVIANDO") {
      factura.estado = error.resultadoDefinitivo ? "ERROR" : "INCIERTO";
      factura.sunat.codigo = error.codigo || "ENVIO_FALLIDO";
      factura.sunat.descripcion = error.resultadoDefinitivo
        ? error.message
        : `No se pudo confirmar la respuesta de SUNAT: ${error.message}. El XML firmado se conservó; concilie antes de reintentar.`;
      const ultimoIntento = factura.sunat.intentos?.[factura.sunat.intentos.length - 1];
      if (ultimoIntento) {
        ultimoIntento.estado = factura.estado;
        ultimoIntento.codigo = factura.sunat.codigo;
        ultimoIntento.descripcion = factura.sunat.descripcion;
      }
      await guardarConAuditoria(factura).catch(() => {});
    }
    return responderError(res, error, "No fue posible enviar la factura a SUNAT.");
  }
};

exports.enviarNubefact = async (req, res) => {
  let factura;
  try {
    validarId(req.params.id, "La factura");
    const config = exigirConfiguracionNubefact();
    factura = await Factura.findById(req.params.id)
      .select("+nubefact.intentos +nubefact.archivos.pdf_zip_base64 +nubefact.archivos.xml_zip_base64 +nubefact.archivos.cdr_zip_base64");
    if (!factura) return res.status(404).json({ mensaje: "La factura no existe." });
    if (factura.sunat?.enviado_en) {
      return res.status(409).json({
        mensaje: "La factura ya tiene un envío por la conexión directa a SUNAT. No se puede cambiar de proveedor para el mismo número.",
      });
    }
    if (["ACEPTADA", "OBSERVADA", "ANULADA", "CANCELADA"].includes(factura.estado)) {
      return res.status(409).json({ mensaje: "La factura ya tiene un estado final en SUNAT y no puede reenviarse." });
    }
    if (factura.estado === "RECHAZADA") {
      return res.status(409).json({
        mensaje: "La factura fue rechazada y no debe reenviarse con el mismo número.",
      });
    }
    if (["ENVIANDO", "INCIERTO"].includes(factura.estado)) {
      return res.status(409).json({
        mensaje: "La factura tiene un envío pendiente. Consulte su estado en Nubefact antes de reintentar.",
      });
    }
    if (factura.nubefact?.modo && factura.nubefact.modo !== config.modo) {
      return res.status(409).json({
        mensaje: `La factura pertenece al ambiente Nubefact ${factura.nubefact.modo}; no se puede reutilizar en ${config.modo}.`,
      });
    }

    if (!factura.numero.startsWith(`${config.series.factura}-`)) {
      factura.numero = await siguienteNumero();
      await guardarConAuditoria(factura);
    }

    const payload = mapearFacturaNubefact(factura.toObject());
    const fechaIntento = new Date();
    const intento = crearIntentoNubefact({ config, payload, fecha: fechaIntento });
    const reservada = await auditarConsulta(Factura.findOneAndUpdate(
      {
        _id: factura._id,
        estado: { $in: ["BORRADOR", "ERROR"] },
        "sunat.enviado_en": null,
      },
      {
        $set: {
          estado: "ENVIANDO",
          "nubefact.modo": config.modo,
          "nubefact.codigo": "",
          "nubefact.descripcion": "Envío a Nubefact en curso.",
          "nubefact.enviado_en": fechaIntento,
        },
        $push: { "nubefact.intentos": intento },
      },
      { new: true }
    ).select("+nubefact.intentos +nubefact.archivos.pdf_zip_base64 +nubefact.archivos.xml_zip_base64 +nubefact.archivos.cdr_zip_base64"));
    if (!reservada) {
      return res.status(409).json({ mensaje: "Otra solicitud reservó esta factura o su estado ya cambió." });
    }
    factura = reservada;

    const { resultado } = await emitirFacturaNubefact(factura.toObject());
    factura.estado = resultado.estado;
    aplicarResultadoNubefact(factura.nubefact, resultado, config);
    await guardarConAuditoria(factura);

    await sincronizarFacturaNubefactAceptada(factura, config, resultado);

    return res.status(resultado.estado === "ENVIANDO" ? 202 : 200).json({
      mensaje: resultado.descripcion || `Nubefact respondió: ${resultado.estado}.`,
      ...resultadoPublicoNubefact(resultado, config.modo),
    });
  } catch (error) {
    if (factura?.estado === "ENVIANDO" && factura.nubefact?.enviado_en) {
      try {
        const config = exigirConfiguracionNubefact();
        const { resultado } = await consultarFacturaNubefact(factura.numero);
        factura.estado = resultado.estado;
        aplicarResultadoNubefact(factura.nubefact, resultado, config);
        await guardarConAuditoria(factura);
        await sincronizarFacturaNubefactAceptada(factura, config, resultado);
        return res.status(200).json({
          mensaje: `El envío inicial no fue concluyente; Nubefact confirmó después: ${resultado.descripcion || resultado.estado}.`,
          ...resultadoPublicoNubefact(resultado, config.modo),
        });
      } catch {
        // La consulta de conciliación tampoco obtuvo un documento confirmado.
      }
      factura.estado = aplicarErrorNubefact(factura.nubefact, error);
      await guardarConAuditoria(factura).catch(() => {});
    }
    return responderError(res, error, "No fue posible enviar la factura mediante Nubefact.");
  }
};

exports.consultarNubefact = async (req, res) => {
  try {
    validarId(req.params.id, "La factura");
    const config = exigirConfiguracionNubefact();
    const factura = await Factura.findById(req.params.id)
      .select("+nubefact.intentos +nubefact.archivos.pdf_zip_base64 +nubefact.archivos.xml_zip_base64 +nubefact.archivos.cdr_zip_base64");
    if (!factura) return res.status(404).json({ mensaje: "La factura no existe." });
    if (!factura.nubefact?.enviado_en) {
      return res.status(400).json({ mensaje: "La factura todavía no fue enviada mediante Nubefact." });
    }
    if (factura.nubefact.modo !== config.modo) {
      return res.status(409).json({
        mensaje: `La factura fue enviada en Nubefact ${factura.nubefact.modo}; la configuración actual usa ${config.modo}.`,
      });
    }

    const { resultado } = await consultarFacturaNubefact(factura.numero);
    factura.estado = resultado.estado;
    aplicarResultadoNubefact(factura.nubefact, resultado, config);
    await guardarConAuditoria(factura);
    await sincronizarFacturaNubefactAceptada(factura, config, resultado);
    return res.status(200).json({
      mensaje: resultado.descripcion || `Nubefact respondió: ${resultado.estado}.`,
      ...resultadoPublicoNubefact(resultado, config.modo),
    });
  } catch (error) {
    return responderError(res, error, "No fue posible consultar la factura en Nubefact.");
  }
};

exports.descargarNubefactPdf = (req, res) => descargarArtefactoNubefact(req, res, "pdf");
exports.descargarNubefactXml = (req, res) => descargarArtefactoNubefact(req, res, "xml");
exports.descargarNubefactCdr = (req, res) => descargarArtefactoNubefact(req, res, "cdr");

exports.descargarCdr = async (req, res) => {
  try {
    validarId(req.params.id, "La factura");
    const factura = await Factura.findById(req.params.id)
      .select("+sunat.cdr_zip_base64")
      .lean();
    if (!factura) return res.status(404).json({ mensaje: "La factura no existe." });
    if (!factura.sunat?.cdr_zip_base64) {
      return res.status(404).json({ mensaje: "La factura todavía no tiene una CDR de SUNAT." });
    }
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", `attachment; filename="R-${factura.sunat.nombre_xml?.replace(/\.xml$/i, ".zip") || factura.numero + ".zip"}"`);
    return res.send(Buffer.from(factura.sunat.cdr_zip_base64, "base64"));
  } catch (error) {
    return responderError(res, error, "No fue posible descargar la CDR de la factura.");
  }
};

exports._internals = {
  descripcionServicio,
  emisorConfigurado,
  guiasOperacion,
};
