let pagosProveedorCache = { cuentas: [], pendientes_registro: [] };
let pagosProveedorDetalle = null;
let pagosProveedorAccion = null;
let pagosProveedorSolicitud = 0;
let pagosProveedorDetalleSolicitud = 0;
let pagosProveedorEnviando = false;

function menuPagosProveedor(id, etiqueta, botones) {
  return `<button type="button" class="servicios-menu-trigger" aria-label="Acciones de ${esc(etiqueta)}" aria-expanded="false" aria-controls="servicio-menu-pagos-${esc(id)}" onclick="abrirMenuServicio(event,'pagos-${esc(id)}')">…</button><div id="servicio-menu-pagos-${esc(id)}" class="servicio-menu" popover="auto" role="group" aria-label="Acciones del proveedor" ontoggle="sincronizarMenuServicio(event,'pagos-${esc(id)}')">${botones}</div>`;
}
function renderPagosProveedores(area) {
  cambiarTitulo('Pagos a proveedores');
  pagosProveedorDetalle = null; pagosProveedorAccion = null; ++pagosProveedorDetalleSolicitud;
  area.innerHTML = `<section class="credito-page pagos-proveedor-page">
    <header class="credito-hero"><div><span class="credito-eyebrow">FINANZAS</span><h1>Pagos a proveedores</h1><p>Controla los comprobantes por pagar y registra los pagos realizados por cada servicio.</p></div><div class="credito-hero__actions"><button type="button" class="credito-btn credito-btn--secondary" onclick="exportarPagosProveedores()">Exportar CSV</button><button type="button" class="credito-btn" onclick="cargarPagosProveedores()">Actualizar</button></div></header>
    <div class="credito-kpis"><article class="credito-kpi credito-kpi--principal"><span>Saldo por pagar</span><strong id="pagos-p-saldo">S/ 0.00</strong><small id="pagos-p-abiertas"></small></article><article class="credito-kpi credito-kpi--vencida"><span>Saldo vencido</span><strong id="pagos-p-vencido">S/ 0.00</strong></article><article class="credito-kpi credito-kpi--vigente"><span>Pagos registrados vigentes</span><strong id="pagos-p-aplicado">S/ 0.00</strong></article><article class="credito-kpi"><span>Cuentas pagadas</span><strong id="pagos-p-pagadas">0</strong></article></div>
    <section class="servicios-panel"><header class="credito-cartera__header"><div><span class="credito-eyebrow">CUENTAS POR PAGAR</span><h2>Comprobantes de proveedores</h2></div><span id="pagos-p-total"></span></header>
      <div class="credito-filtros"><label class="credito-busqueda"><span>Buscar cuenta</span><input id="pagos-p-buscar" type="search" placeholder="Proveedor, RUC, orden o comprobante" oninput="pintarPagosProveedores()"></label><label class="credito-filtro-estado"><span>Estado</span><select id="pagos-p-estado" onchange="pintarPagosProveedores()"><option value="ABIERTAS">Pendientes de pago</option><option value="">Todas las cuentas</option><option value="PAGADA">Pagadas</option><option value="VENCIDA">Vencidas</option><option value="DETRACCION_PENDIENTE">Detracción pendiente</option></select></label></div>
      <div class="cobros-tabla-wrap"><table class="cobros-tabla"><thead><tr><th>Proveedor</th><th>Servicio</th><th>Comprobante</th><th>Vencimiento</th><th>Total</th><th>Registrado</th><th>Saldo</th><th>Estado</th><th>Acciones</th></tr></thead><tbody id="pagos-p-tabla"></tbody></table></div>
      <p class="credito-nota">Se registra el importe completo del pago al proveedor y, si corresponde, el depósito completo de detracción. El saldo baja al registrar cada movimiento realizado.</p>
    </section>
    <section class="servicios-panel pagos-p-origenes"><details><summary><strong>Preliquidaciones aprobadas sin cuenta</strong> <span id="pagos-p-origenes-total"></span></summary><p>Registra el comprobante del proveedor para generar la cuenta por pagar. El costo proviene de la preliquidación aprobada; los demás importes se completan según el comprobante.</p><div class="cobros-tabla-wrap"><table class="cobros-tabla"><thead><tr><th>Servicio</th><th>Proveedor</th><th>Revisión aprobada</th><th>Costo aprobado sin impuestos</th><th>Acciones</th></tr></thead><tbody id="pagos-p-origenes"></tbody></table></div></details></section>
    <p id="pagos-p-aviso" class="servicios-aviso" role="status" hidden></p><section id="pagos-p-detalle" class="servicios-panel cobros-detalle" hidden aria-live="polite"></section>
    <dialog id="pagos-p-dialog" class="servicios-dialog cobros-dialog" aria-labelledby="pagos-p-titulo"><form id="pagos-p-form" onsubmit="event.preventDefault(); guardarPagoProveedor()"><span class="credito-eyebrow">PAGOS A PROVEEDORES</span><h2 id="pagos-p-titulo"></h2><p id="pagos-p-contexto"></p>
      <fieldset id="pagos-p-cuenta-datos" class="cobros-form-grid" hidden disabled>
        <label class="cobros-campo-completo">Comprobante del proveedor<input id="pagos-p-numero" maxlength="40" placeholder="Ej. F001-1234" required></label>
        <label>Fecha de emisión<input id="pagos-p-emision" type="date" required></label><label>Vencimiento acordado<input id="pagos-p-vencimiento" type="date" required></label>
        <label>Impuestos del comprobante (S/)<input id="pagos-p-impuesto" type="number" min="0" step="0.01" required oninput="calcularTotalCuentaProveedor()"><small>Importe documentado; indica 0 si corresponde.</small></label><label>Detracción del comprobante (S/)<input id="pagos-p-detraccion" type="number" min="0" step="0.01" value="0" required oninput="calcularTotalCuentaProveedor()"></label>
        <p id="pagos-p-calculo" class="cobros-campo-completo"></p>
      </fieldset>
      <fieldset id="pagos-p-pago-datos" class="cobros-form-grid" hidden disabled><label>Componente<select id="pagos-p-clase" onchange="actualizarImportePagoProveedor()" required><option value="PROVEEDOR">Pago al proveedor</option><option value="DETRACCION">Depósito de detracción</option></select></label><label>Importe completo (S/)<input id="pagos-p-monto" type="number" readonly required></label><label>Fecha del pago realizado<input id="pagos-p-fecha" type="date" required></label><label>Banco / medio de pago<input id="pagos-p-banco" maxlength="100" required></label><label class="cobros-campo-completo">Referencia de operación<input id="pagos-p-referencia" maxlength="120" required></label><label class="cobros-campo-completo">Sustento (opcional)<input id="pagos-p-sustento" type="file" accept=".pdf,.png,.jpg,.jpeg"><small>PDF, PNG o JPG · máximo 5 MB</small></label></fieldset>
      <fieldset id="pagos-p-anulacion-datos" hidden disabled><label>Causa de anulación<select id="pagos-p-causa" required><option value="">Seleccione una causa</option><option value="DUPLICADO">Registro duplicado</option><option value="DATOS_INCORRECTOS">Datos registrados incorrectamente</option><option value="NO_REALIZADO">El pago nunca se realizó</option></select></label><p id="pagos-p-impacto"></p><p>Corrige únicamente el registro. Esta acción no mueve dinero, no recupera una transferencia y no anula el comprobante. El original y su sustento se conservan.</p></fieldset>
      <fieldset id="pagos-p-notas"><label>Observaciones<textarea id="pagos-p-observaciones" maxlength="500" rows="2"></textarea></label></fieldset>
      <fieldset id="pagos-p-motivo-grupo" hidden disabled><label>Explicación de la corrección<textarea id="pagos-p-motivo" required minlength="5" maxlength="500" rows="3"></textarea></label></fieldset>
      <p id="pagos-p-error" role="alert"></p><div class="servicios-dialog-acciones"><button id="pagos-p-volver" type="button" class="button-refresh" onclick="document.getElementById('pagos-p-dialog').close()">Volver</button><button id="pagos-p-guardar" type="submit" class="credito-btn">Guardar</button></div>
    </form></dialog>
  </section>`;
  return cargarPagosProveedores();
}
async function cargarPagosProveedores() {
  const tabla = document.getElementById('pagos-p-tabla'); if (!tabla) return;
  const solicitud = ++pagosProveedorSolicitud;
  cerrarMenusServicios(); tabla.innerHTML = '<tr><td colspan="9">Cargando cuentas...</td></tr>';
  try {
    const datos = await api('/api/pagos-proveedores/cuentas');
    if (!tabla.isConnected || solicitud !== pagosProveedorSolicitud) return;
    pagosProveedorCache = datos;
    const r = datos.resumen;
    for (const [id, valor] of Object.entries({ saldo: moneda(r.saldo), vencido: moneda(r.vencido), aplicado: moneda(r.aplicado), abiertas: `${r.cuentas_pendientes} cuentas pendientes`, pagadas: r.cuentas_pagadas })) document.getElementById(`pagos-p-${id}`).textContent = valor;
    pintarPagosProveedores();
    document.getElementById('pagos-p-origenes-total').textContent = `(${datos.pendientes_registro.length})`;
    document.getElementById('pagos-p-origenes').innerHTML = datos.pendientes_registro.length ? datos.pendientes_registro.map(p => `<tr><td>${esc(p.orden || 'Sin orden')}</td><td>${esc(p.proveedor)}<small>${esc(p.documento)}</small></td><td>${p.revision}</td><td>${moneda(p.costo)}</td><td>${menuPagosProveedor(`origen-${p.id}`,p.orden || p.proveedor,`<button type="button" onclick="abrirCuentaProveedor('${p.id}')">Registrar cuenta</button>`)}</td></tr>`).join('') : '<tr><td colspan="5">No hay preliquidaciones aprobadas pendientes de registrar.</td></tr>';
  } catch(e) { if (tabla.isConnected && solicitud === pagosProveedorSolicitud) tabla.innerHTML = `<tr><td colspan="9">${esc(e.message)}</td></tr>`; }
}
function cuentasProveedorFiltradas() {
  const texto = textoBusquedaCredito(document.getElementById('pagos-p-buscar')?.value);
  const estado = document.getElementById('pagos-p-estado')?.value;
  return pagosProveedorCache.cuentas.filter(c => (!texto || textoBusquedaCredito([c.proveedor.razon_social,c.proveedor.documento,c.orden,c.numero].join(' ')).includes(texto)) && (!estado || (estado === 'ABIERTAS' ? c.saldo > 0 : estado === 'VENCIDA' ? c.vencida : c.estado === estado)));
}
function pintarPagosProveedores() {
  const cuentas = cuentasProveedorFiltradas();
  const tabla = document.getElementById('pagos-p-tabla'); if (!tabla) return;
  document.getElementById('pagos-p-total').textContent = `${cuentas.length} de ${pagosProveedorCache.cuentas.length} cuentas`;
  tabla.innerHTML = cuentas.length ? cuentas.map(c=>`<tr><td><strong>${esc(c.proveedor.razon_social)}</strong><small>${esc(c.proveedor.documento)}</small></td><td>${esc(c.orden)}</td><td><strong>${esc(c.numero)}</strong></td><td>${esc(c.fecha_vencimiento.split('-').reverse().join('/'))}</td><td>${moneda(c.total)}</td><td>${moneda(c.aplicado)}</td><td><strong>${moneda(c.saldo)}</strong></td><td><span class="credito-estado credito-estado--${c.estado === 'PAGADA' ? 'pagada' : c.vencida ? 'vencida' : 'vigente'}">${c.estado === 'PAGADA' ? 'Pagada' : c.estado === 'DETRACCION_PENDIENTE' ? 'Detracción pendiente' : c.vencida ? 'Vencida' : 'Por pagar'}</span></td><td>${menuPagosProveedor(c.id,c.numero,`<button type="button" onclick="verPagosProveedor('${c.id}')">Ver cuenta y movimientos</button>${c.saldo > 0 ? `<button type="button" onclick="prepararPagoProveedor('${c.id}')">Registrar pago realizado</button>` : ''}${c.aplicado === 0 ? `<button type="button" onclick="abrirCuentaProveedor('${c.id}',true)">Corregir comprobante</button>` : ''}`)}</td></tr>`).join('') : '<tr><td colspan="9">No hay cuentas en esta vista.</td></tr>';
}
async function verPagosProveedor(id, antes = '', desplazar = true) {
  cerrarMenusServicios(); const area = document.getElementById('pagos-p-detalle'); if (!area) return;
  if (desplazar) document.getElementById('pagos-p-aviso').hidden = true;
  const solicitud = ++pagosProveedorDetalleSolicitud; area.hidden = false; area.textContent = 'Cargando movimientos...';
  try {
    const d = await api(`/api/pagos-proveedores/cuentas/${id}${antes ? `?antes=${encodeURIComponent(antes)}` : ''}`);
    if (!area.isConnected || solicitud !== pagosProveedorDetalleSolicitud) return;
    pagosProveedorDetalle = d; const c = d.cuenta;
    area.innerHTML = `<header class="cobros-cabecera"><div><span class="credito-eyebrow">CUENTA DEL PROVEEDOR · ${esc(c.orden)}</span><h2>${esc(c.numero)}</h2><p>${esc(c.proveedor.razon_social)}</p></div><div>${c.saldo > 0 ? `<button type="button" class="credito-btn" onclick="prepararPagoProveedor('${c.id}')">Registrar pago realizado</button>` : ''}<button type="button" class="button-refresh" onclick="verPagosProveedor('${c.id}','',false)">Actualizar</button></div></header>
      <div class="cobros-resumen"><article><span>Total del comprobante</span><strong>${moneda(c.total)}</strong><small>Costo aprobado: ${moneda(c.subtotal)} · Impuestos: ${moneda(c.impuesto)}</small></article><article><span>Pagado al proveedor</span><strong>${moneda(c.pagado_proveedor)}</strong><small>Pendiente: ${moneda(c.proveedor_pendiente)}</small></article><article><span>Detracción depositada</span><strong>${moneda(c.detraccion_depositada)}</strong><small>Pendiente: ${moneda(c.detraccion_pendiente)}</small></article><article><span>Saldo por pagar</span><strong>${moneda(c.saldo)}</strong></article></div>
      <p class="credito-nota">Emisión: ${esc(c.fecha_emision)} · Vencimiento: ${esc(c.fecha_vencimiento)} · Revisión aprobada: ${c.revision_aprobada}${c.observaciones ? ` · ${esc(c.observaciones)}` : ''}</p>
      <div class="cobros-tabla-wrap"><table class="cobros-tabla"><thead><tr><th>Fecha / registro</th><th>Movimiento</th><th>Importe</th><th>Banco / referencia</th><th>Registrado por</th><th>Sustento</th><th>Acciones</th></tr></thead><tbody>${d.movimientos.length ? d.movimientos.map(m=>`<tr><td>${esc(m.fecha)}<small>${esc(new Date(m.registrado_en).toLocaleString('es-PE',{timeZone:'America/Lima'}))}</small></td><td><strong>${m.tipo === 'ANULACION' ? 'Anulación de registro' : m.clase === 'PROVEEDOR' ? 'Pago al proveedor' : 'Depósito de detracción'}</strong><small>${m.tipo === 'ANULACION' ? `${esc(causaAnulacionPagoProveedor(m.causa_anulacion))}: ${esc(m.motivo)}` : m.anulado ? 'Registro anulado' : 'Vigente'}</small><small>${esc(m.referencia_factura)}${m.observaciones ? ` · ${esc(m.observaciones)}` : ''}</small></td><td class="${m.tipo === 'ANULACION' ? 'cobros-reverso' : ''}">${m.tipo === 'ANULACION' ? '−' : ''}${moneda(m.monto)}</td><td>${esc(m.banco)}<small>${esc(m.referencia)}</small></td><td>${esc(m.usuario?.nombre || 'Usuario registrado')}</td><td>${m.sustento_nombre ? `<button type="button" class="cobros-enlace" onclick="descargarSustentoPagoProveedor('${m._id}')">Descargar sustento</button>` : '—'}</td><td>${m.puede_anular ? menuPagosProveedor(`mov-${m._id}`,m.referencia,`<button type="button" onclick="prepararPagoProveedor('${c.id}','${m._id}')">Anular registro de pago</button>`) : '—'}</td></tr>`).join('') : '<tr><td colspan="7">Aún no hay pagos registrados.</td></tr>'}</tbody></table></div>
      <div class="cobros-paginacion">${antes ? `<button type="button" class="button-refresh" onclick="verPagosProveedor('${id}')">Volver a los recientes</button>` : ''}${d.siguiente ? `<button type="button" class="button-refresh" onclick="verPagosProveedor('${id}','${d.siguiente}')">Ver anteriores</button>` : ''}</div>`;
    if (desplazar) area.scrollIntoView({ behavior:'smooth',block:'start' });
  } catch(e) { if (area.isConnected && solicitud === pagosProveedorDetalleSolicitud) area.textContent = e.message; }
}
function causaAnulacionPagoProveedor(causa) { return { DUPLICADO:'Duplicado', DATOS_INCORRECTOS:'Datos incorrectos', NO_REALIZADO:'Pago nunca realizado' }[causa] || 'Corrección'; }
function mostrarFormularioPagoProveedor(modo, contexto) {
  const dialogo = document.getElementById('pagos-p-dialog'); if (!dialogo || pagosProveedorEnviando) return false;
  document.getElementById('pagos-p-form').reset();
  pagosProveedorAccion = { modo, ...contexto, clave_idempotencia:crypto.randomUUID() };
  const grupos = { 'cuenta-datos':['crear','corregir'].includes(modo), 'pago-datos':modo === 'pago', 'anulacion-datos':modo === 'anular', 'motivo-grupo':['corregir','anular'].includes(modo), notas:modo !== 'anular' };
  for (const [grupo, mostrar] of Object.entries(grupos)) { const f = document.getElementById(`pagos-p-${grupo}`); f.hidden = !mostrar; f.disabled = !mostrar; }
  const titulo = { crear:'Registrar cuenta por pagar', corregir:'Corregir comprobante del proveedor', pago:'Registrar pago realizado', anular:'Anular registro de pago' }[modo];
  document.getElementById('pagos-p-titulo').textContent = titulo;
  document.getElementById('pagos-p-guardar').textContent = modo === 'anular' ? 'Confirmar anulación del registro' : modo === 'pago' ? 'Registrar pago realizado' : 'Guardar comprobante';
  document.getElementById('pagos-p-error').textContent = '';
  return dialogo;
}
async function abrirCuentaProveedor(id, corregir = false) {
  if (pagosProveedorEnviando) return; cerrarMenusServicios();
  const dialogo = document.getElementById('pagos-p-dialog'); if (!dialogo) return;
  try {
    const origen = corregir ? (await api(`/api/pagos-proveedores/cuentas/${id}`)).cuenta : (await api('/api/pagos-proveedores/cuentas')).pendientes_registro.find(p=>p.id === id);
    if (!dialogo.isConnected) return;
    if (!origen) throw new Error('La preliquidación cambió o ya tiene una cuenta. Actualice la lista.');
    if (corregir && origen.aplicado > 0) throw new Error('Hay pagos vigentes; corrija sus registros antes de cambiar el comprobante.');
    const dlg = mostrarFormularioPagoProveedor(corregir ? 'corregir' : 'crear',{ origen }); if (!dlg) return;
    document.getElementById('pagos-p-contexto').textContent = `${origen.orden} · ${corregir ? origen.proveedor.razon_social : origen.proveedor} · Costo aprobado sin impuestos: ${moneda(corregir ? origen.subtotal : origen.costo)}`;
    document.getElementById('pagos-p-emision').max = hoyCobros();
    if (corregir) for (const [campo, valor] of Object.entries({ numero:origen.numero, emision:origen.fecha_emision, vencimiento:origen.fecha_vencimiento, impuesto:origen.impuesto.toFixed(2), detraccion:origen.detraccion_prevista.toFixed(2), observaciones:origen.observaciones })) document.getElementById(`pagos-p-${campo}`).value = valor;
    calcularTotalCuentaProveedor(); dlg.showModal();
  } catch(e) { alert(e.message); }
}
function calcularTotalCuentaProveedor() {
  const a = pagosProveedorAccion; if (!a?.origen) return;
  const costo = a.modo === 'corregir' ? a.origen.subtotal : a.origen.costo;
  const total = Math.round(costo * 100) + Math.round(Number(document.getElementById('pagos-p-impuesto').value || 0) * 100);
  const detraccion = Math.round(Number(document.getElementById('pagos-p-detraccion').value || 0) * 100);
  document.getElementById('pagos-p-calculo').textContent = `Total: ${moneda(total / 100)} · Pago al proveedor: ${moneda((total - detraccion) / 100)} · Detracción: ${moneda(detraccion / 100)}. Completa estos importes según el comprobante recibido.`;
}
async function prepararPagoProveedor(id, movimientoId = '') {
  if (pagosProveedorEnviando) return; cerrarMenusServicios();
  const dialogo = document.getElementById('pagos-p-dialog'); if (!dialogo) return;
  const movimiento = movimientoId ? pagosProveedorDetalle?.movimientos.find(m=>m._id === movimientoId && m.puede_anular) : null;
  if (movimientoId && !movimiento) return;
  try {
    const d = await api(`/api/pagos-proveedores/cuentas/${id}`); if (!dialogo.isConnected) return; const c = d.cuenta;
    if (!movimiento && c.saldo <= 0) throw new Error('Esta cuenta ya está pagada.');
    const dlg = mostrarFormularioPagoProveedor(movimiento ? 'anular' : 'pago',{ cuenta:c, movimiento }); if (!dlg) return;
    document.getElementById('pagos-p-contexto').textContent = `${c.numero} · ${c.proveedor.razon_social} · Saldo: ${moneda(c.saldo)}`;
    if (movimiento) document.getElementById('pagos-p-impacto').textContent = `Registro: ${movimiento.referencia} · Importe: ${moneda(movimiento.monto)}. El saldo pasa de ${moneda(c.saldo)} a ${moneda(c.saldo + movimiento.monto)}.`;
    else {
      const clase = document.getElementById('pagos-p-clase');
      clase.querySelector('[value="PROVEEDOR"]').disabled = c.proveedor_pendiente <= 0;
      clase.querySelector('[value="DETRACCION"]').disabled = c.detraccion_pendiente <= 0;
      clase.value = c.proveedor_pendiente > 0 ? 'PROVEEDOR' : 'DETRACCION';
      document.getElementById('pagos-p-fecha').value = hoyCobros(); document.getElementById('pagos-p-fecha').max = hoyCobros(); document.getElementById('pagos-p-fecha').min = c.fecha_emision;
      actualizarImportePagoProveedor();
    }
    dlg.showModal();
  } catch(e) { alert(e.message); }
}
function actualizarImportePagoProveedor() {
  const c = pagosProveedorAccion?.cuenta; if (!c) return;
  document.getElementById('pagos-p-monto').value = (document.getElementById('pagos-p-clase').value === 'DETRACCION' ? c.detraccion_pendiente : c.proveedor_pendiente).toFixed(2);
}
async function guardarPagoProveedor() {
  const a = pagosProveedorAccion; if (!a || pagosProveedorEnviando) return;
  const dialogo = document.getElementById('pagos-p-dialog'); const errorNodo = document.getElementById('pagos-p-error');
  pagosProveedorEnviando = true; document.getElementById('pagos-p-guardar').disabled = document.getElementById('pagos-p-volver').disabled = true;
  const impedir = e=>e.preventDefault(); dialogo.addEventListener('cancel',impedir); errorNodo.textContent = '';
  try {
    const valor = id=>document.getElementById(`pagos-p-${id}`).value.trim();
    if (!a.datos) {
      const comunes = { clave_idempotencia:a.clave_idempotencia, version:a.origen?.version ?? a.cuenta.version, observaciones:valor('observaciones') };
      a.datos = ['crear','corregir'].includes(a.modo) ? { ...comunes, preliquidacion:a.origen.id, numero:valor('numero'), fecha_emision:valor('emision'), fecha_vencimiento:valor('vencimiento'), impuesto:valor('impuesto'), detraccion:valor('detraccion'), ...(a.modo === 'corregir' ? { motivo:valor('motivo') } : {}) } : a.modo === 'anular' ? { ...comunes, causa_anulacion:valor('causa'), motivo:valor('motivo') } : { ...comunes, clase:valor('clase'), monto:valor('monto'), fecha:valor('fecha'), banco:valor('banco'), referencia:valor('referencia'), sustento:await leerSustentoCobro(document.getElementById('pagos-p-sustento').files[0]) };
    }
    const url = a.modo === 'crear' ? '/api/pagos-proveedores/cuentas' : a.modo === 'corregir' ? `/api/pagos-proveedores/cuentas/${a.origen.id}` : a.modo === 'anular' ? `/api/pagos-proveedores/movimientos/${a.movimiento._id}/anular` : `/api/pagos-proveedores/cuentas/${a.cuenta.id}/pagos`;
    const r = await api(url,{ method:a.modo === 'corregir' ? 'PUT' : 'POST', body:JSON.stringify(a.datos) });
    dialogo.close(); pagosProveedorAccion = null;
    const aviso = document.getElementById('pagos-p-aviso'); if (aviso) { aviso.hidden = false; aviso.textContent = r.mensaje; }
    await cargarPagosProveedores(); await verPagosProveedor(r.cuenta,'',false);
  } catch(e) {
    errorNodo.textContent = `${e.message} Si la cuenta cambió, cierre esta ventana y actualice los datos.`;
    if (e.status && e.status < 500) {
      a.datos = null; a.clave_idempotencia = crypto.randomUUID();
      document.querySelectorAll('#pagos-p-form fieldset').forEach(f=>f.disabled = f.hidden);
    }
    else if (a.datos) { document.querySelectorAll('#pagos-p-form fieldset').forEach(f=>f.disabled = true); errorNodo.textContent += ' Puede reintentar la misma solicitud; si ya se guardó, actualice la cuenta para comprobarla.'; }
  } finally {
    pagosProveedorEnviando = false; dialogo.removeEventListener('cancel',impedir);
    document.getElementById('pagos-p-guardar')?.removeAttribute('disabled'); document.getElementById('pagos-p-volver')?.removeAttribute('disabled');
  }
}
async function descargarSustentoPagoProveedor(id) {
  const m = pagosProveedorDetalle?.movimientos.find(m=>m._id === id); if (!m?.sustento_nombre) return;
  try {
    const r = await fetch(`/api/pagos-proveedores/movimientos/${id}/sustento`,{ headers:{ Authorization:`Bearer ${sessionStorage.getItem('loginworld_token')}` } });
    if (!r.ok) throw new Error('No se pudo descargar el sustento. Verifique su sesión.');
    const url = URL.createObjectURL(await r.blob()); const enlace = document.createElement('a'); enlace.href = url; enlace.download = m.sustento_nombre; enlace.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  } catch(e) { alert(e.message); }
}
function exportarPagosProveedores() {
  const cuentas = cuentasProveedorFiltradas(); if (!cuentas.length) return alert('No hay cuentas para exportar.');
  const filas = [['Proveedor','RUC','Servicio','Comprobante','Vencimiento','Total','Registrado','Saldo','Estado'],...cuentas.map(c=>[c.proveedor.razon_social,c.proveedor.documento,c.orden,c.numero,c.fecha_vencimiento,c.total.toFixed(2),c.aplicado.toFixed(2),c.saldo.toFixed(2),c.estado])];
  const url = URL.createObjectURL(new Blob(['\uFEFF',filas.map(f=>f.map(escaparCsvCredito).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const enlace = document.createElement('a'); enlace.href = url; enlace.download = `cuentas-por-pagar-${hoyCobros()}.csv`; enlace.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
}
