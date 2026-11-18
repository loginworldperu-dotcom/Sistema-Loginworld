let cobrosDetalle = null;
let cobrosSolicitud = 0;
let cobrosAccion = null;
let cobrosEnviando = false;

function menuCuentaCobro(cuenta) {
  const id = esc(cuenta.id);
  return `<button type="button" class="servicios-menu-trigger" aria-label="Acciones de ${esc(cuenta.factura)}" aria-expanded="false" aria-controls="servicio-menu-cuenta-${id}" onclick="abrirMenuServicio(event,'cuenta-${id}')">…</button>
    <div id="servicio-menu-cuenta-${id}" class="servicio-menu" popover="auto" role="group" aria-label="Acciones de la cuenta" ontoggle="sincronizarMenuServicio(event,'cuenta-${id}')">
      ${tienePermiso('COBROS_VER') ? `<button type="button" onclick="verCobrosFactura('${id}')">Ver movimientos</button>` : ''}
      ${tienePermiso('COBROS_GESTIONAR') && cuenta.saldo > 0 ? `<button type="button" onclick="nuevoCobroFactura('${id}')">Registrar cobro</button>` : ''}
      ${tienePermiso('FACTURACION_VER') ? `<button type="button" onclick="cerrarMenusServicios(); abrirPdfAutenticado('/api/facturas/${id}/pdf')">Ver factura PDF</button>` : ''}
    </div>`;
}

function detalleCobrosHtml() {
  cobrosDetalle = null;
  cobrosAccion = null;
  ++cobrosSolicitud;
  return `<p id="cobros-aviso" class="servicios-aviso" role="status" hidden></p>
    <section id="cobros-detalle" class="servicios-panel cobros-detalle" hidden aria-live="polite"></section>
    <dialog id="cobros-dialog" class="servicios-dialog cobros-dialog" aria-labelledby="cobros-titulo">
      <form id="cobros-form" onsubmit="event.preventDefault(); guardarCobro()">
        <span class="credito-eyebrow">COBROS DE CLIENTES</span><h2 id="cobros-titulo">Registrar cobro</h2>
        <p id="cobros-contexto"></p>
        <fieldset id="cobros-datos" class="cobros-form-grid">
          <label>Tipo de cobro<select id="cobros-clase" required onchange="actualizarImporteCobro()"><option value="ABONO">Pago del cliente</option><option value="DETRACCION">Depósito de detracción</option></select></label>
          <label>Importe recibido (S/)<input id="cobros-monto" type="number" min="0.01" step="0.01" required></label>
          <label>Fecha del cobro<input id="cobros-fecha" type="date" required></label>
          <label>Banco / medio de cobro<input id="cobros-banco" maxlength="100" required placeholder="Ej. BCP o caja"></label>
          <label class="cobros-campo-completo">Referencia de operación<input id="cobros-referencia" maxlength="120" required placeholder="Número de operación o recibo"></label>
          <label class="cobros-campo-completo">Sustento (opcional)<input id="cobros-sustento" type="file" accept=".pdf,.png,.jpg,.jpeg"><small>PDF, PNG o JPG · máximo 5 MB</small></label>
          <label class="cobros-campo-completo">Observaciones<textarea id="cobros-observaciones" maxlength="500" rows="2"></textarea></label>
        </fieldset>
        <p id="cobros-regla"></p>
        <fieldset id="cobros-correccion" hidden disabled>
          <label>Causa de anulación<select id="cobros-causa" required><option value="">Seleccione una causa</option><option value="DUPLICADO">Registro duplicado</option><option value="DATOS_INCORRECTOS">Datos registrados incorrectamente</option><option value="NO_RECIBIDO">El cobro nunca se recibió</option></select></label>
          <label>Detalle de la corrección<textarea id="cobros-motivo" required minlength="5" maxlength="500" rows="3" placeholder="Identifica el error y explica la corrección"></textarea></label>
          <p id="cobros-impacto"></p><p>Esta acción corrige únicamente el registro: no devuelve dinero ni anula la factura. El original y su sustento se conservan. Después de anularlo, registre el cobro correcto si corresponde.</p>
        </fieldset>
        <p id="cobros-error" role="alert"></p>
        <div class="servicios-dialog-acciones"><button id="cobros-volver" type="button" class="button-refresh" onclick="document.getElementById('cobros-dialog').close()">Volver</button><button id="cobros-guardar" type="submit" class="credito-btn">Registrar cobro</button></div>
      </form>
    </dialog>`;
}

async function verCobrosFactura(id, antes = '', desplazar = true) {
  cerrarMenusServicios();
  const area = document.getElementById('cobros-detalle');
  if (!area) return;
  const solicitud = ++cobrosSolicitud;
  area.hidden = false;
  area.textContent = 'Cargando movimientos...';
  try {
    const detalle = await api(`/api/facturas/${id}/cobros${antes ? `?antes=${encodeURIComponent(antes)}` : ''}`);
    if (!area.isConnected || solicitud !== cobrosSolicitud) return;
    cobrosDetalle = detalle;
    const f = detalle.factura;
    area.innerHTML = `<header class="cobros-cabecera"><div><span class="credito-eyebrow">MOVIMIENTOS DE LA CUENTA</span><h2>${esc(f.numero)}</h2><p>${esc(f.cliente)}</p></div><div>${tienePermiso('COBROS_GESTIONAR') && f.saldo > 0 ? `<button type="button" class="credito-btn" onclick="nuevoCobroFactura('${f.id}')">Registrar cobro</button>` : ''}<button type="button" class="button-refresh" onclick="verCobrosFactura('${f.id}','',false)">Actualizar</button></div></header>
      <div class="cobros-resumen"><article><span>Total facturado</span><strong>${moneda(f.total)}</strong></article><article><span>Pagos del cliente registrados</span><strong>${moneda(f.abonado)}</strong></article><article><span>Detracción depositada</span><strong>${moneda(f.detraccion_cobrada)}</strong><small>Prevista: ${moneda(f.detraccion_esperada)}</small></article><article><span>Saldo pendiente</span><strong>${moneda(f.saldo)}</strong></article></div>
      <div class="cobros-tabla-wrap"><table class="cobros-tabla"><thead><tr><th>Fecha / registro</th><th>Movimiento</th><th>Importe</th><th>Banco / referencia</th><th>Registrado por</th><th>Sustento</th><th>Acciones</th></tr></thead><tbody>${detalle.movimientos.length ? detalle.movimientos.map(movimientoCobroHtml).join('') : '<tr><td colspan="7" class="servicios-vacio">Aún no hay cobros registrados para esta factura.</td></tr>'}</tbody></table></div>
      <div class="cobros-paginacion">${antes ? `<button type="button" class="button-refresh" onclick="verCobrosFactura('${f.id}')">Volver a los recientes</button>` : ''}${detalle.siguiente ? `<button type="button" class="button-refresh" onclick="verCobrosFactura('${f.id}','${detalle.siguiente}')">Ver anteriores</button>` : ''}</div>
      <p class="credito-nota">El pago del cliente y la detracción se controlan por separado. Anular un registro corrige el saldo y conserva el original; no devuelve dinero ni anula la factura.</p>`;
    if (desplazar === true) area.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    if (area.isConnected && solicitud === cobrosSolicitud) area.textContent = error.message;
  }
}

function movimientoCobroHtml(m) {
  const id = esc(m._id);
  const reverso = m.tipo === 'REVERSO';
  return `<tr><td><strong>${esc(m.fecha.split('-').reverse().join('/'))}</strong><small>Registrado: ${esc(new Date(m.registrado_en).toLocaleString('es-PE', { timeZone: 'America/Lima' }))}</small></td>
    <td><strong>${reverso ? 'Anulación de registro' : m.clase === 'DETRACCION' ? 'Depósito de detracción' : 'Pago del cliente'}</strong><small>${reverso ? `${esc(nombreCausaAnulacion(m.causa_anulacion))}: ${esc(m.motivo)}` : m.revertido ? 'Registro anulado' : 'Vigente'}</small>${m.observaciones ? `<small>${esc(m.observaciones)}</small>` : ''}</td>
    <td class="${reverso ? 'cobros-reverso' : ''}"><strong>${reverso ? '−' : ''}${moneda(m.monto)}</strong></td>
    <td>${esc(m.banco)}<small>${esc(m.referencia)}</small></td><td>${esc(m.usuario?.nombre || 'Usuario no disponible')}</td>
    <td>${m.sustento_nombre ? `<button type="button" class="cobros-enlace" onclick="descargarSustentoCobro('${id}')">Descargar sustento</button>` : '—'}</td>
    <td>${m.puede_revertir ? `<button type="button" class="servicios-menu-trigger" aria-label="Acciones del cobro ${esc(m.referencia)}" aria-expanded="false" aria-controls="servicio-menu-cobro-${id}" onclick="abrirMenuServicio(event,'cobro-${id}')">…</button><div id="servicio-menu-cobro-${id}" class="servicio-menu" popover="auto" role="group" aria-label="Acciones del cobro" ontoggle="sincronizarMenuServicio(event,'cobro-${id}')"><button type="button" onclick="prepararReversionCobro('${id}')">Anular registro de cobro</button></div>` : '—'}</td></tr>`;
}

function hoyCobros() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }

function nombreCausaAnulacion(causa) { return { DUPLICADO: 'Duplicado', DATOS_INCORRECTOS: 'Datos incorrectos', NO_RECIBIDO: 'Cobro nunca recibido' }[causa] || 'Corrección'; }
function actualizarImporteCobro() {
  const f = cobrosAccion?.cuenta;
  if (!f) return;
  const detraccion = document.getElementById('cobros-clase').value === 'DETRACCION';
  const importe = document.getElementById('cobros-monto');
  const pendiente = detraccion ? f.detraccion_pendiente : f.cliente_pendiente;
  importe.value = pendiente.toFixed(2);
  importe.max = pendiente.toFixed(2);
  importe.readOnly = detraccion || !f.permite_parciales;
  document.getElementById('cobros-regla').textContent = detraccion
    ? 'Registre el depósito completo pendiente de detracción. Este importe se controla por separado del pago del cliente.'
    : f.permite_parciales ? `Excepción acordada en la cotización: ${f.acuerdo}`
      : 'Se registra el pago completo pendiente del cliente. Contado y crédito mantienen esta regla; el crédito solo cambia el plazo.';
}

async function abrirFormularioCobro(id, movimiento = null) {
  if (cobrosEnviando) return;
  cerrarMenusServicios();
  const dialogo = document.getElementById('cobros-dialog');
  if (!dialogo) return;
  const solicitud = ++cobrosSolicitud;
  try {
    const detalle = await api(`/api/facturas/${id}/cobros`);
    if (!dialogo.isConnected || solicitud !== cobrosSolicitud) return;
    const f = detalle.factura;
    if (!movimiento && f.saldo <= 0) throw new Error('Esta factura ya está pagada. Actualice la cartera.');
    document.getElementById('cobros-form').reset();
    cobrosAccion = { factura: f.id, version: f.version, cuenta: f, movimiento: movimiento?._id, clave_idempotencia: crypto.randomUUID() };
    document.getElementById('cobros-titulo').textContent = movimiento ? 'Anular registro de cobro' : 'Registrar cobro';
    document.getElementById('cobros-guardar').textContent = movimiento ? 'Confirmar anulación del registro' : 'Registrar cobro';
    document.getElementById('cobros-contexto').textContent = `${f.numero} · ${f.cliente} · Saldo: ${moneda(f.saldo)}${movimiento ? ` · Registro a anular: ${moneda(movimiento.monto)} (${movimiento.referencia})` : ''}`;
    const datos = document.getElementById('cobros-datos');
    datos.hidden = Boolean(movimiento); datos.disabled = Boolean(movimiento);
    const correccion = document.getElementById('cobros-correccion');
    correccion.hidden = !movimiento; correccion.disabled = !movimiento;
    const clase = document.getElementById('cobros-clase');
    clase.querySelector('[value="DETRACCION"]').disabled = f.detraccion_pendiente <= 0;
    clase.querySelector('[value="ABONO"]').disabled = f.cliente_pendiente <= 0;
    clase.value = f.cliente_pendiente > 0 ? 'ABONO' : 'DETRACCION';
    document.getElementById('cobros-regla').hidden = Boolean(movimiento);
    if (movimiento) document.getElementById('cobros-impacto').textContent = `Se retiran ${moneda(movimiento.monto)} de lo registrado como cobrado. El saldo pasa de ${moneda(f.saldo)} a ${moneda(f.saldo + movimiento.monto)}.`;
    else actualizarImporteCobro();
    document.getElementById('cobros-fecha').value = hoyCobros();
    document.getElementById('cobros-fecha').max = hoyCobros();
    document.getElementById('cobros-fecha').min = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(f.fecha_emision));
    document.getElementById('cobros-error').textContent = '';
    dialogo.showModal();
    document.getElementById(movimiento ? 'cobros-causa' : 'cobros-fecha').focus();
  } catch (error) { alert(error.message); }
}

function nuevoCobroFactura(id) { return abrirFormularioCobro(id); }
function prepararReversionCobro(id) {
  const movimiento = cobrosDetalle?.movimientos.find(m => m._id === id && m.puede_revertir);
  if (movimiento) return abrirFormularioCobro(cobrosDetalle.factura.id, movimiento);
}

function leerSustentoCobro(archivo) {
  if (!archivo) return Promise.resolve(undefined);
  if (archivo.size > 5 * 1024 * 1024) return Promise.reject(new Error('El sustento debe pesar como máximo 5 MB.'));
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve({ nombre: archivo.name, base64: String(lector.result).split(',')[1] });
    lector.onerror = () => reject(new Error('No se pudo leer el sustento. Vuelva a seleccionarlo.'));
    lector.readAsDataURL(archivo);
  });
}

async function guardarCobro() {
  if (!cobrosAccion || cobrosEnviando) return;
  const dialogo = document.getElementById('cobros-dialog');
  const errorNodo = document.getElementById('cobros-error');
  const accion = cobrosAccion;
  cobrosEnviando = true;
  document.getElementById('cobros-guardar').disabled = true;
  document.getElementById('cobros-volver').disabled = true;
  const impedirCierre = event => event.preventDefault();
  dialogo.addEventListener('cancel', impedirCierre);
  errorNodo.textContent = '';
  try {
    // Se conserva la misma solicitud si hay que reintentar por un fallo de red.
    if (!accion.datos) accion.datos = accion.movimiento ? {
      version: accion.version, clave_idempotencia: accion.clave_idempotencia, motivo: document.getElementById('cobros-motivo').value.trim(), causa_anulacion: document.getElementById('cobros-causa').value,
    } : {
      version: accion.version, clave_idempotencia: accion.clave_idempotencia, clase: document.getElementById('cobros-clase').value,
      monto: document.getElementById('cobros-monto').value, fecha: document.getElementById('cobros-fecha').value,
      banco: document.getElementById('cobros-banco').value.trim(), referencia: document.getElementById('cobros-referencia').value.trim(),
      observaciones: document.getElementById('cobros-observaciones').value.trim(), sustento: await leerSustentoCobro(document.getElementById('cobros-sustento').files[0]),
    };
    const resultado = await api(accion.movimiento ? `/api/cobros/${accion.movimiento}/revertir` : `/api/facturas/${accion.factura}/cobros`, { method: 'POST', body: JSON.stringify(accion.datos) });
    dialogo.close();
    cobrosAccion = null;
    const aviso = document.getElementById('cobros-aviso');
    if (aviso) { aviso.hidden = false; aviso.textContent = resultado.mensaje; }
    await cargarReporteCredito();
    await verCobrosFactura(accion.factura, '', false);
  } catch (error) {
    errorNodo.textContent = `${error.message} Si el saldo cambió, cierre esta ventana y actualice la cuenta.`;
    // Un rechazo HTTP confirma que no se aplicó: permite corregir y reenviar.
    if (error.status && error.status < 500) {
      accion.datos = null; accion.clave_idempotencia = crypto.randomUUID();
      document.getElementById('cobros-datos').disabled = Boolean(accion.movimiento);
      document.getElementById('cobros-correccion').disabled = !accion.movimiento;
      document.getElementById('cobros-guardar').textContent = accion.movimiento ? 'Confirmar anulación del registro' : 'Registrar cobro';
    }
    else if (accion.datos) {
      document.getElementById('cobros-datos').disabled = true;
      document.getElementById('cobros-correccion').disabled = true;
      document.getElementById('cobros-guardar').textContent = 'Reintentar la misma solicitud';
      errorNodo.textContent += ' Puede reintentar esta misma solicitud sin duplicar el movimiento.';
    }
  } finally {
    cobrosEnviando = false;
    dialogo.removeEventListener('cancel', impedirCierre);
    document.getElementById('cobros-guardar')?.removeAttribute('disabled');
    document.getElementById('cobros-volver')?.removeAttribute('disabled');
  }
}

async function descargarSustentoCobro(id) {
  const movimiento = cobrosDetalle?.movimientos.find(m => m._id === id);
  if (!movimiento?.sustento_nombre) return;
  try {
    const respuesta = await fetch(`/api/cobros/${id}/sustento`, { headers: { Authorization: `Bearer ${sessionStorage.getItem('loginworld_token')}` } });
    if (!respuesta.ok) throw new Error('No se pudo descargar el sustento. Verifique su sesión.');
    const url = URL.createObjectURL(await respuesta.blob());
    const enlace = document.createElement('a');
    enlace.href = url; enlace.download = movimiento.sustento_nombre; enlace.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) { alert(error.message); }
}
