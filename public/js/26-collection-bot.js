// =========================================================
// BOT DE COBRANZA
// Configura y ejecuta recordatorios por correo a clientes con
// facturas pendientes de pago.
// =========================================================

let botCobranzaConfig = null;
let botCobranzaClientes = [];
let botCobranzaSolicitud = 0;
let botCobranzaOcupado = false;

const BOT_DIAS = [[1, 'Lun'], [2, 'Mar'], [3, 'Mié'], [4, 'Jue'], [5, 'Vie'], [6, 'Sáb'], [0, 'Dom']];
const BOT_ESTADOS = { VENCIDA: 'Vencidas', VENCE_HOY: 'Vencen hoy', POR_VENCER: 'Por vencer (7 días)', VIGENTE: 'Vigentes', SIN_VENCIMIENTO: 'Sin vencimiento' };
const BOT_VARIABLES = {
  cliente: 'Razón social del cliente', ruc: 'RUC del cliente', facturas: 'Tabla de facturas pendientes', saldo_total: 'Saldo total pendiente',
  cantidad_facturas: 'N.º de facturas', vencimiento_mas_antiguo: 'Vencimiento más antiguo', dias_vencida: 'Máx. días de atraso',
  empresa: 'Nombre de su empresa', remitente: 'Nombre del remitente', fecha: 'Fecha de hoy',
};

function botPuedeGestionar() { return tienePermiso('BOT_COBRANZA_GESTIONAR'); }
function botFecha(valor) {
  if (!valor) return '—';
  return new Date(valor).toLocaleString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function botFechaCorta(iso) { return iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—'; }
function botEstadoClase(estado) { return { VENCIDA: 'vencida', VENCE_HOY: 'hoy', POR_VENCER: 'proxima' }[estado] || 'vigente'; }

function renderBotCobranza(area) {
  cambiarTitulo('Bot de cobranza');
  const lectura = botPuedeGestionar() ? '' : 'disabled';
  area.innerHTML = `<section class="botc-page">
    <p id="botc-aviso" class="servicios-aviso" role="status" hidden></p>

    <div class="botc-estado" aria-label="Estado del bot">
      <article class="botc-estado__principal">
        <div>
          <span class="botc-eyebrow">ESTADO DEL BOT</span>
          <strong id="botc-estado-texto">Cargando...</strong>
          <small id="botc-estado-detalle"></small>
        </div>
        <label class="botc-switch" title="Activar o pausar los envíos automáticos">
          <input type="checkbox" id="botc-activo" ${lectura} onchange="botMarcarCambios()">
          <span aria-hidden="true"></span><b>Envío automático</b>
        </label>
      </article>
      <article><span>Clientes con saldo</span><strong id="botc-kpi-clientes">—</strong><small id="botc-kpi-saldo"></small></article>
      <article><span>A recordar hoy</span><strong id="botc-kpi-objetivo">—</strong><small>Según estados configurados</small></article>
      <article class="botc-kpi--alerta"><span>Sin correo de destino</span><strong id="botc-kpi-sin-correo">—</strong><small>No recibirán el recordatorio</small></article>
    </div>

    <div class="botc-grid">
      <section class="servicios-panel botc-panel">
        <header class="botc-panel__head"><span class="botc-num">1</span><div><h2>Remitente</h2><p>Cuenta desde la que se envían los recordatorios.</p></div></header>
        <fieldset class="botc-campos" ${lectura}>
          <label>Nombre visible<input id="botc-rem-nombre" maxlength="120" placeholder="Cobranzas LoginWorld" oninput="botMarcarCambios()"></label>
          <label>Correo del remitente<input id="botc-rem-correo" type="email" maxlength="200" placeholder="cobranzas@empresa.com" oninput="botMarcarCambios()"></label>
          <label class="botc-full">Responder a (opcional)<input id="botc-rem-responder" type="email" maxlength="200" placeholder="Si las respuestas deben llegar a otro buzón" oninput="botMarcarCambios()"></label>
        </fieldset>
        <p id="botc-conexion" class="botc-conexion" role="status">Comprobando el servicio de correo...</p>
        ${botPuedeGestionar() ? `<div class="botc-prueba">
          <input id="botc-prueba-correo" type="email" placeholder="Correo para la prueba" aria-label="Correo para la prueba">
          <button type="button" class="button-refresh" onclick="botEnviarPrueba()">Enviar correo de prueba</button>
        </div>` : ''}
      </section>

      <section class="servicios-panel botc-panel">
        <header class="botc-panel__head"><span class="botc-num">2</span><div><h2>Programación</h2><p>Cuándo y a quién recuerda el bot automáticamente.</p></div></header>
        <fieldset class="botc-campos" ${lectura}>
          <label>Hora de envío (Lima)<input id="botc-hora" type="time" oninput="botMarcarCambios()"></label>
          <label>No repetir al mismo cliente antes de<span class="botc-sufijo"><input id="botc-frecuencia" type="number" min="1" max="90" oninput="botMarcarCambios()"> días</span></label>
          <div class="botc-full"><span class="botc-label">Días de envío</span><div id="botc-dias" class="botc-pills"></div></div>
          <div class="botc-full"><span class="botc-label">Recordar facturas que estén</span><div id="botc-estados" class="botc-pills"></div></div>
        </fieldset>
        <p class="botc-ayuda">Se envía un solo correo por cliente con todas sus facturas en los estados elegidos. El bot envía los recordatorios una vez al día, a la hora indicada.</p>
      </section>
    </div>

    <section class="servicios-panel botc-panel">
      <header class="botc-panel__head"><span class="botc-num">3</span><div><h2>Mensaje</h2><p>Lo que recibirá el cliente. Use las variables para personalizarlo.</p></div></header>
      <div class="botc-mensaje">
        <fieldset class="botc-campos botc-campos--uno" ${lectura}>
          <label>Asunto<input id="botc-asunto" maxlength="200" oninput="botMarcarCambios()"></label>
          <label>Con copia a (CC, opcional)<input id="botc-copia" placeholder="tesoreria@empresa.com, gerencia@empresa.com" oninput="botMarcarCambios()"></label>
          <label>Cuerpo del mensaje<textarea id="botc-mensaje" rows="14" maxlength="5000" oninput="botMarcarCambios()"></textarea></label>
          <div><span class="botc-label">Insertar variable</span><div id="botc-variables" class="botc-pills botc-pills--vars"></div></div>
        </fieldset>
        <div class="botc-preview">
          <div class="botc-preview__head">
            <span class="botc-eyebrow botc-eyebrow--dark">VISTA PREVIA</span>
            <button type="button" class="button-refresh" onclick="botVistaPrevia()">Actualizar vista previa</button>
          </div>
          <dl class="botc-preview__meta"><dt>De</dt><dd id="botc-prev-de">—</dd><dt>Para</dt><dd id="botc-prev-para">—</dd><dt>Asunto</dt><dd id="botc-prev-asunto">—</dd></dl>
          <iframe id="botc-prev-cuerpo" title="Vista previa del correo" sandbox=""></iframe>
        </div>
      </div>
    </section>

    ${botPuedeGestionar() ? `<div class="botc-barra">
      <span id="botc-cambios">Sin cambios pendientes</span>
      <button type="button" class="button-refresh" onclick="cargarBotCobranza()">Descartar</button>
      <button type="button" id="botc-guardar" class="botc-btn" onclick="guardarBotCobranza()">Guardar configuración</button>
    </div>` : ''}

    <section class="servicios-panel botc-panel">
      <header class="botc-panel__head botc-panel__head--acciones">
        <span class="botc-num">4</span>
        <div><h2>Destinatarios</h2><p>Clientes con facturas pendientes y los correos que recibirán el recordatorio.</p></div>
        <div class="botc-acciones">
          <button type="button" class="button-refresh" onclick="cargarBotCobranza()">Actualizar</button>
          ${botPuedeGestionar() ? `<button type="button" class="button-refresh" onclick="botUsarSugeridos()">Completar con contactos</button>
          <button type="button" class="botc-btn botc-btn--accent" onclick="botEnviar(true)">Enviar a seleccionados</button>` : ''}
        </div>
      </header>
      <label class="botc-busqueda"><input id="botc-buscar" type="search" placeholder="Buscar cliente o RUC" oninput="pintarBotDestinatarios()"></label>
      <div class="cobros-tabla-wrap"><table class="cobros-tabla botc-tabla">
        <thead><tr>
          <th><input type="checkbox" id="botc-todos" aria-label="Seleccionar todos" onchange="botSeleccionarTodos(this.checked)"></th>
          <th>Cliente</th><th>Facturas pendientes</th><th>Saldo</th><th>Correo(s) del receptor</th><th>Último envío</th><th>Acciones</th>
        </tr></thead>
        <tbody id="botc-destinatarios"><tr><td colspan="7">Cargando clientes...</td></tr></tbody>
      </table></div>
      <p class="botc-ayuda">Separe varios correos con coma. Los correos sugeridos provienen de los solicitantes registrados del cliente. Los cambios se guardan con "Guardar configuración".</p>
    </section>

    <section class="servicios-panel botc-panel">
      <header class="botc-panel__head"><span class="botc-num">5</span><div><h2>Historial de envíos</h2><p>Últimos 50 correos enviados por el bot.</p></div></header>
      <div class="cobros-tabla-wrap"><table class="cobros-tabla botc-tabla">
        <thead><tr><th>Fecha</th><th>Cliente</th><th>Destinatarios</th><th>Facturas</th><th>Origen</th><th>Resultado</th></tr></thead>
        <tbody id="botc-historial"><tr><td colspan="6">Cargando...</td></tr></tbody>
      </table></div>
    </section>
  </section>`;

  document.getElementById('botc-variables').innerHTML = Object.entries(BOT_VARIABLES).map(([clave, descripcion]) =>
    `<button type="button" class="botc-pill botc-pill--var" title="${esc(descripcion)}" onclick="botInsertarVariable('${clave}')" ${lectura}>{${clave}}</button>`).join('');
  return cargarBotCobranza();
}

async function cargarBotCobranza() {
  const solicitud = ++botCobranzaSolicitud;
  try {
    const [config, pendientes] = await Promise.all([api('/api/bot-cobranza/configuracion'), api('/api/bot-cobranza/pendientes')]);
    if (solicitud !== botCobranzaSolicitud || !document.getElementById('botc-destinatarios')) return;
    botCobranzaConfig = config;
    botCobranzaClientes = pendientes.clientes.map((c) => ({ ...c, correosTexto: c.correos.join(', '), seleccionado: false }));
    pintarBotConfig();
    pintarBotDestinatarios();
    botMarcarCambios(false);
    botVistaPrevia();
    cargarBotHistorial();
  } catch (error) {
    botAviso(error.message, true);
    const tabla = document.getElementById('botc-destinatarios');
    if (tabla) tabla.innerHTML = `<tr><td colspan="7">${esc(error.message)}</td></tr>`;
  }
}

function pintarBotConfig() {
  const c = botCobranzaConfig;
  const valor = (id, v) => { const nodo = document.getElementById(id); if (nodo) nodo.value = v ?? ''; };
  document.getElementById('botc-activo').checked = c.activo === true;
  valor('botc-rem-nombre', c.remitente?.nombre);
  valor('botc-rem-correo', c.remitente?.correo);
  valor('botc-rem-responder', c.remitente?.responder_a);
  document.getElementById('botc-rem-correo').placeholder = c.correo?.cuenta || 'cobranzas@empresa.com';
  valor('botc-hora', c.hora_envio);
  valor('botc-frecuencia', c.frecuencia_dias);
  valor('botc-asunto', c.asunto);
  valor('botc-copia', (c.copia || []).join(', '));
  valor('botc-mensaje', c.mensaje);
  const prueba = document.getElementById('botc-prueba-correo');
  if (prueba && !prueba.value) prueba.value = usuarioActual?.email || '';

  const deshabilitado = botPuedeGestionar() ? '' : 'disabled';
  document.getElementById('botc-dias').innerHTML = BOT_DIAS.map(([n, nombre]) =>
    `<label class="botc-pill"><input type="checkbox" value="${n}" ${c.dias_semana?.includes(n) ? 'checked' : ''} ${deshabilitado} onchange="botMarcarCambios()"><span>${nombre}</span></label>`).join('');
  document.getElementById('botc-estados').innerHTML = Object.entries(BOT_ESTADOS).map(([codigo, nombre]) =>
    `<label class="botc-pill botc-pill--${botEstadoClase(codigo)}"><input type="checkbox" value="${codigo}" ${c.estados_objetivo?.includes(codigo) ? 'checked' : ''} ${deshabilitado} onchange="botMarcarCambios()"><span>${nombre}</span></label>`).join('');

  const conexion = document.getElementById('botc-conexion');
  conexion.className = `botc-conexion ${c.correo?.listo ? 'botc-conexion--ok' : 'botc-conexion--pendiente'}`;
  conexion.textContent = c.correo?.listo
    ? `✓ Servicio de correo conectado${c.correo.cuenta ? ` (${c.correo.cuenta})` : ''}. Use "Enviar correo de prueba" para comprobarlo.`
    : '⚠ El servicio de correo aún no está conectado. Solicite al área técnica que lo configure; mientras tanto no se enviarán correos.';
  pintarBotEstado();
}

function pintarBotEstado() {
  const c = botCobranzaConfig;
  const activo = document.getElementById('botc-activo')?.checked;
  const texto = document.getElementById('botc-estado-texto');
  texto.textContent = activo ? 'Activo' : 'En pausa';
  texto.className = activo ? 'botc-on' : 'botc-off';
  const ultima = c.ultima_ejecucion_en ? `Última ejecución: ${botFecha(c.ultima_ejecucion_en)} · ${c.ultima_ejecucion_resumen || ''}` : 'Aún no se ha ejecutado automáticamente.';
  document.getElementById('botc-estado-detalle').textContent = activo ? `Envía a las ${c.hora_envio} (hora de Lima). ${ultima}` : `Los recordatorios automáticos están detenidos. ${ultima}`;
  const conSaldo = botCobranzaClientes.length;
  const objetivo = botCobranzaClientes.filter((x) => x.cumple_criterio && !x.excluido);
  document.getElementById('botc-kpi-clientes').textContent = conSaldo;
  document.getElementById('botc-kpi-saldo').textContent = moneda(botCobranzaClientes.reduce((t, x) => t + x.saldo_total, 0));
  document.getElementById('botc-kpi-objetivo').textContent = objetivo.length;
  document.getElementById('botc-kpi-sin-correo').textContent = objetivo.filter((x) => !x.correosTexto.trim()).length;
}

function pintarBotDestinatarios() {
  const tabla = document.getElementById('botc-destinatarios');
  if (!tabla) return;
  const filtro = (document.getElementById('botc-buscar')?.value || '').trim().toLowerCase();
  const filas = botCobranzaClientes.filter((c) => !filtro || c.cliente.toLowerCase().includes(filtro) || c.ruc.includes(filtro));
  const gestionar = botPuedeGestionar();
  if (!filas.length) {
    tabla.innerHTML = `<tr><td colspan="7" class="servicios-vacio">${botCobranzaClientes.length ? 'Ningún cliente coincide con la búsqueda.' : 'No hay clientes con facturas pendientes de pago. 🎉'}</td></tr>`;
    return;
  }
  tabla.innerHTML = filas.map((c) => {
    const i = botCobranzaClientes.indexOf(c);
    const sugeridos = c.correos_sugeridos.filter((s) => !c.correosTexto.includes(s));
    return `<tr class="${c.excluido ? 'botc-fila--excluida' : ''}">
      <td><input type="checkbox" ${c.seleccionado ? 'checked' : ''} ${gestionar ? '' : 'disabled'} aria-label="Seleccionar ${esc(c.cliente)}" onchange="botCobranzaClientes[${i}].seleccionado=this.checked"></td>
      <td><strong>${esc(c.cliente)}</strong><small>RUC ${esc(c.ruc)}</small></td>
      <td><span class="credito-estado credito-estado--${botEstadoClase(c.estado_critico)}">${esc(c.estado_critico_etiqueta)}</span>
        <small>${c.cantidad_facturas} factura(s)${c.cumple_criterio ? '' : ' · fuera de los estados a recordar'}</small>
        <small>${c.facturas.slice(0, 3).map((f) => `${esc(f.factura)} · vence ${botFechaCorta(f.fecha_vencimiento)}`).join('<br>')}${c.facturas.length > 3 ? '<br>…' : ''}</small></td>
      <td><strong>${moneda(c.saldo_total)}</strong></td>
      <td class="botc-correos">
        <input type="text" value="${esc(c.correosTexto)}" placeholder="correo@cliente.com" ${gestionar ? '' : 'disabled'} aria-label="Correos de ${esc(c.cliente)}"
          oninput="botCobranzaClientes[${i}].correosTexto=this.value; botMarcarCambios(); pintarBotEstado()">
        ${gestionar && sugeridos.length ? `<div class="botc-sugeridos">${sugeridos.map((s) => `<button type="button" class="botc-pill botc-pill--var" onclick="botAgregarCorreo(${i}, ${c.correos_sugeridos.indexOf(s)})">+ ${esc(s)}</button>`).join('')}</div>` : ''}
        <label class="botc-check"><input type="checkbox" ${c.excluido ? 'checked' : ''} ${gestionar ? '' : 'disabled'} onchange="botCobranzaClientes[${i}].excluido=this.checked; botMarcarCambios(); pintarBotDestinatarios(); pintarBotEstado()"> No enviar a este cliente</label>
      </td>
      <td>${c.ultimo_envio ? `${botFecha(c.ultimo_envio)}${c.puede_reenviar ? '' : '<small>Dentro de la frecuencia</small>'}` : '<small>Nunca</small>'}</td>
      <td class="botc-fila-acciones">
        <button type="button" class="cobros-enlace" onclick="botVistaPrevia('${c.ruc}', true)">Vista previa</button>
        ${gestionar ? `<button type="button" class="cobros-enlace" onclick="botEnviarUno('${c.ruc}')">Enviar ahora</button>` : ''}
      </td></tr>`;
  }).join('');
}

function botAgregarCorreo(indice, sugerido) {
  const cliente = botCobranzaClientes[indice];
  const correo = cliente.correos_sugeridos[sugerido];
  if (!correo) return;
  const lista = cliente.correosTexto.split(/[,;\s]+/).filter(Boolean);
  if (!lista.includes(correo)) lista.push(correo);
  cliente.correosTexto = lista.join(', ');
  botMarcarCambios();
  pintarBotDestinatarios();
  pintarBotEstado();
}

function botUsarSugeridos() {
  let completados = 0;
  botCobranzaClientes.forEach((c) => {
    if (!c.correosTexto.trim() && c.correos_sugeridos.length) { c.correosTexto = c.correos_sugeridos.join(', '); completados += 1; }
  });
  pintarBotDestinatarios();
  pintarBotEstado();
  if (completados) botMarcarCambios();
  botAviso(completados ? `Se completaron ${completados} cliente(s) con los correos de sus solicitantes. Revise y guarde la configuración.` : 'No hay clientes sin correo que tengan contactos registrados.');
}

function botSeleccionarTodos(marcado) {
  botCobranzaClientes.forEach((c) => { c.seleccionado = marcado && !c.excluido; });
  pintarBotDestinatarios();
}


function botInsertarVariable(nombre) {
  const campo = document.getElementById('botc-mensaje');
  const inicio = campo.selectionStart ?? campo.value.length;
  const fin = campo.selectionEnd ?? inicio;
  const token = `{${nombre}}`;
  campo.setRangeText(token, inicio, fin, 'end');
  campo.focus();
  botMarcarCambios();
}

function botMarcarCambios(hayCambios = true) {
  const etiqueta = document.getElementById('botc-cambios');
  if (etiqueta) {
    etiqueta.textContent = hayCambios ? 'Hay cambios sin guardar' : 'Sin cambios pendientes';
    etiqueta.classList.toggle('botc-cambios--pendiente', hayCambios);
  }
  if (hayCambios && botCobranzaConfig) pintarBotEstado();
}

function botAviso(mensaje, error = false) {
  const aviso = document.getElementById('botc-aviso');
  if (!aviso) return alert(mensaje);
  aviso.hidden = false;
  aviso.textContent = mensaje;
  aviso.classList.toggle('botc-aviso--error', error);
  aviso.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function botLeerFormulario() {
  const valor = (id) => document.getElementById(id)?.value ?? '';
  const marcados = (id) => [...document.querySelectorAll(`#${id} input:checked`)].map((i) => i.value);
  const datos = {
    activo: document.getElementById('botc-activo').checked,
    hora_envio: valor('botc-hora'),
    frecuencia_dias: Number(valor('botc-frecuencia')),
    dias_semana: marcados('botc-dias').map(Number),
    estados_objetivo: marcados('botc-estados'),
    remitente: { nombre: valor('botc-rem-nombre'), correo: valor('botc-rem-correo'), responder_a: valor('botc-rem-responder') },
    copia: valor('botc-copia'),
    asunto: valor('botc-asunto'),
    mensaje: valor('botc-mensaje'),
    destinatarios: botCobranzaClientes.map((c) => ({ ruc: c.ruc, razon_social: c.cliente, correos: c.correosTexto, excluido: c.excluido })),
  };
  return datos;
}

async function guardarBotCobranza({ silencioso = false } = {}) {
  if (botCobranzaOcupado) return false;
  botCobranzaOcupado = true;
  const boton = document.getElementById('botc-guardar');
  if (boton) boton.disabled = true;
  try {
    const respuesta = await api('/api/bot-cobranza/configuracion', { method: 'PUT', body: JSON.stringify(botLeerFormulario()) });
    botCobranzaConfig = respuesta.config;
    botCobranzaClientes.forEach((c) => {
      const destino = respuesta.config.destinatarios.find((d) => d.ruc === c.ruc);
      c.correos = destino?.correos || [];
      c.correosTexto = c.correos.join(', ');
      c.excluido = destino?.excluido === true;
    });
    pintarBotConfig();
    pintarBotDestinatarios();
    botMarcarCambios(false);
    if (!silencioso) botAviso(respuesta.mensaje);
    botVistaPrevia();
    return true;
  } catch (error) {
    botAviso(error.message, true);
    return false;
  } finally {
    botCobranzaOcupado = false;
    if (boton) boton.disabled = false;
  }
}

async function botVistaPrevia(ruc = '', desplazar = false) {
  const cuerpo = document.getElementById('botc-prev-cuerpo');
  if (!cuerpo) return;
  try {
    const borrador = { asunto: document.getElementById('botc-asunto').value, mensaje: document.getElementById('botc-mensaje').value,
      remitente: { nombre: document.getElementById('botc-rem-nombre').value } };
    const previa = await api('/api/bot-cobranza/vista-previa', { method: 'POST', body: JSON.stringify({ ruc, borrador }) });
    const nombre = document.getElementById('botc-rem-nombre').value;
    const correo = document.getElementById('botc-rem-correo').value || '(sin configurar)';
    const local = botCobranzaClientes.find((c) => c.ruc === previa.ruc);
    const para = local ? local.correosTexto : previa.para.join(', ');
    document.getElementById('botc-prev-de').textContent = nombre ? `${nombre} <${correo}>` : correo;
    document.getElementById('botc-prev-para').textContent = `${para || '(sin correo)'} · ${previa.cliente}`;
    document.getElementById('botc-prev-asunto').textContent = previa.asunto;
    cuerpo.srcdoc = `<!doctype html><meta charset="utf-8"><body style="margin:16px;background:#fff">${previa.html}</body>`;
    if (desplazar) cuerpo.closest('.botc-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    cuerpo.srcdoc = `<p style="font-family:sans-serif;color:#b91c1c">${esc(error.message)}</p>`;
  }
}

async function botEnviarPrueba() {
  const para = document.getElementById('botc-prueba-correo').value.trim();
  if (!para) return botAviso('Ingrese el correo que recibirá la prueba.', true);
  if (!(await guardarBotCobranza({ silencioso: true }))) return;
  botAviso('Enviando correo de prueba...');
  try {
    const r = await api('/api/bot-cobranza/prueba', { method: 'POST', body: JSON.stringify({ para }) });
    botAviso(r.mensaje);
  } catch (error) { botAviso(error.message, true); }
  cargarBotHistorial();
}

function botEnviarUno(ruc) { return botEnviar(false, [ruc]); }

async function botEnviar(seleccionados = true, rucs = null) {
  const lista = rucs || botCobranzaClientes.filter((c) => c.seleccionado).map((c) => c.ruc);
  if (seleccionados && !lista.length) return botAviso('Seleccione al menos un cliente en la tabla de destinatarios.', true);
  const nombres = botCobranzaClientes.filter((c) => lista.includes(c.ruc));
  const sinCorreo = nombres.filter((c) => !c.correosTexto.trim()).length;
  if (!confirm(`Se enviará el recordatorio de pago a ${nombres.length} cliente(s)${sinCorreo ? ` (${sinCorreo} sin correo se omitirán)` : ''}. ¿Continuar?`)) return;
  if (!(await guardarBotCobranza({ silencioso: true }))) return;
  botAviso('Enviando recordatorios...');
  try {
    const r = await api('/api/bot-cobranza/enviar', { method: 'POST', body: JSON.stringify({ rucs: lista }) });
    const errores = r.detalle.filter((d) => d.estado === 'ERROR').map((d) => `${d.cliente}: ${d.error}`);
    const omitidos = r.omitidos.map((o) => `${o.cliente || o.ruc}: ${o.motivo}`);
    botAviso([r.mensaje, ...errores, ...omitidos].join(' · '), r.errores > 0);
    await cargarBotCobranza();
  } catch (error) { botAviso(error.message, true); }
}

async function cargarBotHistorial() {
  const tabla = document.getElementById('botc-historial');
  if (!tabla) return;
  try {
    const filas = await api('/api/bot-cobranza/historial');
    if (!tabla.isConnected) return;
    tabla.innerHTML = filas.length ? filas.map((e) => `<tr>
      <td>${botFecha(e.enviado_en)}</td>
      <td><strong>${esc(e.cliente)}</strong><small>${e.ruc ? `RUC ${esc(e.ruc)}` : ''}</small></td>
      <td>${esc(e.destinatarios.join(', '))}${e.copia?.length ? `<small>CC: ${esc(e.copia.join(', '))}</small>` : ''}</td>
      <td>${esc(e.facturas.join(', ') || '—')}${e.saldo_total ? `<small>${moneda(e.saldo_total)}</small>` : ''}</td>
      <td>${{ AUTOMATICO: 'Automático', MANUAL: `Manual${e.usuario?.nombre ? ` · ${esc(e.usuario.nombre)}` : ''}`, PRUEBA: 'Prueba' }[e.origen] || esc(e.origen)}</td>
      <td><span class="botc-chip ${e.estado === 'ERROR' ? 'botc-chip--error' : 'botc-chip--ok'}">${{ ENVIADO: 'Enviado', PRUEBA: 'Prueba enviada', ERROR: 'Error' }[e.estado]}</span>${e.error ? `<small>${esc(e.error)}</small>` : ''}</td>
    </tr>`).join('') : '<tr><td colspan="6" class="servicios-vacio">Aún no se han enviado correos.</td></tr>';
  } catch (error) {
    tabla.innerHTML = `<tr><td colspan="6">${esc(error.message)}</td></tr>`;
  }
}
