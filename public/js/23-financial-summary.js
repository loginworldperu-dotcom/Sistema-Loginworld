let resumenFinancieroCache = null;
let resumenFinancieroSolicitud = 0;
let resumenFinancieroPagina = 1;
const alertasFinancieras = { SIN_APROBACION:'Sin resultado aprobado', SIN_FACTURA:'Falta factura del cliente', SIN_COMPROBANTE_PROVEEDOR:'Falta comprobante del proveedor', RESULTADO_NEGATIVO:'Resultado aprobado negativo', COBRO_VENCIDO:'Cobro vencido', PAGO_VENCIDO:'Pago vencido' };

function renderResumenFinanciero(area) {
  cambiarTitulo('Resumen financiero por servicio'); resumenFinancieroCache = null; resumenFinancieroPagina = 1;
  area.innerHTML = `<section class="credito-page resumen-financiero-page">
    <header class="credito-hero"><div><span class="credito-eyebrow">BI / REPORTES</span><h1>Resumen financiero por servicio</h1><p>Cobros, pagos y saldos en una sola vista. Consulta el resultado aprobado y los movimientos directos registrados de cada servicio.</p></div><div class="credito-hero__actions"><button type="button" class="credito-btn credito-btn--secondary" onclick="exportarResumenFinanciero()">Exportar CSV</button><button type="button" class="credito-btn" onclick="cargarResumenFinanciero()">Actualizar</button></div></header>
    <p id="rf-actualizacion" class="credito-nota" role="status">Cargando resumen...</p>
    <section class="servicios-panel rf-filtros"><div class="credito-filtros"><label class="credito-busqueda"><span>Buscar servicio</span><input id="rf-buscar" type="search" placeholder="Orden, cliente, proveedor o comprobante" oninput="filtrarResumenFinanciero()"></label><label class="credito-filtro-estado"><span>Ver servicios</span><select id="rf-estado" onchange="filtrarResumenFinanciero()"><option value="">Todos, incluidos archivados</option><option value="COBRAR">Con saldo por cobrar</option><option value="PAGAR">Con saldo por pagar</option><option value="VENCIDAS">Con vencimientos atrasados</option><option value="SIN_DOCUMENTOS">Con comprobantes pendientes</option><option value="NEGATIVO">Con resultado aprobado negativo</option><option value="ARCHIVADOS">Archivados</option></select></label></div><p class="credito-nota">Indicadores, tabla y vencimientos corresponden a los servicios filtrados. Los importes son acumulados a la consulta, en soles.</p></section>
    <div class="credito-kpis"><article class="credito-kpi credito-kpi--principal"><span>Saldo por cobrar</span><strong id="rf-cobrar">S/ 0.00</strong><small>Comprobantes del cliente</small></article><article class="credito-kpi credito-kpi--vencida"><span>Saldo por pagar</span><strong id="rf-pagar">S/ 0.00</strong><small>Comprobantes del proveedor</small></article><article class="credito-kpi credito-kpi--vigente"><span>Resultado aprobado</span><strong id="rf-resultado">S/ 0.00</strong><small id="rf-aprobados">Venta menos costo, sin impuestos</small></article><article class="credito-kpi"><span>Neto directo registrado</span><strong id="rf-neto">S/ 0.00</strong><small>Cobros directos menos pagos al proveedor</small></article></div>
    <section class="servicios-panel rf-contexto"><div><strong>Detracciones registradas</strong><p>Cliente: <b id="rf-detra-cliente">S/ 0.00</b> · Proveedor: <b id="rf-detra-proveedor">S/ 0.00</b></p><small>Se muestran aparte del neto directo. Este neto no representa el saldo disponible de una cuenta bancaria.</small></div><div><strong id="rf-documentos">0 servicios con comprobantes pendientes</strong><p>Un costo aprobado sin comprobante del proveedor se señala como pendiente de registrar. Revisa también las facturas de clientes pendientes de emisión.</p></div></section>
    <section class="servicios-panel"><header class="credito-cartera__header"><div><span class="credito-eyebrow">DETALLE CONSOLIDADO</span><h2>Servicios y saldos</h2></div><span id="rf-total"></span></header><div class="cobros-tabla-wrap"><table class="cobros-tabla rf-tabla"><thead><tr><th>Servicio / cliente</th><th>Cliente: facturado / saldo</th><th>Proveedor: documentado / saldo</th><th>Resultado aprobado</th><th>Neto directo</th><th>Alertas</th><th>Acciones</th></tr></thead><tbody id="rf-tabla"></tbody></table></div><div class="servicios-paginacion"><span id="rf-pagina"></span><div><button type="button" id="rf-anterior" class="button-refresh" onclick="paginarResumenFinanciero(-1)">Anterior</button><button type="button" id="rf-siguiente" class="button-refresh" onclick="paginarResumenFinanciero(1)">Siguiente</button></div></div></section>
    <section id="rf-detalle" class="servicios-panel cobros-detalle" hidden aria-live="polite"></section>
    <section class="servicios-panel rf-vencimientos"><header class="cobros-cabecera"><div><span class="credito-eyebrow">SEGUIMIENTO</span><h2>Vencimientos de cuentas abiertas</h2></div><label>Mostrar<select id="rf-vencimiento-filtro" onchange="pintarVencimientosFinancieros()"><option value="VENCIDOS">Vencidas</option><option value="SEMANA">Hoy y próximos 7 días</option><option value="TODOS">Todos los vencimientos</option></select></label></header><div class="cobros-tabla-wrap"><table class="cobros-tabla"><thead><tr><th>Servicio</th><th>Tipo</th><th>Comprobante / contraparte</th><th>Vencimiento</th><th>Saldo</th><th>Acción</th></tr></thead><tbody id="rf-vencimientos"></tbody></table></div><p id="rf-vencimientos-total" class="credito-nota"></p></section>
  </section>`;
  return cargarResumenFinanciero();
}
async function cargarResumenFinanciero() {
  const tabla = document.getElementById('rf-tabla'); if (!tabla) return;
  const solicitud = ++resumenFinancieroSolicitud; cerrarMenusServicios();
  const botones = ['rf-anterior','rf-siguiente']; botones.forEach(id=>document.getElementById(id).disabled = true);
  tabla.innerHTML = '<tr><td colspan="7">Actualizando resumen...</td></tr>';
  document.getElementById('rf-detalle').hidden = true;
  try {
    const datos = await api('/api/bi/finanzas-por-servicio');
    if (!tabla.isConnected || solicitud !== resumenFinancieroSolicitud) return;
    resumenFinancieroCache = datos;
    document.getElementById('rf-actualizacion').textContent = `Consulta: ${new Date(datos.generado_en).toLocaleString('es-PE',{timeZone:'America/Lima'})} (Lima). Resultado aprobado y neto directo se calculan por separado.`;
    filtrarResumenFinanciero();
  } catch(e) {
    if (!tabla.isConnected || solicitud !== resumenFinancieroSolicitud) return;
    resumenFinancieroCache = null;
    tabla.innerHTML = `<tr><td colspan="7">${esc(e.message)}</td></tr>`;
    document.getElementById('rf-actualizacion').textContent = 'No se pudo actualizar. Los indicadores anteriores no están disponibles.';
    ['rf-cobrar','rf-pagar','rf-resultado','rf-neto','rf-detra-cliente','rf-detra-proveedor'].forEach(id=>document.getElementById(id).textContent = '—');
    document.getElementById('rf-vencimientos').innerHTML = '<tr><td colspan="6">Actualiza el reporte para consultar vencimientos.</td></tr>';
    document.getElementById('rf-aprobados').textContent = 'Sin consulta disponible';
    document.getElementById('rf-documentos').textContent = 'Comprobantes pendientes sin consultar';
    document.getElementById('rf-vencimientos-total').textContent = '';
    document.getElementById('rf-total').textContent = ''; document.getElementById('rf-pagina').textContent = '';
  }
}
function serviciosFinancierosFiltrados() {
  const q = textoBusquedaCredito(document.getElementById('rf-buscar')?.value);
  const estado = document.getElementById('rf-estado')?.value;
  return (resumenFinancieroCache?.servicios || []).filter(f=>{
    if (q && !textoBusquedaCredito([f.orden,f.cotizacion,f.cliente,f.servicio,...f.facturas.map(d=>d.numero),...f.cuentas_proveedor.flatMap(d=>[d.numero,d.contraparte])].join(' ')).includes(q)) return false;
    return !estado || ({ COBRAR:f.cliente_finanzas.saldo > 0, PAGAR:f.proveedor_finanzas.saldo > 0, VENCIDAS:f.alertas.some(a=>['COBRO_VENCIDO','PAGO_VENCIDO'].includes(a)), SIN_DOCUMENTOS:f.alertas.some(a=>['SIN_FACTURA','SIN_COMPROBANTE_PROVEEDOR'].includes(a)), NEGATIVO:f.resultado?.utilidad < 0, ARCHIVADOS:f.archivado })[estado];
  });
}
function filtrarResumenFinanciero() { resumenFinancieroPagina = 1; document.getElementById('rf-detalle').hidden = true; pintarResumenFinanciero(); }
function pintarResumenFinanciero() {
  cerrarMenusServicios(); const filas = serviciosFinancierosFiltrados();
  const suma = selector=>filas.reduce((t,f)=>t + Math.round(selector(f) * 100),0) / 100;
  const valores = { cobrar:suma(f=>f.cliente_finanzas.saldo), pagar:suma(f=>f.proveedor_finanzas.saldo), resultado:suma(f=>f.resultado?.utilidad || 0), neto:suma(f=>f.neto_directo), 'detra-cliente':suma(f=>f.cliente_finanzas.detraccion), 'detra-proveedor':suma(f=>f.proveedor_finanzas.detraccion) };
  for (const [id,valor] of Object.entries(valores)) document.getElementById(`rf-${id}`).textContent = moneda(valor);
  document.getElementById('rf-aprobados').textContent = `${filas.filter(f=>f.resultado).length} servicios con resultado aprobado, sin impuestos`;
  document.getElementById('rf-documentos').textContent = `${filas.filter(f=>f.alertas.some(a=>['SIN_FACTURA','SIN_COMPROBANTE_PROVEEDOR'].includes(a))).length} servicios con comprobantes pendientes`;
  const paginas = Math.max(1,Math.ceil(filas.length / 20)); resumenFinancieroPagina = Math.min(resumenFinancieroPagina,paginas);
  const pagina = filas.slice((resumenFinancieroPagina - 1)*20,resumenFinancieroPagina*20);
  document.getElementById('rf-total').textContent = `${filas.length} de ${resumenFinancieroCache?.servicios.length || 0} servicios`;
  document.getElementById('rf-tabla').innerHTML = pagina.length ? pagina.map(f=>`<tr><td><strong>${esc(f.orden)}</strong><small>${esc(f.cliente)}</small><small>${esc(f.servicio)}${f.archivado ? ' · Archivado' : ''}</small></td><td>${moneda(f.cliente_finanzas.facturado)}<small>Por cobrar: <b>${moneda(f.cliente_finanzas.saldo)}</b></small></td><td>${moneda(f.proveedor_finanzas.documentado)}<small>Por pagar: <b>${moneda(f.proveedor_finanzas.saldo)}</b></small></td><td>${f.resultado ? `<strong class="${f.resultado.utilidad < 0 ? 'rf-negativo' : ''}">${moneda(f.resultado.utilidad)}</strong><small>Revisión ${f.resultado.revision}</small>` : '<small>Sin resultado aprobado</small>'}</td><td>${moneda(f.neto_directo)}</td><td>${f.alertas.length ? f.alertas.map(a=>`<small class="rf-alerta">${esc(alertasFinancieras[a])}</small>`).join('') : '<small>Sin alertas</small>'}</td><td><button type="button" class="servicios-menu-trigger" aria-label="Acciones de ${esc(f.orden)}" aria-expanded="false" aria-controls="servicio-menu-fin-${f.id}" onclick="abrirMenuServicio(event,'fin-${f.id}')">…</button><div id="servicio-menu-fin-${f.id}" class="servicio-menu" popover="auto" role="group" ontoggle="sincronizarMenuServicio(event,'fin-${f.id}')"><button type="button" onclick="verResumenServicio('${f.id}')">Ver resumen del servicio</button></div></td></tr>`).join('') : '<tr><td colspan="7">No hay servicios para estos filtros.</td></tr>';
  document.getElementById('rf-pagina').textContent = `Página ${resumenFinancieroPagina} de ${paginas}`;
  document.getElementById('rf-anterior').disabled = resumenFinancieroPagina <= 1; document.getElementById('rf-siguiente').disabled = resumenFinancieroPagina >= paginas;
  pintarVencimientosFinancieros();
}
function paginarResumenFinanciero(cambio) { resumenFinancieroPagina = Math.max(1,resumenFinancieroPagina + cambio); pintarResumenFinanciero(); }
function pintarVencimientosFinancieros() {
  const ids = new Set(serviciosFinancierosFiltrados().map(f=>f.id)); const vista = document.getElementById('rf-vencimiento-filtro').value;
  const filas = (resumenFinancieroCache?.vencimientos || []).filter(v=>ids.has(v.servicio_id) && (vista === 'TODOS' || (vista === 'VENCIDOS' ? v.dias < 0 : v.dias >= 0 && v.dias <= 7)));
  document.getElementById('rf-vencimientos').innerHTML = filas.length ? filas.map(v=>`<tr><td>${esc(v.orden)}${v.archivado ? '<small>Archivado</small>' : ''}</td><td>${v.tipo === 'COBRAR' ? 'Por cobrar' : 'Por pagar'}</td><td><strong>${esc(v.numero)}</strong><small>${esc(v.contraparte)}</small></td><td>${esc(fechaCortaBI(v.vencimiento))}<small>${v.dias < 0 ? `${Math.abs(v.dias)} días de atraso` : v.dias === 0 ? 'Vence hoy' : `En ${v.dias} días`}</small></td><td>${moneda(v.saldo)}</td><td><button type="button" class="button-refresh" onclick="abrirMovimientosFinancieros('${v.tipo}','${v.id}')">Ver movimientos</button></td></tr>`).join('') : '<tr><td colspan="6">No hay cuentas abiertas en este rango de vencimientos.</td></tr>';
  document.getElementById('rf-vencimientos-total').textContent = `${filas.length} vencimientos. Las cuentas pagadas se excluyen. Las cuentas sin fecha se consultan en el detalle del servicio.`;
}
function verResumenServicio(id) {
  cerrarMenusServicios(); const f = resumenFinancieroCache?.servicios.find(f=>f.id === id); const area = document.getElementById('rf-detalle'); if (!f || !area) return;
  area.hidden = false;
  area.innerHTML = `<header class="cobros-cabecera"><div><span class="credito-eyebrow">RESUMEN DEL SERVICIO${f.archivado ? ' · ARCHIVADO' : ''}</span><h2>${esc(f.orden)}</h2><p>${esc(f.cliente)} · ${esc(f.servicio)}</p></div><button type="button" class="button-refresh" onclick="document.getElementById('rf-detalle').hidden=true">Cerrar detalle</button></header>
    <div class="rf-resultados"><article><h3>Resultado económico aprobado</h3>${f.resultado ? `<p>Venta sin impuestos: <b>${moneda(f.resultado.venta)}</b></p><p>Costo sin impuestos: <b>${moneda(f.resultado.costo)}</b></p><strong>${moneda(f.resultado.utilidad)}</strong><small>Revisión aprobada ${f.resultado.revision}</small>` : '<p>Aún no hay una preliquidación con aprobación vigente.</p>'}</article><article><h3>Neto directo registrado</h3><p>Cobros directos: <b>${moneda(f.cliente_finanzas.directo)}</b></p><p>Pagos al proveedor: <b>${moneda(f.proveedor_finanzas.directo)}</b></p><strong>${moneda(f.neto_directo)}</strong><small>Detracciones registradas aparte: cliente ${moneda(f.cliente_finanzas.detraccion)} · proveedor ${moneda(f.proveedor_finanzas.detraccion)}.</small></article></div>
    ${f.alertas.length ? `<p class="rf-aviso">${f.alertas.map(a=>esc(alertasFinancieras[a])).join(' · ')}</p>` : ''}
    <div class="cobros-tabla-wrap"><table class="cobros-tabla"><thead><tr><th>Documento</th><th>Contraparte</th><th>Total</th><th>Directo registrado</th><th>Detracción registrada</th><th>Saldo</th><th>Vencimiento</th><th>Movimientos</th></tr></thead><tbody>${[...f.facturas.map(d=>({...d,tipo:'COBRAR'})),...f.cuentas_proveedor.map(d=>({...d,tipo:'PAGAR'}))].map(d=>`<tr><td><strong>${esc(d.numero)}</strong><small>${d.tipo === 'COBRAR' ? 'Cliente' : 'Proveedor'}</small></td><td>${esc(d.contraparte)}</td><td>${moneda(d.total)}</td><td>${moneda(d.directo)}</td><td>${moneda(d.detraccion)}</td><td><strong>${moneda(d.saldo)}</strong></td><td>${d.vencimiento ? esc(fechaCortaBI(d.vencimiento)) : 'Sin fecha'}</td><td><button type="button" class="button-refresh" onclick="abrirMovimientosFinancieros('${d.tipo}','${d.id}')">Ver movimientos</button></td></tr>`).join('') || '<tr><td colspan="8">Todavía no hay comprobantes registrados para este servicio.</td></tr>'}</tbody></table></div>`;
  area.scrollIntoView({behavior:'smooth',block:'start'});
}
async function abrirMovimientosFinancieros(tipo,id) {
  await mostrarModulo(tipo === 'COBRAR' ? 'cobros' : 'pagos-proveedores');
  if (tipo === 'COBRAR') await verCobrosFactura(id); else await verPagosProveedor(id);
}
function exportarResumenFinanciero() {
  const filas = serviciosFinancierosFiltrados(); if (!filas.length) return alert('No hay servicios para exportar.');
  const encabezado = ['Servicio','Cliente','Archivado','Facturado cliente','Cobros directos','Detracción cliente','Por cobrar','Documentado proveedor','Pagos directos','Detracción proveedor','Por pagar','Venta aprobada sin impuestos','Costo aprobado sin impuestos','Resultado aprobado','Neto directo registrado','Alertas'];
  const datos = filas.map(f=>[f.orden,f.cliente,f.archivado ? 'Sí' : 'No',f.cliente_finanzas.facturado,f.cliente_finanzas.directo,f.cliente_finanzas.detraccion,f.cliente_finanzas.saldo,f.proveedor_finanzas.documentado,f.proveedor_finanzas.directo,f.proveedor_finanzas.detraccion,f.proveedor_finanzas.saldo,f.resultado?.venta ?? '',f.resultado?.costo ?? '',f.resultado?.utilidad ?? '',f.neto_directo,f.alertas.map(a=>alertasFinancieras[a]).join(' / ')]);
  const csv = [encabezado,...datos].map(fila=>fila.map(v=>escaparCsvCredito(typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : v)).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'})); const enlace = document.createElement('a'); enlace.href = url; enlace.download = `resumen-financiero-${resumenFinancieroCache.fecha_lima}.csv`; enlace.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
}
