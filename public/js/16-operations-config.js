// ================================================================
// FASE 2 - OPERACIONES
// ================================================================

//Esta parte fue modificada//

const CAMPOS_DATOS_COTIZADOS_OPERACION = [
  { numero: "OS", nombre: "numero_orden_servicio", etiqueta: "Número de orden de servicio", soloLectura: true },
  { numero: "COT", nombre: "numero_cotizacion", etiqueta: "Número de cotización", soloLectura: true },
  { numero: 3, nombre: "proveedor_nombre", etiqueta: "Proveedor - razón social", soloLectura: true },
  { numero: 4, nombre: "proveedor_ruc", etiqueta: "Proveedor - RUC", soloLectura: true },
  { numero: 16, nombre: "cliente_nombre", etiqueta: "Cliente - razón social", soloLectura: true },
  { numero: 17, nombre: "cliente_ruc", etiqueta: "Cliente - RUC", soloLectura: true },
  { numero: 18, nombre: "cliente_contacto", etiqueta: "Contacto del cliente", soloLectura: true },
  { numero: 19, nombre: "cliente_celular", etiqueta: "Celular del cliente", soloLectura: true },
  { numero: 20, nombre: "servicio_empresa_nombre", etiqueta: "Empresa del servicio", soloLectura: true },
  { numero: 21, nombre: "tipo_carga", etiqueta: "Tipo de carga", soloLectura: true },
  { numero: 22, nombre: "tipo_servicio", etiqueta: "Tipo de servicio", soloLectura: true },
  { numero: 23, nombre: "carga_descripcion", etiqueta: "Descripción de la carga", soloLectura: true },
  { numero: 24, nombre: "peso_total", etiqueta: "Peso total", tipo: "number", soloLectura: true },
];

const GRUPOS_TRAZABILIDAD_OPERACION = [
  {
    clave: "VACIO_RECOJO",
    titulo: "RECOJO CONTENEDOR VACÍO",
    campos: [
      { numero: 25, nombre: "vacio_punto", etiqueta: "Punto" },
      { numero: 26, nombre: "vacio_h_cita", etiqueta: "Hora de cita", tipo: "time" },
      { numero: 27, nombre: "vacio_h_llegada", etiqueta: "Hora de llegada", tipo: "time" },
      { numero: 28, nombre: "vacio_h_ingreso", etiqueta: "Hora de ingreso", tipo: "time" },
      { numero: 29, nombre: "vacio_h_inicio_carga", etiqueta: "Inicio de carga", tipo: "time" },
      { numero: 30, nombre: "vacio_h_termino_carga", etiqueta: "Término de carga", tipo: "time" },
      { numero: 31, nombre: "vacio_h_salida", etiqueta: "Hora de salida", tipo: "time" },
      { numero: 32, nombre: "vacio_fecha", etiqueta: "Fecha", tipo: "date" },
    ],
  },
  {
    clave: "PUERTO_RECOJO",
    titulo: "RECOJO EN PUERTO O ALMACÉN",
    campos: [
      { numero: 33, nombre: "puerto_recojo_punto", etiqueta: "Punto" },
      { numero: 34, nombre: "puerto_recojo_h_cita", etiqueta: "Hora de cita", tipo: "time" },
      { numero: 35, nombre: "puerto_recojo_h_llegada", etiqueta: "Hora de llegada", tipo: "time" },
      { numero: 36, nombre: "puerto_recojo_h_inicio_carga", etiqueta: "Inicio de carga", tipo: "time" },
      { numero: 37, nombre: "puerto_recojo_h_termino_carga", etiqueta: "Término de carga", tipo: "time" },
      { numero: 38, nombre: "puerto_recojo_h_salida", etiqueta: "Hora de salida", tipo: "time" },
      { numero: 39, nombre: "puerto_recojo_fecha", etiqueta: "Fecha", tipo: "date" },
    ],
  },
  {
    clave: "CLIENTE_RECOJO",
    titulo: "RECOJO EN CLIENTE",
    campos: [
      { numero: 40, nombre: "cliente_recojo_punto", etiqueta: "Punto" },
      { numero: 41, nombre: "cliente_recojo_h_cita", etiqueta: "Hora de cita", tipo: "time" },
      { numero: 42, nombre: "cliente_recojo_h_llegada", etiqueta: "Hora de llegada", tipo: "time" },
      { numero: 43, nombre: "cliente_recojo_h_inicio_carga", etiqueta: "Inicio de carga", tipo: "time" },
      { numero: 44, nombre: "cliente_recojo_h_termino_carga", etiqueta: "Término de carga", tipo: "time" },
      { numero: 45, nombre: "cliente_recojo_h_salida", etiqueta: "Hora de salida", tipo: "time" },
      { numero: 46, nombre: "cliente_recojo_fecha", etiqueta: "Fecha", tipo: "date" },
    ],
  },
  {
    clave: "CLIENTE_DESCARGA",
    titulo: "DESCARGA EN CLIENTE",
    campos: [
      { numero: 47, nombre: "cliente_descarga_punto", etiqueta: "Punto" },
      { numero: 48, nombre: "cliente_descarga_h_cita", etiqueta: "Hora de cita", tipo: "time" },
      { numero: 49, nombre: "cliente_descarga_h_llegada", etiqueta: "Hora de llegada", tipo: "time" },
      { numero: 50, nombre: "cliente_descarga_h_inicio_descarga", etiqueta: "Inicio de descarga", tipo: "time" },
      { numero: 51, nombre: "cliente_descarga_h_termino_descarga", etiqueta: "Término de descarga", tipo: "time" },
      { numero: 52, nombre: "cliente_descarga_h_salida", etiqueta: "Hora de salida", tipo: "time" },
      { numero: 53, nombre: "cliente_descarga_fecha", etiqueta: "Fecha", tipo: "date" },
    ],
  },
  {
    clave: "PUERTO_DESCARGA",
    titulo: "DESCARGA EN PUERTO O ALMACÉN",
    campos: [
      { numero: 54, nombre: "puerto_descarga_punto", etiqueta: "Punto" },
      { numero: 55, nombre: "puerto_descarga_h_cita", etiqueta: "Hora de cita", tipo: "time" },
      { numero: 56, nombre: "puerto_descarga_h_llegada", etiqueta: "Hora de llegada", tipo: "time" },
      { numero: 57, nombre: "puerto_descarga_h_inicio_descarga", etiqueta: "Inicio de descarga", tipo: "time" },
      { numero: 58, nombre: "puerto_descarga_h_termino_descarga", etiqueta: "Término de descarga", tipo: "time" },
      { numero: 59, nombre: "puerto_descarga_h_salida", etiqueta: "Hora de salida", tipo: "time" },
      { numero: 60, nombre: "puerto_descarga_fecha", etiqueta: "Fecha", tipo: "date" },
    ],
  },
  {
    clave: "VACIO_DEVOLUCION",
    titulo: "DEVOLUCIÓN DE VACÍO",
    campos: [
      { numero: 61, nombre: "devolucion_vacio_punto", etiqueta: "Punto" },
      { numero: 62, nombre: "devolucion_vacio_h_cita", etiqueta: "Hora de cita", tipo: "time" },
      { numero: 63, nombre: "devolucion_vacio_h_llegada", etiqueta: "Hora de llegada", tipo: "time" },
      { numero: "63A", nombre: "devolucion_vacio_h_inicio_descarga", etiqueta: "Inicio de descarga", tipo: "time" },
      { numero: "63B", nombre: "devolucion_vacio_h_termino_descarga", etiqueta: "Término de descarga", tipo: "time" },
      { numero: 64, nombre: "devolucion_vacio_h_salida", etiqueta: "Hora de salida", tipo: "time" },
      { numero: 65, nombre: "devolucion_vacio_fecha", etiqueta: "Fecha", tipo: "date" },
    ],
  },
];

const CAMPOS_DOCUMENTOS_OPERACION = [
  { numero: "FC", nombre: "factura_cliente", etiqueta: "Factura del cliente" },
  { numero: "BL", nombre: "documento_bl", etiqueta: "Documento BL" },
  { numero: "BK", nombre: "documento_bk", etiqueta: "Documento BK" },
  { numero: 68, nombre: "contenedor_numero", etiqueta: "Número de contenedor" },
  { numero: 70, nombre: "dam_numero", etiqueta: "Número de DAM" },
  // Las guías de remitente y transportista se completan automáticamente
  // desde el módulo "Guías de remisión"; aquí son de solo lectura.
  { numero: 71, nombre: "gr_remitente", etiqueta: "Guía de remisión del remitente", soloLectura: true, autocompletado: true, ayuda: "Se completa desde Guías de remisión" },
  { numero: 73, nombre: "gr_transportista_logistc_world", etiqueta: "Guía de remisión del transportista", soloLectura: true, autocompletado: true, ayuda: "Se completa desde Guías de remisión" },
  { numero: 72, nombre: "gr_transportista_proveedor", etiqueta: "Guía del transportista proveedor" },
];

const CAMPOS_FACTURACION_OPERACION = [
  { numero: 75, nombre: "fecha_facturacion_logistc", etiqueta: "Fecha de facturación LOGIN WORLD", tipo: "date" },
  { numero: 76, nombre: "nro_factura_logistc", etiqueta: "Factura LOGIN WORLD" },
  { numero: 77, nombre: "fecha_facturacion_proveedor", etiqueta: "Fecha de factura del proveedor", tipo: "date" },
  { numero: 78, nombre: "nro_factura_proveedor", etiqueta: "Factura del proveedor" },
  { numero: 79, nombre: "monto_factura_proveedor_subtotal", etiqueta: "Subtotal del proveedor", tipo: "number", paso: "0.01", minimo: "0" },
  { numero: 80, nombre: "igv_factura_proveedor", etiqueta: "IGV del proveedor", tipo: "number", paso: "0.01", minimo: "0" },
  { numero: 81, nombre: "total_factura_proveedor", etiqueta: "Total de factura del proveedor", tipo: "number", paso: "0.01", minimo: "0" },
  { numero: 82, nombre: "fecha_recepcion_docs_fisico", etiqueta: "Recepción de documentos físicos", tipo: "date" },
  { numero: 83, nombre: "estado_facturacion_completado", etiqueta: "Facturación completada", tipo: "checkbox" },
  { numero: 84, nombre: "nro_detraccion", etiqueta: "Número de detracción" },
  { numero: 85, nombre: "fecha_detraccion", etiqueta: "Fecha de detracción", tipo: "date" },
  { numero: 86, nombre: "monto_detraccion", etiqueta: "Monto de detracción", tipo: "number", paso: "0.01", minimo: "0" },
  { numero: 87, nombre: "saldo_final_pagar_proveedor", etiqueta: "Saldo final a pagar", tipo: "number", paso: "0.01", minimo: "0" },
  { numero: 88, nombre: "fecha_estimada_pago_proveedor", etiqueta: "Fecha estimada de pago", tipo: "date" },
  {
    numero: 89,
    nombre: "estado_pago_final",
    etiqueta: "Estado final del pago",
    tipo: "select",
    opciones: [
      { valor: "PENDIENTE", texto: "Pendiente" },
      { valor: "PAGADO", texto: "Pagado" },
    ],
  },
];

function idCampoOperacion(prefijo, nombre) {
  return `op_${prefijo}_${nombre}`;
}

function renderCampoConfiguradoOperacion(campo, prefijo) {
  const id = idCampoOperacion(prefijo, campo.nombre);
  const etiqueta = campo.etiqueta;

  if (campo.tipo === "checkbox") {
    return `
      <label class="operacion-checkbox">
        <input type="checkbox" id="${id}">
        <span>${etiqueta}</span>
      </label>
    `;
  }

  if (campo.tipo === "select") {
    return `
      <div class="maestro-form__field-group">
        <label class="maestro-form__label" for="${id}">${etiqueta}</label>
        <select id="${id}" class="maestro-form__select">
          ${campo.opciones.map((opcion) => `
            <option value="${opcion.valor}">${opcion.texto}</option>
          `).join("")}
        </select>
      </div>
    `;
  }

  return `
    <div class="maestro-form__field-group">
      <label class="maestro-form__label" for="${id}">${etiqueta}</label>
      <input
        type="${campo.tipo || "text"}"
        id="${id}"
        class="maestro-form__input"
        ${campo.paso ? `step="${campo.paso}"` : ""}
        ${campo.minimo ? `min="${campo.minimo}"` : ""}
        ${campo.soloLectura ? "readonly" : ""}
        ${campo.ayuda ? `placeholder="${campo.ayuda}" title="${campo.ayuda}"` : ""}
      >
    </div>
  `;
}

function renderCamposConfiguradosOperacion(campos, prefijo) {
  return `
    <div class="operacion-campos-grid">
      ${campos.map((campo) =>
        renderCampoConfiguradoOperacion(campo, prefijo)
      ).join("")}
    </div>
  `;
}

function renderDatosCotizadosOperacion() {
  return `
    <details class="operacion-bloque" open>
      <summary>
        <span>Datos heredados de cotización</span>
      </summary>
      <div class="operacion-bloque__contenido">
        ${renderCamposConfiguradosOperacion(
          CAMPOS_DATOS_COTIZADOS_OPERACION,
          "datos_cotizados"
        )}
      </div>
    </details>
  `;
}

function renderTrazabilidadOperacion() {
  return `
    <details class="operacion-bloque" open>
      <summary>
        <span>Trazabilidad del servicio</span>
      </summary>
      <div class="operacion-bloque__contenido">
        <input type="hidden" id="op_trazabilidad_etapa_activa" value="VACIO_RECOJO">
        <div class="operacion-etapas" role="group" aria-label="Etapas de trazabilidad">
          ${GRUPOS_TRAZABILIDAD_OPERACION.map((grupo, indice) => `
            <button type="button" id="op_etapa_boton_${grupo.clave}" class="operacion-etapas__boton${indice === 0 ? " is-active" : ""}"
              aria-haspopup="dialog" aria-controls="op_trazabilidad_dialogo"
              data-etapa-boton="${grupo.clave}" onclick="abrirEtapaTrazabilidadOperacion('${grupo.clave}')">
              <span>${indice + 1}.</span> ${grupo.titulo}
            </button>
          `).join("")}
        </div>
        <div class="operacion-horas-resumen" id="op_resumen_horas" aria-live="polite">
          <h5>Horas registradas</h5>
          <p>Aún no hay horas registradas en el servicio.</p>
        </div>
      </div>
    </details>
    <dialog id="op_trazabilidad_dialogo" class="operacion-trazabilidad-dialogo" aria-labelledby="op_trazabilidad_dialogo_titulo">
      <div class="operacion-trazabilidad-dialogo__cabecera">
        <div>
          <span class="eyebrow">TRAZABILIDAD DEL SERVICIO</span>
          <h3 id="op_trazabilidad_dialogo_titulo">Registrar horas</h3>
        </div>
        <button type="button" class="operacion-trazabilidad-dialogo__cerrar" aria-label="Cerrar ventana" onclick="cerrarEtapaTrazabilidadOperacion()">×</button>
      </div>
      <div class="operacion-trazabilidad-dialogo__contenido">
        ${GRUPOS_TRAZABILIDAD_OPERACION.map((grupo, indice) => `
          <section class="operacion-subgrupo" id="op_etapa_panel_${grupo.clave}" data-etapa-panel="${grupo.clave}" ${indice === 0 ? "" : "hidden"}>
            ${renderCamposConfiguradosOperacion(grupo.campos, "trazabilidad")}
            <div class="operacion-horas-acciones">
              <button type="button" id="op_registrar_horas_${grupo.clave}" class="maestro-form__btn-submit" onclick="registrarHorasTrazabilidadOperacion('${grupo.clave}')">REGISTRAR HORAS</button>
            </div>
          </section>
        `).join("")}
      </div>
    </dialog>
  `;
}

function mostrarResumenHorasTrazabilidad(trazabilidad = {}) {
  const cuadro = document.getElementById("op_resumen_horas");
  if (!cuadro) return;
  const grupos = GRUPOS_TRAZABILIDAD_OPERACION.map((grupo) => ({
    grupo,
    horas: grupo.campos.filter((campo) => campo.tipo === "time" && trazabilidad?.[campo.nombre]),
  })).filter((item) => item.horas.length);
  cuadro.innerHTML = `<h5>Horas registradas</h5>` + (grupos.length
    ? grupos.map(({ grupo, horas }) => `<section class="operacion-horas-resumen__etapa">
        <h6>${grupo.titulo}</h6>
        <div class="operacion-horas-resumen__grid">${horas.map((campo) => `
          <div><span>${campo.etiqueta}</span><strong>${esc(trazabilidad[campo.nombre])}</strong></div>
        `).join("")}</div>
      </section>`).join("")
    : "<p>Aún no hay horas registradas en el servicio.</p>");
}

function abrirEtapaTrazabilidadOperacion(clave) {
  if (!GRUPOS_TRAZABILIDAD_OPERACION.some((grupo) => grupo.clave === clave)) return;
  seleccionarEtapaTrazabilidadOperacion(clave);
  document.getElementById("op_trazabilidad_dialogo")?.showModal();
}

function cerrarEtapaTrazabilidadOperacion() {
  const dialogo = document.getElementById("op_trazabilidad_dialogo");
  if (dialogo?.open) dialogo.close();
}

function seleccionarEtapaTrazabilidadOperacion(clave) {
  if (!GRUPOS_TRAZABILIDAD_OPERACION.some((grupo) => grupo.clave === clave)) return;
  const campo = document.getElementById("op_trazabilidad_etapa_activa");
  if (campo) campo.value = clave;
  document.querySelectorAll("[data-etapa-boton]").forEach((boton) => {
    const activa = boton.dataset.etapaBoton === clave;
    boton.classList.toggle("is-active", activa);
  });
  document.querySelectorAll("[data-etapa-panel]").forEach((panel) => {
    panel.hidden = panel.dataset.etapaPanel !== clave;
  });
  const grupo = GRUPOS_TRAZABILIDAD_OPERACION.find((item) => item.clave === clave);
  const titulo = document.getElementById("op_trazabilidad_dialogo_titulo");
  if (titulo) titulo.textContent = grupo.titulo;
}

function etapaTrazabilidadGuardada(trazabilidad = {}) {
  trazabilidad = trazabilidad || {};
  if (GRUPOS_TRAZABILIDAD_OPERACION.some((grupo) => grupo.clave === trazabilidad.etapa_activa)) {
    return trazabilidad.etapa_activa;
  }
  const grupoConDatos = GRUPOS_TRAZABILIDAD_OPERACION.find((grupo) =>
    grupo.campos.some((campo) => trazabilidad[campo.nombre])
  );
  if (grupoConDatos) return grupoConDatos.clave;
  return { VACIO: "VACIO_RECOJO", PUERTO: "PUERTO_RECOJO", CLIENTE: "CLIENTE_RECOJO" }[trazabilidad.ruta_tipo] || "VACIO_RECOJO";
}

function renderDocumentosOperacion() {
  return `
    <details class="operacion-bloque" open>
      <summary>
        <span>Control operativo y documentación</span>
      </summary>
      <div class="operacion-bloque__contenido">
        ${renderCamposConfiguradosOperacion(
          CAMPOS_DOCUMENTOS_OPERACION,
          "documentos"
        )}
      </div>
    </details>
  `;
}

function renderFacturacionOperacion() {
  return `
    <details class="operacion-bloque" open>
      <summary>
        <span>Facturación y cierre</span>
      </summary>
      <div class="operacion-bloque__contenido">
        ${renderCamposConfiguradosOperacion(
          CAMPOS_FACTURACION_OPERACION,
          "facturacion"
        )}
      </div>
    </details>
  `;
}

