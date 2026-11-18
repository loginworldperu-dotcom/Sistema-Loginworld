const mongoose = require("mongoose");
const Almacen = require("../models/almacenModel");

exports.listar = async (_req, res) => {
  try {
    return res.json(await Almacen.find().sort({ nombre: 1 }));
  } catch (_error) {
    return res.status(500).json({ mensaje: "No fue posible cargar los almacenes." });
  }
};

exports.crear = async (req, res) => {
  const nombre = String(req.body?.nombre || "").trim();
  const ubicacion = String(req.body?.ubicacion || "").trim();
  if (!nombre || !ubicacion) return res.status(400).json({ mensaje: "Registre el nombre y la ubicación del almacén." });
  try {
    const almacen = await Almacen.create({ nombre, ubicacion });
    return res.status(201).json({ mensaje: "Almacén registrado correctamente.", almacen });
  } catch (error) {
    return res.status(error.code === 11000 ? 409 : 400).json({
      mensaje: error.code === 11000 ? "Ya existe un almacén con ese nombre." : error.message,
    });
  }
};

exports.actualizar = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ mensaje: "Almacén no válido." });
  const nombre = String(req.body?.nombre || "").trim();
  const ubicacion = String(req.body?.ubicacion || "").trim();
  if (!nombre || !ubicacion) return res.status(400).json({ mensaje: "Registre el nombre y la ubicación del almacén." });
  try {
    const almacen = await Almacen.findByIdAndUpdate(req.params.id, { nombre, ubicacion }, { new: true, runValidators: true });
    return almacen ? res.json({ mensaje: "Almacén actualizado correctamente.", almacen }) : res.status(404).json({ mensaje: "Almacén no encontrado." });
  } catch (error) {
    return res.status(error.code === 11000 ? 409 : 400).json({ mensaje: error.code === 11000 ? "Ya existe un almacén con ese nombre." : error.message });
  }
};

exports.eliminar = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ mensaje: "Almacén no válido." });
  const almacen = await Almacen.findByIdAndDelete(req.params.id);
  return almacen ? res.json({ mensaje: "Almacén eliminado correctamente." }) : res.status(404).json({ mensaje: "Almacén no encontrado." });
};
