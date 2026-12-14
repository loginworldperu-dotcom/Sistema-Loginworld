const { consultarRuc } = require("../services/sunatService");
const {
  configuracionSunat,
  diagnosticarConfiguracion,
} = require("../services/sunatConfigService");
const { respuestaCatalogo } = require("../services/ubigeoService");

exports.consultarRuc = async (req, res) => {
  try {
    const contribuyente = await consultarRuc(req.params.ruc);
    return res.status(200).json(contribuyente);
  } catch (error) {
    console.error("Error al consultar RUC:", error.message);
    return res.status(error.status || 500).json({
      mensaje: error.message || "No fue posible consultar el RUC."
    });
  }
};

exports.estadoConfiguracion = (req, res) => {
  return res.status(200).json(diagnosticarConfiguracion());
};

exports.listarUbigeos = (_req, res) => {
  const catalogo = respuestaCatalogo();
  const emisor = configuracionSunat().emisor;
  return res.status(200).json({
    ...catalogo,
    emisor_ubigeo: emisor.ubigeo,
    emisor_direccion: emisor.direccion,
  });
};
