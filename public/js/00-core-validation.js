// public/js/00-core-validation.js

// ================================================================
// LOGIN WORLD - BASE TRANSVERSAL
// Estado global, permisos, validación y helpers compartidos
// ================================================================

let usuarioActual = null;
let entidadesCache = [];
let solicitantesCotizacionCache = [];
let solicitanteCotizacionActivoIndex = -1;
let trabajadorEditandoId = null;
let solicitanteEditandoId = null;
let solicitantesRegistrosCache = [];
let puntosPartidaCache = [];
let registroRapidoContexto = "";
let registroRapidoCatalogos = {
  clientes: [],
  proveedores: [],
};

let cotizacionEditandoId = null;

//Esta parte pertenece a la carga de cotizaciones//
let cotizacionesOperacionCache = [];
let proveedoresOperacionCache = [];
let operacionEditandoId = null;
let operacionesGuiasCache = [];
let guiaRemisionEditandoId = null;
let catalogoUbigeosCache = [];
let ubigeoEmisorPredeterminado = "";
let direccionEmisorPredeterminada = "";
let operacionesPreliquidacionCache = [];
let preliquidacionesCache = [];
let preliquidacionEditandoId = null;
let preliquidacionesFacturacionCache = [];
let facturasSimuladasCache = [];
let facturaEditandoId = null;
let configuracionNubefactCache = null;
let reporteBICache = null;
let reporteCreditoCache = { resumen: {}, cuentas: [] };
let resumenServiciosInicioCache = [];
let conductoresCache = [];
let unidadesCache = [];
let subproveedoresCache = [];
let proveedoresMaestrosCache = [];
let proveedorCatalogosOperacionActivoId = "";
let conductorEditandoId = null;
let unidadEditandoId = null;
//Fin de parte modificada//

const PERMISO_MODULO = Object.freeze({
  inicio: "INICIO_VER",
  servicios: "SERVICIOS_VER",
  entidades: "ENTIDADES_CREAR",
  "tabla-registros": "ENTIDADES_VER",
  cotizaciones: "COTIZACIONES_VER",
  operaciones: "OPERACIONES_VER",
  "guias-remision": "GUIAS_VER",
  preliquidacion: "PRELIQUIDACIONES_VER",
  finanzas: "FACTURACION_VER",
  cobros: "COBROS_VER",
  'pagos-proveedores': 'PAGOS_PROVEEDORES_VER',
  'bot-cobranza': 'BOT_COBRANZA_VER',
  bi: "BI_VER",
  'resumen-financiero':'RESUMEN_FINANCIERO_VER',
  "reportes-credito": "BI_VER",
  usuarios: "USUARIOS_GESTIONAR",
  mantenimiento: "HERRAMIENTAS_DEVELOPER",
  auditoria: "AUDITORIA_VER",
});

function tienePermiso(permiso) {
  return Boolean(
    permiso &&
    Array.isArray(usuarioActual?.permisos) &&
    usuarioActual.permisos.includes(permiso)
  );
}

function puedeVerModulo(nombre) {
  if (usuarioActual?.rol === "VENDEDOR" && nombre === "entidades") {
    return false;
  }
  if (
    usuarioActual?.rol === "JEFE_OPERACIONES" &&
    ["entidades", "tabla-registros"].includes(nombre)
  ) {
    return false;
  }
  const permiso = PERMISO_MODULO[nombre];
  return !permiso || tienePermiso(permiso);
}


//Esta parte fue modificada//
// Guardamos en memoria la plantilla HTML de Cotizaciones antes de que
// renderizarDashboard() reemplace el contenido del <body>.
let templateCotizacionesHTML = "";
//Fin de parte modificada//

const esc = (valor = "") => String(valor)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#039;");

// ================================================================
// VALIDACION TRANSVERSAL DE CAMPOS OBLIGATORIOS
// ================================================================

let campoInvalidoPendiente = null;
let avisoValidacionProgramado = false;
let temporizadorAvisoValidacion = null;

function etiquetaCampo(campo) {
  if (!campo) return "este campo";

  let etiqueta = campo.getAttribute("data-etiqueta-validacion") || "";

  if (campo.id) {
    etiqueta = document.querySelector(`label[for="${campo.id}"]`)?.textContent || "";
  }

  if (!etiqueta) {
    const grupo = campo.closest(
      ".form-field, .maestro-form__field-group, .registro-rapido-campo"
    );
    etiqueta = grupo?.querySelector("label, .maestro-form__label")?.textContent || "";
  }

  if (!etiqueta) {
    const contenedor = campo.closest("label");
    etiqueta = contenedor?.querySelector(":scope > span")?.textContent ||
      contenedor?.textContent || "";
  }

  if (!etiqueta) {
    etiqueta = campo.getAttribute("aria-label") ||
      campo.getAttribute("placeholder") ||
      campo.name ||
      "este campo";
  }

  return etiqueta.replace(/\s+/g, " ").replace(/\s*\*\s*$/, "").trim();
}

function grupoVisualCampo(campo) {
  return campo?.closest(
    ".form-field, .maestro-form__field-group, .registro-rapido-campo, " +
    ".operacion-incidencia__campo, .operacion-incidencia__descripcion, label"
  ) || campo;
}

function actualizarPasoFormulario(campo) {
  const formulario = campo?.closest("form");
  const seccion = campo?.closest("details");
  if (!formulario || !seccion) return;

  const configuraciones = [
    [".cotizacion-section", ".cotizacion-flujo__item"],
    [".operacion-bloque", ".operacion-flujo__item"],
  ];

  configuraciones.some(([selectorSeccion, selectorPaso]) => {
    if (!seccion.matches(selectorSeccion)) return false;

    const secciones = [...formulario.querySelectorAll(selectorSeccion)];
    const raizVisual = formulario.closest(".module-page, .maestro-form") || formulario;
    const pasos = [...raizVisual.querySelectorAll(selectorPaso)];
    const indice = secciones.indexOf(seccion);

    pasos.forEach((paso, posicion) => {
      paso.classList.toggle(`${selectorPaso.slice(1)}--active`, posicion === indice);
    });

    return true;
  });
}

function revelarCampo(campo) {
  if (!campo) return;

  let ancestro = campo.parentElement;
  while (ancestro) {
    if (ancestro.tagName === "DETAILS") ancestro.open = true;
    ancestro = ancestro.parentElement;
  }

  actualizarPasoFormulario(campo);

  const grupo = grupoVisualCampo(campo);
  grupo?.classList.add("campo-obligatorio-invalido");
  campo.setAttribute("aria-invalid", "true");

  window.requestAnimationFrame(() => {
    grupo?.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => campo.focus({ preventScroll: true }), 280);
  });
}

function cerrarAlertaValidacion() {
  document.getElementById("alerta-validacion-obligatorios")?.remove();
  window.clearTimeout(temporizadorAvisoValidacion);
  temporizadorAvisoValidacion = null;
}

function mostrarAlertaValidacion(mensaje, campo) {
  cerrarAlertaValidacion();

  const aviso = document.createElement("div");
  aviso.id = "alerta-validacion-obligatorios";
  aviso.className = "alerta-validacion-obligatorios";
  aviso.setAttribute("role", "alert");
  aviso.setAttribute("aria-live", "assertive");
  aviso.innerHTML = `
    <span class="alerta-validacion-obligatorios__icono" aria-hidden="true">!</span>
    <div>
      <strong>Falta completar información</strong>
      <p></p>
    </div>
    <button type="button" aria-label="Cerrar alerta">×</button>
  `;
  aviso.querySelector("p").textContent = mensaje;
  aviso.querySelector("button").addEventListener("click", cerrarAlertaValidacion);
  document.body.appendChild(aviso);

  revelarCampo(campo);
  temporizadorAvisoValidacion = window.setTimeout(cerrarAlertaValidacion, 8000);
}

function mensajeValidacionCampo(campo) {
  const nombre = etiquetaCampo(campo);
  const validez = campo.validity;

  if (validez?.valueMissing) return `Completa “${nombre}” para continuar.`;
  if (validez?.typeMismatch && campo.type === "email") {
    return `Ingresa un correo electrónico válido en “${nombre}”.`;
  }
  if (validez?.patternMismatch || validez?.tooShort || validez?.tooLong) {
    return `Revisa el formato solicitado para “${nombre}”.`;
  }
  if (validez?.rangeUnderflow || validez?.rangeOverflow || validez?.stepMismatch) {
    return `Ingresa un valor permitido en “${nombre}”.`;
  }

  return `Revisa “${nombre}” antes de continuar.`;
}

function alertarCampo(campoOId, mensaje) {
  const campo = typeof campoOId === "string"
    ? document.getElementById(campoOId)
    : campoOId;

  mostrarAlertaValidacion(mensaje || mensajeValidacionCampo(campo), campo);
  return false;
}

document.addEventListener("invalid", (event) => {
  const campo = event.target;
  if (!(campo instanceof HTMLInputElement) &&
      !(campo instanceof HTMLSelectElement) &&
      !(campo instanceof HTMLTextAreaElement)) return;

  event.preventDefault();
  if (!campoInvalidoPendiente) campoInvalidoPendiente = campo;

  if (avisoValidacionProgramado) return;
  avisoValidacionProgramado = true;

  window.setTimeout(() => {
    const primero = campoInvalidoPendiente;
    campoInvalidoPendiente = null;
    avisoValidacionProgramado = false;
    if (primero?.isConnected) {
      mostrarAlertaValidacion(mensajeValidacionCampo(primero), primero);
    }
  }, 0);
}, true);

document.addEventListener("submit", (event) => {
  const formulario = event.target;
  if (!(formulario instanceof HTMLFormElement)) return;

  const campoSoloConEspacios = [...formulario.querySelectorAll("[required]")]
    .find((campo) => {
      // :disabled incluye campos deshabilitados por su fieldset (p. ej.,
      // el motivo de reversión cuando se está registrando un cobro).
      if (campo.matches(":disabled") || campo.type === "checkbox" || campo.type === "radio") {
        return false;
      }
      return typeof campo.value === "string" && campo.value.trim() === "";
    });

  if (!campoSoloConEspacios) return;

  event.preventDefault();
  event.stopImmediatePropagation();
  alertarCampo(
    campoSoloConEspacios,
    `Completa “${etiquetaCampo(campoSoloConEspacios)}” para continuar.`
  );
}, true);

function limpiarMarcaValidacion(event) {
  const campo = event.target;
  if (!campo?.matches?.("input, select, textarea") || !campo.validity?.valid) return;

  campo.removeAttribute("aria-invalid");
  grupoVisualCampo(campo)?.classList.remove("campo-obligatorio-invalido");
}

document.addEventListener("input", limpiarMarcaValidacion, true);
document.addEventListener("change", limpiarMarcaValidacion, true);

function moneda(valor) {
  const numero = Number(valor || 0);

  return new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
    minimumFractionDigits: 2,
  }).format(numero);
}

function fechaCorta(valor) {
  if (!valor) return "---";

  return new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(valor));
}

async function api(url, opciones = {}) {
  const token = sessionStorage.getItem("loginworld_token");
  const respuesta = await fetch(url, {
    ...opciones,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(opciones.headers || {}),
    },
  });

  const contenido = await respuesta.json().catch(() => ({}));

  if (!respuesta.ok) {
    throw Object.assign(new Error(
      contenido.mensaje || "No fue posible completar la operación"
    ), { status: respuesta.status, guiaRegistrada: contenido.guia_registrada });
  }

  return contenido;
}

async function cargarEstadoConfiguracionSunat(canal, elementoId) {
  const contenedor = document.getElementById(elementoId);
  if (!contenedor) return;
  try {
    const estado = await api("/api/sunat/configuracion");
    const datos = estado[canal];
    const etiquetaModo = estado.modo === "produccion" ? "PRODUCCIÓN" : "BETA";
    if (canal === "gre" && estado.modo === "beta") {
      const titulo = document.querySelector("#form-gre-transportista h2");
      const descripcion = document.querySelector("#form-gre-transportista .guia-form__header p");
      const botonPreparar = document.getElementById("btn-emitir-gre-transportista");
      if (titulo) titulo.textContent = "Preparar GRE Transportista";
      if (descripcion) descripcion.textContent = "Prepare la guía y luego envíela mediante Nubefact o el canal SUNAT directo cuando esté habilitado.";
      if (botonPreparar) botonPreparar.textContent = "PREPARAR GRE TRANSPORTISTA";
      contenedor.innerHTML = "<strong>Canal SUNAT directo desactivado en beta</strong>";
      return;
    }
    contenedor.innerHTML = datos?.lista
      ? `<strong>Configuración SUNAT ${esc(etiquetaModo)} completa</strong>${canal === "factura" && estado.modo === "beta" ? "" : `<span>Serie ${esc(estado.series?.[canal === "gre" ? "gre_transportista" : "factura"] || "")}</span>`}`
      : `<strong>SUNAT pendiente de vinculación</strong><span>Complete en el servidor: ${esc((datos?.faltantes || []).join(", "))}.</span>`;
  } catch (error) {
    contenedor.innerHTML = `<strong>No se pudo verificar SUNAT</strong><span>${esc(error.message)}</span>`;
  }
}

async function cargarEstadoConfiguracionNubefact(elementoId, listadoId) {
  const contenedor = document.getElementById(elementoId);
  if (!contenedor) return null;
  const accesoListado = `<a class="nubefact-acceso-listado" href="#${esc(listadoId)}">Ir a validación SUNAT</a>`;
  configuracionNubefactCache = null;
  contenedor.hidden = false;
  try {
    const estado = await api("/api/nubefact/configuracion");
    configuracionNubefactCache = estado;
    const modo = estado.modo === "produccion" ? "PRODUCCIÓN" : "DEMO";
    contenedor.classList.toggle("integracion-lista", Boolean(estado.lista));
    const mensaje = estado.lista
      ? `<strong>Nubefact ${esc(modo)} configurado</strong><span>Factura ${esc(estado.series?.factura || "-")} · GRE ${esc(estado.series?.gre_transportista || "-")}</span>`
      : `<strong>Nubefact pendiente de configuración</strong><span>Revise en el servidor: ${esc((estado.faltantes || []).join(", "))}.</span>`;
    contenedor.innerHTML = mensaje + accesoListado;
    return estado;
  } catch (error) {
    configuracionNubefactCache = null;
    contenedor.classList.remove("integracion-lista");
    contenedor.innerHTML = `<strong>No se pudo verificar Nubefact</strong><span>${esc(error.message)}</span>${accesoListado}`;
    return null;
  }
}

function htmlAccionesNubefact(documento, { id, permiso, enviar, consultar, mostrarControles = false }) {
  const admiteEnvio = ["SIMULADA", "BORRADOR", "ERROR"].includes(documento.estado) &&
    !documento.sunat?.enviado_en;
  const admiteConsulta = Boolean(documento.nubefact?.enviado_en) &&
    (mostrarControles || ["ENVIANDO", "INCIERTO", "ERROR", "ACEPTADA", "OBSERVADA", "RECHAZADA"].includes(documento.estado));
  if (!mostrarControles && !admiteEnvio && !admiteConsulta) return "";

  const modoDocumento = documento.nubefact?.modo;
  let bloqueo = "";
  if (!configuracionNubefactCache?.lista) {
    bloqueo = "Revise la configuración de Nubefact.";
  } else if (modoDocumento && modoDocumento !== configuracionNubefactCache.modo) {
    bloqueo = `Este documento corresponde al ambiente ${modoDocumento}.`;
  }
  const motivoEnvio = admiteEnvio && !tienePermiso(permiso) ? "Se requiere permiso de emisión." : "";
  const motivo = bloqueo || motivoEnvio;
  return `
    ${(admiteEnvio || mostrarControles) ? `<button type="button" class="maestro-listado__btn-action nubefact-action" ${!admiteEnvio || motivo ? "disabled" : `onclick="${enviar}('${esc(id)}')"`}>Enviar vía Nubefact</button>` : ""}
    ${(admiteConsulta || mostrarControles) ? `<button type="button" class="maestro-listado__btn-action" ${!admiteConsulta || bloqueo ? "disabled" : `onclick="${consultar}('${esc(id)}')"`}>Consultar estado</button>` : ""}
    ${motivo ? `<small class="nubefact-validacion__detalle">${esc(motivo)}</small>` : ""}
  `;
}

function abrirEnlaceNubefactSeguro(enlace) {
  try {
    const url = new URL(String(enlace || ""));
    if (url.protocol !== "https:" || url.username || url.password) {
      throw new Error("El enlace entregado por Nubefact no es seguro.");
    }
    const ventana = window.open(url.toString(), "_blank", "noopener,noreferrer");
    if (ventana) ventana.opener = null;
  } catch (error) {
    alert(`❌ ${error.message || "Nubefact todavía no entregó este archivo."}`);
  }
}


function cerrarRegistroRapido() {
  document.getElementById("registro-rapido-modal")?.remove();
  document.body.classList.remove("registro-rapido-abierto");
  registroRapidoContexto = "";
}


function opcionesRegistroRapido(registros, seleccionado = "") {
  return registros.map((registro) => `
    <option
      value="${esc(registro._id)}"
      ${String(registro._id) === String(seleccionado) ? "selected" : ""}
    >
      ${esc(registro.documento || "")} · ${esc(registro.razon_social || "")}
    </option>
  `).join("");
}


function clienteSugeridoRegistroRapido() {
  const clienteCotizacion = document.getElementById("cot_cliente")?.value;
  if (clienteCotizacion) return clienteCotizacion;

  const cotizacion = typeof cotizacionSeleccionadaOperacion === "function"
    ? cotizacionSeleccionadaOperacion()
    : null;

  return cotizacion?.cliente?._id || cotizacion?.cliente || "";
}


function proveedorSugeridoRegistroRapido() {
  const proveedorOperacion = typeof proveedorActivoCatalogosOperacion === "function"
    ? proveedorActivoCatalogosOperacion()
    : "";

  return proveedorOperacion ||
    document.getElementById("cot_proveedor")?.value || "";
}


function formularioRegistroRapido(tipo) {
  const clienteSugerido = clienteSugeridoRegistroRapido();
  const proveedorSugerido = proveedorSugeridoRegistroRapido();

  if (tipo === "ALMACEN") {
    return `
      <form class="registro-rapido-form" onsubmit="guardarRegistroRapido(event, 'ALMACEN')">
        <div class="registro-rapido-grid">
          <label class="registro-rapido-campo">
            <span>Nombre del almacén *</span>
            <input id="rr_alm_nombre" maxlength="150" placeholder="Ej. Almacén Callao" required autofocus>
          </label>
          <label class="registro-rapido-campo">
            <span>Dirección del almacén *</span>
            <input id="rr_alm_ubicacion" maxlength="250" placeholder="Ej. Av. Néstor Gambetta 123, Callao" required>
          </label>
        </div>
        ${accionesFormularioRegistroRapido("GUARDAR ALMACÉN")}
      </form>
    `;
  }

  if (tipo === "SOLICITANTE") {
    return `
      <form class="registro-rapido-form" onsubmit="guardarRegistroRapido(event, 'SOLICITANTE')">
        <div class="registro-rapido-grid">
          <label class="registro-rapido-campo registro-rapido-campo--ancho">
            <span>Razón social del cliente *</span>
            <select id="rr_sol_cliente" required>
              <option value="">Seleccione un cliente</option>
              ${opcionesRegistroRapido(registroRapidoCatalogos.clientes, clienteSugerido)}
            </select>
          </label>
          <label class="registro-rapido-campo">
            <span>Nombre completo *</span>
            <input id="rr_sol_nombre" maxlength="150" required autofocus>
          </label>
          <label class="registro-rapido-campo">
            <span>DNI (opcional)</span>
            <input id="rr_sol_dni" maxlength="8" inputmode="numeric" pattern="[0-9]{8}" oninput="this.value = this.value.replace(/[^0-9]/g, '')">
          </label>
          <label class="registro-rapido-campo">
            <span>Teléfono *</span>
            <input id="rr_sol_telefono" type="tel" required>
          </label>
          <label class="registro-rapido-campo">
            <span>Correo electrónico *</span>
            <input id="rr_sol_correo" type="email" required>
          </label>
        </div>
        ${accionesFormularioRegistroRapido("GUARDAR SOLICITANTE")}
      </form>
    `;
  }

  if (tipo === "UNIDAD") {
    return `
      <form class="registro-rapido-form" onsubmit="guardarRegistroRapido(event, 'UNIDAD')">
        <div class="registro-rapido-grid">
          <label class="registro-rapido-campo registro-rapido-campo--ancho">
            <span>Proveedor o subproveedor *</span>
            <select id="rr_uni_proveedor" required>
              <option value="">Seleccione una razón social</option>
              ${opcionesRegistroRapido(registroRapidoCatalogos.proveedores, proveedorSugerido)}
            </select>
          </label>
          <label class="registro-rapido-campo">
            <span>Placa del tracto *</span>
            <input id="rr_uni_placa" maxlength="20" required autofocus>
          </label>
          <label class="registro-rapido-campo">
            <span>Placa de la carreta</span>
            <input id="rr_uni_carreta" maxlength="20">
          </label>
          <label class="registro-rapido-campo">
            <span>Tipo de unidad *</span>
            <input id="rr_uni_tipo" placeholder="Ej. Camión / Furgón" required>
          </label>
          <label class="registro-rapido-campo">
            <span>Marca</span>
            <input id="rr_uni_marca">
          </label>
          <label class="registro-rapido-campo">
            <span>Modelo</span>
            <input id="rr_uni_modelo">
          </label>
          <label class="registro-rapido-campo">
            <span>Color</span>
            <input id="rr_uni_color">
          </label>
          <label class="registro-rapido-campo">
            <span>Registro MTC</span>
            <input id="rr_uni_mtc">
          </label>
          <label class="registro-rapido-check">
            <input id="rr_uni_gps" type="checkbox">
            <span>Monitoreo GPS habilitado</span>
          </label>
        </div>
        ${accionesFormularioRegistroRapido("GUARDAR UNIDAD")}
      </form>
    `;
  }

  if (tipo === "CONDUCTOR") {
    return `
      <form class="registro-rapido-form" onsubmit="guardarRegistroRapido(event, 'CONDUCTOR')">
        <div class="registro-rapido-grid">
          <label class="registro-rapido-campo registro-rapido-campo--ancho"><span>Proveedor o subproveedor *</span>
            <select id="rr_con_proveedor" required><option value="">Seleccione una razón social</option>
              ${opcionesRegistroRapido(registroRapidoCatalogos.proveedores, proveedorSugerido)}</select></label>
          <label class="registro-rapido-campo"><span>Nombre completo *</span><input id="rr_con_nombre" maxlength="150" required autofocus></label>
          <label class="registro-rapido-campo"><span>Nombres para GRE *</span><input id="rr_con_nombres" required></label>
          <label class="registro-rapido-campo"><span>Apellidos para GRE *</span><input id="rr_con_apellidos" required></label>
          <label class="registro-rapido-campo"><span>DNI / Documento *</span><input id="rr_con_documento" required></label>
          <label class="registro-rapido-campo"><span>Licencia *</span><input id="rr_con_licencia" required></label>
          <label class="registro-rapido-campo"><span>Celular</span><input id="rr_con_telefono" type="tel"></label>
        </div>
        ${accionesFormularioRegistroRapido("GUARDAR CONDUCTOR")}
      </form>
    `;
  }

  return `
    <form class="registro-rapido-form" onsubmit="guardarRegistroRapido(event, '${tipo === "PROVEEDOR" ? "PROVEEDOR" : "CLIENTE"}')">
      <div class="registro-rapido-grid">
        <label class="registro-rapido-campo">
          <span>RUC *</span>
          <div class="registro-rapido-consulta-ruc">
            <input
              id="rr_cli_ruc"
              inputmode="numeric"
              minlength="11"
              maxlength="11"
              pattern="[0-9]{11}"
              oninput="this.value = this.value.replace(/[^0-9]/g, ''); limpiarResultadoSunatRegistroRapidoSiCambio()"
              required
              autofocus
            >
            <button
              id="rr_cli_buscar_sunat"
              type="button"
              onclick="consultarSunatRegistroRapido()"
            >
              BUSCAR
            </button>
          </div>
          <small id="rr_cli_sunat_estado" class="consulta-sunat-estado" aria-live="polite">
            Consulte el RUC para completar los datos automáticamente.
          </small>
        </label>
        <label class="registro-rapido-campo">
          <span>Nombre o razón social *</span>
          <input id="rr_cli_nombre" maxlength="180" required>
        </label>
        <label class="registro-rapido-campo registro-rapido-campo--ancho">
          <span>Dirección fiscal</span>
          <input id="rr_cli_direccion" maxlength="250">
        </label>
        ${tipo === "CLIENTE" ? `<label class="registro-rapido-campo">
          <span>Condición de pago *</span>
          <select id="rr_cli_condicion" onchange="actualizarCreditoRegistroRapido()" required>
            <option value="CONTADO">Contado</option>
            <option value="CREDITO">Crédito</option>
          </select>
        </label>
        <label class="registro-rapido-campo" id="rr_cli_credito_grupo" hidden>
          <span>Días de crédito *</span>
          <input id="rr_cli_credito" type="number" min="1" step="1">
        </label>` : ""}
      </div>
      ${accionesFormularioRegistroRapido(tipo === "PROVEEDOR" ? "GUARDAR PROVEEDOR" : "GUARDAR CLIENTE")}
    </form>
  `;
}


function accionesFormularioRegistroRapido(etiqueta) {
  return `
    <div class="registro-rapido-acciones">
      <button type="button" class="registro-rapido-cancelar" onclick="cerrarRegistroRapido()">
        Cancelar
      </button>
      <button type="submit" class="registro-rapido-guardar">
        ${etiqueta}
      </button>
    </div>
  `;
}


function cambiarTipoRegistroRapido(tipo) {
  const contenido = document.getElementById("registro-rapido-contenido");
  if (!contenido) return;

  const tiposDisponibles = ["CLIENTE", "PROVEEDOR", "SOLICITANTE", "CONDUCTOR", "UNIDAD", "ALMACEN"];
  const tipoSeguro = tiposDisponibles.includes(tipo) ? tipo : "CLIENTE";

  contenido.innerHTML = formularioRegistroRapido(tipoSeguro);
  actualizarCreditoRegistroRapido();
  contenido.querySelector("[autofocus]")?.focus();
}


function actualizarCreditoRegistroRapido() {
  const condicion = document.getElementById("rr_cli_condicion")?.value;
  const grupo = document.getElementById("rr_cli_credito_grupo");
  const dias = document.getElementById("rr_cli_credito");
  const esCredito = condicion === "CREDITO";

  if (grupo) grupo.hidden = !esCredito;
  if (dias) {
    dias.required = esCredito;
    if (!esCredito) dias.value = "";
  }
}


function limpiarEstadoSunatRegistroRapido() {
  const campoRuc = document.getElementById("rr_cli_ruc");
  const estado = document.getElementById("rr_cli_sunat_estado");

  if (campoRuc) delete campoRuc.dataset.rucConsultado;
  if (estado) {
    estado.className = "consulta-sunat-estado";
    estado.textContent =
      "Consulte el RUC para completar los datos automáticamente.";
  }
}


function limpiarResultadoSunatRegistroRapidoSiCambio() {
  const campoRuc = document.getElementById("rr_cli_ruc");
  const rucConsultado = campoRuc?.dataset.rucConsultado || "";

  if (!rucConsultado || campoRuc?.value === rucConsultado) return;

  const razonSocial = document.getElementById("rr_cli_nombre");
  const direccion = document.getElementById("rr_cli_direccion");
  if (razonSocial) razonSocial.value = "";
  if (direccion) direccion.value = "";
  limpiarEstadoSunatRegistroRapido();
}


function mostrarResultadoConsultaRuc(estado, contribuyente, direccionIngresada) {
  if (!estado) return;

  const tiposPersona = {
    PERSONA_NATURAL: "Persona natural",
    PERSONA_JURIDICA: "Persona jurídica",
  };
  const detalle = [
    tiposPersona[contribuyente.tipo_persona],
    contribuyente.estado,
    contribuyente.condicion,
    contribuyente.actualizado_al ? `actualizado al ${contribuyente.actualizado_al}` : "",
  ].filter(Boolean).join(" · ");
  const estadoActivo = !contribuyente.estado ||
    String(contribuyente.estado).toUpperCase() === "ACTIVO";
  const condicionHabida = !contribuyente.condicion ||
    String(contribuyente.condicion).toUpperCase() === "HABIDO";
  const avisoDireccion = direccionIngresada ? "" : " Puede ingresar la dirección fiscal manualmente.";

  estado.className = estadoActivo && condicionHabida
    ? "consulta-sunat-estado consulta-sunat-estado--exito"
    : "consulta-sunat-estado consulta-sunat-estado--advertencia";
  estado.textContent = (detalle ? `RUC encontrado (${detalle}).` : "RUC encontrado.") +
    avisoDireccion;
}


async function consultarSunatRegistroRapido() {
  const campoRuc = document.getElementById("rr_cli_ruc");
  const ruc = campoRuc?.value.trim() || "";
  const boton = document.getElementById("rr_cli_buscar_sunat");
  const estado = document.getElementById("rr_cli_sunat_estado");

  if (!/^\d{11}$/.test(ruc)) {
    alertarCampo(campoRuc, "Ingresa un RUC de 11 dígitos.");
    return;
  }

  const textoBoton = boton?.textContent;

  try {
    if (boton) {
      boton.disabled = true;
      boton.textContent = "BUSCANDO…";
    }

    if (estado) {
      estado.className = "consulta-sunat-estado consulta-sunat-estado--cargando";
      estado.textContent = "Consultando información tributaria…";
    }

    const contribuyente = await api(`/api/sunat/ruc/${encodeURIComponent(ruc)}`);

    if (campoRuc?.value.trim() !== ruc) return;

    const razonSocial = document.getElementById("rr_cli_nombre");
    const direccion = document.getElementById("rr_cli_direccion");
    if (razonSocial) razonSocial.value = contribuyente.razon_social || "";
    if (direccion && contribuyente.direccion_fiscal) {
      direccion.value = contribuyente.direccion_fiscal;
    }
    campoRuc.dataset.rucConsultado = ruc;

    mostrarResultadoConsultaRuc(estado, contribuyente, direccion?.value);
    razonSocial?.focus();
  } catch (error) {
    if (estado) {
      estado.className = "consulta-sunat-estado consulta-sunat-estado--error";
      estado.textContent = error.message;
    }
    alert(`❌ ${error.message}`);
  } finally {
    if (boton) {
      boton.disabled = false;
      boton.textContent = textoBoton || "BUSCAR";
    }
  }
}


async function cargarCatalogosRegistroRapido() {
  const [clientes, proveedores, subproveedores] = await Promise.all([
    api("/api/entidades?tipo=CLIENTE"),
    api("/api/entidades?tipo=PROVEEDOR"),
    api("/api/entidades?tipo=SUBPROVEEDOR"),
  ]);

  const mapaProveedores = new Map();
  [...proveedores, ...subproveedores].forEach((proveedor) => {
    mapaProveedores.set(proveedor._id, proveedor);
  });

  registroRapidoCatalogos = {
    clientes: Array.isArray(clientes) ? clientes : [],
    proveedores: [...mapaProveedores.values()],
  };
}


async function abrirRegistroRapido(contexto, tipoInicial = "CLIENTE") {
  cerrarRegistroRapido();
  registroRapidoContexto = contexto;

  document.body.insertAdjacentHTML("beforeend", `
    <div
      id="registro-rapido-modal"
      class="registro-rapido-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="registro-rapido-titulo"
      onclick="if (event.target === this) cerrarRegistroRapido()"
    >
      <section class="registro-rapido-panel">
        <header class="registro-rapido-cabecera">
          <div>
            <span>REGISTRO</span>
            <h2 id="registro-rapido-titulo">Agregar ${esc({
              CLIENTE: "cliente",
              PROVEEDOR: "proveedor",
              SOLICITANTE: "solicitante",
              CONDUCTOR: "conductor",
              UNIDAD: "unidad",
              ALMACEN: "almacén",
            }[tipoInicial] || "registro")}</h2>
          </div>
          <button type="button" class="registro-rapido-cerrar" onclick="cerrarRegistroRapido()" aria-label="Cerrar">
            ×
          </button>
        </header>

        <div id="registro-rapido-contenido" class="registro-rapido-contenido">
          <div class="registro-rapido-cargando">Cargando catálogos…</div>
        </div>
      </section>
    </div>
  `);

  document.body.classList.add("registro-rapido-abierto");

  try {
    await cargarCatalogosRegistroRapido();
    cambiarTipoRegistroRapido(tipoInicial);
  } catch (error) {
    const contenido = document.getElementById("registro-rapido-contenido");
    if (contenido) {
      contenido.innerHTML = `
        <div class="registro-rapido-error">
          <strong>No se pudieron cargar los catálogos.</strong>
          <span>${esc(error.message)}</span>
        </div>
      `;
    }
  }
}


function valorRegistroRapido(id) {
  return document.getElementById(id)?.value.trim() || "";
}


function datosRegistroRapido(tipo) {
  if (tipo === "ALMACEN") {
    return {
      url: "/api/almacenes",
      datos: {
        nombre: valorRegistroRapido("rr_alm_nombre"),
        ubicacion: valorRegistroRapido("rr_alm_ubicacion"),
      },
    };
  }

  if (tipo === "CONDUCTOR") {
    return { url: "/api/conductores", datos: {
      proveedor: valorRegistroRapido("rr_con_proveedor"),
      nombre: valorRegistroRapido("rr_con_nombre"),
      nombres: valorRegistroRapido("rr_con_nombres"),
      apellidos: valorRegistroRapido("rr_con_apellidos"),
      documento: valorRegistroRapido("rr_con_documento"),
      licencia: valorRegistroRapido("rr_con_licencia"),
      telefono: valorRegistroRapido("rr_con_telefono"),
    } };
  }
  if (tipo === "SOLICITANTE") {
    return {
      url: "/api/solicitantes",
      datos: {
        cliente: valorRegistroRapido("rr_sol_cliente"),
        nombre: valorRegistroRapido("rr_sol_nombre"),
        dni: valorRegistroRapido("rr_sol_dni"),
        telefono: valorRegistroRapido("rr_sol_telefono"),
        correo: valorRegistroRapido("rr_sol_correo"),
      },
    };
  }

  if (tipo === "UNIDAD") {
    return {
      url: "/api/unidades",
      datos: {
        proveedor: valorRegistroRapido("rr_uni_proveedor"),
        placa: valorRegistroRapido("rr_uni_placa"),
        carreta_placa: valorRegistroRapido("rr_uni_carreta"),
        tipo: valorRegistroRapido("rr_uni_tipo"),
        marca: valorRegistroRapido("rr_uni_marca"),
        modelo: valorRegistroRapido("rr_uni_modelo"),
        color: valorRegistroRapido("rr_uni_color"),
        mtc_registro: valorRegistroRapido("rr_uni_mtc"),
        gps_monitoreo: Boolean(document.getElementById("rr_uni_gps")?.checked),
      },
    };
  }

  const condicionPago = valorRegistroRapido("rr_cli_condicion") || "CONTADO";
  return {
    url: "/api/entidades",
    datos: {
      documento: valorRegistroRapido("rr_cli_ruc"),
      razon_social: valorRegistroRapido("rr_cli_nombre"),
      direccion_fiscal: valorRegistroRapido("rr_cli_direccion"),
      tipo: [tipo === "PROVEEDOR" ? "PROVEEDOR" : "CLIENTE"],
      condicion_pago: condicionPago,
      dias_credito: condicionPago === "CREDITO"
        ? Number(valorRegistroRapido("rr_cli_credito") || 0)
        : 0,
      cuenta_detraccion: "",
      cuentas_bancarias: [],
    },
  };
}


function integrarRegistroRapido(tipo, resultado) {
  if (tipo === "ALMACEN" && resultado.almacen) {
    const almacen = resultado.almacen;
    almacenesCache = almacenesCache.filter((item) => item._id !== almacen._id);
    almacenesCache.push(almacen);
    almacenesCache.sort((a, b) =>
      String(a.nombre || "").localeCompare(String(b.nombre || ""), "es")
    );
    if (typeof renderCatalogosTrayectoCotizacion === "function") {
      renderCatalogosTrayectoCotizacion();
    }
    if (typeof renderCatalogosTrayectoOperacion === "function") {
      renderCatalogosTrayectoOperacion();
    }
  }

  if (tipo === "CONDUCTOR" && resultado.conductor) {
    const conductor = resultado.conductor;
    conductoresCache = conductoresCache.filter((item) => item._id !== conductor._id);
    conductoresCache.push(conductor);
    renderCatalogosOperacion();
    const busqueda = document.getElementById("op_conductor_busqueda");
    if (busqueda) {
      busqueda.value = conductor.nombre || "";
      seleccionarConductorOperacion();
    }
  }
  if (tipo === "PROVEEDOR" && resultado.entidad) {
    const proveedor = resultado.entidad;
    entidadesCache = entidadesCache.filter((item) => item._id !== proveedor._id);
    entidadesCache.push(proveedor);
    const selector = document.getElementById("cot_proveedor");
    if (selector) {
      selector.insertAdjacentHTML("beforeend", `<option value="${esc(proveedor._id)}">${esc(proveedor.documento)} · ${esc(proveedor.razon_social)}</option>`);
      selector.value = proveedor._id;
    }
  }

  if (tipo === "CLIENTE" && resultado.entidad) {
    const cliente = resultado.entidad;
    entidadesCache = entidadesCache.filter((item) => item._id !== cliente._id);
    entidadesCache.push(cliente);

    const selector = document.getElementById("cot_cliente");
    if (selector) {
      selector.insertAdjacentHTML("beforeend", `
        <option value="${esc(cliente._id)}">
          ${esc(cliente.documento)} · ${esc(cliente.razon_social)}
        </option>
      `);
      selector.value = cliente._id;
      sincronizarClienteCotizacion();
    }
  }

  if (tipo === "SOLICITANTE" && resultado.solicitante) {
    const solicitante = resultado.solicitante;
    solicitantesCotizacionCache = solicitantesCotizacionCache
      .filter((item) => item._id !== solicitante._id);
    solicitantesCotizacionCache.push(solicitante);

    const clienteActual = document.getElementById("cot_cliente")?.value || "";
    const clienteSolicitante = solicitante.cliente?._id || solicitante.cliente || "";
    if (clienteActual && String(clienteActual) === String(clienteSolicitante)) {
      seleccionarSolicitanteCotizacion(solicitante._id);
    }
  }

  if (tipo === "UNIDAD" && resultado.unidad) {
    const unidad = resultado.unidad;
    unidadesCache = unidadesCache.filter((item) => item._id !== unidad._id);
    unidadesCache.push(unidad);
    renderCatalogosOperacion();

    const busqueda = document.getElementById("op_unidad_busqueda");
    if (busqueda) {
      busqueda.value = unidad.placa || "";
      seleccionarUnidadOperacion();
    }
  }
}


async function guardarRegistroRapido(event, tipo) {
  event.preventDefault();
  const boton = event.submitter || event.target.querySelector('[type="submit"]');
  const textoOriginal = boton?.textContent;

  try {
    if (boton) {
      boton.disabled = true;
      boton.textContent = "GUARDANDO…";
    }

    const solicitud = datosRegistroRapido(tipo);
    const resultado = await api(solicitud.url, {
      method: "POST",
      body: JSON.stringify(solicitud.datos),
    });

    integrarRegistroRapido(tipo, resultado);
    cerrarRegistroRapido();
    alert(`✅ ${resultado.mensaje || "Registro guardado correctamente."}`);
  } catch (error) {
    alert(`❌ ${error.message}`);
    if (boton) {
      boton.disabled = false;
      boton.textContent = textoOriginal;
    }
  }
}

async function abrirPdfAutenticado(url, descargar = false) {
  const token = sessionStorage.getItem("loginworld_token");
  const ventana = descargar ? null : window.open("", "_blank");

  try {
    const respuesta = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!respuesta.ok) {
      const contenido = await respuesta.json().catch(() => ({}));
      throw new Error(contenido.mensaje || "No fue posible abrir el documento.");
    }

    const archivo = await respuesta.blob();
    const enlaceTemporal = URL.createObjectURL(archivo);

    if (descargar) {
      const enlace = document.createElement("a");
      enlace.href = enlaceTemporal;
      enlace.download = url.includes("/nubefact/")
        ? `${url.split("/").pop() || "archivo"}-nubefact.zip`
        : url.includes("/xml")
        ? "documento.xml"
        : url.includes("/cdr")
          ? "cdr-sunat.zip"
          : "documento.pdf";
      enlace.click();
    } else if (ventana) {
      ventana.location.href = enlaceTemporal;
    }

    window.setTimeout(() => URL.revokeObjectURL(enlaceTemporal), 60000);
  } catch (error) {
    ventana?.close();
    alert(`❌ ${error.message}`);
  }
}
