const { hoyLima, esFacturaCobrable } = require('./cobroCalculoService');
const idDe = valor => String(valor?._id || valor || '');
const centimos = valor => Math.round(Number(valor || 0) * 100);
const soles = valor => valor / 100;
const grupos = (filas, campo) => {
  const mapa = new Map();
  for (const fila of filas) { const id = idDe(fila[campo]); if (!mapa.has(id)) mapa.set(id, []); mapa.get(id).push(fila); }
  return mapa;
};
function fechaLima(valor) {
  if (!valor) return null;
  if (typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor;
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : hoyLima(fecha);
}
function aprobada(pre) {
  return pre?.estado === 'APROBADA' && (pre.flujo_aprobacion !== 1 || Boolean(pre.aprobado_por && pre.fecha_aprobacion && pre.revision_aprobada === pre.revision));
}
function construirResumenFinanciero({ cotizaciones = [], preliquidaciones = [], facturas = [], cuentas = [], cobrosPorFactura = new Map(), pagosPorCuenta = new Map(), ahora = new Date() } = {}) {
  const hoy = hoyLima(ahora);
  const facturasPorServicio = grupos(facturas.filter(f => esFacturaCobrable(f) && (!f.comprobante?.moneda || f.comprobante.moneda === 'PEN')), 'cotizacion');
  const cuentasPorServicio = grupos(cuentas.filter(c => !c.moneda || c.moneda === 'PEN'), 'cotizacion');
  const prePorServicio = grupos(preliquidaciones, 'cotizacion');
  const vencimientos = [];
  const filas = cotizaciones.filter(c => !c.eliminada).map(cot => {
    const id = idDe(cot);
    const pre = (prePorServicio.get(id) || []).find(aprobada);
    const resultado = pre ? { revision: Number(pre.revision || 1), venta: Number(pre.resumen?.venta_final || 0), costo: Number(pre.resumen?.costo_final || 0),
      utilidad: soles(centimos(pre.resumen?.venta_final) - centimos(pre.resumen?.costo_final)) } : null;
    let facturado = 0, abonos = 0, detraccionCliente = 0, cobrar = 0, documentado = 0, pagos = 0, detraccionProveedor = 0, pagar = 0;
    const facturasServicio = (facturasPorServicio.get(id) || []).map(f => {
      const resumen = cobrosPorFactura.get(idDe(f)) || {};
      const total = centimos(f.totales?.total);
      const directo = Number(resumen.abonos_centimos || 0), detraccion = Number(resumen.detracciones_centimos || 0);
      const saldo = Math.max(0, total - directo - detraccion);
      facturado += total; abonos += directo; detraccionCliente += detraccion; cobrar += saldo;
      return { id: idDe(f), numero: f.numero, contraparte: f.cliente?.razon_social || cot.cliente?.razon_social || 'Cliente no identificado', total: soles(total), directo: soles(directo), detraccion: soles(detraccion), saldo: soles(saldo), vencimiento: fechaLima(f.comprobante?.fecha_vencimiento) };
    });
    const cuentasServicio = (cuentasPorServicio.get(id) || []).map(c => {
      const resumen = pagosPorCuenta.get(idDe(c)) || {};
      const directo = Number(resumen.proveedor_centimos || 0), detraccion = Number(resumen.detraccion_centimos || 0);
      const saldo = Math.max(0, c.total_centimos - directo - detraccion);
      documentado += c.total_centimos; pagos += directo; detraccionProveedor += detraccion; pagar += saldo;
      return { id: idDe(c), numero: c.numero, contraparte: c.proveedor?.razon_social || 'Proveedor no identificado', total: soles(c.total_centimos), directo: soles(directo), detraccion: soles(detraccion), saldo: soles(saldo), vencimiento: fechaLima(c.fecha_vencimiento) };
    });
    const alertas = [];
    if (!pre) alertas.push('SIN_APROBACION');
    if (resultado?.venta > 0 && !facturasServicio.length) alertas.push('SIN_FACTURA');
    if (resultado?.costo > 0 && !cuentasServicio.length) alertas.push('SIN_COMPROBANTE_PROVEEDOR');
    if (resultado?.utilidad < 0) alertas.push('RESULTADO_NEGATIVO');
    const orden = cot.numero_orden_servicio || cot.numero_cotizacion || 'Sin orden';
    for (const [tipo, documentos] of [['COBRAR', facturasServicio], ['PAGAR', cuentasServicio]]) {
      for (const d of documentos) {
        if (d.saldo <= 0 || !d.vencimiento) continue;
        const dias = Math.round((new Date(`${d.vencimiento}T00:00:00Z`) - new Date(`${hoy}T00:00:00Z`)) / 86400000);
        vencimientos.push({ ...d, servicio_id: id, orden, tipo, dias, vencida: dias < 0, archivado: Boolean(cot.archivada) });
        if (dias < 0 && !alertas.includes(tipo === 'COBRAR' ? 'COBRO_VENCIDO' : 'PAGO_VENCIDO')) alertas.push(tipo === 'COBRAR' ? 'COBRO_VENCIDO' : 'PAGO_VENCIDO');
      }
    }
    return { id, orden, cotizacion: cot.numero_cotizacion || '', cliente: cot.cliente?.razon_social || facturasServicio[0]?.contraparte || 'Cliente no identificado',
      servicio: cot.servicio?.tipo_servicio || 'Servicio logístico', archivado: Boolean(cot.archivada), resultado,
      cliente_finanzas: { facturado: soles(facturado), directo: soles(abonos), detraccion: soles(detraccionCliente), saldo: soles(cobrar) },
      proveedor_finanzas: { documentado: soles(documentado), directo: soles(pagos), detraccion: soles(detraccionProveedor), saldo: soles(pagar) },
      neto_directo: soles(abonos - pagos), facturas: facturasServicio, cuentas_proveedor: cuentasServicio, alertas };
  });
  const sumar = selector => soles(filas.reduce((total, f) => total + centimos(selector(f)), 0));
  const faltanDocumentos = filas.filter(f => f.alertas.includes('SIN_FACTURA') || f.alertas.includes('SIN_COMPROBANTE_PROVEEDOR')).length;
  return { generado_en: ahora.toISOString(), fecha_lima: hoy, moneda: 'PEN', servicios: filas,
    resumen: { servicios: filas.length, por_cobrar: sumar(f => f.cliente_finanzas.saldo), por_pagar: sumar(f => f.proveedor_finanzas.saldo),
      cobros_directos: sumar(f => f.cliente_finanzas.directo), pagos_directos: sumar(f => f.proveedor_finanzas.directo), neto_directo: sumar(f => f.neto_directo),
      detraccion_cliente: sumar(f => f.cliente_finanzas.detraccion), detraccion_proveedor: sumar(f => f.proveedor_finanzas.detraccion),
      resultado_aprobado: sumar(f => f.resultado?.utilidad || 0), servicios_aprobados: filas.filter(f => f.resultado).length,
      sin_factura: filas.filter(f => f.alertas.includes('SIN_FACTURA')).length, sin_comprobante_proveedor: filas.filter(f => f.alertas.includes('SIN_COMPROBANTE_PROVEEDOR')).length,
      servicios_documentacion_pendiente: faltanDocumentos, cobros_vencidos: soles(vencimientos.filter(v => v.tipo === 'COBRAR' && v.vencida).reduce((t,v) => t + centimos(v.saldo),0)),
      pagos_vencidos: soles(vencimientos.filter(v => v.tipo === 'PAGAR' && v.vencida).reduce((t,v) => t + centimos(v.saldo),0)) },
    vencimientos: vencimientos.sort((a,b) => a.vencimiento.localeCompare(b.vencimiento) || a.orden.localeCompare(b.orden)) };
}
module.exports = { construirResumenFinanciero };
