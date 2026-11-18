const pagos = require('../services/pagoProveedorService');
const Pago = require('../models/pagoProveedorModel');
function error(res, e) {
  return res.status(e.status || (e.code === 11000 || e.name === 'VersionError' ? 409 : 500)).json({ mensaje: e.status ? e.message : e.code === 11000 ? 'La preliquidación o el comprobante del proveedor ya están registrados. Actualice la lista.' : e.name === 'VersionError' ? 'La cuenta cambió. Actualice los datos.' : 'No se pudo guardar la operación y su auditoría.' });
}
exports.listar = async (req, res) => { try { return res.json(await pagos.listar({ usuario: req.usuario })); } catch(e) { return error(res,e); } };
exports.consultar = async (req, res) => { try { return res.json(await pagos.consultar({ cuentaId: req.params.id, antes: req.query.antes, usuario: req.usuario })); } catch(e) { return error(res,e); } };
for (const [nombre, mensaje] of Object.entries({ crearCuenta: 'Cuenta por pagar registrada.', corregirCuenta: 'Comprobante corregido con historial.', registrarPago: 'Pago realizado registrado. El saldo fue actualizado.', anularPago: 'Registro de pago anulado. El importe vuelve al saldo; el original se conserva. Esta acción no mueve dinero ni anula el comprobante.' })) {
  exports[nombre] = async (req, res) => {
    try {
      const resultado = await pagos[nombre]({ cuentaId: req.params.id, pagoId: req.params.id, datos: req.body || {}, usuario: req.usuario });
      return res.status(nombre === 'corregirCuenta' || resultado.repetida ? 200 : 201).json({ ...resultado, mensaje: resultado.repetida ? 'Esta solicitud ya estaba registrada; no se duplicó.' : mensaje });
    } catch(e) { return error(res,e); }
  };
}
exports.sustento = async (req, res) => {
  try {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) return res.status(400).json({ mensaje: 'El registro de pago no es válido.' });
    const pago = await Pago.findById(req.params.id).select('+archivo_sustento');
    if (!pago?.archivo_sustento?.length) return res.status(404).json({ mensaje: 'El registro no tiene un archivo adjunto.' });
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' });
    return res.attachment(pago.sustento_nombre).type(pago.sustento_mime).send(pago.archivo_sustento);
  } catch(e) { return error(res,e); }
};
