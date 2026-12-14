// =========================================================
// SERVICIOS · CAMBIAR CONDICIÓN DE PAGO DESDE EL EXPEDIENTE
// ---------------------------------------------------------
// Las cotizaciones nacen en Contado. Aquí se corrige la condición
// (Contado o Crédito con días) antes de emitir la factura, con un motivo
// que queda en Historial y auditoría.
// =========================================================

let condicionPagoServicio = null;
let condicionPagoEnviando = false;

function botonCondicionPagoExpediente(s) {
  if (!s?.id || s.archivada || s.eliminada) return "";
  if (!tienePermiso("COTIZACIONES_GESTIONAR") && !tienePermiso("FACTURACION_GESTIONAR")) return "";
  return `<button type="button" class="condicion-pago-boton" onclick="abrirCambioCondicionPago('${esc(s.id)}')">Cambiar condición de pago</button>`;
}

function asegurarDialogoCondicionPago() {
  if (document.getElementById("condicion-pago-dialogo")) return;
  document.body.insertAdjacentHTML("beforeend", `
    <dialog id="condicion-pago-dialogo" class="condicion-pago-dialogo" aria-labelledby="condicion-pago-titulo">
      <form onsubmit="event.preventDefault(); guardarCondicionPagoServicio()" novalidate>
        <header class="condicion-pago-cabecera">
          <div>
            <span class="condicion-pago-eyebrow">Expediente del servicio</span>
            <h2 id="condicion-pago-titulo">Cambiar condición de pago</h2>
            <p id="condicion-pago-servicio"></p>
          </div>
          <button type="button" class="condicion-pago-cerrar" aria-label="Cerrar" onclick="cerrarCambioCondicionPago()">×</button>
        </header>
        <div class="condicion-pago-cuerpo">
          <p id="condicion-pago-actual" class="condicion-pago-actual"></p>
          <p id="condicion-pago-bloqueo" class="condicion-pago-bloqueo" role="alert"></p>
          <div id="condicion-pago-campos">
            <fieldset class="condicion-pago-opciones">
              <legend>Nueva condición</legend>
              <label class="condicion-pago-opcion">
                <input type="radio" name="condicion-pago-valor" value="CONTADO" onchange="actualizarCamposCondicionPago()">
                <span><strong>Contado</strong><small>Pago al emitir la factura</small></span>
              </label>
              <label class="condicion-pago-opcion">
                <input type="radio" name="condicion-pago-valor" value="CREDITO" onchange="actualizarCamposCondicionPago()">
                <span><strong>Crédito</strong><small>Pago a plazo en días</small></span>
              </label>
            </fieldset>
            <label class="condicion-pago-campo" id="condicion-pago-dias-grupo">Días de crédito
              <input id="condicion-pago-dias" type="number" min="1" max="365" step="1" inputmode="numeric" placeholder="Ej. 30"></label>
            <label class="condicion-pago-campo">Motivo
              <textarea id="condicion-pago-motivo" rows="3" minlength="5" maxlength="500" placeholder="Por ejemplo: el cliente tiene crédito aprobado a 30 días"></textarea>
              <small>Queda registrado en Historial y auditoría. Solo se puede cambiar antes de emitir la factura.</small></label>
          </div>
          <p id="condicion-pago-error" class="condicion-pago-bloqueo" role="alert"></p>
        </div>
        <footer class="condicion-pago-acciones">
          <button type="button" class="button-secondary condicion-pago-accion" onclick="cerrarCambioCondicionPago()">Volver</button>
          <button type="submit" class="button-primary condicion-pago-accion" id="condicion-pago-guardar">Guardar condición</button>
        </footer>
      </form>
    </dialog>`);
}

function textoCondicionPago(condicion, dias) {
  return condicion === "CREDITO" ? `Crédito · ${dias} días` : "Contado";
}

function valorCondicionPago() {
  return document.querySelector('input[name="condicion-pago-valor"]:checked')?.value || "CONTADO";
}

function actualizarCamposCondicionPago() {
  const credito = valorCondicionPago() === "CREDITO";
  const grupo = document.getElementById("condicion-pago-dias-grupo");
  grupo.hidden = !credito;
  if (!credito) document.getElementById("condicion-pago-dias").value = "";
}

function cerrarCambioCondicionPago() {
  if (condicionPagoEnviando) return;
  document.getElementById("condicion-pago-dialogo")?.close();
}

async function abrirCambioCondicionPago(servicioId) {
  asegurarDialogoCondicionPago();
  const s = serviciosCache.get(servicioId) || {};
  condicionPagoServicio = { servicioId };
  const guardar = document.getElementById("condicion-pago-guardar");
  const campos = document.getElementById("condicion-pago-campos");
  document.getElementById("condicion-pago-servicio").textContent = `Servicio ${s.orden || s.cotizacion || ""}${s.cliente ? ` · ${s.cliente}` : ""}`;
  document.getElementById("condicion-pago-actual").textContent = "Consultando condición actual…";
  document.getElementById("condicion-pago-bloqueo").textContent = "";
  document.getElementById("condicion-pago-error").textContent = "";
  document.getElementById("condicion-pago-motivo").value = "";
  campos.hidden = true;
  guardar.hidden = true;
  document.getElementById("condicion-pago-dialogo").showModal();
  try {
    const estado = await api(`/api/servicios/${servicioId}/condicion-pago`);
    if (condicionPagoServicio?.servicioId !== servicioId) return;
    document.getElementById("condicion-pago-actual").innerHTML = `<span>Condición actual</span><strong class="condicion-pago-chip">${esc(textoCondicionPago(estado.condicion_pago, estado.dias_credito))}</strong>`;
    if (!estado.puede_cambiar) {
      document.getElementById("condicion-pago-bloqueo").textContent = estado.motivo_bloqueo || "No es posible cambiar la condición de pago.";
      return;
    }
    // Se propone la opción contraria a la actual.
    const propuesta = estado.condicion_pago === "CREDITO" ? "CONTADO" : "CREDITO";
    document.querySelector(`input[name="condicion-pago-valor"][value="${propuesta}"]`).checked = true;
    document.getElementById("condicion-pago-dias").value = estado.condicion_pago === "CREDITO" ? estado.dias_credito : "";
    actualizarCamposCondicionPago();
    campos.hidden = false;
    guardar.hidden = false;
    guardar.disabled = false;
  } catch (error) {
    document.getElementById("condicion-pago-actual").textContent = "";
    document.getElementById("condicion-pago-bloqueo").textContent = error.message;
  }
}

async function guardarCondicionPagoServicio() {
  if (!condicionPagoServicio || condicionPagoEnviando) return;
  const condicion = valorCondicionPago();
  const dias = Number(document.getElementById("condicion-pago-dias").value);
  const motivo = document.getElementById("condicion-pago-motivo").value.trim();
  const error = document.getElementById("condicion-pago-error");
  error.textContent = "";
  if (condicion === "CREDITO" && (!Number.isInteger(dias) || dias < 1 || dias > 365)) {
    error.textContent = "Ingresa los días de crédito (entre 1 y 365).";
    return;
  }
  if (motivo.length < 5) { error.textContent = "El motivo debe tener entre 5 y 500 caracteres."; return; }
  const boton = document.getElementById("condicion-pago-guardar");
  condicionPagoEnviando = true;
  boton.disabled = true;
  try {
    const { servicioId } = condicionPagoServicio;
    const resultado = await api(`/api/servicios/${servicioId}/condicion-pago`, {
      method: "POST",
      body: JSON.stringify({ condicion_pago: condicion, dias_credito: condicion === "CREDITO" ? dias : 0, motivo }),
    });
    condicionPagoEnviando = false;
    document.getElementById("condicion-pago-dialogo").close();
    await verExpedienteServicio(servicioId, "cotizacion");
    const aviso = document.getElementById("servicios-aviso");
    if (aviso) { aviso.textContent = resultado.mensaje; aviso.hidden = false; }
  } catch (fallo) {
    error.textContent = fallo.message;
  } finally {
    condicionPagoEnviando = false;
    boton.disabled = false;
  }
}
