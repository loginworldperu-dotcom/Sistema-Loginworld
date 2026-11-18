const User = require("../models/userModel");
const {
  construirUsuarioPublico,
  tienePermiso,
  verificarToken,
} = require("../services/authService");

async function autenticar(req, res, next) {
  try {
    const encabezado = String(req.headers.authorization || "");
    const [esquema, token] = encabezado.split(" ");

    if (esquema !== "Bearer" || !token) {
      return res.status(401).json({ mensaje: "Debe iniciar sesión." });
    }

    const datosToken = verificarToken(token);
    const usuario = await User.findById(datosToken.sub);

    if (!usuario || usuario.activo === false) {
      return res.status(401).json({ mensaje: "La cuenta no está disponible." });
    }

    req.usuario = usuario;
    req.usuarioPublico = construirUsuarioPublico(usuario);
    return next();
  } catch (error) {
    return res.status(401).json({
      mensaje: error.message === "La sesión ha expirado."
        ? error.message
        : "La sesión no es válida.",
    });
  }
}

function autorizar(...permisosAceptados) {
  return (req, res, next) => {
    const autorizado = permisosAceptados.some((permiso) =>
      tienePermiso(req.usuario?.rol, permiso)
    );

    if (!autorizado) {
      return res.status(403).json({
        mensaje: "No tiene permisos para realizar esta acción.",
      });
    }

    return next();
  };
}

module.exports = {
  autenticar,
  autorizar,
};
