const mongoose = require("mongoose");
const Cotizacion = require("../models/cotizacionModel");
const ArchivoServicio = require("../models/archivoServicioModel");
const { PERMISOS, tienePermiso } = require("../services/authService");
const {
  CATEGORIAS,
  archivoParaExpediente,
  archivosParaExpediente,
  construirArchivoServicio,
  puedeSubir,
  puedeVerPeso,
  validarMotivo,
  validarTitulo,
} = require("../services/archivoServicioService");

function responderError(res, error, mensaje) {
  return res.status(error?.status || 500).json({ mensaje: error?.status ? error.message : mensaje });
}

function validarId(id) {
  if (!mongoose.isValidObjectId(id)) throw Object.assign(new Error("Identificador no válido."), { status: 400 });
}

// Mismo criterio de acceso que el expediente: el vendedor solo ve sus
// servicios y la papelera solo la consulta quien puede eliminar.
async function cotizacionVisible(cotizacionId, usuario) {
  const filtro = { _id: cotizacionId };
  if (String(usuario?.rol || "").toUpperCase() === "VENDEDOR") filtro.vendedor = usuario._id;
  if (!tienePermiso(usuario?.rol, PERMISOS.COTIZACIONES_ELIMINAR)) filtro.eliminada = { $ne: true };
  return Cotizacion.findOne(filtro).select("_id archivada eliminada").lean();
}

async function bytesEvidenciaSistema() {
  const [resultado] = await ArchivoServicio.aggregate([
    { $match: { categoria: CATEGORIAS.EVIDENCIA, retirado: { $ne: true } } },
    { $group: { _id: null, bytes: { $sum: "$tamano" } } },
  ]);
  return Number(resultado?.bytes || 0);
}

// GET /api/servicios/:id/archivos
exports.listar = async (req, res) => {
  try {
    validarId(req.params.id);
    const cotizacion = await cotizacionVisible(req.params.id, req.usuario);
    if (!cotizacion) return res.status(404).json({ mensaje: "El servicio no existe o no está disponible para su cuenta." });
    const [documentos, bytesSistema] = await Promise.all([
      ArchivoServicio.find({ cotizacion: cotizacion._id }).populate("registrado_por", "nombre email").sort({ createdAt: 1 }).lean(),
      // El total del sistema solo se calcula para quien puede ver el espacio usado.
      puedeVerPeso(req.usuario) ? bytesEvidenciaSistema() : 0,
    ]);
    return res.json(archivosParaExpediente(documentos, req.usuario, {
      activo: !cotizacion.archivada && !cotizacion.eliminada,
      bytesSistema,
    }));
  } catch (error) {
    return responderError(res, error, "No fue posible cargar los cargos y la evidencia.");
  }
};

// POST /api/servicios/:id/archivos
exports.subir = async (req, res) => {
  try {
    validarId(req.params.id);
    if (!req.usuario?._id) return res.status(401).json({ mensaje: "La sesión no tiene un usuario responsable válido." });
    const datos = construirArchivoServicio(req.body || {});
    if (!puedeSubir(req.usuario, datos.categoria)) {
      return res.status(403).json({ mensaje: datos.categoria === CATEGORIAS.CARGO ? "No tiene permisos para subir cargos." : "No tiene permisos para subir evidencia." });
    }
    const cotizacion = await cotizacionVisible(req.params.id, req.usuario);
    if (!cotizacion) return res.status(404).json({ mensaje: "El servicio no existe o no está disponible para su cuenta." });
    if (cotizacion.archivada || cotizacion.eliminada) {
      return res.status(409).json({ mensaje: "El servicio está archivado o en papelera. Restáurelo antes de adjuntar archivos." });
    }
    const creado = await ArchivoServicio.create({ ...datos, cotizacion: cotizacion._id, registrado_por: req.usuario._id });
    const registro = await ArchivoServicio.findById(creado._id).populate("registrado_por", "nombre email").lean();
    return res.status(201).json({
      mensaje: datos.categoria === CATEGORIAS.CARGO ? "Cargo adjuntado al servicio." : "Foto agregada a la evidencia.",
      archivo: archivoParaExpediente(registro, req.usuario),
    });
  } catch (error) {
    return responderError(res, error, "No fue posible adjuntar el archivo.");
  }
};

// Busca el archivo y comprueba que el usuario pueda ver su servicio.
async function archivoVisible(id, usuario, { conContenido = false } = {}) {
  validarId(id);
  const consulta = ArchivoServicio.findById(id);
  if (conContenido) consulta.select("+archivo");
  const archivo = await consulta;
  if (!archivo || !(await cotizacionVisible(archivo.cotizacion, usuario))) {
    throw Object.assign(new Error("El archivo no existe o no está disponible para su cuenta."), { status: 404 });
  }
  return archivo;
}

// GET /api/archivos-servicio/:id/contenido (?descargar=1)
exports.contenido = async (req, res) => {
  try {
    const archivo = await archivoVisible(req.params.id, req.usuario, { conContenido: true });
    const datos = archivo.archivo;
    const buffer = Buffer.isBuffer(datos) ? datos : Buffer.from(datos?.buffer || datos);
    res.set({ "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=3600" });
    res.type(archivo.mime);
    if (req.query.descargar === "1") res.attachment(archivo.nombre);
    else res.set("Content-Disposition", `inline; filename="${encodeURIComponent(archivo.nombre)}"`);
    return res.send(buffer);
  } catch (error) {
    return responderError(res, error, "No fue posible obtener el archivo.");
  }
};

// PATCH /api/archivos-servicio/:id/titulo { titulo }
exports.actualizarTitulo = async (req, res) => {
  try {
    const titulo = validarTitulo(req.body?.titulo);
    const archivo = await archivoVisible(req.params.id, req.usuario);
    if (archivo.categoria !== CATEGORIAS.EVIDENCIA) return res.status(400).json({ mensaje: "Solo las fotos de evidencia tienen título." });
    if (!puedeSubir(req.usuario, archivo.categoria)) return res.status(403).json({ mensaje: "No tiene permisos para editar la evidencia." });
    if (archivo.retirado) return res.status(409).json({ mensaje: "La foto fue retirada y ya no se edita." });
    archivo.titulo = titulo;
    archivo.titulo_editado = { fecha: new Date(), usuario: req.usuario._id };
    await archivo.save();
    return res.json({ mensaje: titulo ? "Título actualizado." : "Título eliminado.", titulo });
  } catch (error) {
    return responderError(res, error, "No fue posible actualizar el título.");
  }
};

// POST /api/archivos-servicio/:id/retirar { motivo }
exports.retirar = async (req, res) => {
  try {
    const motivo = validarMotivo(req.body?.motivo);
    const archivo = await archivoVisible(req.params.id, req.usuario);
    if (!puedeSubir(req.usuario, archivo.categoria)) return res.status(403).json({ mensaje: "No tiene permisos para retirar este archivo." });
    if (archivo.retirado) return res.status(409).json({ mensaje: "El archivo ya fue retirado." });
    archivo.retirado = true;
    archivo.retiro = { fecha: new Date(), usuario: req.usuario._id, motivo };
    await archivo.save();
    return res.json({ mensaje: "Archivo retirado del expediente. Se conserva en el registro." });
  } catch (error) {
    return responderError(res, error, "No fue posible retirar el archivo.");
  }
};
