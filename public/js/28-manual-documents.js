// ================================================================
// DOCUMENTOS MANUALES: FACTURA Y GRE TRANSPORTISTA
// ----------------------------------------------------------------
// Formulario a la izquierda y vista previa a la derecha con el mismo
// formato LoginWorld de los PDF del servidor. Los documentos se guardan
// con origen MANUAL (sin operación) y se envían desde la tabla habitual.
// ================================================================

let docManualEmisorCache = null;
let docManualContactoGre = null;
let docManualCatalogosPromesa = null;
let docManualClientesCache = [];
let docManualConductoresCache = [];
let docManualUnidadesCache = [];
let guiasManualesCache = [];
let facturaManualEditandoId = null;
let guiaManualEditandoId = null;
let docManualVistaPendiente = false;

const DOC_COLORES = {
  azul: "#132238",
  gris: "#5D6775",
  naranja: "#F36F21",
};

// ----------------------------------------------------------------
// UTILIDADES
// ----------------------------------------------------------------

function docValor(id) {
  return (document.getElementById(id)?.value || "").trim();
}

function docNumero(id) {
  const valor = Number(document.getElementById(id)?.value);
  return Number.isFinite(valor) ? valor : 0;
}

function docMarcado(id) {
  return Boolean(document.getElementById(id)?.checked);
}

function docAsignar(id, valor) {
  const campo = document.getElementById(id);
  if (!campo) return;
  if (campo.type === "checkbox") campo.checked = Boolean(valor);
  else campo.value = valor ?? "";
}

function docRedondear(valor) {
  return Math.round((Number(valor || 0) + Number.EPSILON) * 100) / 100;
}

function docTexto(valor, vacio = "-") {
  const limpio = String(valor ?? "").trim();
  return limpio ? esc(limpio) : vacio;
}

function docFechaHoyLima() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date());
}

function docFechaHoraAhoraLima() {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date());
  const p = Object.fromEntries(partes.map(({ type, value }) => [type, value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour === "24" ? "00" : p.hour}:${p.minute}`;
}

// Fecha guardada (UTC) → valor de input en hora de Lima.
function docFechaInputLima(valor, conHora = false) {
  if (!valor) return "";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "";
  const local = new Date(fecha.getTime() - 5 * 3600 * 1000).toISOString();
  return conHora ? local.slice(0, 16) : local.slice(0, 10);
}

// AAAA-MM-DD[THH:mm] → DD/MM/AAAA [hh:mm a. m.]
function docFechaVista(valor, conHora = false) {
  const partes = String(valor || "").match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
  if (!partes) return "-";
  const fecha = `${partes[3]}/${partes[2]}/${partes[1]}`;
  if (!conHora || !partes[4]) return fecha;
  const hora = Number(partes[4]);
  const sufijo = hora >= 12 ? "p. m." : "a. m.";
  return `${fecha} ${String(hora % 12 || 12).padStart(2, "0")}:${partes[5]} ${sufijo}`;
}

function docSumarDias(fechaTexto, dias) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaTexto)) return "";
  const fecha = new Date(`${fechaTexto}T12:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + Math.max(0, Number(dias || 0)));
  return fecha.toISOString().slice(0, 10);
}

function docCodigoUbigeo(valor) {
  return (String(valor || "").match(/^\s*(\d{6})/) || [])[1] || "";
}

function docEtiquetaUbigeo(codigo) {
  const registro = (catalogoUbigeosCache || []).find((item) => item.codigo === codigo);
  return registro
    ? `${registro.codigo} · ${registro.departamento} / ${registro.provincia} / ${registro.distrito}`
    : codigo || "";
}

// Monto en letras (misma regla que facturacionService del servidor).
function docMontoEnLetras(valor) {
  const unidades = ["CERO", "UNO", "DOS", "TRES", "CUATRO", "CINCO", "SEIS", "SIETE", "OCHO", "NUEVE"];
  const especiales = {
    10: "DIEZ", 11: "ONCE", 12: "DOCE", 13: "TRECE", 14: "CATORCE", 15: "QUINCE",
    16: "DIECISEIS", 17: "DIECISIETE", 18: "DIECIOCHO", 19: "DIECINUEVE", 20: "VEINTE",
    21: "VEINTIUNO", 22: "VEINTIDOS", 23: "VEINTITRES", 24: "VEINTICUATRO", 25: "VEINTICINCO",
    26: "VEINTISEIS", 27: "VEINTISIETE", 28: "VEINTIOCHO", 29: "VEINTINUEVE",
  };
  const decenas = { 3: "TREINTA", 4: "CUARENTA", 5: "CINCUENTA", 6: "SESENTA", 7: "SETENTA", 8: "OCHENTA", 9: "NOVENTA" };
  const centenas = { 1: "CIENTO", 2: "DOSCIENTOS", 3: "TRESCIENTOS", 4: "CUATROCIENTOS", 5: "QUINIENTOS", 6: "SEISCIENTOS", 7: "SETECIENTOS", 8: "OCHOCIENTOS", 9: "NOVECIENTOS" };
  const menorMil = (n) => {
    if (n === 0) return "";
    if (n < 10) return unidades[n];
    if (especiales[n]) return especiales[n];
    if (n < 100) return n % 10 ? `${decenas[Math.trunc(n / 10)]} Y ${unidades[n % 10]}` : decenas[n / 10];
    if (n === 100) return "CIEN";
    return n % 100 ? `${centenas[Math.trunc(n / 100)]} ${menorMil(n % 100)}` : centenas[n / 100];
  };
  const entero = (n) => {
    if (n === 0) return "CERO";
    if (n < 1000) return menorMil(n);
    if (n < 1e6) {
      const miles = Math.trunc(n / 1000);
      const prefijo = miles === 1 ? "MIL" : `${entero(miles)} MIL`;
      return n % 1000 ? `${prefijo} ${entero(n % 1000)}` : prefijo;
    }
    if (n < 1e9) {
      const millones = Math.trunc(n / 1e6);
      const prefijo = millones === 1 ? "UN MILLON" : `${entero(millones)} MILLONES`;
      return n % 1e6 ? `${prefijo} ${entero(n % 1e6)}` : prefijo;
    }
    return String(n);
  };
  const monto = docRedondear(valor);
  const parteEntera = Math.trunc(monto);
  const centimos = Math.round((monto - parteEntera) * 100);
  const letras = entero(parteEntera)
    .replace(/\bUNO (?=MIL|MILLON|MILLONES)/g, "UN ")
    .replace(/\bUNO$/g, "UN");
  return `${letras} Y ${String(centimos).padStart(2, "0")}/100 SOLES`;
}

// ----------------------------------------------------------------
// HTML DE CAMPOS
// ----------------------------------------------------------------

function docCampo({ id, etiqueta, tipo = "text", requerido = false, ancho = "", atributos = "", ayuda = "" }) {
  return `
    <div class="maestro-form__field-group doc-campo ${ancho ? `doc-campo--${ancho}` : ""}">
      <label class="maestro-form__label" for="${id}">${esc(etiqueta)}${requerido ? " *" : ""}</label>
      <input id="${id}" class="maestro-form__input" type="${tipo}" ${requerido ? "required" : ""} ${atributos}>
      ${ayuda ? `<small class="doc-campo__ayuda">${esc(ayuda)}</small>` : ""}
    </div>
  `;
}

function docSelect({ id, etiqueta, opciones, requerido = false, ancho = "", atributos = "" }) {
  return `
    <div class="maestro-form__field-group doc-campo ${ancho ? `doc-campo--${ancho}` : ""}">
      <label class="maestro-form__label" for="${id}">${esc(etiqueta)}${requerido ? " *" : ""}</label>
      <select id="${id}" class="maestro-form__select" ${requerido ? "required" : ""} ${atributos}>
        ${opciones.map(([valor, texto]) => `<option value="${esc(valor)}">${esc(texto)}</option>`).join("")}
      </select>
    </div>
  `;
}

function docCheck(id, etiqueta, atributos = "") {
  return `
    <label class="doc-check" for="${id}">
      <input id="${id}" type="checkbox" ${atributos}>
      <span>${esc(etiqueta)}</span>
    </label>
  `;
}

function docSeccion(numero, titulo, contenido, abierta = true) {
  return `
    <details class="doc-seccion" ${abierta ? "open" : ""}>
      <summary>
        <span class="doc-seccion__numero">${String(numero).padStart(2, "0")}</span>
        <span>${esc(titulo)}</span>
      </summary>
      <div class="doc-seccion__contenido">${contenido}</div>
    </details>
  `;
}

function docCampoDocumento(prefijo, etiqueta, { dni = false } = {}) {
  return `
    <div class="maestro-form__field-group doc-campo doc-campo--documento">
      <label class="maestro-form__label" for="${prefijo}_ruc">${esc(etiqueta)} *</label>
      <div class="doc-campo__con-boton">
        <input id="${prefijo}_ruc" class="maestro-form__input" type="text" inputmode="numeric"
          maxlength="11" pattern="${dni ? "\\d{8}|\\d{11}" : "\\d{11}"}" required
          list="doc_lista_clientes" autocomplete="off"
          onchange="completarEntidadDocManual('${prefijo}')">
        <button type="button" class="doc-boton-secundario" onclick="buscarRucDocManual('${prefijo}')">Buscar</button>
      </div>
    </div>
  `;
}

// ----------------------------------------------------------------
// CATÁLOGOS (emisor, clientes, conductores, unidades, ubigeos)
// ----------------------------------------------------------------

function cargarCatalogosDocManual() {
  if (docManualCatalogosPromesa) return docManualCatalogosPromesa;
  docManualCatalogosPromesa = Promise.allSettled([
    api("/api/documentos-manuales/emisor").then((emisor) => { docManualEmisorCache = emisor; }),
    fetch("/datos-contacto-gre.json").then(async (respuesta) => {
      if (respuesta.ok) docManualContactoGre = await respuesta.json();
    }),
    api("/api/entidades?tipo=CLIENTE").then((lista) => { docManualClientesCache = Array.isArray(lista) ? lista : []; }),
    api("/api/conductores").then((lista) => { docManualConductoresCache = Array.isArray(lista) ? lista : []; }),
    api("/api/unidades").then((lista) => { docManualUnidadesCache = Array.isArray(lista) ? lista : []; }),
    catalogoUbigeosCache?.length
      ? Promise.resolve()
      : api("/api/sunat/ubigeos").then((respuesta) => {
        catalogoUbigeosCache = Array.isArray(respuesta.registros) ? respuesta.registros : [];
      }),
  ]).then(() => {
    renderListasDocManual();
    programarVistaDocManual();
  });
  // Si falla todo (por ejemplo, sesión vencida), permite reintentar luego.
  docManualCatalogosPromesa.catch(() => { docManualCatalogosPromesa = null; });
  return docManualCatalogosPromesa;
}

function renderListasDocManual() {
  let contenedor = document.getElementById("doc_listas_manual");
  if (!contenedor) {
    contenedor = document.createElement("div");
    contenedor.id = "doc_listas_manual";
    contenedor.hidden = true;
    document.body.appendChild(contenedor);
  }
  const opcion = (valor, etiqueta) => `<option value="${esc(valor)}">${esc(etiqueta)}</option>`;
  contenedor.innerHTML = `
    <datalist id="doc_lista_clientes">
      ${docManualClientesCache.map((c) => opcion(c.documento, c.razon_social)).join("")}
    </datalist>
    <datalist id="doc_lista_ubigeos">
      ${(catalogoUbigeosCache || []).map((u) => opcion(docEtiquetaUbigeo(u.codigo), "")).join("")}
    </datalist>
    <datalist id="doc_lista_conductores">
      ${docManualConductoresCache.map((c) => opcion(c.documento, c.nombre)).join("")}
    </datalist>
    <datalist id="doc_lista_unidades">
      ${docManualUnidadesCache.map((u) => opcion(u.placa, [u.tipo, u.marca, u.modelo].filter(Boolean).join(" "))).join("")}
    </datalist>
  `;
}

function completarEntidadDocManual(prefijo) {
  const ruc = docValor(`${prefijo}_ruc`);
  const entidad = docManualClientesCache.find((item) => String(item.documento) === ruc);
  if (!entidad) return;
  docAsignar(`${prefijo}_razon`, entidad.razon_social || "");
  docAsignar(`${prefijo}_direccion`, entidad.direccion_fiscal || "");
  if (prefijo === "fm_cli") {
    docAsignar("fm_cli_referencia", entidad._id || "");
    const dias = Number(entidad.dias_credito || 0);
    if (dias > 0 && !facturaManualEditandoId) {
      docAsignar("fm_forma_pago", "CREDITO");
      docAsignar("fm_dias_credito", dias);
      alternarCreditoFacturaManual();
    }
  }
  programarVistaDocManual();
}

async function buscarRucDocManual(prefijo) {
  const ruc = docValor(`${prefijo}_ruc`);
  if (!/^\d{11}$/.test(ruc)) {
    alertarCampo(`${prefijo}_ruc`, "Ingrese un RUC de 11 dígitos para consultarlo.");
    return;
  }
  completarEntidadDocManual(prefijo);
  try {
    const contribuyente = await api(`/api/sunat/ruc/${encodeURIComponent(ruc)}`);
    if (contribuyente.razon_social) docAsignar(`${prefijo}_razon`, contribuyente.razon_social);
    if (contribuyente.direccion_fiscal) docAsignar(`${prefijo}_direccion`, contribuyente.direccion_fiscal);
    programarVistaDocManual();
  } catch (error) {
    alert(`❌ ${error.message}`);
  }
}

function completarConductorDocManual() {
  const documento = docValor("gm_con_documento");
  const conductor = docManualConductoresCache.find((item) => String(item.documento) === documento);
  if (!conductor) return;
  const [nombres = "", ...apellidos] = String(conductor.nombre || "").split(" ");
  docAsignar("gm_con_nombres", conductor.nombres || nombres);
  docAsignar("gm_con_apellidos", conductor.apellidos || apellidos.join(" "));
  docAsignar("gm_con_licencia", conductor.licencia || "");
  programarVistaDocManual();
}

function completarUnidadDocManual() {
  const placa = docValor("gm_veh_placa").toUpperCase().replace(/[\s-]/g, "");
  const unidad = docManualUnidadesCache.find((item) => String(item.placa || "").replace(/[\s-]/g, "") === placa);
  if (!unidad) return;
  docAsignar("gm_veh_placa_secundaria", unidad.carreta_placa || "");
  docAsignar("gm_veh_mtc", unidad.mtc_registro || "");
  docAsignar("gm_veh_tipo", unidad.tipo || "");
  docAsignar("gm_veh_marca", unidad.marca || "");
  docAsignar("gm_veh_modelo", unidad.modelo || "");
  programarVistaDocManual();
}

// ----------------------------------------------------------------
// VISTA PREVIA: escala de la hoja y refresco
// ----------------------------------------------------------------

const docObservadorHojas = typeof ResizeObserver === "function"
  ? new ResizeObserver((entradas) => entradas.forEach(({ target }) => ajustarHojaDocManual(target)))
  : null;

function ajustarHojaDocManual(marco) {
  const hoja = marco?.querySelector(".doc-hoja");
  if (!hoja) return;
  const escala = Math.min(1.25, marco.clientWidth / 612);
  hoja.style.transform = `scale(${escala})`;
  marco.style.height = `${hoja.offsetHeight * escala}px`;
}

function observarHojaDocManual(marcoId) {
  const marco = document.getElementById(marcoId);
  if (!marco) return;
  docObservadorHojas?.observe(marco);
  ajustarHojaDocManual(marco);
}

function programarVistaDocManual() {
  if (docManualVistaPendiente) return;
  docManualVistaPendiente = true;
  setTimeout(() => {
    docManualVistaPendiente = false;
    if (document.getElementById("fm_vista")) actualizarVistaFacturaManual();
    if (document.getElementById("gm_vista")) actualizarVistaGuiaManual();
  }, 30);
}

function docMarcaAgua(texto) {
  return `<div class="doc-hoja__marca-agua" aria-hidden="true">${esc(texto)}</div>`;
}

function docEtiquetaValor(etiqueta, valor, { negrita = false, clase = "" } = {}) {
  return `
    <div class="doc-ev ${clase}">
      <span>${esc(etiqueta)}</span>
      <strong class="${negrita ? "" : "doc-ev--normal"}">${valor}</strong>
    </div>
  `;
}

function docEncabezadoHoja({ emisor, tipo, subtipo = "", numero, esGuia = false }) {
  return `
    <header class="doc-hoja__encabezado">
      <div class="doc-hoja__emisor">
        <img src="/img/${esGuia ? "logo-empresa-recortado.png" : "logo-empresa.png"}" alt="" class="doc-hoja__logo">
        <strong>${docTexto(emisor?.razon_social, "LOGIN WORLD")}</strong>
        <span class="doc-hoja__direccion">${docTexto(emisor?.direccion_fiscal || emisor?.direccion)}</span>
        ${esGuia && docManualContactoGre ? `
          <div class="doc-hoja__contacto">
            <span>Celular: ${esc(docManualContactoGre.celular)}</span>
            ${docManualContactoGre.correos.map(({ correo }) => `<span>${esc(correo)}</span>`).join("")}
          </div>
        ` : ""}
      </div>
      <div class="doc-hoja__documento">
        <span>RUC</span>
        <strong class="doc-hoja__ruc">${docTexto(emisor?.ruc)}</strong>
        <em>${esc(tipo)}</em>
        ${subtipo ? `<b>${esc(subtipo)}</b>` : ""}
        <strong class="doc-hoja__numero">${esc(numero)}</strong>
      </div>
    </header>
  `;
}

// ----------------------------------------------------------------
// FACTURA MANUAL
// ----------------------------------------------------------------

function cambiarModoFacturacion(modo) {
  const manual = modo === "manual";
  document.querySelectorAll("[data-fac-modo]").forEach((boton) => {
    const activo = boton.dataset.facModo === modo;
    boton.classList.toggle("doc-modo-tabs__boton--activo", activo);
    boton.setAttribute("aria-selected", String(activo));
  });
  const formulario = document.getElementById("form-facturacion");
  const panel = document.getElementById("fac_panel_manual");
  if (formulario) formulario.hidden = manual;
  if (!panel) return;
  panel.hidden = !manual;
  if (manual && !panel.dataset.listo) {
    panel.innerHTML = htmlFormularioFacturaManual();
    panel.dataset.listo = "1";
    reiniciarFacturaManual();
    observarHojaDocManual("fm_vista_marco");
  }
  if (manual) {
    cargarCatalogosDocManual();
    observarHojaDocManual("fm_vista_marco");
  }
}

function htmlFormularioFacturaManual() {
  return `
    <div class="doc-manual">
      <form id="form-factura-manual" class="maestro-form doc-manual__form" novalidate
        onsubmit="guardarFacturaManual(event)" oninput="programarVistaDocManual()" onchange="programarVistaDocManual()">
        <input type="hidden" id="fm_cli_referencia">
        <div id="fm_aviso_edicion" class="doc-aviso" hidden></div>

        ${docSeccion(1, "Cliente", `
          <div class="doc-grid">
            ${docCampoDocumento("fm_cli", "RUC del cliente")}
            ${docCampo({ id: "fm_cli_razon", etiqueta: "Razón social", requerido: true, ancho: "doble" })}
            ${docCampo({ id: "fm_cli_direccion", etiqueta: "Dirección fiscal", requerido: true, ancho: "completo" })}
          </div>
        `)}

        ${docSeccion(2, "Comprobante", `
          <div class="doc-grid">
            ${docCampo({ id: "fm_fecha_emision", etiqueta: "Fecha de emisión", tipo: "date", requerido: true })}
            ${docSelect({ id: "fm_forma_pago", etiqueta: "Forma de pago", opciones: [["CONTADO", "Contado"], ["CREDITO", "Crédito"]], atributos: 'onchange="alternarCreditoFacturaManual()"' })}
            <div id="fm_credito_grupo" class="doc-grid doc-campo--completo" hidden>
              ${docCampo({ id: "fm_dias_credito", etiqueta: "Días de crédito", tipo: "number", atributos: 'min="1" max="365" step="1"' })}
              <div class="maestro-form__field-group doc-campo">
                <span class="maestro-form__label">Vencimiento</span>
                <strong id="fm_vencimiento_texto" class="doc-dato-calculado">-</strong>
              </div>
            </div>
          </div>
        `)}

        ${docSeccion(3, "Detalle del servicio", `
          <div class="doc-grid">
            ${docCampo({ id: "fm_cantidad", etiqueta: "Cantidad", tipo: "number", requerido: true, atributos: 'min="0.001" step="0.001" value="1"' })}
            ${docSelect({ id: "fm_unidad", etiqueta: "Unidad", opciones: [["SERVICIO", "Servicio (ZZ)"], ["UNIDAD", "Unidad (NIU)"]] })}
            ${docCampo({ id: "fm_valor_unitario", etiqueta: "Valor unitario sin IGV (S/)", tipo: "number", requerido: true, atributos: 'min="0.01" step="0.01"' })}
            <div class="maestro-form__field-group doc-campo doc-campo--completo">
              <label class="maestro-form__label" for="fm_descripcion">Descripción *</label>
              <textarea id="fm_descripcion" class="maestro-form__input" rows="3" maxlength="250" required
                placeholder="Ej.: TRASLADO DE CONTENEDOR 40HC // RUTA: CALLAO - ATE"></textarea>
              <small class="doc-campo__ayuda"><span id="fm_descripcion_contador">0</span>/250 caracteres</small>
            </div>
          </div>
          <div class="doc-totales">
            <div><span>Valor de venta</span><strong id="fm_total_subtotal">S/ 0.00</strong></div>
            <div><span>IGV 18%</span><strong id="fm_total_igv">S/ 0.00</strong></div>
            <div class="doc-totales__total"><span>Importe total</span><strong id="fm_total_total">S/ 0.00</strong></div>
          </div>
        `)}

        ${docSeccion(4, "Referencias (opcional)", `
          <div class="doc-grid">
            ${docCampo({ id: "fm_ref_orden", etiqueta: "Orden de servicio" })}
            ${docCampo({ id: "fm_ref_guia_remitente", etiqueta: "Guía remitente", atributos: 'placeholder="EG07-4517"' })}
            ${docCampo({ id: "fm_ref_guia_transportista", etiqueta: "Guía transportista", atributos: 'placeholder="V001-0001"' })}
            ${docCampo({ id: "fm_ref_contenedor", etiqueta: "Contenedor" })}
            ${docCampo({ id: "fm_ref_origen", etiqueta: "Origen" })}
            ${docCampo({ id: "fm_ref_destino", etiqueta: "Destino" })}
          </div>
        `, false)}

        ${docSeccion(5, "Detracción (SPOT 027 · 4%)", `
          ${docCheck("fm_detraccion_aplica", "Aplicar detracción a esta factura", 'onchange="alternarDetraccionFacturaManual()"')}
          <p id="fm_detraccion_sugerencia" class="doc-campo__ayuda" hidden>El importe supera S/ 400.00: normalmente corresponde detracción.</p>
          <div id="fm_detraccion_grupo" class="doc-grid" hidden>
            ${docCampo({ id: "fm_det_partida", etiqueta: "Dirección de partida", ancho: "doble" })}
            ${docCampo({ id: "fm_det_partida_ubigeo", etiqueta: "Ubigeo de partida", atributos: 'list="doc_lista_ubigeos" autocomplete="off" placeholder="Escriba distrito o código"' })}
            ${docCampo({ id: "fm_det_llegada", etiqueta: "Dirección de llegada", ancho: "doble" })}
            ${docCampo({ id: "fm_det_llegada_ubigeo", etiqueta: "Ubigeo de llegada", atributos: 'list="doc_lista_ubigeos" autocomplete="off" placeholder="Escriba distrito o código"' })}
            ${docCampo({ id: "fm_det_carga_efectiva", etiqueta: "Valor ref. carga efectiva (S/)", tipo: "number", atributos: 'min="0" step="0.01" value="0"' })}
            ${docCampo({ id: "fm_det_carga_nominal", etiqueta: "Valor ref. carga útil nominal (S/)", tipo: "number", atributos: 'min="0" step="0.01" value="0"' })}
            <div class="maestro-form__field-group doc-campo">
              <span class="maestro-form__label">Monto de detracción</span>
              <strong id="fm_det_monto_texto" class="doc-dato-calculado">S/ 0.00</strong>
            </div>
          </div>
        `, false)}

        ${docSeccion(6, "Observación (opcional)", `
          <textarea id="fm_observacion" class="maestro-form__input" rows="2" maxlength="500"
            placeholder="Información complementaria que aparecerá en el comprobante"></textarea>
        `, false)}

        <footer class="doc-manual__acciones">
          <button type="button" class="button-refresh" onclick="reiniciarFacturaManual()">Limpiar</button>
          <button id="fm_boton_guardar" type="submit" class="maestro-form__btn-submit">PREPARAR FACTURA MANUAL</button>
        </footer>
      </form>

      <aside class="doc-manual__vista" aria-label="Vista previa de la factura">
        <div class="doc-manual__vista-cabecera">
          <span class="eyebrow">VISTA PREVIA</span>
          <small>Formato LoginWorld · se actualiza mientras escribe</small>
        </div>
        <div id="fm_vista_marco" class="doc-hoja-marco"><div id="fm_vista" class="doc-hoja"></div></div>
      </aside>
    </div>
  `;
}

function alternarCreditoFacturaManual() {
  const credito = docValor("fm_forma_pago") === "CREDITO";
  const grupo = document.getElementById("fm_credito_grupo");
  if (grupo) grupo.hidden = !credito;
  const dias = document.getElementById("fm_dias_credito");
  if (dias) dias.required = credito;
  programarVistaDocManual();
}

function alternarDetraccionFacturaManual() {
  const aplica = docMarcado("fm_detraccion_aplica");
  const grupo = document.getElementById("fm_detraccion_grupo");
  if (grupo) grupo.hidden = !aplica;
  ["fm_det_partida", "fm_det_partida_ubigeo", "fm_det_llegada", "fm_det_llegada_ubigeo"].forEach((id) => {
    const campo = document.getElementById(id);
    if (campo) campo.required = aplica;
  });
  ["fm_det_carga_efectiva", "fm_det_carga_nominal"].forEach((id) => {
    const campo = document.getElementById(id);
    if (campo) campo.min = aplica ? "0.01" : "0";
  });
  programarVistaDocManual();
}

function reiniciarFacturaManual() {
  const formulario = document.getElementById("form-factura-manual");
  if (!formulario) return;
  formulario.reset();
  facturaManualEditandoId = null;
  docAsignar("fm_cli_referencia", "");
  docAsignar("fm_fecha_emision", docFechaHoyLima());
  docAsignar("fm_cantidad", 1);
  const aviso = document.getElementById("fm_aviso_edicion");
  if (aviso) aviso.hidden = true;
  const boton = document.getElementById("fm_boton_guardar");
  if (boton) {
    boton.disabled = false;
    boton.textContent = "PREPARAR FACTURA MANUAL";
  }
  alternarCreditoFacturaManual();
  alternarDetraccionFacturaManual();
  programarVistaDocManual();
}

function calcularFacturaManualFormulario() {
  const cantidad = Math.max(0, docNumero("fm_cantidad"));
  const valorUnitario = docRedondear(Math.max(0, docNumero("fm_valor_unitario")));
  const subtotal = docRedondear(cantidad * valorUnitario);
  const igv = docRedondear(subtotal * 0.18);
  const total = docRedondear(subtotal + igv);
  const cargaEfectiva = Math.max(0, docNumero("fm_det_carga_efectiva"));
  const cargaNominal = Math.max(0, docNumero("fm_det_carga_nominal"));
  const referencial = Math.max(cargaEfectiva, cargaNominal);
  const aplica = docMarcado("fm_detraccion_aplica");
  const base = aplica ? Math.max(total, referencial) : 0;
  return {
    cantidad, valorUnitario, subtotal, igv, total,
    cargaEfectiva, cargaNominal, aplica,
    detraccion: aplica ? Math.round(base * 0.04) : 0,
  };
}

function datosFacturaManualFormulario() {
  return {
    cliente: {
      referencia: docValor("fm_cli_referencia"),
      ruc: docValor("fm_cli_ruc"),
      razon_social: docValor("fm_cli_razon"),
      direccion_fiscal: docValor("fm_cli_direccion"),
    },
    fecha_emision: docValor("fm_fecha_emision"),
    forma_pago: docValor("fm_forma_pago"),
    dias_credito: docNumero("fm_dias_credito"),
    servicio: {
      cantidad: docNumero("fm_cantidad"),
      unidad_medida: docValor("fm_unidad"),
      descripcion: docValor("fm_descripcion"),
      valor_unitario: docNumero("fm_valor_unitario"),
    },
    referencias: {
      numero_orden_servicio: docValor("fm_ref_orden"),
      guia_remision_remitente: docValor("fm_ref_guia_remitente"),
      guia_remision_transportista: docValor("fm_ref_guia_transportista"),
      contenedor_numero: docValor("fm_ref_contenedor"),
      origen: docValor("fm_ref_origen"),
      destino: docValor("fm_ref_destino"),
      punto_partida_direccion: docValor("fm_det_partida"),
      punto_partida_ubigeo: docCodigoUbigeo(docValor("fm_det_partida_ubigeo")),
      punto_llegada_direccion: docValor("fm_det_llegada"),
      punto_llegada_ubigeo: docCodigoUbigeo(docValor("fm_det_llegada_ubigeo")),
    },
    detraccion: {
      aplica: docMarcado("fm_detraccion_aplica"),
      valor_referencial_carga_efectiva: docNumero("fm_det_carga_efectiva"),
      valor_referencial_carga_util_nominal: docNumero("fm_det_carga_nominal"),
    },
    observacion: docValor("fm_observacion"),
  };
}

function actualizarVistaFacturaManual() {
  const vista = document.getElementById("fm_vista");
  if (!vista) return;
  const datos = datosFacturaManualFormulario();
  const c = calcularFacturaManualFormulario();

  const asignarTexto = (id, texto) => {
    const elemento = document.getElementById(id);
    if (elemento) elemento.textContent = texto;
  };
  asignarTexto("fm_total_subtotal", moneda(c.subtotal));
  asignarTexto("fm_total_igv", moneda(c.igv));
  asignarTexto("fm_total_total", moneda(c.total));
  asignarTexto("fm_det_monto_texto", moneda(c.detraccion));
  asignarTexto("fm_descripcion_contador", String(datos.servicio.descripcion.length));
  const vencimiento = docSumarDias(datos.fecha_emision, datos.dias_credito);
  asignarTexto("fm_vencimiento_texto", datos.forma_pago === "CREDITO" && datos.dias_credito > 0 ? docFechaVista(vencimiento) : "-");
  const sugerencia = document.getElementById("fm_detraccion_sugerencia");
  if (sugerencia) sugerencia.hidden = c.aplica || c.total <= 400;

  const factura = facturaManualEditandoId
    ? facturasSimuladasCache.find((item) => String(item._id) === facturaManualEditandoId)
    : null;
  const serie = configuracionNubefactCache?.lista ? configuracionNubefactCache.series?.factura : "";
  const numero = factura?.numero || `${serie || "F001"}-········`;
  const emisor = docManualEmisorCache || {};
  const formaPago = datos.forma_pago === "CREDITO"
    ? `Crédito - ${Number(datos.dias_credito || 0)} días`
    : "Contado";
  const ref = datos.referencias;

  vista.innerHTML = `
    ${docMarcaAgua("VISTA PREVIA - SIN VALIDEZ")}
    ${docEncabezadoHoja({ emisor, tipo: "FACTURA ELECTRÓNICA", numero })}

    <section class="doc-caja doc-caja--blanca doc-grid-hoja doc-grid-hoja--cliente">
      ${docEtiquetaValor("Fecha de emisión", docFechaVista(datos.fecha_emision))}
      ${docEtiquetaValor("Señor(es)", docTexto(datos.cliente.razon_social.toUpperCase()), { negrita: true })}
      ${docEtiquetaValor("RUC", docTexto(datos.cliente.ruc), { negrita: true })}
      ${docEtiquetaValor("Dirección del cliente", docTexto(datos.cliente.direccion_fiscal.toUpperCase()), { clase: "doc-ev--doble" })}
      <div class="doc-ev-pila">
        ${docEtiquetaValor("Tipo de moneda", "SOLES")}
        ${docEtiquetaValor("Forma de pago", esc(formaPago))}
        ${datos.forma_pago === "CREDITO" && datos.dias_credito > 0 ? docEtiquetaValor("Vencimiento", docFechaVista(vencimiento)) : ""}
      </div>
    </section>

    <section class="doc-caja doc-caja--suave doc-grid-hoja doc-grid-hoja--4">
      ${docEtiquetaValor("Orden de servicio", docTexto(ref.numero_orden_servicio.toUpperCase()), { negrita: true })}
      ${docEtiquetaValor("Guía remitente", docTexto(ref.guia_remision_remitente.toUpperCase()))}
      ${docEtiquetaValor("Guía transportista", docTexto(ref.guia_remision_transportista.toUpperCase()))}
      ${docEtiquetaValor("Contenedor", docTexto(ref.contenedor_numero.toUpperCase()))}
    </section>

    <section class="doc-tabla">
      <div class="doc-tabla__cabecera">
        <span>CANT.</span><span>UNIDAD</span><span>DESCRIPCIÓN</span><span>VALOR UNITARIO</span>
      </div>
      <div class="doc-tabla__fila">
        <span>${c.cantidad.toFixed(2)}</span>
        <span>${esc(datos.servicio.unidad_medida)}</span>
        <span class="doc-tabla__descripcion">${docTexto(datos.servicio.descripcion.toUpperCase(), '<i class="doc-pendiente">Descripción del servicio</i>')}</span>
        <strong>${moneda(c.valorUnitario)}</strong>
      </div>
    </section>

    <div class="doc-hoja__pie-factura">
      <div class="doc-hoja__pie-izquierda">
        <section class="doc-caja doc-caja--blanca">
          ${docEtiquetaValor("Son", esc(docMontoEnLetras(c.total)), { negrita: true })}
          ${datos.observacion ? docEtiquetaValor("Observación", docTexto(datos.observacion)) : ""}
        </section>
        ${c.aplica ? `
          <section class="doc-caja doc-caja--detraccion">
            <h4>INFORMACIÓN DE LA DETRACCIÓN</h4>
            <p>Operación sujeta al Sistema de Pago de Obligaciones Tributarias con el Gobierno Central.</p>
            <p class="doc-texto-azul">027 - Servicio de transporte de carga</p>
            <p class="doc-texto-azul">Medio: 001 - Depósito en cuenta</p>
            <p class="doc-texto-azul">Nro. Cta. Banco de la Nación: ${docTexto(emisor.cuenta_detraccion || "00074278027")}</p>
            <p class="doc-texto-naranja">Tasa de detracción 4% → Monto de detracción: ${moneda(c.detraccion)}</p>
          </section>
        ` : ""}
      </div>
      <div class="doc-hoja__pie-derecha">
        <section class="doc-caja doc-caja--blanca doc-totales-hoja">
          <div><span>Sub total ventas</span><strong>${moneda(c.subtotal)}</strong></div>
          <div><span>Descuentos</span><strong>${moneda(0)}</strong></div>
          <div><span>Valor venta</span><strong>${moneda(c.subtotal)}</strong></div>
          <div><span>IGV (18%)</span><strong>${moneda(c.igv)}</strong></div>
          <div><span>Otros cargos</span><strong>${moneda(0)}</strong></div>
          <div class="doc-totales-hoja__total"><span>IMPORTE TOTAL</span><strong>${moneda(c.total)}</strong></div>
        </section>
        <section class="doc-caja doc-caja--suave doc-qr">
          <span>QR FISCAL</span><strong>PENDIENTE DE ENVÍO</strong>
        </section>
      </div>
    </div>

    <footer class="doc-hoja__legal">
      <p>Vista previa generada en el navegador. El número definitivo se asigna al preparar la factura; la validez tributaria solo se confirma con la CDR de SUNAT.</p>
      <strong>BORRADOR - SIN VALIDEZ TRIBUTARIA</strong>
    </footer>
  `;
  ajustarHojaDocManual(document.getElementById("fm_vista_marco"));
}

async function guardarFacturaManual(event) {
  event.preventDefault();
  const formulario = event.target;
  if (!formulario.reportValidity()) return;
  const boton = document.getElementById("fm_boton_guardar");
  if (boton) boton.disabled = true;
  try {
    const resultado = await api(
      facturaManualEditandoId ? `/api/facturas/manual/${facturaManualEditandoId}` : "/api/facturas/manual",
      {
        method: facturaManualEditandoId ? "PUT" : "POST",
        body: JSON.stringify(datosFacturaManualFormulario()),
      }
    );
    alert(`✅ ${resultado.mensaje}`);
    reiniciarFacturaManual();
    await cargarDatosFacturacion();
  } catch (error) {
    alert(`❌ ${error.message}`);
  } finally {
    if (boton) boton.disabled = false;
  }
}

function editarFacturaManual(id) {
  const factura = facturasSimuladasCache.find((item) => String(item._id) === String(id));
  if (!factura) {
    alert("No fue posible encontrar la factura seleccionada.");
    return;
  }
  cambiarModoFacturacion("manual");
  reiniciarFacturaManual();
  facturaManualEditandoId = String(factura._id);

  const ref = factura.referencias || {};
  const det = factura.detraccion || {};
  const valores = {
    fm_cli_referencia: factura.cliente?.referencia || "",
    fm_cli_ruc: factura.cliente?.ruc,
    fm_cli_razon: factura.cliente?.razon_social,
    fm_cli_direccion: factura.cliente?.direccion_fiscal,
    fm_fecha_emision: docFechaInputLima(factura.comprobante?.fecha_emision),
    fm_forma_pago: factura.comprobante?.forma_pago || "CONTADO",
    fm_dias_credito: factura.comprobante?.dias_credito || "",
    fm_cantidad: factura.servicio?.cantidad ?? 1,
    fm_unidad: factura.servicio?.unidad_medida === "UNIDAD" ? "UNIDAD" : "SERVICIO",
    fm_valor_unitario: factura.servicio?.valor_unitario,
    fm_descripcion: factura.servicio?.descripcion,
    fm_ref_orden: ref.numero_orden_servicio,
    fm_ref_guia_remitente: ref.guia_remision_remitente,
    fm_ref_guia_transportista: ref.guia_remision_transportista,
    fm_ref_contenedor: ref.contenedor_numero,
    fm_ref_origen: ref.origen,
    fm_ref_destino: ref.destino,
    fm_detraccion_aplica: det.aplica,
    fm_det_partida: ref.punto_partida_direccion,
    fm_det_partida_ubigeo: docEtiquetaUbigeo(ref.punto_partida_ubigeo),
    fm_det_llegada: ref.punto_llegada_direccion,
    fm_det_llegada_ubigeo: docEtiquetaUbigeo(ref.punto_llegada_ubigeo),
    fm_det_carga_efectiva: det.valor_referencial_carga_efectiva || 0,
    fm_det_carga_nominal: det.valor_referencial_carga_util_nominal || 0,
    fm_observacion: factura.comprobante?.observacion,
  };
  Object.entries(valores).forEach(([campo, valor]) => docAsignar(campo, valor ?? ""));
  alternarCreditoFacturaManual();
  alternarDetraccionFacturaManual();

  const aviso = document.getElementById("fm_aviso_edicion");
  if (aviso) {
    aviso.hidden = false;
    aviso.innerHTML = `Editando <strong>${esc(factura.numero)}</strong>. <button type="button" class="doc-enlace" onclick="reiniciarFacturaManual()">Cancelar edición</button>`;
  }
  const boton = document.getElementById("fm_boton_guardar");
  if (boton) boton.textContent = "GUARDAR CAMBIOS";
  programarVistaDocManual();
  document.getElementById("fac_panel_manual")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ----------------------------------------------------------------
// GRE TRANSPORTISTA MANUAL
// ----------------------------------------------------------------

function cambiarModoGuias(modo) {
  const manual = modo === "manual";
  document.querySelectorAll("[data-gre-modo]").forEach((boton) => {
    const activo = boton.dataset.greModo === modo;
    boton.classList.toggle("doc-modo-tabs__boton--activo", activo);
    boton.setAttribute("aria-selected", String(activo));
  });
  document.querySelectorAll(".guia-selector-card, .guia-columnas").forEach((elemento) => {
    elemento.hidden = manual;
  });
  const panel = document.getElementById("gre_panel_manual");
  if (!panel) return;
  panel.hidden = !manual;
  if (manual && !panel.dataset.listo) {
    panel.innerHTML = htmlFormularioGuiaManual();
    panel.dataset.listo = "1";
    reiniciarGuiaManual();
  }
  if (manual) {
    cargarCatalogosDocManual();
    observarHojaDocManual("gm_vista_marco");
  }
}

function htmlFormularioGuiaManual() {
  const motivos = [
    ["IMPORTACION", "Importación"], ["EXPORTACION", "Exportación"], ["VENTA", "Venta"],
    ["COMPRA", "Compra"], ["TRASLADO_ENTRE_ESTABLECIMIENTOS", "Traslado entre establecimientos"], ["OTROS", "Otros"],
  ];
  return `
    <div class="doc-manual">
      <form id="form-guia-manual" class="maestro-form doc-manual__form" novalidate
        onsubmit="guardarGuiaManual(event)" oninput="programarVistaDocManual()" onchange="programarVistaDocManual()">
        <div id="gm_aviso_edicion" class="doc-aviso" hidden></div>

        ${docSeccion(1, "Identificación del traslado", `
          <div class="doc-grid">
            ${docCampo({ id: "gm_fecha_emision", etiqueta: "Fecha y hora de emisión", tipo: "datetime-local", requerido: true })}
            ${docCampo({ id: "gm_fecha_inicio", etiqueta: "Inicio del traslado (opcional)", tipo: "date" })}
            ${docSelect({ id: "gm_motivo", etiqueta: "Motivo", opciones: motivos })}
            ${docCampo({ id: "gm_orden", etiqueta: "Orden de servicio (opcional)" })}
            ${docCampo({ id: "gm_guia_remitente", etiqueta: "GRE del remitente (opcional)", atributos: 'placeholder="EG07-4517"' })}
            ${docSelect({ id: "gm_doc_tipo", etiqueta: "Documento relacionado", opciones: [["", "Sin documento"], ["DAM", "DAM"], ["DUA", "DUA"], ["FACTURA", "Factura"], ["OTRO", "Otro"]] })}
            ${docCampo({ id: "gm_doc_numero", etiqueta: "N.° de documento relacionado" })}
          </div>
        `)}

        ${docSeccion(2, "Remitente y destinatario", `
          <div class="doc-grid">
            ${docCampoDocumento("gm_rem", "RUC o DNI del remitente", { dni: true })}
            ${docCampo({ id: "gm_rem_razon", etiqueta: "Razón social del remitente", requerido: true, ancho: "doble" })}
            ${docCampo({ id: "gm_rem_direccion", etiqueta: "Dirección del remitente", requerido: true, ancho: "completo" })}
          </div>
          ${docCheck("gm_dest_igual", "El destinatario es el mismo remitente", 'onchange="copiarRemitenteGuiaManual()"')}
          <div class="doc-grid">
            ${docCampoDocumento("gm_dest", "RUC o DNI del destinatario", { dni: true })}
            ${docCampo({ id: "gm_dest_razon", etiqueta: "Razón social del destinatario", requerido: true, ancho: "doble" })}
            ${docCampo({ id: "gm_dest_direccion", etiqueta: "Dirección del destinatario", ancho: "completo" })}
          </div>
        `)}

        ${docSeccion(3, "Ruta", `
          <div class="doc-grid">
            ${docCampo({ id: "gm_partida", etiqueta: "Punto de partida", requerido: true, ancho: "completo" })}
            ${docCampo({ id: "gm_partida_ubigeo", etiqueta: "Ubigeo de partida", requerido: true, ancho: "doble", atributos: 'list="doc_lista_ubigeos" autocomplete="off" placeholder="Escriba distrito o código"' })}
            ${docCampo({ id: "gm_partida_local", etiqueta: "Código local", atributos: 'maxlength="4" pattern="\\d{4}" value="0000"' })}
            ${docCampo({ id: "gm_llegada", etiqueta: "Punto de llegada", requerido: true, ancho: "completo" })}
            ${docCampo({ id: "gm_llegada_ubigeo", etiqueta: "Ubigeo de llegada", requerido: true, ancho: "doble", atributos: 'list="doc_lista_ubigeos" autocomplete="off" placeholder="Escriba distrito o código"' })}
            ${docCampo({ id: "gm_llegada_local", etiqueta: "Código local", atributos: 'maxlength="4" pattern="\\d{4}" value="0000"' })}
          </div>
        `)}

        ${docSeccion(4, "Bienes por transportar", `
          <div class="doc-grid">
            ${docCampo({ id: "gm_carga_descripcion", etiqueta: "Descripción", requerido: true, ancho: "completo" })}
            ${docCampo({ id: "gm_carga_cantidad", etiqueta: "Cantidad", tipo: "number", requerido: true, atributos: 'min="0.001" step="0.001" value="1"' })}
            ${docSelect({ id: "gm_carga_unidad", etiqueta: "Unidad", opciones: [["UNIDAD", "Unidad"], ["CONTENEDOR", "Contenedor"], ["BULTO", "Bulto"], ["PALLET", "Pallet"]] })}
            ${docCampo({ id: "gm_carga_peso", etiqueta: "Peso bruto", tipo: "number", requerido: true, atributos: 'min="0.001" step="0.001"' })}
            ${docSelect({ id: "gm_carga_unidad_peso", etiqueta: "Unidad de peso", opciones: [["KGM", "Kilogramos (KGM)"], ["TNE", "Toneladas (TNE)"]] })}
            ${docCampo({ id: "gm_carga_contenedor", etiqueta: "Contenedor" })}
            ${docCampo({ id: "gm_carga_precinto", etiqueta: "Precinto" })}
          </div>
        `)}

        ${docSeccion(5, "Condiciones del traslado", `
          <div class="doc-grid">
            ${docSelect({ id: "gm_pagador_flete", etiqueta: "Pagador del flete", requerido: true, opciones: [["REMITENTE", "Remitente"], ["SUBCONTRATADOR", "Subcontratador"], ["TERCERO", "Tercero"]], atributos: 'onchange="alternarCondicionesGuiaManual()"' })}
          </div>
          <div class="doc-checks">
            ${docCheck("gm_retorno_vehiculo", "Retorno de vehículo vacío")}
            ${docCheck("gm_retorno_envases", "Retorno de envases vacíos")}
            ${docCheck("gm_subcontratado", "Transporte subcontratado", 'onchange="alternarCondicionesGuiaManual()"')}
            ${docCheck("gm_transbordo", "Transbordo programado")}
          </div>
          <div id="gm_subcontratador_grupo" class="doc-grid" hidden>
            ${docCampo({ id: "gm_sub_ruc", etiqueta: "RUC del subcontratador", atributos: 'inputmode="numeric" maxlength="11"' })}
            ${docCampo({ id: "gm_sub_razon", etiqueta: "Razón social del subcontratador", ancho: "doble" })}
          </div>
          <div id="gm_pagador_grupo" class="doc-grid" hidden>
            ${docCampo({ id: "gm_pag_ruc", etiqueta: "DNI o RUC del tercero pagador", atributos: 'inputmode="numeric" maxlength="11"' })}
            ${docCampo({ id: "gm_pag_razon", etiqueta: "Nombre o razón social", ancho: "doble" })}
          </div>
        `, false)}

        ${docSeccion(6, "Vehículo", `
          <div class="doc-grid">
            ${docCampo({ id: "gm_veh_placa", etiqueta: "Placa principal", requerido: true, atributos: 'list="doc_lista_unidades" autocomplete="off" maxlength="8" onchange="completarUnidadDocManual()"' })}
            ${docCampo({ id: "gm_veh_placa_secundaria", etiqueta: "Placa secundaria", atributos: 'maxlength="8"' })}
            ${docCampo({ id: "gm_veh_mtc", etiqueta: "Registro MTC", requerido: true })}
            ${docCampo({ id: "gm_veh_tipo", etiqueta: "Tipo" })}
            ${docCampo({ id: "gm_veh_marca", etiqueta: "Marca" })}
            ${docCampo({ id: "gm_veh_modelo", etiqueta: "Modelo" })}
          </div>
        `)}

        ${docSeccion(7, "Conductor", `
          <div class="doc-grid">
            ${docCampo({ id: "gm_con_documento", etiqueta: "DNI", requerido: true, atributos: 'list="doc_lista_conductores" autocomplete="off" inputmode="numeric" maxlength="11" onchange="completarConductorDocManual()"' })}
            ${docCampo({ id: "gm_con_nombres", etiqueta: "Nombres", requerido: true })}
            ${docCampo({ id: "gm_con_apellidos", etiqueta: "Apellidos", requerido: true })}
            ${docCampo({ id: "gm_con_licencia", etiqueta: "Licencia", requerido: true, atributos: 'maxlength="10" placeholder="Q12345678"' })}
          </div>
        `)}

        ${docSeccion(8, "Observaciones (opcional)", `
          <textarea id="gm_observaciones" class="maestro-form__input" rows="2" maxlength="1000"></textarea>
        `, false)}

        <footer class="doc-manual__acciones">
          <button type="button" class="button-refresh" onclick="reiniciarGuiaManual()">Limpiar</button>
          <button id="gm_boton_guardar" type="submit" class="maestro-form__btn-submit">PREPARAR GRE MANUAL</button>
        </footer>
      </form>

      <aside class="doc-manual__vista" aria-label="Vista previa de la guía">
        <div class="doc-manual__vista-cabecera">
          <span class="eyebrow">VISTA PREVIA</span>
          <small>Formato LoginWorld · se actualiza mientras escribe</small>
        </div>
        <div id="gm_vista_marco" class="doc-hoja-marco"><div id="gm_vista" class="doc-hoja doc-hoja--guia"></div></div>
      </aside>
    </div>
  `;
}

function copiarRemitenteGuiaManual() {
  if (!docMarcado("gm_dest_igual")) return;
  docAsignar("gm_dest_ruc", docValor("gm_rem_ruc"));
  docAsignar("gm_dest_razon", docValor("gm_rem_razon"));
  docAsignar("gm_dest_direccion", docValor("gm_rem_direccion"));
  programarVistaDocManual();
}

function alternarCondicionesGuiaManual() {
  const pagador = docValor("gm_pagador_flete");
  const subcontratado = docMarcado("gm_subcontratado") || pagador === "SUBCONTRATADOR";
  if (pagador === "SUBCONTRATADOR") docAsignar("gm_subcontratado", true);
  const sub = document.getElementById("gm_subcontratador_grupo");
  const pag = document.getElementById("gm_pagador_grupo");
  if (sub) sub.hidden = !subcontratado;
  if (pag) pag.hidden = pagador !== "TERCERO";
  ["gm_sub_ruc", "gm_sub_razon"].forEach((id) => {
    const campo = document.getElementById(id);
    if (campo) campo.required = subcontratado;
  });
  ["gm_pag_ruc", "gm_pag_razon"].forEach((id) => {
    const campo = document.getElementById(id);
    if (campo) campo.required = pagador === "TERCERO";
  });
  programarVistaDocManual();
}

function reiniciarGuiaManual() {
  const formulario = document.getElementById("form-guia-manual");
  if (!formulario) return;
  formulario.reset();
  guiaManualEditandoId = null;
  docAsignar("gm_fecha_emision", docFechaHoraAhoraLima());
  docAsignar("gm_fecha_inicio", "");
  if (ubigeoEmisorPredeterminado) docAsignar("gm_partida_ubigeo", docEtiquetaUbigeo(ubigeoEmisorPredeterminado));
  const aviso = document.getElementById("gm_aviso_edicion");
  if (aviso) aviso.hidden = true;
  const boton = document.getElementById("gm_boton_guardar");
  if (boton) {
    boton.disabled = false;
    boton.textContent = "PREPARAR GRE MANUAL";
  }
  alternarCondicionesGuiaManual();
  programarVistaDocManual();
}

function datosGuiaManualFormulario() {
  return {
    fecha_emision: docValor("gm_fecha_emision"),
    fecha_inicio_traslado: docValor("gm_fecha_inicio"),
    fecha_entrega_transportista: docValor("gm_fecha_inicio"),
    motivo_traslado: docValor("gm_motivo"),
    numero_orden_servicio: docValor("gm_orden"),
    guia_remitente_numero: docValor("gm_guia_remitente"),
    documento_relacionado_tipo: docValor("gm_doc_tipo"),
    documento_relacionado_numero: docValor("gm_doc_numero"),
    remitente: {
      ruc: docValor("gm_rem_ruc"),
      razon_social: docValor("gm_rem_razon"),
      direccion: docValor("gm_rem_direccion"),
    },
    destinatario: {
      ruc: docValor("gm_dest_ruc"),
      razon_social: docValor("gm_dest_razon"),
      direccion: docValor("gm_dest_direccion"),
    },
    punto_partida: docValor("gm_partida"),
    punto_partida_ubigeo: docCodigoUbigeo(docValor("gm_partida_ubigeo")),
    punto_partida_codigo_local: docValor("gm_partida_local") || "0000",
    punto_llegada: docValor("gm_llegada"),
    punto_llegada_ubigeo: docCodigoUbigeo(docValor("gm_llegada_ubigeo")),
    punto_llegada_codigo_local: docValor("gm_llegada_local") || "0000",
    carga: {
      descripcion: docValor("gm_carga_descripcion"),
      cantidad: docNumero("gm_carga_cantidad"),
      unidad_medida: docValor("gm_carga_unidad"),
      peso_bruto: docNumero("gm_carga_peso"),
      unidad_peso: docValor("gm_carga_unidad_peso"),
      contenedor_numero: docValor("gm_carga_contenedor"),
      precinto_numero: docValor("gm_carga_precinto"),
    },
    traslado: {
      pagador_flete: docValor("gm_pagador_flete"),
      retorno_vehiculo_vacio: docMarcado("gm_retorno_vehiculo"),
      retorno_envases_vacios: docMarcado("gm_retorno_envases"),
      transporte_subcontratado: docMarcado("gm_subcontratado"),
      transbordo_programado: docMarcado("gm_transbordo"),
    },
    subcontratador: { ruc: docValor("gm_sub_ruc"), razon_social: docValor("gm_sub_razon") },
    pagador: { ruc: docValor("gm_pag_ruc"), razon_social: docValor("gm_pag_razon") },
    vehiculo: {
      placa_principal: docValor("gm_veh_placa"),
      placa_secundaria: docValor("gm_veh_placa_secundaria"),
      registro_mtc: docValor("gm_veh_mtc"),
      tipo: docValor("gm_veh_tipo"),
      marca: docValor("gm_veh_marca"),
      modelo: docValor("gm_veh_modelo"),
    },
    conductor: {
      documento: docValor("gm_con_documento"),
      nombres: docValor("gm_con_nombres"),
      apellidos: docValor("gm_con_apellidos"),
      licencia: docValor("gm_con_licencia"),
    },
    observaciones: docValor("gm_observaciones"),
  };
}

function docPersona(entidad = {}) {
  const partes = [String(entidad.razon_social || "").toUpperCase(), entidad.ruc ? `RUC ${entidad.ruc}` : ""].filter(Boolean);
  return partes.length ? esc(partes.join(" - ")) : "-";
}

function docSiNo(valor) {
  return valor ? "SÍ" : "NO";
}

function docTituloSeccionHoja(numero, titulo) {
  return `<h4 class="doc-hoja__seccion"><span>${String(numero).padStart(2, "0")}</span>${esc(titulo)}</h4>`;
}

function actualizarVistaGuiaManual() {
  const vista = document.getElementById("gm_vista");
  if (!vista) return;
  if (docMarcado("gm_dest_igual")) copiarRemitenteSinRefrescar();
  const d = datosGuiaManualFormulario();
  const guia = guiaManualEditandoId
    ? guiasManualesCache.find((item) => String(item._id) === guiaManualEditandoId)
    : null;
  const serie = configuracionNubefactCache?.lista ? configuracionNubefactCache.series?.gre_transportista : "";
  const numero = guia?.transportista?.numero || `${serie || "V001"}-········`;
  const emisor = docManualEmisorCache || {};
  const mayus = (valor) => docTexto(String(valor || "").toUpperCase());
  const conductor = [d.conductor.nombres, d.conductor.apellidos].filter(Boolean).join(" ");
  const placa = (valor) => String(valor || "").toUpperCase().replace(/[\s-]/g, "");
  const motivo = String(d.motivo_traslado || "").replaceAll("_", " ");
  const documento = [d.documento_relacionado_tipo, d.documento_relacionado_numero].filter(Boolean).join(" ");
  const peso = Number(d.carga.peso_bruto) ? Number(d.carga.peso_bruto).toFixed(3) : "-";

  vista.innerHTML = `
    ${docMarcaAgua("VISTA PREVIA - SIN VALIDEZ")}
    ${docEncabezadoHoja({ emisor, tipo: "GUÍA DE REMISIÓN ELECTRÓNICA", subtipo: "TRANSPORTISTA", numero, esGuia: true })}

    <section class="doc-caja doc-caja--blanca">
      ${docTituloSeccionHoja(1, "Identificación del traslado")}
      <div class="doc-grid-hoja doc-grid-hoja--5">
        ${docEtiquetaValor("Emisión", docFechaVista(d.fecha_emision, true), { negrita: true })}
        ${docEtiquetaValor("Inicio del traslado", docFechaVista(d.fecha_inicio_traslado))}
        ${docEtiquetaValor("Motivo", esc(motivo || "-"))}
        ${docEtiquetaValor("Modalidad", "PUBLICO")}
        ${docEtiquetaValor("Orden de servicio", mayus(d.numero_orden_servicio), { negrita: true })}
      </div>
    </section>

    <section class="doc-caja doc-caja--suave">
      ${docTituloSeccionHoja(2, "Ruta declarada")}
      <div class="doc-grid-hoja doc-grid-hoja--2">
        ${docEtiquetaValor("Punto de partida", mayus(d.punto_partida))}
        ${docEtiquetaValor("Punto de llegada", mayus(d.punto_llegada))}
      </div>
      <div class="doc-grid-hoja doc-grid-hoja--4">
        ${docEtiquetaValor("Ubigeo de partida", docTexto(d.punto_partida_ubigeo), { negrita: true })}
        ${docEtiquetaValor("Código local", docTexto(d.punto_partida_codigo_local))}
        ${docEtiquetaValor("Ubigeo de llegada", docTexto(d.punto_llegada_ubigeo), { negrita: true })}
        ${docEtiquetaValor("Código local", docTexto(d.punto_llegada_codigo_local))}
      </div>
    </section>

    <section class="doc-caja doc-caja--blanca">
      ${docTituloSeccionHoja(3, "Participantes y documentos vinculados")}
      <div class="doc-grid-hoja doc-grid-hoja--2">
        ${docEtiquetaValor("Remitente", docPersona(d.remitente), { negrita: true })}
        ${docEtiquetaValor("Destinatario", docPersona(d.destinatario), { negrita: true })}
        ${docEtiquetaValor("Dirección del remitente", mayus(d.remitente.direccion))}
        ${docEtiquetaValor("Dirección del destinatario", mayus(d.destinatario.direccion))}
      </div>
      <div class="doc-grid-hoja doc-grid-hoja--3">
        ${docEtiquetaValor("GRE del remitente", mayus(d.guia_remitente_numero), { negrita: true })}
        ${docEtiquetaValor("Documento relacionado", mayus(documento))}
        ${docEtiquetaValor("Pagador del flete", esc(d.traslado.pagador_flete || "-"), { negrita: true })}
      </div>
    </section>

    <section class="doc-caja doc-caja--suave">
      ${docTituloSeccionHoja(4, "Bienes por transportar")}
      <div class="doc-grid-hoja doc-grid-hoja--bienes">
        ${docEtiquetaValor("Descripción", mayus(d.carga.descripcion))}
        ${docEtiquetaValor("Cantidad", esc(String(d.carga.cantidad || "-")), { negrita: true })}
        ${docEtiquetaValor("Unidad", esc(d.carga.unidad_medida || "-"))}
        ${docEtiquetaValor("Peso bruto", peso, { negrita: true })}
        ${docEtiquetaValor("U. peso", esc(d.carga.unidad_peso || "KGM"))}
      </div>
      <div class="doc-grid-hoja doc-grid-hoja--2">
        ${docEtiquetaValor("Contenedor", mayus(d.carga.contenedor_numero), { negrita: true })}
        ${docEtiquetaValor("Precinto", mayus(d.carga.precinto_numero))}
      </div>
    </section>

    <section class="doc-caja doc-caja--blanca">
      ${docTituloSeccionHoja(5, "Condiciones del traslado")}
      <div class="doc-grid-hoja doc-grid-hoja--5">
        ${docEtiquetaValor("Transbordo", docSiNo(d.traslado.transbordo_programado), { negrita: true })}
        ${docEtiquetaValor("Retorno vehículo vacío", docSiNo(d.traslado.retorno_vehiculo_vacio), { negrita: true })}
        ${docEtiquetaValor("Retorno envases vacíos", docSiNo(d.traslado.retorno_envases_vacios), { negrita: true })}
        ${docEtiquetaValor("Transporte subcontratado", docSiNo(d.traslado.transporte_subcontratado), { negrita: true })}
        ${docEtiquetaValor("Subcontratador", d.traslado.transporte_subcontratado ? docPersona(d.subcontratador) : "-")}
      </div>
      ${docEtiquetaValor("Tercero pagador", d.traslado.pagador_flete === "TERCERO" ? docPersona(d.pagador) : "-")}
    </section>

    <div class="doc-grid-hoja doc-grid-hoja--2 doc-hoja__par">
      <section class="doc-caja doc-caja--suave">
        ${docTituloSeccionHoja(6, "Vehículo")}
        <div class="doc-grid-hoja doc-grid-hoja--3">
          ${docEtiquetaValor("Placa principal", docTexto(placa(d.vehiculo.placa_principal)), { negrita: true })}
          ${docEtiquetaValor("Placa secundaria", docTexto(placa(d.vehiculo.placa_secundaria)))}
          ${docEtiquetaValor("Registro MTC", mayus(d.vehiculo.registro_mtc))}
        </div>
        ${docEtiquetaValor("Tipo / marca / modelo", mayus([d.vehiculo.tipo, d.vehiculo.marca, d.vehiculo.modelo].filter(Boolean).join(" / ")))}
      </section>
      <section class="doc-caja doc-caja--suave">
        ${docTituloSeccionHoja(7, "Conductor")}
        ${docEtiquetaValor("Nombre", mayus(conductor), { negrita: true })}
        <div class="doc-grid-hoja doc-grid-hoja--2">
          ${docEtiquetaValor("Documento", docTexto(d.conductor.documento))}
          ${docEtiquetaValor("Licencia", mayus(d.conductor.licencia))}
        </div>
      </section>
    </div>

    <section class="doc-caja doc-caja--detraccion">
      ${docEtiquetaValor("Observaciones", docTexto(d.observaciones, ""), { negrita: true })}
    </section>

    <footer class="doc-hoja__legal doc-hoja__legal--guia">
      <strong>Documento generado por el sistema Login World</strong>
    </footer>
  `;
  ajustarHojaDocManual(document.getElementById("gm_vista_marco"));
}

function copiarRemitenteSinRefrescar() {
  docAsignar("gm_dest_ruc", docValor("gm_rem_ruc"));
  docAsignar("gm_dest_razon", docValor("gm_rem_razon"));
  docAsignar("gm_dest_direccion", docValor("gm_rem_direccion"));
}

async function guardarGuiaManual(event) {
  event.preventDefault();
  const formulario = event.target;
  if (!formulario.reportValidity()) return;
  const boton = document.getElementById("gm_boton_guardar");
  if (boton?.disabled) return;
  if (boton) boton.disabled = true;
  try {
    const resultado = await api(
      guiaManualEditandoId ? `/api/guias-remision/manual/${guiaManualEditandoId}` : "/api/guias-remision/manual",
      {
        method: guiaManualEditandoId ? "PUT" : "POST",
        body: JSON.stringify(datosGuiaManualFormulario()),
      }
    );
    reiniciarGuiaManual();
    await cargarDatosGuias(resultado.guia);
    alert(`✅ ${resultado.mensaje}`);
    mostrarGuiaRegistrada(resultado.guia?._id);
  } catch (error) {
    alert(`❌ ${error.message}`);
    if (error.guiaRegistrada) {
      await cargarDatosGuias();
      mostrarGuiaRegistrada(error.guiaRegistrada);
    }
  } finally {
    if (boton) boton.disabled = false;
  }
}

function editarGuiaManual(id) {
  const guia = guiasManualesCache.find((item) => String(item._id) === String(id));
  if (!guia) {
    alert("No fue posible encontrar la guía seleccionada.");
    return;
  }
  cambiarModoGuias("manual");
  reiniciarGuiaManual();
  guiaManualEditandoId = String(guia._id);

  const grt = guia.transportista || {};
  const rem = guia.remitente || {};
  const valores = {
    gm_fecha_emision: docFechaInputLima(grt.fecha_emision, true),
    gm_fecha_inicio: docFechaInputLima(grt.fecha_inicio_traslado),
    gm_motivo: rem.motivo_traslado || "OTROS",
    gm_orden: guia.numero_orden_servicio,
    gm_guia_remitente: grt.guia_remitente_numero,
    gm_doc_tipo: rem.documento_relacionado_tipo,
    gm_doc_numero: rem.documento_relacionado_numero,
    gm_rem_ruc: grt.remitente?.ruc,
    gm_rem_razon: grt.remitente?.razon_social,
    gm_rem_direccion: grt.remitente?.direccion,
    gm_dest_ruc: grt.destinatario?.ruc,
    gm_dest_razon: grt.destinatario?.razon_social,
    gm_dest_direccion: grt.destinatario?.direccion,
    gm_partida: grt.punto_partida,
    gm_partida_ubigeo: docEtiquetaUbigeo(grt.punto_partida_ubigeo),
    gm_partida_local: grt.punto_partida_codigo_local || "0000",
    gm_llegada: grt.punto_llegada,
    gm_llegada_ubigeo: docEtiquetaUbigeo(grt.punto_llegada_ubigeo),
    gm_llegada_local: grt.punto_llegada_codigo_local || "0000",
    gm_carga_descripcion: grt.carga?.descripcion,
    gm_carga_cantidad: grt.carga?.cantidad,
    gm_carga_unidad: grt.carga?.unidad_medida || "UNIDAD",
    gm_carga_peso: grt.carga?.peso_bruto,
    gm_carga_unidad_peso: grt.carga?.unidad_peso || "KGM",
    gm_carga_contenedor: grt.carga?.contenedor_numero,
    gm_carga_precinto: grt.carga?.precinto_numero,
    gm_pagador_flete: grt.traslado?.pagador_flete || "REMITENTE",
    gm_retorno_vehiculo: grt.traslado?.retorno_vehiculo_vacio,
    gm_retorno_envases: grt.traslado?.retorno_envases_vacios,
    gm_subcontratado: grt.traslado?.transporte_subcontratado,
    gm_transbordo: grt.traslado?.transbordo_programado,
    gm_sub_ruc: grt.subcontratador?.ruc,
    gm_sub_razon: grt.subcontratador?.razon_social,
    gm_pag_ruc: grt.pagador?.ruc,
    gm_pag_razon: grt.pagador?.razon_social,
    gm_veh_placa: grt.vehiculo?.placa_principal,
    gm_veh_placa_secundaria: grt.vehiculo?.placa_secundaria,
    gm_veh_mtc: grt.vehiculo?.registro_mtc,
    gm_veh_tipo: grt.vehiculo?.tipo,
    gm_veh_marca: grt.vehiculo?.marca,
    gm_veh_modelo: grt.vehiculo?.modelo,
    gm_con_documento: grt.conductor?.documento,
    gm_con_nombres: grt.conductor?.nombres,
    gm_con_apellidos: grt.conductor?.apellidos,
    gm_con_licencia: grt.conductor?.licencia,
    gm_observaciones: grt.observaciones,
  };
  Object.entries(valores).forEach(([campo, valor]) => docAsignar(campo, valor ?? ""));
  alternarCondicionesGuiaManual();

  const aviso = document.getElementById("gm_aviso_edicion");
  if (aviso) {
    aviso.hidden = false;
    aviso.innerHTML = `Editando <strong>${esc(grt.numero || "")}</strong>${grt.estado === "RECHAZADA" ? " (rechazada: al guardar se generará un número nuevo)" : ""}. <button type="button" class="doc-enlace" onclick="reiniciarGuiaManual()">Cancelar edición</button>`;
  }
  const boton = document.getElementById("gm_boton_guardar");
  if (boton) boton.textContent = "GUARDAR CAMBIOS";
  programarVistaDocManual();
  document.getElementById("gre_panel_manual")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function htmlTabsModoDocumento(tipo) {
  const atributo = tipo === "factura" ? "data-fac-modo" : "data-gre-modo";
  const funcion = tipo === "factura" ? "cambiarModoFacturacion" : "cambiarModoGuias";
  const etiquetaServicio = tipo === "factura" ? "Desde servicio aprobado" : "Desde operación";
  const etiquetaManual = tipo === "factura" ? "Factura manual" : "GRE Transportista manual";
  return `
    <div class="doc-modo-tabs" role="tablist" aria-label="Forma de emisión">
      <button type="button" role="tab" ${atributo}="servicio" aria-selected="true"
        class="doc-modo-tabs__boton doc-modo-tabs__boton--activo" onclick="${funcion}('servicio')">${esc(etiquetaServicio)}</button>
      <button type="button" role="tab" ${atributo}="manual" aria-selected="false"
        class="doc-modo-tabs__boton" onclick="${funcion}('manual')">${esc(etiquetaManual)}</button>
    </div>
  `;
}
