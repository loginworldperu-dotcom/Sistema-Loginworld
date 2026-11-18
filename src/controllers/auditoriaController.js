const mongoose = require("mongoose");
const Auditoria = require("../models/auditoriaModel");
const Cotizacion = require("../models/cotizacionModel");
const { MODULOS } = require("../services/auditoriaService");

function parametros(query = {}) {
  const filtro = {};
  if (query.modulo) {
    if (!Object.values(MODULOS).includes(query.modulo)) throw Object.assign(new Error("Módulo no válido."), { status: 400 });
    filtro.modulo = query.modulo;
  }
  for (const [campo, destino] of [["registro", "registro"], ["antes", "_id"]]) {
    if (!query[campo]) continue;
    if (!/^[a-f0-9]{24}$/i.test(query[campo])) throw Object.assign(new Error(`${campo}: identificador no válido.`), { status: 400 });
    const id = new mongoose.Types.ObjectId(query[campo]);
    filtro[destino] = campo === "antes" ? { $lt: id } : id;
  }
  return filtro;
}

exports.listar = async (req, res) => {
  try {
    const filtro = parametros(req.query);
    const eventos = await Auditoria.find(filtro).select("-cambios").sort({ _id: -1 }).limit(31).lean();
    const hayMas = eventos.length > 30;
    const pagina = eventos.slice(0, 30);
    return res.json({ eventos: pagina, siguiente: hayMas ? String(pagina.at(-1)._id) : null });
  } catch (error) {
    return res.status(error.status || 500).json({ mensaje: error.status ? error.message : "No fue posible consultar el historial." });
  }
};

exports.obtener = async (req, res) => {
  try {
    if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(400).json({ mensaje: "Identificador no válido." });
    const evento = await Auditoria.findById(req.params.id).lean();
    if (!evento) return res.status(404).json({ mensaje: "El evento no existe." });
    return res.json(evento);
  } catch {
    return res.status(500).json({ mensaje: "No fue posible consultar el evento." });
  }
};

exports.archivadas = async (req, res) => {
  try {
    const cursor = parametros({ antes: req.query.antes });
    const registros = await Cotizacion.find({ archivada: true, eliminada: { $ne: true }, ...cursor })
      .select("numero_cotizacion numero_orden_servicio archivo estado cliente")
      .populate("cliente", "razon_social").sort({ _id: -1 }).limit(31).lean();
    return res.json({ cotizaciones: registros.slice(0, 30), siguiente: registros.length > 30 ? String(registros[29]._id) : null });
  } catch (error) {
    return res.status(error.status || 500).json({ mensaje: error.status ? error.message : "No fue posible consultar las cotizaciones archivadas." });
  }
};

exports._internals = { parametros };
