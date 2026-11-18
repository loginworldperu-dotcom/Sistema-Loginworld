const mongoose = require("mongoose");
const User = require("../models/userModel");
const { ROLES } = require("../services/authService");
const { passwordEstaProtegido, protegerPasswordExistente } = require("../services/passwordService");

const ROLES_VALIDOS = new Set(Object.values(ROLES));
const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function datosUsuario(usuario) {
  return {
    id: String(usuario._id),
    nombre: usuario.nombre || "",
    email: usuario.email,
    rol: usuario.rol,
    activo: usuario.activo !== false,
    ultimo_acceso: usuario.ultimo_acceso || null,
  };
}

function validarDatos(body, nuevo) {
  const nombre = String(body.nombre || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const rol = String(body.rol || "").trim().toUpperCase();
  const password = String(body.password || "");
  if (!nombre || nombre.length > 120) throw new Error("Ingrese un nombre de hasta 120 caracteres.");
  if (email.length > 254 || !CORREO_VALIDO.test(email)) throw new Error("Ingrese un correo válido.");
  if (!ROLES_VALIDOS.has(rol)) throw new Error("Seleccione un rol válido.");
  if (nuevo && password.length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres.");
  if (!nuevo && password && password.length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres.");
  if (password.length > 1024) throw new Error("La contraseña es demasiado larga.");
  if (!nuevo && typeof body.activo !== "boolean") throw new Error("Seleccione un estado válido.");
  return { nombre, email, rol, password, activo: nuevo ? true : body.activo };
}

function responderError(res, error) {
  if (error.code === 11000) return res.status(409).json({ mensaje: "Ya existe un usuario con ese correo." });
  if (error.name === "ValidationError") return res.status(400).json({ mensaje: "Revise los datos del usuario." });
  console.error("Error al gestionar usuarios:", error);
  return res.status(500).json({ mensaje: "No se pudo completar la operación." });
}

async function conservarRolCritico(usuario, datos, res) {
  if (
    !["ADMIN", "DEVELOPER"].includes(usuario.rol) ||
    (datos.rol === usuario.rol && datos.activo)
  ) return true;
  const activos = await User.countDocuments({
    rol: usuario.rol,
    activo: { $ne: false }
  });
  if (activos > 1) return true;
  const etiqueta = usuario.rol === "DEVELOPER" ? "developer" : "administrador";
  res.status(409).json({ mensaje: `Debe conservar al menos un ${etiqueta} activo.` });
  return false;
}

function puedeGestionarRol(actor, objetivo, rolNuevo = objetivo?.rol) {
  if (actor?.rol === "DEVELOPER") return true;
  return objetivo?.rol !== "DEVELOPER" && rolNuevo !== "DEVELOPER";
}

exports.listar = async (_req, res) => {
  try {
    const usuarios = await User.find({}).sort({ nombre: 1, email: 1 }).lean();
    return res.json({ usuarios: usuarios.map(datosUsuario) });
  } catch (error) { return responderError(res, error); }
};

exports.crear = async (req, res) => {
  let datos;
  try { datos = validarDatos(req.body || {}, true); }
  catch (error) { return res.status(400).json({ mensaje: error.message }); }
  if (!puedeGestionarRol(req.usuario, null, datos.rol)) {
    return res.status(403).json({
      mensaje: "Solo un usuario Developer puede crear cuentas Developer."
    });
  }
  try {
    const usuario = await User.create({
      nombre: datos.nombre, email: datos.email, rol: datos.rol,
      activo: true, pass: datos.password,
    });
    return res.status(201).json({ mensaje: "Usuario creado.", usuario: datosUsuario(usuario) });
  } catch (error) { return responderError(res, error); }
};

exports.actualizar = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ mensaje: "Usuario inválido." });
  let datos;
  try { datos = validarDatos(req.body || {}, false); }
  catch (error) { return res.status(400).json({ mensaje: error.message }); }
  try {
    const usuario = await User.findById(req.params.id).select("+pass");
    if (!usuario) return res.status(404).json({ mensaje: "Usuario no encontrado." });
    if (!puedeGestionarRol(req.usuario, usuario, datos.rol)) {
      return res.status(403).json({
        mensaje: "ADMIN no puede editar, desactivar ni cambiar una cuenta Developer."
      });
    }
    if (
      String(usuario._id) === String(req.usuario._id) &&
      (datos.rol !== usuario.rol || !datos.activo)
    ) {
      return res.status(409).json({ mensaje: "No puede quitarse su propio nivel de acceso." });
    }
    if (!(await conservarRolCritico(usuario, datos, res))) return;
    usuario.nombre = datos.nombre;
    usuario.email = datos.email;
    usuario.rol = datos.rol;
    usuario.activo = datos.activo;
    if (datos.password) usuario.pass = datos.password;
    else if (!passwordEstaProtegido(usuario.pass)) usuario.pass = await protegerPasswordExistente(usuario.pass);
    await usuario.save();
    return res.json({ mensaje: "Usuario actualizado.", usuario: datosUsuario(usuario) });
  } catch (error) { return responderError(res, error); }
};

exports.eliminar = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ mensaje: "Usuario inválido." });
  if (String(req.params.id) === String(req.usuario._id)) {
    return res.status(409).json({ mensaje: "No puede eliminar su propia cuenta." });
  }
  try {
    const usuario = await User.findById(req.params.id);
    if (!usuario) return res.status(404).json({ mensaje: "Usuario no encontrado." });
    if (!puedeGestionarRol(req.usuario, usuario)) {
      return res.status(403).json({
        mensaje: "ADMIN no puede eliminar una cuenta Developer."
      });
    }
    if (!(await conservarRolCritico(usuario, { rol: null, activo: false }, res))) return;
    await User.deleteOne({ _id: usuario._id });
    return res.json({ mensaje: "Usuario eliminado de la base de datos." });
  } catch (error) { return responderError(res, error); }
};

exports._validarDatos = validarDatos;
exports._puedeGestionarRol = puedeGestionarRol;
