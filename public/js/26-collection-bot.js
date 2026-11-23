// =========================================================
// BOT DE COBRANZA
// Guía en 3 pasos para enviar recordatorios de pago por correo
// a los clientes con facturas pendientes:
//   1. Conectar el correo   2. Revisar el mensaje   3. Enviar
// =========================================================

let botCobranzaConfig = null;
let botCobranzaClientes = [];
let botCobranzaSolicitud = 0;
let botCobranzaOcupado = false;
let botEditandoCuenta = false;

const BOT_DIAS = [[1, 'Lun'], [2, 'Mar'], [3, 'Mié'], [4, 'Jue'], [5, 'Vie'], [6, 'Sáb'], [0, 'Dom']];
const BOT_ESTADOS = { VENCIDA: 'Vencidas', VENCE_HOY: 'Vencen hoy', POR_VENCER: 'Vencen en 7 días', VIGENTE: 'Al día', SIN_VENCIMIENTO: 'Sin vencimiento' };
const BOT_VARIABLES = {
  cliente: 'Nombre del cliente', facturas: 'Lista de facturas pendientes', saldo_total: 'Monto total pendiente',
  dias_vencida: 'Días de atraso', vencimiento_mas_antiguo: 'Fecha de vencimiento más antigua', cantidad_facturas: 'Cantidad de facturas',
  ruc: 'RUC del cliente', empresa: 'Nombre de su empresa', remitente: 'Su nombre (firma)', fecha: 'Fecha de hoy',
};
const BOT_DOMINIOS_MICROSOFT = /@(outlook|hotmail|live|msn)\./i;

function botPuedeGestionar() { return tienePermiso('BOT_COBRANZA_GESTIONAR'); }
function botFecha(valor) {
  if (!valor) return '—';
  return new Date(valor).toLocaleString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function botEstadoClase(estado) { return { VENCIDA: 'vencida', VENCE_HOY: 'hoy', POR_VENCER: 'proxima' }[estado] || 'vigente'; }
function botValor(id) { return document.getElementById(id)?.value ?? ''; }

function renderBotCobranza(area) {
  cambiarTitulo('Bot de cobranza');
  const lectura = botPuedeGestionar() ? '' : 'disabled';
  botEditandoCuenta = false;
  botCobranzaConfig = null;
  area.innerHTML = `<section class="botc-page">
    <p class="botc-intro">Envíe a sus clientes un <b>recordatorio de pago por correo</b> cuando tengan facturas pendientes. Complete estos 3 pasos.</p>
    <ol class="botc-pasos" aria-label="Pasos">
      <li id="botc-paso-1"><span>1</span>Conectar su correo</li>
      <li id="botc-paso-2"><span>2</span>Revisar el mensaje</li>
      <li id="botc-paso-3"><span>3</span>Enviar a clientes</li>
    </ol>
    <p id="botc-aviso" class="servicios-aviso" role="status" hidden></p>

    <!-- PASO 1 -->
    <section class="servicios-panel botc-panel" id="botc-seccion-1">
      <header class="botc-panel__head"><span class="botc-num">1</span><div><h2>Conecte su correo</h2><p>Es la cuenta desde la que saldrán los recordatorios.</p></div></header>

      <div id="botc-cuenta-lista" class="botc-cuenta-lista" hidden>
        <div class="botc-cuenta-lista__ok">
          <span class="botc-check-grande" aria-hidden="true">✓</span>
          <div><strong>Correo conectado</strong><span id="botc-cuenta-texto"></span></div>
        </div>
        ${botPuedeGestionar() ? `<div class="botc-cuenta-lista__acciones">
          <button type="button" id="botc-prueba-boton" class="botc-btn botc-btn--accent" onclick="botEnviarPrueba()">Enviarme un correo de prueba</button>
          <button type="button" id="botc-cambiar-cuenta" class="button-refresh" onclick="botCambiarCuenta()">Cambiar de cuenta</button>
        </div>
        <details class="botc-mas"><summary>Enviar la prueba a otro correo</summary>
          <input id="botc-prueba-correo" type="email" placeholder="otro@correo.com" aria-label="Correo para la prueba">
        </details>` : ''}
      </div>

      <div id="botc-cuenta-form" class="botc-conectar" hidden>
        <div class="botc-conectar__paso">
          <span class="botc-mini">A</span>
          <label>Escriba el correo que enviará los recordatorios
            <input id="botc-rem-correo" type="email" maxlength="200" placeholder="cobranzas@gmail.com" ${lectura} oninput="botActualizarEnlaceClave()">
          </label>
        </div>
        <div class="botc-conectar__paso">
          <span class="botc-mini">B</span>
          <div>
            <p class="botc-conectar__texto">Cree una <b>contraseña especial para aplicaciones</b>. No es la contraseña de su correo: es un código de 16 letras que Google o Microsoft le dan para que el sistema pueda enviar correos.</p>
            <a id="botc-enlace-clave" class="botc-btn botc-btn--claro" href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener">Abrir Google para crear la contraseña ↗</a>
            <ul class="botc-conectar__ayuda">
              <li>Entre con la misma cuenta de correo del paso A.</li>
              <li>Si le pide activar la <b>verificación en dos pasos</b>, actívela y vuelva al enlace.</li>
              <li>Escriba el nombre <b>LoginWorld</b>, pulse <b>Crear</b> y copie el código que aparece.</li>
            </ul>
          </div>
        </div>
        <div class="botc-conectar__paso">
          <span class="botc-mini">C</span>
          <label>Pegue aquí el código de 16 letras
            <input id="botc-clave" type="password" autocomplete="new-password" placeholder="xxxx xxxx xxxx xxxx" ${lectura}>
          </label>
        </div>
        ${botPuedeGestionar() ? `<div class="botc-conectar__acciones">
          <button type="button" id="botc-conectar-boton" class="botc-btn botc-btn--accent botc-btn--grande" onclick="botConectarCuenta()">Conectar y enviarme una prueba</button>
          <button type="button" id="botc-cancelar-cuenta" class="button-refresh" onclick="botCancelarCambioCuenta()" hidden>Cancelar</button>
          <small>Le enviaremos un correo de prueba a esa misma cuenta para confirmar que funciona.</small>
        </div>` : ''}
      </div>
    </section>

    <!-- PASO 2 -->
    <section class="servicios-panel botc-panel" id="botc-seccion-2">
      <header class="botc-panel__head"><span class="botc-num">2</span><div><h2>Revise el mensaje</h2><p>Así lo recibirá cada cliente. Los datos entre llaves, como {cliente}, se completan solos.</p></div></header>
      <div class="botc-mensaje">
        <fieldset class="botc-campos botc-campos--uno" ${lectura}>
          <label>Asunto<input id="botc-asunto" maxlength="200" oninput="botProgramarVistaPrevia()"></label>
          <label>Mensaje<textarea id="botc-mensaje" rows="13" maxlength="5000" oninput="botProgramarVistaPrevia()"></textarea></label>
          <label>Agregar un dato automático en el mensaje
            <select id="botc-variable" onchange="botInsertarVariable(this.value); this.value=''">
              <option value="">Elija un dato…</option>
              ${Object.entries(BOT_VARIABLES).map(([clave, nombre]) => `<option value="${clave}">${esc(nombre)}</option>`).join('')}
            </select>
          </label>
          <details class="botc-mas"><summary>Más opciones</summary>
            <div class="botc-campos">
              <label>Firmar como<input id="botc-rem-nombre" maxlength="120" placeholder="Cobranzas LoginWorld" oninput="botProgramarVistaPrevia()"></label>
              <label>Enviar copia a (opcional)<input id="botc-copia" placeholder="tesoreria@empresa.com"></label>
            </div>
          </details>
          ${botPuedeGestionar() ? `<div class="botc-fila-botones">
            <button type="button" id="botc-guardar" class="botc-btn" onclick="botGuardarMensaje()">Guardar mensaje</button>
          </div>` : ''}
        </fieldset>
        <div class="botc-preview">
          <span class="botc-eyebrow botc-eyebrow--dark">ASÍ SE VERÁ</span>
          <dl class="botc-preview__meta"><dt>De</dt><dd id="botc-prev-de">—</dd><dt>Para</dt><dd id="botc-prev-para">—</dd><dt>Asunto</dt><dd id="botc-prev-asunto">—</dd></dl>
          <iframe id="botc-prev-cuerpo" title="Vista previa del correo" sandbox=""></iframe>
        </div>
      </div>
    </section>

    <!-- PASO 3 -->
    <section class="servicios-panel botc-panel" id="botc-seccion-3">
      <header class="botc-panel__head botc-panel__head--acciones">
        <span class="botc-num">3</span>
        <div><h2>Envíe a sus clientes</h2><p id="botc-resumen-clientes">Clientes con facturas pendientes de pago.</p></div>
        ${botPuedeGestionar() ? `<div class="botc-acciones"><button type="button" id="botc-enviar-todos" class="botc-btn botc-btn--accent" onclick="botEnviarTodos()">Enviar a todos</button></div>` : ''}
      </header>
      <input id="botc-buscar" class="botc-busqueda" type="search" placeholder="Buscar cliente…" aria-label="Buscar cliente" oninput="pintarBotDestinatarios()">
      <div id="botc-destinatarios" class="botc-clientes"><p class="botc-vacio">Cargando clientes…</p></div>

      <div class="botc-auto">
        <label class="botc-switch botc-switch--claro">
          <input type="checkbox" id="botc-activo" ${lectura} onchange="botGuardarAutomatico()">
          <span aria-hidden="true"></span>
          <b>Enviar automáticamente todos los días a las</b>
        </label>
        <input id="botc-hora" type="time" ${lectura} onchange="botGuardarAutomatico()" aria-label="Hora de envío">
        <span id="botc-auto-estado" class="botc-auto__estado"></span>
        <details class="botc-mas botc-full-ancho"><summary>Más opciones del envío automático</summary>
          <fieldset class="botc-campos" ${lectura}>
            <div class="botc-full"><span class="botc-label">Días</span><div id="botc-dias" class="botc-pills"></div></div>
            <div class="botc-full"><span class="botc-label">Recordar facturas</span><div id="botc-estados" class="botc-pills"></div></div>
            <label class="botc-full">No volver a escribir al mismo cliente antes de
              <span class="botc-sufijo"><input id="botc-frecuencia" type="number" min="1" max="90" onchange="botGuardarAutomatico()"> días</span></label>
          </fieldset>
        </details>
      </div>
    </section>

    <details class="servicios-panel botc-panel botc-historial">
      <summary><h2>Historial de envíos</h2><span>Ver los últimos correos enviados y si hubo algún problema</span></summary>
      <div id="botc-historial" class="botc-historial__lista"><p class="botc-vacio">Cargando…</p></div>
    </details>
  </section>`;
  return cargarBotCobranza();
}

async function cargarBotCobranza() {
  const solicitud = ++botCobranzaSolicitud;
  try {
    const [config, pendientes] = await Promise.all([api('/api/bot-cobranza/configuracion'), api('/api/bot-cobranza/pendientes')]);
    if (solicitud !== botCobranzaSolicitud || !document.getElementById('botc-destinatarios')) return;
    if (!botCobranzaConfig) {
      // La navegación abre todas las secciones plegables; aquí las opciones avanzadas empiezan cerradas.
      document.querySelectorAll('.botc-page details').forEach((d) => { d.open = false; });
    }
    botCobranzaConfig = config;
    botCobranzaClientes = pendientes.clientes.map((c) => ({ ...c, correosTexto: c.correos.join(', ') }));
    pintarBotConfig();
    pintarBotDestinatarios();
    botVistaPrevia();
    cargarBotHistorial();
  } catch (error) {
    botAviso(error.message, true);
  }
}

// ---------------------------------------------------------------------------
// Pintado
// ---------------------------------------------------------------------------

function pintarBotConfig() {
  const c = botCobranzaConfig;
  const valor = (id, v) => { const nodo = document.getElementById(id); if (nodo) nodo.value = v ?? ''; };
  valor('botc-rem-nombre', c.remitente?.nombre);
  valor('botc-rem-correo', c.remitente?.correo || c.correo?.cuenta || '');
  valor('botc-clave', '');
  valor('botc-asunto', c.asunto);
  valor('botc-copia', (c.copia || []).join(', '));
  valor('botc-mensaje', c.mensaje);
  valor('botc-hora', c.hora_envio);
  valor('botc-frecuencia', c.frecuencia_dias);
  document.getElementById('botc-activo').checked = c.activo === true;

  const deshabilitado = botPuedeGestionar() ? '' : 'disabled';
  document.getElementById('botc-dias').innerHTML = BOT_DIAS.map(([n, nombre]) =>
    `<label class="botc-pill"><input type="checkbox" value="${n}" ${c.dias_semana?.includes(n) ? 'checked' : ''} ${deshabilitado} onchange="botGuardarAutomatico()"><span>${nombre}</span></label>`).join('');
  document.getElementById('botc-estados').innerHTML = Object.entries(BOT_ESTADOS).map(([codigo, nombre]) =>
    `<label class="botc-pill botc-pill--${botEstadoClase(codigo)}"><input type="checkbox" value="${codigo}" ${c.estados_objetivo?.includes(codigo) ? 'checked' : ''} ${deshabilitado} onchange="botGuardarAutomatico()"><span>${nombre}</span></label>`).join('');

  pintarBotCuenta();
  pintarBotAutomatico();
  pintarBotPasos();
}

function pintarBotCuenta() {
  const c = botCobranzaConfig;
  // Solo se muestra "conectado" cuando una prueba confirmó que la cuenta funciona.
  const conectada = c.correo?.verificado === true && !botEditandoCuenta;
  document.getElementById('botc-cuenta-lista').hidden = !conectada;
  document.getElementById('botc-cuenta-form').hidden = conectada;
  if (conectada) {
    document.getElementById('botc-cuenta-texto').textContent = c.correo.cuenta || c.remitente?.correo || '';
    const cambiar = document.getElementById('botc-cambiar-cuenta');
    if (cambiar) cambiar.hidden = c.correo?.administrada === true;
  }
  const cancelar = document.getElementById('botc-cancelar-cuenta');
  if (cancelar) cancelar.hidden = !(botEditandoCuenta && c.correo?.verificado);
  botActualizarEnlaceClave();
}

function pintarBotAutomatico() {
  const c = botCobranzaConfig;
  const activo = document.getElementById('botc-activo').checked;
  const estado = document.getElementById('botc-auto-estado');
  const ultima = c.ultima_ejecucion_en ? ` Último envío automático: ${botFecha(c.ultima_ejecucion_en)}${c.ultima_ejecucion_resumen ? ` (${c.ultima_ejecucion_resumen})` : ''}.` : '';
  estado.textContent = activo ? `Activado.${ultima}` : 'Desactivado: solo se envía cuando usted pulsa "Enviar".';
  estado.classList.toggle('botc-auto__estado--on', activo);
}

function pintarBotPasos() {
  const c = botCobranzaConfig;
  const marcar = (n, hecho) => document.getElementById(`botc-paso-${n}`)?.classList.toggle('botc-paso--hecho', hecho);
  marcar(1, c.correo?.verificado === true);
  marcar(2, Boolean(c.mensaje?.trim()) && c.correo?.verificado === true);
  marcar(3, botCobranzaClientes.some((x) => x.ultimo_envio));
}

function pintarBotDestinatarios() {
  const lista = document.getElementById('botc-destinatarios');
  if (!lista) return;
  const filtro = botValor('botc-buscar').trim().toLowerCase();
  const filas = botCobranzaClientes.filter((c) => !filtro || c.cliente.toLowerCase().includes(filtro) || c.ruc.includes(filtro));
  const gestionar = botPuedeGestionar();
  const conCorreo = botCobranzaClientes.filter((c) => c.correosTexto.trim() && !c.excluido).length;
  document.getElementById('botc-resumen-clientes').textContent = botCobranzaClientes.length
    ? `${botCobranzaClientes.length} cliente(s) deben ${moneda(botCobranzaClientes.reduce((t, x) => t + x.saldo_total, 0))}. ${conCorreo} tienen correo registrado.`
    : 'Ningún cliente tiene facturas pendientes de pago.';
  const enviarTodos = document.getElementById('botc-enviar-todos');
  if (enviarTodos) { enviarTodos.textContent = `Enviar a todos (${conCorreo})`; enviarTodos.disabled = !conCorreo; }

  if (!filas.length) {
    lista.innerHTML = `<p class="botc-vacio">${botCobranzaClientes.length ? 'Ningún cliente coincide con la búsqueda.' : 'No hay clientes con facturas pendientes de pago. 🎉'}</p>`;
    return;
  }
  lista.innerHTML = filas.map((c) => {
    const i = botCobranzaClientes.indexOf(c);
    const sugerido = !c.correosTexto.trim() ? c.correos_sugeridos[0] : '';
    const detalle = c.facturas.length === 1 ? `1 factura · ${esc(c.estado_critico_etiqueta.toLowerCase())}` : `${c.facturas.length} facturas · la más atrasada: ${esc(c.estado_critico_etiqueta.toLowerCase())}`;
    return `<article class="botc-cliente">
      <div class="botc-cliente__datos">
        <strong>${esc(c.cliente)}</strong>
        <span><span class="credito-estado credito-estado--${botEstadoClase(c.estado_critico)}">${moneda(c.saldo_total)}</span> ${detalle}</span>
        <small>${c.ultimo_envio ? `Último recordatorio: ${botFecha(c.ultimo_envio)}` : 'Aún no se le ha enviado recordatorio'}</small>
      </div>
      <div class="botc-cliente__correo">
        <input type="email" value="${esc(c.correosTexto)}" placeholder="Correo del cliente" ${gestionar ? '' : 'disabled'} aria-label="Correo de ${esc(c.cliente)}"
          oninput="botCobranzaClientes[${i}].correosTexto=this.value" onchange="botGuardarCorreoCliente(${i})">
        ${gestionar && sugerido ? `<button type="button" class="botc-sugerencia" onclick="botUsarSugerido(${i})">Usar ${esc(sugerido)}</button>` : ''}
      </div>
      <div class="botc-cliente__acciones">
        <button type="button" class="cobros-enlace" onclick="botVerMensajeCliente('${c.ruc}')">Ver mensaje</button>
        ${gestionar ? `<button type="button" class="botc-btn botc-btn--chico" onclick="botEnviarUno('${c.ruc}')" ${c.correosTexto.trim() ? '' : 'disabled title="Escriba primero el correo del cliente"'}>Enviar</button>` : ''}
      </div>
    </article>`;
  }).join('');
}

// ---------------------------------------------------------------------------
// Paso 1: conectar la cuenta
// ---------------------------------------------------------------------------

function botActualizarEnlaceClave() {
  const enlace = document.getElementById('botc-enlace-clave');
  if (!enlace) return;
  const microsoft = BOT_DOMINIOS_MICROSOFT.test(botValor('botc-rem-correo'));
  enlace.href = microsoft ? 'https://account.microsoft.com/security' : 'https://myaccount.google.com/apppasswords';
  enlace.textContent = microsoft ? 'Abrir Microsoft para crear la contraseña ↗' : 'Abrir Google para crear la contraseña ↗';
}

function botCambiarCuenta() {
  botEditandoCuenta = true;
  pintarBotCuenta();
  document.getElementById('botc-rem-correo').focus();
}

function botCancelarCambioCuenta() {
  botEditandoCuenta = false;
  document.getElementById('botc-rem-correo').value = botCobranzaConfig.remitente?.correo || botCobranzaConfig.correo?.cuenta || '';
  pintarBotCuenta();
}

async function botConectarCuenta() {
  const correo = document.getElementById('botc-rem-correo');
  const clave = document.getElementById('botc-clave');
  if (!correo.value.trim() || !correo.checkValidity()) { correo.focus(); return botAviso('Paso A: escriba un correo válido, por ejemplo cobranzas@gmail.com.', true); }
  if (!clave.value.trim()) { clave.focus(); return botAviso('Paso C: pegue el código de 16 letras que le dio Google o Microsoft.', true); }
  const boton = document.getElementById('botc-conectar-boton');
  // El formulario sigue visible hasta que la prueba confirme que la cuenta funciona.
  botEditandoCuenta = true;
  await botConBoton(boton, 'Conectando…', async () => {
    if (!(await guardarBotCobranza())) return;
    const ok = await botProbar(correo.value.trim());
    if (ok) { botEditandoCuenta = false; pintarBotCuenta(); pintarBotPasos(); }
  });
}

async function botEnviarPrueba() {
  const otro = document.getElementById('botc-prueba-correo');
  const para = otro?.value.trim() || botCobranzaConfig.correo?.cuenta || botCobranzaConfig.remitente?.correo;
  if (otro?.value.trim() && !otro.checkValidity()) { otro.focus(); return botAviso('Escriba un correo válido para la prueba.', true); }
  await botConBoton(document.getElementById('botc-prueba-boton'), 'Enviando…', () => botProbar(para));
}

async function botProbar(para) {
  try {
    const r = await api('/api/bot-cobranza/prueba', { method: 'POST', body: JSON.stringify({ para }) });
    botAviso(r.mensaje);
    return true;
  } catch (error) {
    botAviso(error.message, true);
    return false;
  } finally {
    // Actualiza si la cuenta quedó verificada (o dejó de estarlo).
    try { botCobranzaConfig.correo = (await api('/api/bot-cobranza/configuracion')).correo; } catch { /* sin cambios */ }
    pintarBotCuenta();
    pintarBotPasos();
    cargarBotHistorial();
  }
}

// ---------------------------------------------------------------------------
// Paso 2: mensaje
// ---------------------------------------------------------------------------

let botTemporizadorPrevia = null;
function botProgramarVistaPrevia() {
  clearTimeout(botTemporizadorPrevia);
  botTemporizadorPrevia = setTimeout(() => botVistaPrevia(), 500);
}

function botInsertarVariable(nombre) {
  if (!nombre) return;
  const campo = document.getElementById('botc-mensaje');
  const inicio = campo.selectionStart ?? campo.value.length;
  campo.setRangeText(`{${nombre}}`, inicio, campo.selectionEnd ?? inicio, 'end');
  campo.focus();
  botProgramarVistaPrevia();
}

async function botGuardarMensaje() {
  await botConBoton(document.getElementById('botc-guardar'), 'Guardando…', async () => {
    if (await guardarBotCobranza()) botAviso('✓ Mensaje guardado.');
  });
}

function botVerMensajeCliente(ruc) {
  botVistaPrevia(ruc);
  document.getElementById('botc-seccion-2').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function botVistaPrevia(ruc = '') {
  const cuerpo = document.getElementById('botc-prev-cuerpo');
  if (!cuerpo) return;
  try {
    const borrador = { asunto: botValor('botc-asunto'), mensaje: botValor('botc-mensaje'), remitente: { nombre: botValor('botc-rem-nombre') } };
    const previa = await api('/api/bot-cobranza/vista-previa', { method: 'POST', body: JSON.stringify({ ruc, borrador }) });
    const nombre = botValor('botc-rem-nombre');
    const correo = botCobranzaConfig?.correo?.cuenta || botValor('botc-rem-correo') || '(su correo)';
    const local = botCobranzaClientes.find((c) => c.ruc === previa.ruc);
    const para = local ? local.correosTexto : previa.para.join(', ');
    document.getElementById('botc-prev-de').textContent = nombre ? `${nombre} <${correo}>` : correo;
    document.getElementById('botc-prev-para').textContent = `${previa.cliente}${para ? ` <${para}>` : ' (sin correo)'}`;
    document.getElementById('botc-prev-asunto').textContent = previa.asunto;
    cuerpo.srcdoc = `<!doctype html><meta charset="utf-8"><body style="margin:16px;background:#fff">${previa.html}</body>`;
  } catch (error) {
    cuerpo.srcdoc = `<p style="font-family:sans-serif;color:#b91c1c">${esc(error.message)}</p>`;
  }
}

// ---------------------------------------------------------------------------
// Paso 3: clientes y envío
// ---------------------------------------------------------------------------

function botUsarSugerido(indice) {
  const cliente = botCobranzaClientes[indice];
  cliente.correosTexto = cliente.correos_sugeridos[0] || '';
  pintarBotDestinatarios();
  botGuardarCorreoCliente(indice);
}

async function botGuardarCorreoCliente(indice) {
  const cliente = botCobranzaClientes[indice];
  if (await guardarBotCobranza()) {
    botAviso(cliente.correosTexto.trim() ? `✓ Correo de ${cliente.cliente} guardado.` : `Se quitó el correo de ${cliente.cliente}.`);
  }
}

function botEnviarUno(ruc) { return botEnviar([ruc]); }
function botEnviarTodos() {
  return botEnviar(botCobranzaClientes.filter((c) => c.correosTexto.trim() && !c.excluido).map((c) => c.ruc));
}

async function botEnviar(rucs) {
  const clientes = botCobranzaClientes.filter((c) => rucs.includes(c.ruc));
  if (!clientes.length) return botAviso('No hay clientes con correo para enviar.', true);
  if (!botCobranzaConfig.correo?.listo) {
    document.getElementById('botc-seccion-1').scrollIntoView({ behavior: 'smooth', block: 'start' });
    return botAviso('Primero conecte su correo en el paso 1.', true);
  }
  const texto = clientes.length === 1 ? `a ${clientes[0].cliente} (${clientes[0].correosTexto})` : `a ${clientes.length} clientes`;
  if (!confirm(`¿Enviar el recordatorio de pago ${texto}?`)) return;
  if (!(await guardarBotCobranza())) return;
  botAviso('Enviando…');
  try {
    const r = await api('/api/bot-cobranza/enviar', { method: 'POST', body: JSON.stringify({ rucs }) });
    const problemas = [
      ...r.detalle.filter((d) => d.estado === 'ERROR').map((d) => `${d.cliente}: ${d.error}`),
      ...r.omitidos.map((o) => `${o.cliente || o.ruc}: ${o.motivo}`),
    ];
    const ok = r.enviados ? `✓ Se enviaron ${r.enviados} recordatorio(s).` : 'No se envió ningún recordatorio.';
    botAviso([ok, ...problemas].join(' · '), !r.enviados || r.errores > 0);
    await cargarBotCobranza();
  } catch (error) { botAviso(error.message, true); }
}

async function botGuardarAutomatico() {
  pintarBotAutomatico();
  if (await guardarBotCobranza()) {
    botAviso(document.getElementById('botc-activo').checked ? `✓ Envío automático activado a las ${botValor('botc-hora')}.` : '✓ Envío automático desactivado.');
    if (document.getElementById('botc-activo').checked && !botCobranzaConfig.correo?.listo) botAviso('El envío automático quedó activado, pero falta conectar su correo en el paso 1.', true);
  }
}

// ---------------------------------------------------------------------------
// Guardado común y utilidades
// ---------------------------------------------------------------------------

function botLeerFormulario() {
  const marcados = (id) => [...document.querySelectorAll(`#${id} input:checked`)].map((i) => i.value);
  const datos = {
    activo: document.getElementById('botc-activo').checked,
    hora_envio: botValor('botc-hora') || '09:00',
    frecuencia_dias: Number(botValor('botc-frecuencia')) || 7,
    dias_semana: marcados('botc-dias').map(Number),
    estados_objetivo: marcados('botc-estados'),
    remitente: { nombre: botValor('botc-rem-nombre'), correo: botValor('botc-rem-correo').trim() },
    copia: botValor('botc-copia'),
    asunto: botValor('botc-asunto'),
    mensaje: botValor('botc-mensaje'),
    destinatarios: botCobranzaClientes.map((c) => ({ ruc: c.ruc, razon_social: c.cliente, correos: c.correosTexto, excluido: c.excluido })),
  };
  const clave = botValor('botc-clave').trim();
  if (clave) datos.clave_correo = clave;
  return datos;
}

async function guardarBotCobranza() {
  if (botCobranzaOcupado || !botCobranzaConfig) return false;
  botCobranzaOcupado = true;
  try {
    const respuesta = await api('/api/bot-cobranza/configuracion', { method: 'PUT', body: JSON.stringify(botLeerFormulario()) });
    botCobranzaConfig = respuesta.config;
    botCobranzaClientes.forEach((c) => {
      const destino = respuesta.config.destinatarios.find((d) => d.ruc === c.ruc);
      c.correos = destino?.correos || [];
      c.correosTexto = c.correos.join(', ');
      c.excluido = destino?.excluido === true;
    });
    document.getElementById('botc-clave').value = '';
    pintarBotCuenta();
    pintarBotAutomatico();
    pintarBotPasos();
    pintarBotDestinatarios();
    botVistaPrevia();
    return true;
  } catch (error) {
    botAviso(error.message, true);
    return false;
  } finally {
    botCobranzaOcupado = false;
  }
}

async function botConBoton(boton, textoEspera, accion) {
  if (!boton || boton.disabled) return;
  const original = boton.textContent;
  boton.disabled = true;
  boton.textContent = textoEspera;
  try { await accion(); } finally {
    boton.disabled = false;
    boton.textContent = original;
  }
}

function botAviso(mensaje, error = false) {
  const aviso = document.getElementById('botc-aviso');
  if (!aviso) return alert(mensaje);
  aviso.hidden = false;
  aviso.textContent = mensaje;
  aviso.classList.toggle('botc-aviso--error', error);
  aviso.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function cargarBotHistorial() {
  const lista = document.getElementById('botc-historial');
  if (!lista) return;
  try {
    const filas = await api('/api/bot-cobranza/historial');
    if (!lista.isConnected) return;
    lista.innerHTML = filas.length ? filas.map((e) => {
      const ok = e.estado !== 'ERROR';
      const tipo = { AUTOMATICO: 'Automático', MANUAL: 'Manual', PRUEBA: 'Prueba' }[e.origen] || e.origen;
      return `<article class="botc-envio ${ok ? '' : 'botc-envio--error'}">
        <span class="botc-envio__icono" aria-hidden="true">${ok ? '✓' : '!'}</span>
        <div>
          <strong>${ok ? 'Enviado' : 'No se envió'} · ${esc(e.cliente)}</strong>
          <small>${botFecha(e.enviado_en)} · ${esc(tipo)} · para ${esc(e.destinatarios.join(', '))}</small>
          ${e.error ? `<p>${esc(e.error)}</p>` : ''}
        </div>
      </article>`;
    }).join('') : '<p class="botc-vacio">Aún no se han enviado correos.</p>';
  } catch (error) {
    lista.innerHTML = `<p class="botc-vacio">${esc(error.message)}</p>`;
  }
}
