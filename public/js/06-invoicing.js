// ================================================================
// FASE 4 - FACTURACION SIMULADA
// ================================================================

function fechaInputHoy() {
  const hoy = new Date();
  const desplazamiento = hoy.getTimezoneOffset() * 60000;
  return new Date(hoy.getTime() - desplazamiento)
    .toISOString()
    .slice(0, 10);
}

function documentoOperacionFacturacion(preliquidacion) {
  return preliquidacion?.operacion?.documentos || {};
}

function guiaTransportistaFacturacion(preliquidacion) {
  const documentos = documentoOperacionFacturacion(preliquidacion);
  return documentos.gr_transportista_logistc_world ||
    documentos.gr_transportista_proveedor ||
    "";
}

function tieneGuiasFacturacion(preliquidacion) {
  const documentos = documentoOperacionFacturacion(preliquidacion);
  return Boolean(
    documentos.gr_remitente && guiaTransportistaFacturacion(preliquidacion)
  );
}

function renderFacturacion(area) {
  cambiarTitulo("Facturación");
  facturaEditandoId = null;

  area.innerHTML = `
    <section class="module-page facturacion-page">
      <header class="module-title-simple">
        <h1>Facturación</h1>
      </header>

      <div id="fac_sunat_estado_config" class="facturacion-alerta" role="status">
        <strong>Integración SUNAT</strong>
        <span>
          Verificando certificado y credenciales de emisión...
        </span>
      </div>

      <div id="fac_nubefact_estado_config" class="facturacion-alerta facturacion-alerta--nubefact" role="status">
        <strong>Integración Nubefact</strong>
        <span>Verificando ruta y token...</span>
      </div>

      <form
        id="form-facturacion"
        class="maestro-form facturacion-form"
        onsubmit="crearFacturaSimulada(event)"
      >
        <details class="operacion-bloque" open>
          <summary>
            <span>Servicio aprobado</span>
            <small>Una preliquidación por factura</small>
          </summary>

          <div class="operacion-bloque__contenido">
            <div class="facturacion-selector-grid">
              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="fac_preliquidacion">
                  Orden de servicio
                </label>
                <select
                  id="fac_preliquidacion"
                  class="maestro-form__select"
                  onchange="seleccionarPreliquidacionFacturacion()"
                  required
                >
                  <option value="">Cargando servicios aprobados...</option>
                </select>
                <small class="facturacion-field-help">
                  Solo se muestran preliquidaciones aprobadas que todavía no fueron facturadas.
                </small>
              </div>

              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="fac_fecha_emision">
                  Fecha de emisión
                </label>
                <input
                  id="fac_fecha_emision"
                  class="maestro-form__input"
                  type="date"
                  value="${fechaInputHoy()}"
                  required
                >
              </div>
            </div>

            <div class="facturacion-datos-grid">
              ${datoFacturacionHtml("Cliente", "fac_dato_cliente")}
              ${datoFacturacionHtml("RUC", "fac_dato_ruc")}
              ${datoFacturacionHtml("Servicio", "fac_dato_servicio")}
              ${datoFacturacionHtml("Ruta", "fac_dato_ruta")}
              ${datoFacturacionHtml("Contenedor", "fac_dato_contenedor")}
              ${datoFacturacionHtml("Guía remitente", "fac_dato_guia_remitente")}
              ${datoFacturacionHtml("Guía transportista", "fac_dato_guia_transportista")}
              ${datoFacturacionHtml("Condición de pago", "fac_dato_pago")}
            </div>

            <div id="fac_guias_alerta" class="facturacion-guias-alerta" hidden></div>
          </div>
        </details>

        <details class="operacion-bloque" open>
          <summary>
            <span>Importes y detracción</span>
            <small>Cálculo previo a la generación del PDF</small>
          </summary>

          <div class="operacion-bloque__contenido">
            <div class="facturacion-calculo-grid">
              <article class="facturacion-calculo-card">
                <span>Valor de venta</span>
                <strong id="fac_subtotal" data-valor="0">S/ 0.00</strong>
                <small>Venta final aprobada</small>
              </article>
              <article class="facturacion-calculo-card">
                <span>IGV 18%</span>
                <strong id="fac_igv" data-valor="0">S/ 0.00</strong>
                <small>Calculado por el servidor</small>
              </article>
              <article class="facturacion-calculo-card facturacion-calculo-card--total">
                <span>Importe total</span>
                <strong id="fac_total" data-valor="0">S/ 0.00</strong>
                <small>Total del comprobante</small>
              </article>
              <article class="facturacion-calculo-card facturacion-calculo-card--detraccion">
                <span>Detracción estimada</span>
                <strong id="fac_detraccion_monto">S/ 0.00</strong>
                <small id="fac_detraccion_base">Base S/ 0.00</small>
              </article>
            </div>

            <div class="facturacion-detraccion-grid">
              <label class="facturacion-switch">
                <input
                  id="fac_detraccion_aplica"
                  type="checkbox"
                  onchange="recalcularFacturaSimulada()"
                >
                <span>
                  <strong>Aplicar detracción</strong>
                  <small>Código 027 · Transporte de carga</small>
                </span>
              </label>

              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="fac_valor_referencial">
                  Valor referencial del servicio (tipo 01)
                </label>
                <input
                  id="fac_valor_referencial"
                  class="maestro-form__input"
                  type="number"
                  min="0"
                  step="0.01"
                  value="0"
                  readonly
                >
                <small class="facturacion-field-help">
                  Se toma el mayor de los valores 02 y 03. Verifique los importes de ruta y vehículo con la tabla MTC vigente.
                </small>
              </div>

              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="fac_valor_referencial_carga_efectiva">
                  Valor referencial de carga efectiva (tipo 02)
                </label>
                <input id="fac_valor_referencial_carga_efectiva" class="maestro-form__input" type="number" min="0" step="0.01" value="0" oninput="recalcularFacturaSimulada()">
              </div>

              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="fac_valor_referencial_carga_nominal">
                  Valor referencial de carga útil nominal (tipo 03)
                </label>
                <input id="fac_valor_referencial_carga_nominal" class="maestro-form__input" type="number" min="0" step="0.01" value="0" oninput="recalcularFacturaSimulada()">
              </div>

              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="fac_detraccion_porcentaje">
                  Porcentaje
                </label>
                <input
                  id="fac_detraccion_porcentaje"
                  class="maestro-form__input"
                  type="number"
                  min="4"
                  max="4"
                  step="1"
                  value="4"
                  readonly
                >
                <small class="facturacion-field-help">Tasa SUNAT fija para el código 027.</small>
              </div>
            </div>

            <div class="maestro-form__field-group facturacion-observacion">
              <label class="maestro-form__label" for="fac_observacion">
                Observación para el comprobante
              </label>
              <textarea
                id="fac_observacion"
                class="maestro-form__input"
                rows="3"
                maxlength="500"
                placeholder="Información complementaria opcional"
              ></textarea>
            </div>
          </div>
        </details>

        <footer class="facturacion-form__actions">
          <div>
            <strong id="fac_accion_titulo">Generar representación PDF</strong>
            <small id="fac_accion_ayuda">La operación quedará bloqueada para evitar una segunda factura.</small>
          </div>
          <button
            id="btn-cancelar-edicion-factura"
            type="button"
            class="button-refresh facturacion-cancelar-edicion"
            onclick="cancelarEdicionFacturaSimulada()"
            hidden
          >
            CANCELAR EDICIÓN
          </button>
          <button
            id="btn-generar-factura"
            type="submit"
            class="maestro-form__btn-submit"
          >
            PREPARAR FACTURA ELECTRÓNICA
          </button>
        </footer>
      </form>

      <section class="maestro-listado facturacion-listado">
        <header class="maestro-listado__header">
          <div>
            <span class="eyebrow">HISTORIAL ELECTRÓNICO</span>
            <h3 class="maestro-listado__title">Facturas generadas</h3>
          </div>
          <button
            type="button"
            class="maestro-listado__btn-refresh"
            onclick="cargarDatosFacturacion()"
          >
            Actualizar
          </button>
        </header>

        <div class="tabla-header">
          <input type="search" id="buscar-facturas-solicitante" class="maestro-form__input" placeholder="Buscar facturas por nombre o DNI del solicitante" oninput="renderTablaFacturas()" aria-label="Buscar facturas por solicitante">
        </div>

        <div class="maestro-listado__table-wrapper">
          <table class="maestro-listado__table facturacion-tabla">
            <thead>
              <tr>
                <th>Comprobante</th>
                <th>Fecha</th>
                <th>Orden</th>
                <th>Cliente</th>
                <th>Total</th>
                <th>Detracción</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody id="tabla-facturas-body">
              <tr><td colspan="8">Cargando...</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </section>
  `;

  cargarEstadoConfiguracionSunat("factura", "fac_sunat_estado_config");
  cargarEstadoConfiguracionNubefact("fac_nubefact_estado_config")
    .then(() => renderTablaFacturas());
  return cargarDatosFacturacion();
}

function datoFacturacionHtml(etiqueta, id) {
  return `
    <div class="facturacion-dato">
      <span>${esc(etiqueta)}</span>
      <strong id="${id}">---</strong>
    </div>
  `;
}

function renderSelectorFacturacion() {
  const selector = document.getElementById("fac_preliquidacion");
  if (!selector) return;

  selector.innerHTML = `
    <option value="">Seleccione una preliquidación aprobada</option>
    ${preliquidacionesFacturacionCache.map((preliquidacion) => {
      const orden = preliquidacion.datos_base?.numero_orden_servicio || "Sin orden";
      const cliente = preliquidacion.cliente?.razon_social || "Cliente no identificado";
      const estadoGuias = tieneGuiasFacturacion(preliquidacion)
        ? ""
        : " · GUÍAS PENDIENTES";
      return `<option value="${esc(preliquidacion._id)}">${esc(orden)} · ${esc(cliente)}${estadoGuias}</option>`;
    }).join("")}
  `;
}

function seleccionarPreliquidacionFacturacion() {
  const id = document.getElementById("fac_preliquidacion")?.value;
  const preliquidacion = preliquidacionesFacturacionCache.find(
    (item) => String(item._id) === String(id)
  );
  const documentos = documentoOperacionFacturacion(preliquidacion);
  const datos = preliquidacion?.datos_base || {};
  const cotizacion = preliquidacion?.cotizacion || preliquidacion?.operacion?.cotizacion || {};
  const diasCredito = Number(
    cotizacion.dias_credito ?? cotizacion.cliente?.dias_credito ?? 0
  );

  const valores = {
    fac_dato_cliente: preliquidacion?.cliente?.razon_social || "---",
    fac_dato_ruc: preliquidacion?.cliente?.documento || "---",
    fac_dato_servicio: datos.tipo_servicio || "---",
    fac_dato_ruta: [datos.origen, datos.destino].filter(Boolean).join(" → ") || "---",
    fac_dato_contenedor: documentos.contenedor_numero || "---",
    fac_dato_guia_remitente: documentos.gr_remitente || "Pendiente",
    fac_dato_guia_transportista: guiaTransportistaFacturacion(preliquidacion) || "Pendiente",
    fac_dato_pago: diasCredito > 0 ? `Crédito · ${diasCredito} días` : "Contado",
  };

  Object.entries(valores).forEach(([elementoId, valor]) => {
    const elemento = document.getElementById(elementoId);
    if (elemento) elemento.textContent = valor;
  });

  const subtotal = Number(preliquidacion?.resumen?.venta_final || 0);
  const igv = Math.round((subtotal * 0.18 + Number.EPSILON) * 100) / 100;
  const total = Math.round((subtotal + igv + Number.EPSILON) * 100) / 100;
  const subtotalElemento = document.getElementById("fac_subtotal");
  const igvElemento = document.getElementById("fac_igv");
  const totalElemento = document.getElementById("fac_total");
  if (subtotalElemento) {
    subtotalElemento.dataset.valor = subtotal;
    subtotalElemento.textContent = moneda(subtotal);
  }
  if (igvElemento) {
    igvElemento.dataset.valor = igv;
    igvElemento.textContent = moneda(igv);
  }
  if (totalElemento) {
    totalElemento.dataset.valor = total;
    totalElemento.textContent = moneda(total);
  }

  const aplica = document.getElementById("fac_detraccion_aplica");
  if (aplica) aplica.checked = total > 400;

  const alerta = document.getElementById("fac_guias_alerta");
  const boton = document.getElementById("btn-generar-factura");
  const guiasCompletas = preliquidacion && tieneGuiasFacturacion(preliquidacion);
  if (alerta) {
    alerta.hidden = !preliquidacion || guiasCompletas;
    alerta.textContent = guiasCompletas
      ? ""
      : "La operación necesita una guía remitente y una guía transportista antes de facturarse.";
  }
  if (boton) boton.disabled = !preliquidacion || !guiasCompletas;

  recalcularFacturaSimulada();
}

function recalcularFacturaSimulada() {
  const total = Number(document.getElementById("fac_total")?.dataset.valor || 0);
  const valorCargaEfectiva = Math.max(0, Number(document.getElementById("fac_valor_referencial_carga_efectiva")?.value || 0));
  const valorCargaNominal = Math.max(0, Number(document.getElementById("fac_valor_referencial_carga_nominal")?.value || 0));
  const valorReferencial = Math.max(valorCargaEfectiva, valorCargaNominal);
  const campoValorReferencial = document.getElementById("fac_valor_referencial");
  if (campoValorReferencial) campoValorReferencial.value = valorReferencial.toFixed(2);
  const porcentaje = 4;
  const campoPorcentaje = document.getElementById("fac_detraccion_porcentaje");
  if (campoPorcentaje) campoPorcentaje.value = "4";
  const aplica = Boolean(
    document.getElementById("fac_detraccion_aplica")?.checked
  );
  const base = aplica ? Math.max(total, valorReferencial) : 0;
  const monto = aplica ? Math.round(base * porcentaje / 100) : 0;
  const montoElemento = document.getElementById("fac_detraccion_monto");
  const baseElemento = document.getElementById("fac_detraccion_base");
  if (montoElemento) montoElemento.textContent = moneda(monto);
  if (baseElemento) {
    baseElemento.textContent = aplica
      ? `Base ${moneda(base)} · ${porcentaje.toFixed(2)}%`
      : "No aplica";
  }
}

function textoEstadoFactura(factura) {
  const estado = factura?.estado;
  const nubefact = factura?.nubefact || {};
  const modo = nubefact.modo || factura?.sunat?.modo;
  const proveedor = nubefact.enviado_en ? "Nubefact" : "SUNAT";
  if (["ACEPTADA", "OBSERVADA"].includes(estado) && modo !== "produccion") {
    return estado === "OBSERVADA"
      ? `Aceptada en ${modo || "pruebas"} con observaciones · sin validez`
      : `Aceptada en ${modo || "pruebas"} · sin validez fiscal`;
  }
  return {
    SIMULADA: "Documento anterior",
    BORRADOR: "Lista para enviar",
    ENVIANDO: `Procesando en ${proveedor}`,
    INCIERTO: "Resultado pendiente de conciliar · no reenviar",
    ACEPTADA: "Aceptada por SUNAT",
    OBSERVADA: "Aceptada con observación",
    RECHAZADA: "Rechazada por SUNAT",
    ERROR: "Error de envío",
  }[estado] || estado || "---";
}

function renderTablaFacturas() {
  const cuerpo = document.getElementById("tabla-facturas-body");
  if (!cuerpo) return;

  const busqueda = (document.getElementById("buscar-facturas-solicitante")?.value || "").trim().toLocaleUpperCase("es-PE");
  const facturasVisibles = facturasSimuladasCache.filter((factura) => {
    if (!busqueda) return true;
    const solicitante = factura.cotizacion?.solicitante || {};
    return `${solicitante.nombre || ""} ${solicitante.dni || ""}`.toLocaleUpperCase("es-PE").includes(busqueda);
  });

  if (!facturasVisibles.length) {
    cuerpo.innerHTML = `
      <tr>
        <td colspan="8" class="facturacion-tabla-vacia">
          ${busqueda ? "No hay facturas para ese solicitante o DNI." : "Todavía no hay facturas electrónicas."}
        </td>
      </tr>
    `;
    return;
  }

  cuerpo.innerHTML = facturasVisibles.map((factura) => {
    const nubefact = factura.nubefact || {};
    const enviadaNubefact = Boolean(nubefact.enviado_en);
    const enviadaDirecta = Boolean(factura.sunat?.enviado_en);
    const puedeEnviar = Boolean(configuracionNubefactCache?.lista) &&
      ["BORRADOR", "ERROR"].includes(factura.estado) && !enviadaDirecta;
    const puedeEditar = !["ENVIANDO", "INCIERTO", "ACEPTADA", "OBSERVADA", "RECHAZADA"].includes(factura.estado) &&
      !enviadaDirecta && !enviadaNubefact;
    const puedeConsultar = enviadaNubefact && ["ENVIANDO", "INCIERTO", "ACEPTADA", "OBSERVADA"].includes(factura.estado);
    const tieneArtefactos = enviadaNubefact && ["ACEPTADA", "OBSERVADA", "RECHAZADA"].includes(factura.estado);
    return `
    <tr>
      <td><strong>${esc(factura.numero || "---")}</strong></td>
      <td>${fechaCorta(factura.comprobante?.fecha_emision)}</td>
      <td>${esc(factura.referencias?.numero_orden_servicio || "---")}</td>
      <td>${esc(factura.cliente?.razon_social || "---")}${factura.cotizacion?.solicitante?.nombre ? `<small>${esc(factura.cotizacion.solicitante.nombre)} · ${esc(factura.cotizacion.solicitante.dni || "Sin código")}</small>` : ""}</td>
      <td><strong>${moneda(factura.totales?.total)}</strong></td>
      <td>${factura.detraccion?.aplica ? moneda(factura.detraccion?.monto) : "No aplica"}</td>
      <td>
        <span class="facturacion-estado">
          ${esc(textoEstadoFactura(factura))}
          ${enviadaNubefact ? `<small>Nubefact ${esc(nubefact.modo || "")}</small>` : ""}
        </span>
      </td>
      <td>
        <div class="facturacion-pdf-actions">
          ${puedeEditar ? `<button
            type="button"
            class="maestro-listado__btn-action facturacion-edit-action"
            onclick="editarFacturaSimulada('${esc(factura._id)}')"
          >Editar</button>` : ""}
          <button
            class="maestro-listado__btn-action"
            type="button"
            onclick="abrirPdfAutenticado('/api/facturas/${esc(factura._id)}/pdf')"
          >Ver</button>
          <button
            class="maestro-listado__btn-action"
            type="button"
            onclick="abrirPdfAutenticado('/api/facturas/${esc(factura._id)}/pdf?descargar=1', true)"
          >PDF</button>
          ${factura.estado !== "SIMULADA" ? `<button
            class="maestro-listado__btn-action"
            type="button"
            onclick="abrirPdfAutenticado('/api/facturas/${esc(factura._id)}/xml', true)"
          >XML</button>` : ""}
          ${puedeEnviar ? `<button class="maestro-listado__btn-action nubefact-action" type="button" onclick="enviarFacturaNubefact('${esc(factura._id)}')">Enviar Nubefact</button>` : ""}
          ${["BORRADOR", "ERROR"].includes(factura.estado) && !enviadaNubefact ? `<button class="maestro-listado__btn-action" type="button" onclick="enviarFacturaSunat('${esc(factura._id)}')">SUNAT directo</button>` : ""}
          ${puedeConsultar ? `<button class="maestro-listado__btn-action nubefact-action" type="button" onclick="consultarFacturaNubefact('${esc(factura._id)}')">Actualizar Nubefact</button>` : ""}
          ${tieneArtefactos ? `<button class="maestro-listado__btn-action" type="button" onclick="abrirArtefactoFacturaNubefact('${esc(factura._id)}','pdf')">PDF Nubefact</button><button class="maestro-listado__btn-action" type="button" onclick="abrirArtefactoFacturaNubefact('${esc(factura._id)}','xml')">XML Nubefact</button><button class="maestro-listado__btn-action" type="button" onclick="abrirArtefactoFacturaNubefact('${esc(factura._id)}','cdr')">CDR Nubefact</button>` : ""}
          ${["ACEPTADA", "OBSERVADA", "RECHAZADA"].includes(factura.estado) && factura.sunat?.respondido_en ? `<button class="maestro-listado__btn-action" type="button" onclick="abrirPdfAutenticado('/api/facturas/${esc(factura._id)}/sunat/cdr', true)">CDR</button>` : ""}
        </div>
      </td>
    </tr>
  `;
  }).join("");
}


function fechaFacturaParaInput(valor) {
  if (!valor) return fechaInputHoy();
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return fechaInputHoy();
  return fecha.toISOString().slice(0, 10);
}


function editarFacturaSimulada(id) {
  const factura = facturasSimuladasCache.find(
    (item) => String(item._id) === String(id)
  );

  if (!factura) {
    alert("No fue posible encontrar la factura seleccionada.");
    return;
  }

  facturaEditandoId = String(factura._id);

  const selector = document.getElementById("fac_preliquidacion");
  const preliquidacionId =
    factura.preliquidacion?._id || factura.preliquidacion || "";
  const orden = factura.referencias?.numero_orden_servicio || "Sin orden";
  const cliente = factura.cliente?.razon_social || "Cliente no identificado";

  if (selector) {
    selector.innerHTML = `
      <option value="${esc(preliquidacionId)}" selected>
        ${esc(orden)} · ${esc(cliente)}
      </option>
    `;
    selector.disabled = true;
  }

  const valores = {
    fac_dato_cliente: cliente,
    fac_dato_ruc: factura.cliente?.ruc || "---",
    fac_dato_servicio: factura.referencias?.tipo_servicio || "---",
    fac_dato_ruta: [
      factura.referencias?.origen,
      factura.referencias?.destino,
    ].filter(Boolean).join(" → ") || "---",
    fac_dato_contenedor: factura.referencias?.contenedor_numero || "---",
    fac_dato_guia_remitente:
      factura.referencias?.guia_remision_remitente || "Pendiente",
    fac_dato_guia_transportista:
      factura.referencias?.guia_remision_transportista || "Pendiente",
    fac_dato_pago: factura.comprobante?.forma_pago === "CREDITO"
      ? `Crédito · ${Number(factura.comprobante?.dias_credito || 0)} días`
      : "Contado",
  };

  Object.entries(valores).forEach(([elementoId, valor]) => {
    const elemento = document.getElementById(elementoId);
    if (elemento) elemento.textContent = valor;
  });

  const fechaEmision = document.getElementById("fac_fecha_emision");
  const observacion = document.getElementById("fac_observacion");
  const aplica = document.getElementById("fac_detraccion_aplica");
  const valorReferencial = document.getElementById("fac_valor_referencial");
  const valorCargaEfectiva = document.getElementById("fac_valor_referencial_carga_efectiva");
  const valorCargaNominal = document.getElementById("fac_valor_referencial_carga_nominal");
  const porcentaje = document.getElementById("fac_detraccion_porcentaje");
  const subtotal = document.getElementById("fac_subtotal");
  const igv = document.getElementById("fac_igv");
  const total = document.getElementById("fac_total");
  const alerta = document.getElementById("fac_guias_alerta");
  const botonGuardar = document.getElementById("btn-generar-factura");
  const botonCancelar = document.getElementById("btn-cancelar-edicion-factura");
  const tituloAccion = document.getElementById("fac_accion_titulo");
  const ayudaAccion = document.getElementById("fac_accion_ayuda");

  if (fechaEmision) {
    fechaEmision.value = fechaFacturaParaInput(
      factura.comprobante?.fecha_emision
    );
  }
  if (observacion) {
    observacion.value = factura.comprobante?.observacion || "";
  }
  if (aplica) aplica.checked = Boolean(factura.detraccion?.aplica);
  if (valorReferencial) {
    valorReferencial.value = Math.max(
      Number(factura.detraccion?.valor_referencial_carga_efectiva || 0),
      Number(factura.detraccion?.valor_referencial_carga_util_nominal || 0)
    );
  }
  if (valorCargaEfectiva) valorCargaEfectiva.value = Number(factura.detraccion?.valor_referencial_carga_efectiva || 0);
  if (valorCargaNominal) valorCargaNominal.value = Number(factura.detraccion?.valor_referencial_carga_util_nominal || 0);
  if (porcentaje) {
    porcentaje.value = 4;
  }
  if (subtotal) {
    subtotal.dataset.valor = Number(factura.totales?.subtotal || 0);
    subtotal.textContent = moneda(factura.totales?.subtotal);
  }
  if (igv) {
    igv.dataset.valor = Number(factura.totales?.igv || 0);
    igv.textContent = moneda(factura.totales?.igv);
  }
  if (total) {
    total.dataset.valor = Number(factura.totales?.total || 0);
    total.textContent = moneda(factura.totales?.total);
  }
  if (alerta) alerta.hidden = true;
  if (botonGuardar) {
    botonGuardar.disabled = false;
    botonGuardar.textContent = "ACTUALIZAR FACTURA";
  }
  if (botonCancelar) botonCancelar.hidden = false;
  if (tituloAccion) tituloAccion.textContent = `Editando ${factura.numero}`;
  if (ayudaAccion) {
    ayudaAccion.textContent =
      "Se conservarán el comprobante, el servicio y el correlativo originales.";
  }

  recalcularFacturaSimulada();
  document
    .getElementById("form-facturacion")
    ?.scrollIntoView({ behavior: "smooth", block: "start" });
}


function cancelarEdicionFacturaSimulada() {
  const area = document.getElementById("area-trabajo");
  if (area) renderFacturacion(area);
}


async function cargarDatosFacturacion() {
  try {
    const [preliquidaciones, facturas] = await Promise.all([
      api("/api/facturas/preliquidaciones-disponibles"),
      api("/api/facturas"),
    ]);
    preliquidacionesFacturacionCache = Array.isArray(preliquidaciones)
      ? preliquidaciones
      : [];
    facturasSimuladasCache = Array.isArray(facturas) ? facturas : [];
    renderSelectorFacturacion();
    renderTablaFacturas();
    if (facturaEditandoId) {
      editarFacturaSimulada(facturaEditandoId);
    } else {
      seleccionarPreliquidacionFacturacion();
    }
  } catch (error) {
    const cuerpo = document.getElementById("tabla-facturas-body");
    if (cuerpo) {
      cuerpo.innerHTML = `
        <tr>
          <td colspan="8" class="facturacion-tabla-error">
            ${esc(error.message)}
          </td>
        </tr>
      `;
    }
  }
}

async function crearFacturaSimulada(event) {
  event.preventDefault();

  const preliquidacion = document.getElementById("fac_preliquidacion")?.value;
  if (!preliquidacion) {
    alertarCampo("fac_preliquidacion", "Selecciona una preliquidación aprobada.");
    return;
  }
  if (!usuarioActual?.id) {
    alert("La sesión no contiene un usuario válido.");
    return;
  }

  const boton = document.getElementById("btn-generar-factura");
  if (boton) {
    boton.disabled = true;
    boton.textContent = facturaEditandoId
      ? "ACTUALIZANDO..."
      : "GENERANDO...";
  }

  try {
    const esEdicion = Boolean(facturaEditandoId);
    const resultado = await api(
      esEdicion
        ? `/api/facturas/${facturaEditandoId}`
        : "/api/facturas",
      {
        method: esEdicion ? "PUT" : "POST",
        body: JSON.stringify({
          preliquidacion,
          responsable: usuarioActual.id,
          fecha_emision: document.getElementById("fac_fecha_emision")?.value,
          observacion: document.getElementById("fac_observacion")?.value.trim() || "",
          detraccion: {
            aplica: Boolean(document.getElementById("fac_detraccion_aplica")?.checked),
            valor_referencial: Number(
              document.getElementById("fac_valor_referencial")?.value || 0
            ),
            valor_referencial_carga_efectiva: Number(
              document.getElementById("fac_valor_referencial_carga_efectiva")?.value || 0
            ),
            valor_referencial_carga_util_nominal: Number(
              document.getElementById("fac_valor_referencial_carga_nominal")?.value || 0
            ),
            porcentaje: Number(
              document.getElementById("fac_detraccion_porcentaje")?.value || 4
            ),
          },
        }),
      }
    );

    alert(`✅ ${resultado.mensaje}`);
    const facturaId = resultado.factura?._id;
    renderFacturacion(document.getElementById("area-trabajo"));
    if (facturaId) {
      abrirPdfAutenticado(`/api/facturas/${facturaId}/pdf`);
    }
  } catch (error) {
    alert(`❌ ${error.message}`);
    if (boton) {
      boton.disabled = false;
      boton.textContent = facturaEditandoId
        ? "ACTUALIZAR FACTURA"
        : "PREPARAR FACTURA ELECTRÓNICA";
    }
  }
}

async function enviarFacturaSunat(id) {
  if (!confirm("¿Enviar esta factura a SUNAT? Después de ser aceptada no podrá editarse.")) return;
  try {
    const resultado = await api(`/api/facturas/${id}/sunat/enviar`, { method: "POST" });
    alert(`${["ACEPTADA", "OBSERVADA"].includes(resultado.estado) ? "✅" : "ℹ️"} ${resultado.mensaje}`);
    await cargarDatosFacturacion();
  } catch (error) {
    alert(`❌ ${error.message}`);
    await cargarDatosFacturacion();
  }
}

async function enviarFacturaNubefact(id) {
  const modo = configuracionNubefactCache?.modo === "produccion" ? "PRODUCCIÓN" : "DEMO";
  const advertencia = modo === "DEMO"
    ? "Este envío será de prueba y no tendrá validez tributaria."
    : "Si SUNAT la acepta, la factura tendrá validez tributaria y no podrá editarse.";
  if (!confirm(`¿Enviar esta factura mediante Nubefact en ${modo}?\n\n${advertencia}`)) return;
  try {
    const resultado = await api(`/api/facturas/${id}/nubefact/enviar`, { method: "POST" });
    alert(`${["ACEPTADA", "OBSERVADA"].includes(resultado.estado) ? "✅" : "ℹ️"} ${resultado.mensaje}`);
    await cargarDatosFacturacion();
  } catch (error) {
    alert(`❌ ${error.message}`);
    await cargarDatosFacturacion();
  }
}

async function consultarFacturaNubefact(id) {
  try {
    const resultado = await api(`/api/facturas/${id}/nubefact/estado`);
    alert(`${["ACEPTADA", "OBSERVADA"].includes(resultado.estado) ? "✅" : "ℹ️"} ${resultado.mensaje || resultado.estado}`);
    await cargarDatosFacturacion();
  } catch (error) {
    alert(`❌ ${error.message}`);
  }
}

function abrirArtefactoFacturaNubefact(id, tipo) {
  const factura = facturasSimuladasCache.find((item) => String(item._id) === String(id));
  const enlace = factura?.nubefact?.enlaces?.[tipo];
  if (enlace) return abrirEnlaceNubefactSeguro(enlace);
  return abrirPdfAutenticado(`/api/facturas/${id}/nubefact/${tipo}`, true);
}


