const { diagnosticarConfiguracionNubefact } = require("../services/nubefactConfigService");

exports.estadoConfiguracion = (_req, res) => {
  return res.status(200).json(diagnosticarConfiguracionNubefact());
};
