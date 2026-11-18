const mongoose = require("mongoose");
const Conductor = require("../models/conductorModel");
const Entidad = require("../models/entidadModel");

const texto = (valor) => String(valor || "").trim();

function datosConductor(body = {}) {
  return {
    proveedor: texto(body.proveedor),
    nombre: texto(body.nombre),
    nombres: texto(body.nombres),
    apellidos: texto(body.apellidos),
    documento: texto(body.documento),
    licencia: texto(body.licencia),
    telefono: texto(body.telefono),
    activo: body.activo !== false,
  };
}

function validarDatos(datos) {
  if (!datos.proveedor) return "La razón social del proveedor es obligatoria.";
  if (!datos.nombre) return "El nombre del conductor es obligatorio.";
  if (!datos.nombres || !datos.apellidos) return "Registre por separado los nombres y apellidos del conductor para emitir guías.";
  if (!datos.documento) return "El documento del conductor es obligatorio.";
  if (!datos.licencia) return "La licencia del conductor es obligatoria.";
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
      ? "Ya existe un conductor con ese documento."
      : error.message || "No fue posible guardar el conductor.",
  });
}

exports.crear = async (req, res) => {
  try {
    const datos = datosConductor(req.body);
    const error = validarDatos(datos);
    if (error) return res.status(400).json({ mensaje: error });
    const errorProveedor = await validarProveedor(datos.proveedor);
    if (errorProveedor) return res.status(400).json({ mensaje: errorProveedor });
    const conductor = await Conductor.create(datos);
    await conductor.populate("proveedor", "razon_social documento tipo");
    return res.status(201).json({
      mensaje: "Conductor registrado correctamente.",
      conductor,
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
  const conductores = await Conductor.find(filtro)
    .populate("proveedor", "razon_social documento tipo")
    .sort({ nombre: 1 });
  return res.status(200).json(conductores);
};

exports.obtener = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ mensaje: "El conductor no es válido." });
  }
  const conductor = await Conductor.findById(req.params.id)
    .populate("proveedor", "razon_social documento tipo");
  return conductor
    ? res.status(200).json(conductor)
    : res.status(404).json({ mensaje: "Conductor no encontrado." });
};

exports.actualizar = async (req, res) => {
  try {
    const datos = datosConductor(req.body);
    const error = validarDatos(datos);
    if (error) return res.status(400).json({ mensaje: error });
    const errorProveedor = await validarProveedor(datos.proveedor);
    if (errorProveedor) return res.status(400).json({ mensaje: errorProveedor });
    const conductor = await Conductor.findByIdAndUpdate(
      req.params.id,
      datos,
      { new: true, runValidators: true }
    );
    if (conductor) {
      await conductor.populate("proveedor", "razon_social documento tipo");
    }
    return conductor
      ? res.status(200).json({
          mensaje: "Conductor actualizado correctamente.",
          conductor,
        })
      : res.status(404).json({ mensaje: "Conductor no encontrado." });
  } catch (error) {
    return responderError(res, error);
  }
};

exports.eliminar = async (req, res) => {
  const conductor = await Conductor.findByIdAndDelete(req.params.id);
  return conductor
    ? res.status(200).json({ mensaje: "Conductor eliminado correctamente." })
    : res.status(404).json({ mensaje: "Conductor no encontrado." });
};
