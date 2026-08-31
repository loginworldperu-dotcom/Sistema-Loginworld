const mongoose = require("mongoose");
const Unidad = require("../models/unidadModel");
const Entidad = require("../models/entidadModel");

const texto = (valor) => String(valor || "").trim();

function datosUnidad(body = {}) {
  return {
    proveedor: texto(body.proveedor),
    placa: texto(body.placa),
    carreta_placa: texto(body.carreta_placa),
    tipo: texto(body.tipo),
    marca: texto(body.marca),
    color: texto(body.color),
    modelo: texto(body.modelo),
    mtc_registro: texto(body.mtc_registro),
    gps_monitoreo: Boolean(body.gps_monitoreo),
    activo: body.activo !== false,
  };
}

function validarDatos(datos) {
  if (!datos.proveedor) return "La razón social del proveedor es obligatoria.";
  if (!datos.placa) return "La placa de la unidad es obligatoria.";
  if (!datos.tipo) return "El tipo de unidad es obligatorio.";
  return "";
}

async function validarProveedor(proveedorId) {
  if (!mongoose.isValidObjectId(proveedorId)) {
    return "El proveedor seleccionado no es válido.";
  }

  const proveedor = await Entidad.findById(proveedorId).select("tipo");
  const esProveedor = proveedor?.tipo?.some((tipo) =>
    ["PROVEEDOR", "SUBPROVEEDOR"].includes(tipo)
  );

  return esProveedor ? "" : "La razón social seleccionada no corresponde a un proveedor.";
}

function responderError(res, error) {
  const duplicado = error?.code === 11000;
  return res.status(duplicado ? 409 : 400).json({
    mensaje: duplicado
      ? "Ya existe una unidad con esa placa."
      : error.message || "No fue posible guardar la unidad.",
  });
}

exports.crear = async (req, res) => {
  try {
    const datos = datosUnidad(req.body);
    const error = validarDatos(datos);
    if (error) return res.status(400).json({ mensaje: error });
    const errorProveedor = await validarProveedor(datos.proveedor);
    if (errorProveedor) return res.status(400).json({ mensaje: errorProveedor });
    const unidad = await Unidad.create(datos);
    await unidad.populate("proveedor", "razon_social documento tipo");
    return res.status(201).json({
      mensaje: "Unidad registrada correctamente.",
      unidad,
    });
  } catch (error) {
    return responderError(res, error);
  }
};

exports.listar = async (req, res) => {
  const filtro = {};
  if (req.query.proveedor) {
    if (!mongoose.isValidObjectId(req.query.proveedor)) {
      return res.status(400).json({ mensaje: "El proveedor no es válido." });
    }
    filtro.proveedor = req.query.proveedor;
  }
  const unidades = await Unidad.find(filtro)
    .populate("proveedor", "razon_social documento tipo")
    .sort({ placa: 1 });
  return res.status(200).json(unidades);
};

exports.obtener = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ mensaje: "La unidad no es válida." });
  }
  const unidad = await Unidad.findById(req.params.id)
    .populate("proveedor", "razon_social documento tipo");
  return unidad
    ? res.status(200).json(unidad)
    : res.status(404).json({ mensaje: "Unidad no encontrada." });
};

exports.actualizar = async (req, res) => {
  try {
    const datos = datosUnidad(req.body);
    const error = validarDatos(datos);
    if (error) return res.status(400).json({ mensaje: error });
    const errorProveedor = await validarProveedor(datos.proveedor);
    if (errorProveedor) return res.status(400).json({ mensaje: errorProveedor });
    const unidad = await Unidad.findByIdAndUpdate(
      req.params.id,
      datos,
      { new: true, runValidators: true }
    );
    if (unidad) {
      await unidad.populate("proveedor", "razon_social documento tipo");
    }
    return unidad
      ? res.status(200).json({
          mensaje: "Unidad actualizada correctamente.",
          unidad,
        })
      : res.status(404).json({ mensaje: "Unidad no encontrada." });
  } catch (error) {
    return responderError(res, error);
  }
};

exports.eliminar = async (req, res) => {
  const unidad = await Unidad.findByIdAndDelete(req.params.id);
  return unidad
    ? res.status(200).json({ mensaje: "Unidad eliminada correctamente." })
    : res.status(404).json({ mensaje: "Unidad no encontrada." });
};
