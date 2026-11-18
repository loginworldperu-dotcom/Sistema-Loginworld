let alertasOperacionesCache = [];
let temporizadorAlertasOperaciones = null;
let contextoAudioAlertasOperaciones = null;
let sonidoAlertaOperacionPendiente = false;

function claveSonidoAlertasOperaciones() {
  return "loginworld_alertas_sonadas_" + String(usuarioActual?.id || "usuario");
}

function sonidoAlertasOperacionesActivo() {
  return localStorage.getItem("loginworld_sonido_alertas") !== "silenciado";
}

function eventosAlertaOperacionAvisados() {
  try {
    const guardados = JSON.parse(
      sessionStorage.getItem(claveSonidoAlertasOperaciones()) || "[]"
    );
    return new Set(Array.isArray(guardados) ? guardados : []);
  } catch {
    return new Set();
  }
}

function claveEventoAlertaOperacion(alerta) {
  return String(alerta?._id || "") + ":" + String(alerta?.fecha_evento || "");
}

function registrarAlertasOperacionesParaSonido(alertas) {
  const avisados = eventosAlertaOperacionAvisados();
  const nuevos = (Array.isArray(alertas) ? alertas : []).filter(
    (alerta) => !alerta.leida && !avisados.has(claveEventoAlertaOperacion(alerta))
  );

  nuevos.forEach((alerta) => avisados.add(claveEventoAlertaOperacion(alerta)));
  sessionStorage.setItem(
    claveSonidoAlertasOperaciones(),
    JSON.stringify([...avisados].slice(-150))
  );
  return nuevos.length;
}

function obtenerContextoAudioAlertasOperaciones() {
  if (contextoAudioAlertasOperaciones) return contextoAudioAlertasOperaciones;
  const ConstructorAudio = window.AudioContext || window.webkitAudioContext;
  if (!ConstructorAudio) return null;
  contextoAudioAlertasOperaciones = new ConstructorAudio();
  return contextoAudioAlertasOperaciones;
}

function emitirTonoAlertaOperacion(contexto, frecuencia, inicio, duracion) {
  const oscilador = contexto.createOscillator();
  const ganancia = contexto.createGain();
  oscilador.type = "sine";
  oscilador.frequency.setValueAtTime(frecuencia, inicio);
  ganancia.gain.setValueAtTime(0.0001, inicio);
  ganancia.gain.exponentialRampToValueAtTime(0.13, inicio + 0.025);
  ganancia.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);
  oscilador.connect(ganancia);
  ganancia.connect(contexto.destination);
  oscilador.start(inicio);
  oscilador.stop(inicio + duracion);
}

function reproducirSonidoAlertaOperaciones() {
  if (!sonidoAlertasOperacionesActivo()) return;
  const contexto = obtenerContextoAudioAlertasOperaciones();
  if (!contexto || contexto.state !== "running") {
    sonidoAlertaOperacionPendiente = true;
    return;
  }

  sonidoAlertaOperacionPendiente = false;
  const inicio = contexto.currentTime + 0.02;
  emitirTonoAlertaOperacion(contexto, 740, inicio, 0.16);
  emitirTonoAlertaOperacion(contexto, 988, inicio + 0.17, 0.22);
}

async function habilitarSonidoAlertasOperaciones() {
  if (!sonidoAlertasOperacionesActivo()) return;
  const contexto = obtenerContextoAudioAlertasOperaciones();
  if (!contexto) return;
  try {
    if (contexto.state === "suspended") await contexto.resume();
    if (sonidoAlertaOperacionPendiente) reproducirSonidoAlertaOperaciones();
  } catch {
    // El navegador volverá a intentarlo en la siguiente interacción.
  }
}

function actualizarBotonSonidoAlertasOperaciones() {
  const boton = document.getElementById("boton-sonido-alertas-operaciones");
  if (!boton) return;
  const activo = sonidoAlertasOperacionesActivo();
  boton.textContent = activo ? "🔊" : "🔇";
  boton.setAttribute("aria-label", activo ? "Silenciar alertas" : "Activar sonido de alertas");
  boton.title = activo ? "Silenciar alertas" : "Activar sonido de alertas";
}

function alternarSonidoAlertasOperaciones() {
  const activar = !sonidoAlertasOperacionesActivo();
  localStorage.setItem(
    "loginworld_sonido_alertas",
    activar ? "activo" : "silenciado"
  );
  if (!activar) sonidoAlertaOperacionPendiente = false;
  actualizarBotonSonidoAlertasOperaciones();
  if (activar) {
    sonidoAlertaOperacionPendiente = true;
    habilitarSonidoAlertasOperaciones();
  }
}

function usuarioRecibeAlertasOperaciones() {
  return ["DEVELOPER", "ADMIN", "OPERACIONES", "JEFE_OPERACIONES"].includes(
    String(usuarioActual?.rol || "").toUpperCase()
  );
}

function fechaHoraAlertaOperaciones(valor) {
  if (!valor) return "";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "";
  return new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(fecha);
}

function htmlAlertaOperacion(alerta, { compacta = false } = {}) {
  const cotizacion = alerta.cotizacion || {};
  const orden =
    cotizacion.numero_orden_servicio ||
    cotizacion.numero_cotizacion ||
    "Cotización aceptada";
  const cliente = cotizacion.cliente?.razon_social || "Cliente por confirmar";

  return `
    <article class="alerta-operacion ${alerta.leida ? "alerta-operacion--leida" : ""}">
      <span class="alerta-operacion__marca" aria-hidden="true"></span>
      <div class="alerta-operacion__contenido">
        <div class="alerta-operacion__cabecera">
          <strong>${esc(orden)}</strong>
          <time>${esc(fechaHoraAlertaOperaciones(alerta.fecha_evento))}</time>
        </div>
        <p>${esc(cliente)}</p>
        ${compacta ? "" : `<small>${esc(alerta.mensaje || "Lista para iniciar Operaciones.")}</small>`}
      </div>
      <button
        type="button"
        data-alerta-id="${esc(alerta._id)}"
        data-cotizacion-id="${esc(cotizacion._id || "")}"
        data-orden-servicio="${esc(cotizacion.numero_orden_servicio || "")}"
        onclick="atenderAlertaOperacion(this)"
      >
        Atender
      </button>
    </article>
  `;
}

function renderAlertasOperaciones() {
  const centro = document.getElementById("centro-alertas-operaciones");
  if (centro) centro.hidden = !usuarioRecibeAlertasOperaciones();
  actualizarBotonSonidoAlertasOperaciones();

  const noLeidas = alertasOperacionesCache.filter((alerta) => !alerta.leida).length;
  const contador = document.getElementById("contador-alertas-operaciones");
  if (contador) {
    contador.textContent = noLeidas > 99 ? "99+" : String(noLeidas);
    contador.hidden = noLeidas === 0;
  }

  const lista = document.getElementById("lista-alertas-operaciones");
  if (lista) {
    lista.innerHTML = alertasOperacionesCache.length
      ? alertasOperacionesCache
          .map((alerta) => htmlAlertaOperacion(alerta, { compacta: true }))
          .join("")
      : `
        <div class="alertas-panel__vacio">
          <span aria-hidden="true">✓</span>
          <strong>Todo al día</strong>
          <p>No hay cotizaciones aceptadas pendientes de iniciar.</p>
        </div>
      `;
  }

  const modulo = document.getElementById("alertas-operaciones-modulo");
  if (modulo) {
    modulo.hidden = alertasOperacionesCache.length === 0;
    modulo.innerHTML = alertasOperacionesCache.length
      ? `
        <header>
          <div>
            <span class="eyebrow">NUEVAS COTIZACIONES ACEPTADAS</span>
            <h3>Servicios listos para iniciar</h3>
            <p>Revise la cotización y continúe con el registro operativo.</p>
          </div>
          <span class="alertas-operaciones-modulo__total">
            ${alertasOperacionesCache.length}
            ${alertasOperacionesCache.length === 1 ? "pendiente" : "pendientes"}
          </span>
        </header>
        <div class="alertas-operaciones-modulo__lista">
          ${alertasOperacionesCache
            .map((alerta) => htmlAlertaOperacion(alerta))
            .join("")}
        </div>
      `
      : "";
  }
}

async function cargarAlertasOperaciones() {
  if (!usuarioRecibeAlertasOperaciones()) return [];

  try {
    const resultado = await api("/api/alertas");
    const alertasRecibidas = Array.isArray(resultado?.alertas)
      ? resultado.alertas
      : [];
    const alertasNuevas = registrarAlertasOperacionesParaSonido(
      alertasRecibidas
    );
    alertasOperacionesCache = alertasRecibidas;
    renderAlertasOperaciones();
    if (alertasNuevas > 0) reproducirSonidoAlertaOperaciones();
    return alertasOperacionesCache;
  } catch (error) {
    const lista = document.getElementById("lista-alertas-operaciones");
    if (lista) {
      lista.innerHTML = `
        <p class="alertas-panel__vacio">
          No se pudieron actualizar las alertas. ${esc(error.message)}
        </p>
      `;
    }
    return [];
  }
}

function alternarPanelAlertasOperaciones(event) {
  event?.stopPropagation();
  const panel = document.getElementById("panel-alertas-operaciones");
  const boton = document.getElementById("boton-alertas-operaciones");
  if (!panel || !boton) return;
  const abrir = panel.hidden;
  panel.hidden = !abrir;
  boton.setAttribute("aria-expanded", String(abrir));
  if (abrir) cargarAlertasOperaciones();
}

function cerrarPanelAlertasOperaciones() {
  const panel = document.getElementById("panel-alertas-operaciones");
  const boton = document.getElementById("boton-alertas-operaciones");
  if (panel) panel.hidden = true;
  boton?.setAttribute("aria-expanded", "false");
}

async function marcarAlertaOperacionLeida(alertaId) {
  const alerta = alertasOperacionesCache.find(
    (item) => String(item._id) === String(alertaId)
  );
  if (!alerta || alerta.leida) return;

  await api(`/api/alertas/${encodeURIComponent(alertaId)}/leida`, {
    method: "PATCH",
  });
  alerta.leida = true;
  renderAlertasOperaciones();
}

async function atenderAlertaOperacion(boton) {
  const alertaId = boton?.dataset.alertaId;
  const ordenServicio = boton?.dataset.ordenServicio;
  if (!alertaId) return;

  boton.disabled = true;
  try {
    await marcarAlertaOperacionLeida(alertaId);
    cerrarPanelAlertasOperaciones();
    await mostrarModulo("operaciones");

    const selector = document.getElementById("op_orden_servicio");
    if (selector && ordenServicio) {
      selector.value = ordenServicio;
      selector.dispatchEvent(new Event("change", { bubbles: true }));
      selector.scrollIntoView({ behavior: "smooth", block: "center" });
      selector.focus({ preventScroll: true });
    }
  } catch (error) {
    alert(`❌ ${error.message}`);
  } finally {
    if (boton?.isConnected) boton.disabled = false;
  }
}

function detenerAlertasOperaciones() {
  if (temporizadorAlertasOperaciones) {
    window.clearInterval(temporizadorAlertasOperaciones);
    temporizadorAlertasOperaciones = null;
  }
}

function inicializarAlertasOperaciones() {
  detenerAlertasOperaciones();
  if (!usuarioRecibeAlertasOperaciones()) return;

  const centro = document.getElementById("centro-alertas-operaciones");
  if (centro) centro.hidden = false;
  cargarAlertasOperaciones();
  temporizadorAlertasOperaciones = window.setInterval(
    cargarAlertasOperaciones,
    45000
  );
}

document.addEventListener("click", (event) => {
  if (!event.target.closest?.(".alertas-centro")) {
    cerrarPanelAlertasOperaciones();
  }
});

document.addEventListener("pointerdown", habilitarSonidoAlertasOperaciones, {
  passive: true,
});
document.addEventListener("keydown", habilitarSonidoAlertasOperaciones);
