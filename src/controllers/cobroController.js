const Cobro = require("../models/cobroModel");
const Factura = require("../models/facturaModel");
const cobros = require("../services/cobroService");
const { construirReporteCredito } = require("../services/reporteCreditoService");
const { filtroFacturaFiscalProduccion } = require("../services/facturaFiscalService");

function error(res, fallo) {
  return res.status(fallo.status || (fallo.code === 11000 ? 409 : 500)).json({ mensaje: fallo.status ? fallo.message : fallo.code === 11000 ? "La operación ya fue registrada. Actualice la cuenta." : "No fue posible guardar el cobro y su auditoría." });
}

exports.cuentas = async (_req, res) => {
  try {
    const facturas = await Factura.find(filtroFacturaFiscalProduccion())
      .select("numero estado sunat.modo nubefact.modo cliente comprobante referencias servicio.descripcion totales.total").lean();
    const resumen = await cobros.resumenPorFacturas(facturas.map(f => f._id));
    return res.json(construirReporteCredito(facturas, { incluirContado: true, cobrosPorFactura: resumen }));
  } catch (fallo) { return error(res, fallo); }
};
exports.movimientos = async (req, res) => {
  try { return res.json(await cobros.consultar({ facturaId: req.params.id, antes: req.query.antes, usuario: req.usuario })); }
  catch (fallo) { return error(res, fallo); }
};
exports.registrar = async (req, res) => {
  try {
    const resultado = await cobros.registrar({ facturaId: req.params.id, datos: req.body || {}, usuario: req.usuario });
    return res.status(resultado.repetida ? 200 : 201).json({ ...resultado, mensaje: resultado.repetida ? "El cobro ya estaba registrado; no se duplicó." : "Cobro registrado y aplicado al saldo." });
  } catch (fallo) { return error(res, fallo); }
};
exports.revertir = async (req, res) => {
  try {
    const resultado = await cobros.revertir({ cobroId: req.params.id, datos: req.body || {}, usuario: req.usuario });
    return res.status(resultado.repetida ? 200 : 201).json({ ...resultado, mensaje: "Registro de cobro anulado. El importe vuelve al saldo; se conserva el original. Esta corrección no devuelve dinero ni anula la factura." });
  } catch (fallo) { return error(res, fallo); }
};
exports.sustento = async (req, res) => {
  try {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) return res.status(400).json({ mensaje: "El movimiento no es válido." });
    const cobro = await Cobro.findById(req.params.id).select("+archivo_sustento");
    if (!cobro?.archivo_sustento?.length) return res.status(404).json({ mensaje: "El movimiento no tiene un sustento adjunto." });
    res.set({ "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" });
    return res.attachment(cobro.sustento_nombre).type(cobro.sustento_mime).send(cobro.archivo_sustento);
  } catch (fallo) { return error(res, fallo); }
};
