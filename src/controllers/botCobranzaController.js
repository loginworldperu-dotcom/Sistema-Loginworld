const bot = require("../services/botCobranzaService");

function responderError(res, error) {
  const status = error.status || (error.name === "ValidationError" ? 400 : 500);
  if (status >= 500 && !error.status) console.error("❌ Bot de cobranza:", error);
  return res.status(status).json({ mensaje: error.status || status === 400 ? error.message : "No fue posible completar la acción del bot de cobranza." });
}

const manejar = (accion) => async (req, res) => {
  try { return res.json(await accion(req)); }
  catch (error) { return responderError(res, error); }
};

exports.obtenerConfig = manejar(async () => bot.configPublica(await bot.obtenerConfig()));
exports.guardarConfig = manejar(async (req) => ({ mensaje: "Configuración del bot guardada.", config: await bot.guardarConfig(req.body || {}, req.usuario) }));
exports.pendientes = manejar(() => bot.listarPendientes());
exports.vistaPrevia = manejar((req) => bot.vistaPrevia({ ruc: req.body?.ruc, borrador: req.body?.borrador }));
exports.prueba = manejar((req) => bot.enviarPrueba({ para: req.body?.para, usuario: req.usuario }));
exports.enviar = manejar(async (req) => {
  const rucs = Array.isArray(req.body?.rucs) ? req.body.rucs.filter((r) => /^\d{11}$/.test(String(r))) : null;
  if (Array.isArray(req.body?.rucs) && !rucs.length) throw Object.assign(new Error("Seleccione al menos un cliente."), { status: 400 });
  return bot.ejecutar({ origen: "MANUAL", rucs, usuario: req.usuario });
});
exports.historial = manejar((req) => bot.historial({ limite: req.query.limite }));
