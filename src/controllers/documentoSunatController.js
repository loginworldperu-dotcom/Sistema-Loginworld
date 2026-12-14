const mongoose = require("mongoose");
const Cotizacion = require("../models/cotizacionModel");
const DocumentoSunat = require("../models/documentoSunatModel");
const { contexto, errorConflicto, registrarCambio } = require("../services/auditoriaService");
const {
  construirDocumentoSunat,
  documentoParaExpediente,
  puedeGestionar,
  puedeVer,
  validarMotivo,
} = require("../services/documentoSunatService");

function responderError(res, error, mensaje) {
  if (error?.code === 11000) {
    return res.status(409).json({ mensaje: "Ese comprobante ya está registrado en otro servicio o en este mismo. Revise el número y el RUC del emisor." });
  }
  return res.status(error?.status || 500).json({ mensaje: error?.status ? error.message : mensaje });
}

function validarId(id) {
  if (!mongoose.isValidObjectId(id)) throw Object.assign(new Error("Identificador no válido."), { status: 400 });
}

// POST /api/servicios/:id/documentos-sunat
exports.subir = async (req, res) => {
  try {
    validarId(req.params.id);
    if (!req.usuario?._id) return res.status(401).json({ mensaje: "La sesión no tiene un usuario responsable válido." });
    const datos = construirDocumentoSunat(req.body || {});
    if (!puedeGestionar(req.usuario, datos.tipo)) {
      return res.status(403).json({ mensaje: "No tiene permisos para adjuntar este tipo de documento." });
    }

    const creado = await DocumentoSunat.db.transaction(async (session) => {
      // Escribir la cotización dentro de la transacción evita adjuntar
      // documentos mientras otro usuario la archiva o la envía a papelera.
      const activa = await Cotizacion.updateOne(
        { _id: req.params.id, archivada: { $ne: true }, eliminada: { $ne: true } },
        { $inc: { revision_historial: 1 } },
        { session }
      );
      if (!activa.matchedCount) {
        const existe = await Cotizacion.exists({ _id: req.params.id }).session(session);
        if (!existe) throw Object.assign(new Error("El servicio no existe."), { status: 404 });
        throw errorConflicto("El servicio está archivado o en papelera. Restáurelo antes de adjuntar documentos.");
      }
      const [documento] = await DocumentoSunat.create([{
        ...datos,
        cotizacion: req.params.id,
        registrado_por: req.usuario._id,
      }], { session });
      const posterior = await DocumentoSunat.findById(documento._id).session(session).lean();
      await registrarCambio(DocumentoSunat, null, posterior, session, { accion: "CREAR" });
      return posterior;
    });

    return res.status(201).json({
      mensaje: `${creado.numero} adjuntado al servicio.`,
      documento: documentoParaExpediente(creado, req.usuario),
    });
  } catch (error) {
    return responderError(res, error, "No fue posible adjuntar el documento.");
  }
};

// GET /api/documentos-sunat/:id/archivo/:formato (pdf | xml)
exports.archivo = async (req, res) => {
  try {
    validarId(req.params.id);
    const formato = String(req.params.formato || "").toLowerCase();
    if (!["pdf", "xml"].includes(formato)) return res.status(400).json({ mensaje: "Formato no válido." });
    const campo = formato === "pdf" ? "archivo_pdf" : "archivo_xml";
    const documento = await DocumentoSunat.findById(req.params.id).select(`+${campo} tipo numero pdf_nombre xml_nombre`).lean();
    if (!documento || !puedeVer(req.usuario, documento.tipo)) {
      return res.status(404).json({ mensaje: "El documento no existe o no está disponible para su cuenta." });
    }
    const contenido = documento[campo];
    if (!contenido) return res.status(404).json({ mensaje: "El documento no tiene un archivo XML adjunto." });
    const buffer = Buffer.isBuffer(contenido) ? contenido : Buffer.from(contenido.buffer || contenido);
    const nombre = formato === "pdf" ? documento.pdf_nombre : documento.xml_nombre;
    res.set({ "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" });
    res.type(formato === "pdf" ? "application/pdf" : "application/xml");
    if (req.query.descargar === "1" || formato === "xml") res.attachment(nombre);
    else res.set("Content-Disposition", `inline; filename="${encodeURIComponent(nombre)}"`);
    return res.send(buffer);
  } catch (error) {
    return responderError(res, error, "No fue posible obtener el archivo.");
  }
};

// POST /api/documentos-sunat/:id/retirar { motivo }
exports.retirar = async (req, res) => {
  try {
    validarId(req.params.id);
    const motivo = validarMotivo(req.body?.motivo);
    const resultado = await DocumentoSunat.db.transaction(async (session) => {
      const documento = await DocumentoSunat.findById(req.params.id).session(session);
      if (!documento || !puedeVer(req.usuario, documento.tipo)) {
        throw Object.assign(new Error("El documento no existe o no está disponible para su cuenta."), { status: 404 });
      }
      if (!puedeGestionar(req.usuario, documento.tipo)) {
        throw Object.assign(new Error("No tiene permisos para retirar este documento."), { status: 403 });
      }
      if (documento.retirado) throw errorConflicto("El documento ya fue retirado.");
      const anterior = documento.toObject();
      documento.retirado = true;
      documento.retiro = { fecha: new Date(), usuario: contexto.getStore()?.usuario?._id || req.usuario._id, motivo };
      await documento.save({ session });
      await registrarCambio(DocumentoSunat, anterior, documento.toObject(), session, { accion: "ELIMINAR", motivo });
      return documento;
    });
    return res.json({ mensaje: `${resultado.numero} retirado del expediente. El archivo se conserva en el historial.` });
  } catch (error) {
    return responderError(res, error, "No fue posible retirar el documento.");
  }
};
