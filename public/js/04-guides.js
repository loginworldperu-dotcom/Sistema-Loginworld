// ================================================================
// FASE 2B - GUIAS DE REMISION
// ================================================================

let sincronizacionGuiasEnCurso = false;

function fechaHoraInput(valor = null) {
  const fecha = valor ? new Date(valor) : new Date();
  if (Number.isNaN(fecha.getTime())) return "";
  const desplazamiento = fecha.getTimezoneOffset() * 60000;
  return new Date(fecha.getTime() - desplazamiento)
    .toISOString()
    .slice(0, 16);
}

function entradaGuiaSeleccionada() {
  const id = document.getElementById("gre_operacion")?.value;
  return operacionesGuiasCache.find(
    (entrada) => String(entrada.operacion?._id) === String(id)
  );
}

function datoGuiaHtml(etiqueta, id) {
  return `
    <div class="guia-dato">
      <span>${esc(etiqueta)}</span>
      <strong id="${id}">---</strong>
    </div>
  `;
}

function selectorUbigeoGuia(tipo, etiqueta) {
  return `
    <div class="guia-ubigeo-box">
      <div>
        <strong>${esc(etiqueta)}</strong>
      </div>
      <div class="guia-ubigeo-grid">
        <div class="maestro-form__field-group">
          <label class="maestro-form__label" for="gre_rem_${tipo}_departamento">Departamento</label>
          <select id="gre_rem_${tipo}_departamento" class="maestro-form__select" onchange="cambiarDepartamentoUbigeoGuia('${tipo}')">
            <option value="">Seleccione</option>
          </select>
        </div>
        <div class="maestro-form__field-group">
          <label class="maestro-form__label" for="gre_rem_${tipo}_provincia">Provincia</label>
          <select id="gre_rem_${tipo}_provincia" class="maestro-form__select" onchange="cambiarProvinciaUbigeoGuia('${tipo}')" disabled>
            <option value="">Seleccione</option>
          </select>
        </div>
        <div class="maestro-form__field-group">
          <label class="maestro-form__label" for="gre_rem_${tipo}_distrito">Distrito</label>
          <select id="gre_rem_${tipo}_distrito" class="maestro-form__select" onchange="cambiarDistritoUbigeoGuia('${tipo}')" disabled>
            <option value="">Seleccione</option>
          </select>
        </div>
      </div>
      <div class="guia-form-grid guia-form-grid--2">
        <div class="maestro-form__field-group">
          <label class="maestro-form__label" for="gre_rem_${tipo}_ubigeo">Código de ubigeo (opcional al registrar)</label>
          <input id="gre_rem_${tipo}_ubigeo" class="maestro-form__input" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="150135" oninput="sincronizarUbigeoManualGuia('${tipo}')">
          <small id="gre_rem_${tipo}_ubigeo_estado" class="guia-field-help">Catálogo local del INEI / SUNAT.</small>
        </div>
        <div class="maestro-form__field-group">
          <label class="maestro-form__label" for="gre_rem_${tipo}_local">Código de local</label>
          <input id="gre_rem_${tipo}_local" class="maestro-form__input" type="text" maxlength="4" value="0000">
        </div>
      </div>
    </div>
  `;
}

function renderGuiasRemision(area) {
  cambiarTitulo("Guías de remisión");

  area.innerHTML = `
    <section class="module-page guia-page">

      <div id="gre_sunat_estado_config" class="guia-alerta" role="status" hidden>
        <strong>Integración SUNAT</strong>
        <span>
          Verificando la configuración del canal SUNAT...
        </span>
      </div>

      <div id="gre_nubefact_estado_config" class="guia-alerta guia-alerta--nubefact" role="status" hidden>
        <strong>Integración Nubefact</strong>
        <span>Verificando ruta y token...</span>
      </div>

      ${htmlTabsModoDocumento("guia")}

      <div id="gre_panel_manual" class="doc-manual-panel" hidden></div>

      <section class="maestro-form guia-selector-card">
        <div class="guia-selector-grid">
          <div class="maestro-form__field-group">
            <label class="maestro-form__label" for="gre_operacion">
              Operación / Orden de servicio
            </label>
            <select
              id="gre_operacion"
              class="maestro-form__select"
              onchange="cambiarOperacionGuia()"
            >
              <option value="">Cargando operaciones...</option>
            </select>
          </div>
        </div>

        <div class="guia-datos-grid">
          ${datoGuiaHtml("Cliente de la operación", "gre_dato_cliente")}
          ${datoGuiaHtml("RUC del cliente", "gre_dato_ruc")}
          ${datoGuiaHtml("Servicio", "gre_dato_servicio")}
          ${datoGuiaHtml("Ruta", "gre_dato_ruta")}
          ${datoGuiaHtml("Vehículo", "gre_dato_vehiculo")}
          ${datoGuiaHtml("Conductor", "gre_dato_conductor")}
          ${datoGuiaHtml("Contenedor", "gre_dato_contenedor")}
          ${datoGuiaHtml("Estado de guías", "gre_dato_estado")}
        </div>
      </section>

      <div class="guia-columnas">
        <form
          id="form-gre-remitente"
          class="maestro-form guia-form"
          onsubmit="registrarGreRemitente(event)"
        >
          <header class="guia-form__header">
            <span class="guia-form__step">PASO 1</span>
            <div>
              <h2>Registrar GRE Remitente</h2>
            </div>
          </header>

          <div class="guia-form__body">

            <section class="guia-seccion">
              <header class="guia-seccion__header">
                <span>01</span>
                <div>
                  <h3>Identificación del documento</h3>
                </div>
              </header>
              <div class="guia-seccion__contenido">
                <div class="guia-form-grid guia-form-grid--2">
                  <div class="maestro-form__field-group">
                    <label class="maestro-form__label" for="gre_rem_numero">Número de GRE Remitente *</label>
                    <input
                      id="gre_rem_numero"
                      class="maestro-form__input"
                      type="text"
                      placeholder="EG07-4517 o T001-123"
                      maxlength="16"
                      required
                    >
                  </div>
                  <div class="maestro-form__field-group">
                    <label class="maestro-form__label" for="gre_rem_motivo">Motivo del traslado *</label>
                    <select id="gre_rem_motivo" class="maestro-form__select">
                      <option value="IMPORTACION">Importación</option>
                      <option value="EXPORTACION">Exportación</option>
                      <option value="VENTA">Venta</option>
                      <option value="COMPRA">Compra</option>
                      <option value="TRASLADO_ENTRE_ESTABLECIMIENTOS">Traslado entre establecimientos</option>
                      <option value="OTROS">Otros</option>
                    </select>
                  </div>
                  <div class="maestro-form__field-group">
                    <label class="maestro-form__label" for="gre_rem_fecha_emision">Fecha y hora de emisión *</label>
                    <input id="gre_rem_fecha_emision" class="maestro-form__input" type="datetime-local" required>
                  </div>
                </div>
                <div class="guia-form-grid guia-form-grid--2">
                  <div class="maestro-form__field-group">
                    <label class="maestro-form__label" for="gre_rem_emisor_ruc">RUC o DNI del remitente *</label>
                    <input id="gre_rem_emisor_ruc" class="maestro-form__input" type="text"
                      inputmode="numeric" pattern="[0-9]{8}([0-9]{3})?" maxlength="11"
                      aria-describedby="gre_rem_emisor_ayuda" required>
                  </div>
                  <div class="maestro-form__field-group">
                    <label class="maestro-form__label" for="gre_rem_emisor_razon">Nombre o razón social del remitente *</label>
                    <input id="gre_rem_emisor_razon" class="maestro-form__input" type="text" maxlength="100" required>
                  </div>
                </div>
                <small id="gre_rem_emisor_ayuda" class="guia-field-help">
                  Ingresa los datos del emisor que figura en la GRE Remitente original.
                </small>
                <div class="maestro-form__field-group">
                  <label class="maestro-form__label" for="gre_rem_emisor_direccion">Dirección del remitente</label>
                  <textarea id="gre_rem_emisor_direccion" class="maestro-form__input" rows="2" maxlength="100"></textarea>
                </div>
              </div>
            </section>

            <section class="guia-seccion">
              <header class="guia-seccion__header">
                <span>02</span>
                <div>
                  <h3>Ruta y ubicaciones</h3>
                </div>
              </header>
              <div class="guia-seccion__contenido guia-ruta">
                <div class="maestro-form__field-group">
                  <label class="maestro-form__label" for="gre_rem_partida">Punto de partida *</label>
                  <textarea id="gre_rem_partida" class="maestro-form__input" rows="2" onblur="inferirUbigeoDireccionGuia('partida')" required></textarea>
                </div>
                ${selectorUbigeoGuia("partida", "Ubigeo del punto de partida")}
                <div class="guia-ruta__separador" aria-hidden="true"><span>↓</span></div>
                <div class="maestro-form__field-group">
                  <label class="maestro-form__label" for="gre_rem_llegada">Punto de llegada *</label>
                  <textarea id="gre_rem_llegada" class="maestro-form__input" rows="2" onblur="inferirUbigeoDireccionGuia('llegada')" required></textarea>
                </div>
                ${selectorUbigeoGuia("llegada", "Ubigeo del punto de llegada")}
              </div>
            </section>

            <section class="guia-seccion">
              <header class="guia-seccion__header">
                <span>03</span>
                <div>
                  <h3>Destinatario</h3>
                </div>
              </header>
              <div class="guia-seccion__contenido guia-destinatario-box">
                <div class="guia-form-grid guia-form-grid--2">
                  <div class="maestro-form__field-group">
                    <label class="maestro-form__label" for="gre_rem_destinatario_ruc">RUC del destinatario *</label>
                    <input id="gre_rem_destinatario_ruc" class="maestro-form__input" type="text" maxlength="11" required>
                  </div>
                  <div class="maestro-form__field-group">
                    <label class="maestro-form__label" for="gre_rem_destinatario_razon">Razón social del destinatario *</label>
                    <input id="gre_rem_destinatario_razon" class="maestro-form__input" type="text" required>
                  </div>
                </div>
                <div class="maestro-form__field-group">
                  <label class="maestro-form__label" for="gre_rem_destinatario_direccion">Dirección del destinatario</label>
                  <textarea id="gre_rem_destinatario_direccion" class="maestro-form__input" rows="2"></textarea>
                </div>
              </div>
            </section>

            <section class="guia-seccion">
              <header class="guia-seccion__header">
                <span>04</span>
                <div>
                  <h3>Documento relacionado y carga</h3>
                </div>
              </header>
              <div class="guia-seccion__contenido">
                <div class="guia-form-grid guia-form-grid--2">
                  <div class="maestro-form__field-group">
                    <label class="maestro-form__label" for="gre_rem_documento_tipo">Documento relacionado</label>
                    <select id="gre_rem_documento_tipo" class="maestro-form__select">
                      <option value="">Sin documento</option>
                      <option value="DAM">DAM</option>
                      <option value="DUA">DUA</option>
                      <option value="FACTURA">Factura</option>
                      <option value="OTRO">Otro</option>
                    </select>
                  </div>
                  <div class="maestro-form__field-group">
                    <label class="maestro-form__label" for="gre_rem_documento_numero">Número del documento</label>
                    <input id="gre_rem_documento_numero" class="maestro-form__input" type="text">
                  </div>
                </div>

                <div class="guia-carga-box">
                  <h4>Bienes por transportar (opcional)</h4>
                  <label><input id="gre_rem_incluir_carga" type="checkbox" checked onchange="actualizarCargaGre()"> Incluir detalle de bienes</label>
                  <div id="gre_rem_carga_campos">
                  <div class="maestro-form__field-group">
                    <label class="maestro-form__label" for="gre_rem_carga_descripcion">Descripción</label>
                    <textarea id="gre_rem_carga_descripcion" class="maestro-form__input" rows="2"></textarea>
                  </div>
                  <div class="guia-form-grid guia-form-grid--3">
                    <div class="maestro-form__field-group">
                      <label class="maestro-form__label" for="gre_rem_cantidad">Cantidad</label>
                      <input id="gre_rem_cantidad" class="maestro-form__input" type="number" min="0" step="0.001" value="1">
                    </div>
                    <div class="maestro-form__field-group">
                      <label class="maestro-form__label" for="gre_rem_unidad">Unidad de medida</label>
                      <input id="gre_rem_unidad" class="maestro-form__input" type="text" value="UNIDAD">
                    </div>
                    <div class="maestro-form__field-group">
                      <label class="maestro-form__label" for="gre_rem_peso">Peso bruto KGM</label>
                      <input id="gre_rem_peso" class="maestro-form__input" type="number" min="0" step="0.001">
                    </div>
                    <div class="maestro-form__field-group">
                      <label class="maestro-form__label" for="gre_rem_contenedor">Contenedor</label>
                      <input id="gre_rem_contenedor" class="maestro-form__input" type="text">
                    </div>
                    <div class="maestro-form__field-group">
                      <label class="maestro-form__label" for="gre_rem_precinto">Precinto</label>
                      <input id="gre_rem_precinto" class="maestro-form__input" type="text">
                    </div>
                  </div>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <footer class="guia-form__actions">
            <button id="btn-registrar-gre-remitente" type="submit" class="maestro-form__btn-submit">
              REGISTRAR GRE REMITENTE
            </button>
          </footer>
        </form>

        <form
          id="form-gre-transportista"
          class="maestro-form guia-form guia-form--transportista"
          onsubmit="emitirGreTransportista(event)"
        >
          <header class="guia-form__header">
            <span class="guia-form__step">PASO 2</span>
            <div>
              <h2>Emitir GRE Transportista</h2>
            </div>
          </header>

          <div class="guia-form__body">
            <div id="gre_transportista_estado" class="guia-transportista-estado">
              Registre primero la GRE Remitente.
            </div>

            <section class="guia-seccion">
              <header class="guia-seccion__header">
                <span>01</span>
                <div>
                  <h3>Inicio y unidad de transporte</h3>
                </div>
              </header>
              <div class="guia-seccion__contenido">
                <div class="maestro-form__field-group">
                  <label class="maestro-form__label" for="gre_tra_fecha_inicio">Fecha y hora de inicio del traslado (opcional)</label>
                  <input id="gre_tra_fecha_inicio" class="maestro-form__input" type="datetime-local">
                </div>
                <div class="maestro-form__field-group">
                  <label class="maestro-form__label" for="gre_tra_fecha_entrega">Fecha de entrega al transportista (opcional)</label>
                  <input id="gre_tra_fecha_entrega" class="maestro-form__input" type="datetime-local">
                  <small class="guia-ayuda-fecha">Si las deja vacías o son anteriores al envío, se usará la fecha en que se envíe a Nubefact.</small>
                </div>

                <div class="guia-transporte-resumen">
                  <label><input id="gre_tra_incluir_vehiculo" type="checkbox" checked onchange="actualizarDatosTransporteGre()"> Incluir datos del vehículo</label>
                  ${datoGuiaHtml("Placa principal", "gre_tra_placa")}
                  ${datoGuiaHtml("Registro MTC", "gre_tra_mtc")}
                  <label><input id="gre_tra_incluir_conductor" type="checkbox" checked onchange="actualizarDatosTransporteGre()"> Incluir datos del chofer</label>
                  ${datoGuiaHtml("Conductor", "gre_tra_conductor")}
                  ${datoGuiaHtml("Licencia", "gre_tra_licencia")}
                </div>
              </div>
            </section>

            <section class="guia-seccion">
              <header class="guia-seccion__header">
                <span>02</span>
                <div>
                  <h3>Condiciones del traslado</h3>
                </div>
              </header>
              <div class="guia-seccion__contenido">
                <div class="guia-indicadores">
                  <label><input id="gre_tra_transbordo" type="checkbox"> Transbordo programado</label>
                  <label><input id="gre_tra_retorno_vacio" type="checkbox"> Retorno del vehículo vacío</label>
                  <label><input id="gre_tra_retorno_envases" type="checkbox"> Retorno con envases vacíos</label>
                  <label><input id="gre_tra_subcontratado" type="checkbox"> Transporte subcontratado</label>
                </div>
              </div>
            </section>

            <section class="guia-seccion">
              <header class="guia-seccion__header">
                <span>03</span>
                <div>
                  <h3>Pagador y observaciones</h3>
                </div>
              </header>
              <div class="guia-seccion__contenido">
                <div class="maestro-form__field-group">
                  <label class="maestro-form__label" for="gre_tra_pagador">Pagador del flete</label>
                  <select id="gre_tra_pagador" class="maestro-form__select" onchange="actualizarCamposPagadorGre()" required>
                    <option value="">Seleccione quién paga el flete</option>
                    <option value="REMITENTE">Remitente</option>
                    <option value="SUBCONTRATADOR">Subcontratador</option>
                    <option value="TERCERO">Tercero</option>
                  </select>
                </div>

                <div id="gre_tra_pagador_tercero" class="guia-pagador-tercero" hidden>
                  <div class="maestro-form__field-group">
                    <label class="maestro-form__label" for="gre_tra_pagador_documento">DNI o RUC del tercero *</label>
                    <input id="gre_tra_pagador_documento" class="maestro-form__input" type="text" inputmode="numeric" pattern="(?:[0-9]{8}|[0-9]{11})" maxlength="11" autocomplete="off">
                  </div>
                  <div class="maestro-form__field-group">
                    <label class="maestro-form__label" for="gre_tra_pagador_razon">Nombre o razón social *</label>
                    <input id="gre_tra_pagador_razon" class="maestro-form__input" type="text" maxlength="250" autocomplete="organization">
                  </div>
                </div>

                <div class="maestro-form__field-group">
                  <label class="maestro-form__label" for="gre_tra_observaciones">Observaciones del transportista (opcional)</label>
                  <textarea id="gre_tra_observaciones" class="maestro-form__input" rows="3" placeholder="Puede dejar este campo vacío"></textarea>
                </div>
              </div>
            </section>
          </div>

          <footer class="guia-form__actions">
            <button id="btn-emitir-gre-transportista" type="submit" class="maestro-form__btn-submit" disabled>
              EMITIR GRE TRANSPORTISTA
            </button>
          </footer>
        </form>
      </div>

      <section id="listado-guias" class="maestro-listado guia-listado" tabindex="-1">
        <header class="maestro-listado__header">
          <div>
            <span class="eyebrow">CONTROL DOCUMENTARIO</span>
            <h3 class="maestro-listado__title">Guías registradas</h3>
          </div>
          <button id="btn-sincronizar-estados-guias" type="button" class="maestro-listado__btn-refresh" onclick="sincronizarEstadosGuias()">
            Sincronizar estados
          </button>
        </header>

        <div class="maestro-listado__table-wrapper">
          <table class="maestro-listado__table guia-tabla">
            <thead>
              <tr>
                <th>GRE Transportista</th>
                <th scope="col">Validación SUNAT</th>
                <th>Orden</th>
                <th>Cliente</th>
                <th>GRE Remitente</th>
                <th>Vehículo</th>
                <th>Conductor</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody id="tabla-guias-body">
              <tr><td colspan="8">Cargando...</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </section>
  `;

  cargarEstadoConfiguracionSunat("gre", "gre_sunat_estado_config");
  cargarEstadoConfiguracionNubefact("gre_nubefact_estado_config", "listado-guias")
    .then(() => renderTablaGuias());
  cargarCatalogoUbigeos();
  sincronizarEstadosGuias();
}

function normalizarTextoUbigeo(valor) {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

function valoresUnicosUbigeo(registros, campo) {
  return [...new Set(registros.map((item) => item[campo]).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "es"));
}

function escribirOpcionesUbigeo(selector, valores, seleccionado = "") {
  if (!selector) return;
  selector.innerHTML = `<option value="">Seleccione</option>${valores
    .map((valor) => `<option value="${esc(valor)}">${esc(valor)}</option>`)
    .join("")}`;
  selector.value = seleccionado || "";
}

function elementosUbigeoGuia(tipo) {
  return {
    departamento: document.getElementById(`gre_rem_${tipo}_departamento`),
    provincia: document.getElementById(`gre_rem_${tipo}_provincia`),
    distrito: document.getElementById(`gre_rem_${tipo}_distrito`),
    codigo: document.getElementById(`gre_rem_${tipo}_ubigeo`),
    estado: document.getElementById(`gre_rem_${tipo}_ubigeo_estado`),
  };
}

function mostrarEstadoUbigeoGuia(tipo, item, mensaje = "") {
  const { estado, codigo } = elementosUbigeoGuia(tipo);
  if (!estado || !codigo) return;
  if (item) {
    estado.textContent = `${item.departamento} / ${item.provincia} / ${item.distrito}`;
    estado.classList.remove("guia-field-help--error");
    codigo.setCustomValidity("");
    return;
  }
  estado.textContent = mensaje || "Catálogo local del INEI / SUNAT.";
  estado.classList.toggle("guia-field-help--error", Boolean(mensaje));
}

function poblarSelectorUbigeoGuia(tipo, codigo = "") {
  const elementos = elementosUbigeoGuia(tipo);
  if (!elementos.departamento) return;
  const item = catalogoUbigeosCache.find((entrada) => entrada.codigo === codigo);
  const departamento = item?.departamento || "";
  const provincia = item?.provincia || "";
  const distrito = item?.distrito || "";
  escribirOpcionesUbigeo(
    elementos.departamento,
    valoresUnicosUbigeo(catalogoUbigeosCache, "departamento"),
    departamento
  );
  const porDepartamento = catalogoUbigeosCache.filter(
    (entrada) => entrada.departamento === departamento
  );
  escribirOpcionesUbigeo(
    elementos.provincia,
    valoresUnicosUbigeo(porDepartamento, "provincia"),
    provincia
  );
  const porProvincia = porDepartamento.filter(
    (entrada) => entrada.provincia === provincia
  );
  escribirOpcionesUbigeo(
    elementos.distrito,
    valoresUnicosUbigeo(porProvincia, "distrito"),
    distrito
  );
  elementos.provincia.disabled = !departamento;
  elementos.distrito.disabled = !provincia;
  mostrarEstadoUbigeoGuia(tipo, item || null);
}

function cambiarDepartamentoUbigeoGuia(tipo) {
  const elementos = elementosUbigeoGuia(tipo);
  const departamento = elementos.departamento?.value || "";
  const registros = catalogoUbigeosCache.filter(
    (item) => item.departamento === departamento
  );
  escribirOpcionesUbigeo(
    elementos.provincia,
    valoresUnicosUbigeo(registros, "provincia")
  );
  escribirOpcionesUbigeo(elementos.distrito, []);
  elementos.provincia.disabled = !departamento;
  elementos.distrito.disabled = true;
  elementos.codigo.value = "";
  elementos.codigo.setCustomValidity("");
  mostrarEstadoUbigeoGuia(tipo, null);
}

function cambiarProvinciaUbigeoGuia(tipo) {
  const elementos = elementosUbigeoGuia(tipo);
  const registros = catalogoUbigeosCache.filter(
    (item) =>
      item.departamento === elementos.departamento?.value &&
      item.provincia === elementos.provincia?.value
  );
  escribirOpcionesUbigeo(
    elementos.distrito,
    valoresUnicosUbigeo(registros, "distrito")
  );
  elementos.distrito.disabled = !elementos.provincia?.value;
  elementos.codigo.value = "";
  elementos.codigo.setCustomValidity("");
  mostrarEstadoUbigeoGuia(tipo, null);
}

function cambiarDistritoUbigeoGuia(tipo) {
  const elementos = elementosUbigeoGuia(tipo);
  const item = catalogoUbigeosCache.find(
    (entrada) =>
      entrada.departamento === elementos.departamento?.value &&
      entrada.provincia === elementos.provincia?.value &&
      entrada.distrito === elementos.distrito?.value
  );
  elementos.codigo.value = item?.codigo || "";
  mostrarEstadoUbigeoGuia(tipo, item || null);
}

function sincronizarUbigeoManualGuia(tipo) {
  const { codigo } = elementosUbigeoGuia(tipo);
  if (!codigo) return;
  codigo.value = codigo.value.replace(/\D/g, "").slice(0, 6);
  const item = catalogoUbigeosCache.find(
    (entrada) => entrada.codigo === codigo.value
  );
  if (item) {
    poblarSelectorUbigeoGuia(tipo, item.codigo);
    return;
  }
  poblarSelectorUbigeoGuia(tipo);
  if (codigo.value.length === 6) {
    codigo.setCustomValidity("El código no existe en el catálogo oficial de ubigeos.");
    mostrarEstadoUbigeoGuia(
      tipo,
      null,
      "El código no existe en el catálogo oficial."
    );
  } else {
    codigo.setCustomValidity("");
    mostrarEstadoUbigeoGuia(tipo, null);
  }
}

function buscarUbigeoEnDireccionGuia(direccion) {
  const entrada = ` ${normalizarTextoUbigeo(direccion)} `;
  if (entrada.trim().length < 4) return null;
  const candidatos = catalogoUbigeosCache
    .map((item) => {
      const distrito = normalizarTextoUbigeo(item.distrito);
      if (distrito.length < 4 || !entrada.includes(` ${distrito} `)) return null;
      const provincia = normalizarTextoUbigeo(item.provincia);
      const departamento = normalizarTextoUbigeo(item.departamento);
      return {
        item,
        puntaje:
          distrito.length * 10 +
          (entrada.includes(` ${provincia} `) ? 3 : 0) +
          (entrada.includes(` ${departamento} `) ? 1 : 0),
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.puntaje - a.puntaje);
  if (!candidatos.length) return null;
  if (
    candidatos[1] &&
    candidatos[0].puntaje === candidatos[1].puntaje &&
    candidatos[0].item.codigo !== candidatos[1].item.codigo
  ) return null;
  return candidatos[0].item;
}

function inferirUbigeoDireccionGuia(tipo, codigoGuardado = "") {
  const direccion = document.getElementById(`gre_rem_${tipo}`)?.value || "";
  const codigoActual = codigoGuardado || elementosUbigeoGuia(tipo).codigo?.value || "";
  const guardado = catalogoUbigeosCache.find(
    (item) => item.codigo === codigoActual
  );
  const inferidoDesdeDireccion = buscarUbigeoEnDireccionGuia(direccion);
  const inferido = codigoGuardado
    ? guardado || inferidoDesdeDireccion
    : inferidoDesdeDireccion || guardado;
  const codigo = inferido?.codigo || "";
  asignarValor(`gre_rem_${tipo}_ubigeo`, codigo);
  poblarSelectorUbigeoGuia(tipo, codigo);
}

async function cargarCatalogoUbigeos() {
  try {
    const respuesta = await api("/api/sunat/ubigeos");
    catalogoUbigeosCache = Array.isArray(respuesta.registros)
      ? respuesta.registros
      : [];
    ubigeoEmisorPredeterminado = respuesta.emisor_ubigeo || "";
    direccionEmisorPredeterminada = respuesta.emisor_direccion || "";
    seleccionarOperacionGuia();
  } catch (error) {
    console.error("No fue posible cargar el catálogo de ubigeos:", error);
    ["partida", "llegada"].forEach((tipo) => {
      mostrarEstadoUbigeoGuia(
        tipo,
        null,
        "No se pudo cargar el catálogo; escriba el código manualmente."
      );
    });
  }
}

function renderSelectorGuias() {
  const selector = document.getElementById("gre_operacion");
  if (!selector) return;
  const valorAnterior = selector.value;
  selector.innerHTML = `
    <option value="">Seleccione una operación</option>
    ${operacionesGuiasCache.map(({ operacion, guia }) => {
      const cotizacion = operacion.cotizacion || {};
      const orden = cotizacion.numero_orden_servicio || operacion.datos_cotizados?.numero_orden_servicio || "Sin orden";
      const cliente = cotizacion.cliente?.razon_social || operacion.datos_cotizados?.cliente_nombre || "Cliente no identificado";
      const estado = guia?.transportista?.numero
        ? textoEstadoGuiaNubefact(guia.transportista)
        : guia?.remitente?.numero
          ? "GRR REGISTRADA"
          : "PENDIENTE";
      return `<option value="${esc(operacion._id)}">${esc(orden)} · ${esc(cliente)} · ${estado}</option>`;
    }).join("")}
  `;
  if (valorAnterior && operacionesGuiasCache.some(({ operacion }) => String(operacion._id) === String(valorAnterior))) {
    selector.value = valorAnterior;
  }
}

function asignarValor(id, valor) {
  const elemento = document.getElementById(id);
  if (elemento) elemento.value = valor ?? "";
}

function actualizarCamposPagadorGre() {
  const pagadorEsTercero = document.getElementById("gre_tra_pagador")?.value === "TERCERO";
  const grupo = document.getElementById("gre_tra_pagador_tercero");
  const documento = document.getElementById("gre_tra_pagador_documento");
  const razonSocial = document.getElementById("gre_tra_pagador_razon");
  if (grupo) grupo.hidden = !pagadorEsTercero;
  if (documento) documento.required = pagadorEsTercero;
  if (razonSocial) razonSocial.required = pagadorEsTercero;
}

function asignarTexto(id, valor) {
  const elemento = document.getElementById(id);
  if (elemento) elemento.textContent = valor || "---";
}

function asignarMarcado(id, valor) {
  const elemento = document.getElementById(id);
  if (elemento) elemento.checked = Boolean(valor);
}

function cambiarOperacionGuia() {
  guiaRemisionEditandoId = null;
  seleccionarOperacionGuia();
}

function observacionAdicionalGuia(guia) {
  const transportista = guia?.transportista || {};
  if (transportista.observacion_adicional) return transportista.observacion_adicional;

  const prefijosAutomaticos = new Set([
    guia?.numero_orden_servicio
      ? `OS: ${guia.numero_orden_servicio}`
      : "",
    guia?.remitente?.carga?.contenedor_numero
      ? `CONTENEDOR: ${guia.remitente.carga.contenedor_numero}`
      : "",
  ]);

  return String(transportista.observaciones || "")
    .split(" // ")
    .filter((parte) => parte && !prefijosAutomaticos.has(parte))
    .join(" // ");
}

function actualizarCargaGre() {
  const incluir = Boolean(document.getElementById("gre_rem_incluir_carga")?.checked);
  const campos = document.getElementById("gre_rem_carga_campos");
  if (campos) campos.hidden = !incluir;
}

function actualizarDatosTransporteGre() {
  for (const [campo, ids] of [
    ["gre_tra_incluir_vehiculo", ["gre_tra_placa", "gre_tra_mtc"]],
    ["gre_tra_incluir_conductor", ["gre_tra_conductor", "gre_tra_licencia"]],
  ]) {
    const incluir = Boolean(document.getElementById(campo)?.checked);
    ids.forEach((id) => {
      const dato = document.getElementById(id);
      if (dato?.parentElement) dato.parentElement.style.display = incluir ? "" : "none";
    });
  }
}

function seleccionarOperacionGuia() {
  const entrada = entradaGuiaSeleccionada();
  const operacion = entrada?.operacion;
  const guia = entrada?.guia;
  const cotizacion = operacion?.cotizacion || {};
  const cliente = cotizacion.cliente || {};
  const servicio = cotizacion.servicio || {};
  const ruta = operacion?.trayecto || cotizacion.ruta || {};
  const documentos = operacion?.documentos || {};
  const unidad = operacion?.unidad || {};
  const conductor = operacion?.conductor || {};
  const remitente = guia?.remitente || {};
  const emisorRemitente = remitente.emisor?.ruc ? remitente.emisor : null;
  const destinatario = remitente.destinatario || cliente;
  const carga = remitente.carga || {};
  const traslado = guia?.transportista?.traslado || {};
  const puntoPartida =
    remitente.punto_partida ||
    ruta.punto_inicio ||
    direccionEmisorPredeterminada ||
    "";
  const puntoLlegada = remitente.punto_llegada || ruta.punto_final || "";
  const tieneRemitente = Boolean(remitente.numero);
  const tieneTransportista = Boolean(guia?.transportista?.numero);
  const fueRechazada = guia?.transportista?.estado === "RECHAZADA";
  const estaEditando = Boolean(
    guia?._id && String(guia._id) === String(guiaRemisionEditandoId)
  );

  asignarTexto("gre_dato_cliente", cliente.razon_social || operacion?.datos_cotizados?.cliente_nombre);
  asignarTexto("gre_dato_ruc", cliente.documento || operacion?.datos_cotizados?.cliente_ruc);
  asignarTexto("gre_dato_servicio", servicio.tipo_servicio || operacion?.datos_cotizados?.tipo_servicio);
  asignarTexto("gre_dato_ruta", [ruta.punto_inicio, ruta.punto_final].filter(Boolean).join(" → "));
  asignarTexto("gre_dato_vehiculo", [unidad.placa, unidad.carreta_placa].filter(Boolean).join(" / "));
  asignarTexto("gre_dato_conductor", conductor.nombre);
  asignarTexto("gre_dato_contenedor", documentos.contenedor_numero);
  asignarTexto(
    "gre_dato_estado",
    tieneTransportista ? "GRE Transportista emitida" : tieneRemitente ? "GRE Remitente registrada" : "Pendiente"
  );

  asignarValor("gre_rem_numero", remitente.numero || documentos.gr_remitente || "");
  asignarValor("gre_rem_motivo", remitente.motivo_traslado || "IMPORTACION");
  asignarValor("gre_rem_fecha_emision", fechaHoraInput(remitente.fecha_emision));
  asignarValor("gre_rem_emisor_ruc", emisorRemitente?.ruc ?? (cliente.documento || operacion?.datos_cotizados?.cliente_ruc || ""));
  asignarValor("gre_rem_emisor_razon", emisorRemitente?.razon_social ?? (cliente.razon_social || operacion?.datos_cotizados?.cliente_nombre || ""));
  asignarValor("gre_rem_emisor_direccion", emisorRemitente?.direccion ?? cliente.direccion_fiscal ?? "");
  asignarValor("gre_rem_partida", puntoPartida);
  asignarValor("gre_rem_partida_local", remitente.punto_partida_codigo_local || "0000");
  asignarValor("gre_rem_llegada", puntoLlegada);
  asignarValor("gre_rem_llegada_local", remitente.punto_llegada_codigo_local || "0000");
  asignarValor("gre_rem_destinatario_ruc", destinatario.ruc || cliente.documento || "");
  asignarValor("gre_rem_destinatario_razon", destinatario.razon_social || cliente.razon_social || "");
  asignarValor("gre_rem_destinatario_direccion", destinatario.direccion || cliente.direccion_fiscal || "");
  asignarValor(
    "gre_rem_documento_tipo",
    remitente.documento_relacionado_tipo || (documentos.dam_numero ? "DAM" : documentos.dua_numero ? "DUA" : "")
  );
  asignarValor(
    "gre_rem_documento_numero",
    remitente.documento_relacionado_numero || documentos.dam_numero || documentos.dua_numero || ""
  );
  asignarValor("gre_rem_carga_descripcion", carga.descripcion || servicio.descripcion_carga || servicio.tipo_servicio || "");
  asignarValor("gre_rem_cantidad", carga.cantidad ?? servicio.cantidad ?? 1);
  asignarValor("gre_rem_unidad", carga.unidad_medida || servicio.unidad_medida || "UNIDAD");
  asignarValor("gre_rem_peso", carga.peso_bruto || servicio.peso || operacion?.datos_cotizados?.peso_total || "");
  asignarValor("gre_rem_contenedor", carga.contenedor_numero || documentos.contenedor_numero || "");
  asignarValor("gre_rem_precinto", carga.precinto_numero || "");
  asignarMarcado("gre_rem_incluir_carga", !tieneRemitente || Boolean(carga.descripcion || carga.peso_bruto));
  actualizarCargaGre();

  if (catalogoUbigeosCache.length) {
    const partidaUsaDireccionEmisor =
      puntoPartida &&
      normalizarTextoUbigeo(puntoPartida) ===
        normalizarTextoUbigeo(direccionEmisorPredeterminada);
    inferirUbigeoDireccionGuia(
      "partida",
      remitente.punto_partida_ubigeo ||
        (partidaUsaDireccionEmisor ? ubigeoEmisorPredeterminado : "")
    );
    inferirUbigeoDireccionGuia(
      "llegada",
      remitente.punto_llegada_ubigeo || ""
    );
  } else {
    asignarValor("gre_rem_partida_ubigeo", remitente.punto_partida_ubigeo || "");
    asignarValor("gre_rem_llegada_ubigeo", remitente.punto_llegada_ubigeo || "");
  }

  asignarValor(
    "gre_tra_fecha_inicio",
    guia?.transportista?.fecha_inicio_traslado ? fechaHoraInput(guia.transportista.fecha_inicio_traslado) : ""
  );
  asignarValor(
    "gre_tra_fecha_entrega",
    guia?.transportista?.fecha_entrega_transportista ? fechaHoraInput(guia.transportista.fecha_entrega_transportista) : ""
  );
  asignarValor(
    "gre_tra_pagador",
    traslado.pagador_flete || ""
  );
  asignarValor("gre_tra_pagador_documento", guia?.transportista?.pagador?.ruc || "");
  asignarValor("gre_tra_pagador_razon", guia?.transportista?.pagador?.razon_social || "");
  actualizarCamposPagadorGre();
  asignarMarcado("gre_tra_transbordo", traslado.transbordo_programado);
  asignarMarcado("gre_tra_retorno_vacio", traslado.retorno_vehiculo_vacio);
  asignarMarcado("gre_tra_retorno_envases", traslado.retorno_envases_vacios);
  asignarMarcado("gre_tra_subcontratado", traslado.transporte_subcontratado);
  asignarValor("gre_tra_observaciones", observacionAdicionalGuia(guia));
  asignarMarcado("gre_tra_incluir_vehiculo", !tieneTransportista || Boolean(guia?.transportista?.vehiculo?.placa_principal));
  asignarMarcado("gre_tra_incluir_conductor", !tieneTransportista || Boolean(guia?.transportista?.conductor?.documento));
  actualizarDatosTransporteGre();
  asignarTexto("gre_tra_placa", unidad.placa);
  asignarTexto("gre_tra_mtc", unidad.mtc_registro);
  asignarTexto("gre_tra_conductor", conductor.nombre);
  asignarTexto("gre_tra_licencia", conductor.licencia);

  const estadoTransportista = document.getElementById("gre_transportista_estado");
  if (estadoTransportista) {
    estadoTransportista.className = `guia-transportista-estado${tieneTransportista ? " guia-transportista-estado--emitida" : tieneRemitente ? " guia-transportista-estado--lista" : ""}`;
    estadoTransportista.textContent = tieneTransportista
      ? estaEditando
        ? fueRechazada
          ? `La GRE ${guia.transportista.numero} fue rechazada. Actualice la GRE Remitente y prepare una nueva GRE Transportista.`
          : `Editando ${guia.transportista.numero}. Los cambios conservarán la numeración actual.`
        : `${guia.transportista.numero} · Estado SUNAT: ${guia.transportista.estado || "BORRADOR"}.`
      : tieneRemitente
        ? `${remitente.numero} registrada. La GRE Transportista está lista para emitirse.`
        : "Registre primero la GRE Remitente.";
  }

  const camposRemitente = document.querySelectorAll("#form-gre-remitente input, #form-gre-remitente select, #form-gre-remitente textarea");
  camposRemitente.forEach((campo) => {
    campo.disabled = !operacion || (["ENVIANDO", "ACEPTADA", "OBSERVADA"].includes(guia?.transportista?.estado) || (tieneTransportista && !estaEditando));
  });
  const botonRemitente = document.getElementById("btn-registrar-gre-remitente");
  if (botonRemitente) {
    botonRemitente.disabled = !operacion || (["ENVIANDO", "ACEPTADA", "OBSERVADA"].includes(guia?.transportista?.estado) || (tieneTransportista && !estaEditando));
    botonRemitente.textContent = tieneRemitente ? "ACTUALIZAR GRE REMITENTE" : "REGISTRAR GRE REMITENTE";
  }
  const camposTransportista = document.querySelectorAll(
    "#form-gre-transportista input, #form-gre-transportista select, #form-gre-transportista textarea"
  );
  camposTransportista.forEach((campo) => {
    campo.disabled = !tieneRemitente || (["ENVIANDO", "ACEPTADA", "OBSERVADA"].includes(guia?.transportista?.estado) || (tieneTransportista && !estaEditando));
  });
  const botonTransportista = document.getElementById("btn-emitir-gre-transportista");
  if (botonTransportista) {
    botonTransportista.disabled = !tieneRemitente || (tieneTransportista && !estaEditando);
    botonTransportista.textContent = tieneTransportista
      ? fueRechazada ? "PREPARAR NUEVA GRE TRANSPORTISTA" : "ACTUALIZAR GRE TRANSPORTISTA"
      : "EMITIR GRE TRANSPORTISTA";
  }
}

function editarGuiaRemision(id) {
  const entrada = operacionesGuiasCache.find(
    ({ guia }) => String(guia?._id) === String(id)
  );

  if (!entrada?.operacion?._id) {
    alert("No fue posible encontrar la guía seleccionada.");
    return;
  }

  cambiarModoGuias("servicio");
  guiaRemisionEditandoId = id;
  asignarValor("gre_operacion", entrada.operacion._id);
  seleccionarOperacionGuia();
  document.getElementById("form-gre-remitente")?.scrollIntoView({
    behavior: "smooth",
    block: "start",
  });
}

function textoEstadoGuiaNubefact(grt) {
  const modo = grt?.nubefact?.modo || grt?.sunat?.modo;
  if (grt?.estado === "ANULADA") return "ANULADA POR SUNAT";
  if (grt?.estado === "CANCELADA") return "CANCELADA EN SUNAT";
  if (["ACEPTADA", "OBSERVADA"].includes(grt?.estado) && modo !== "produccion") {
    return `${grt.estado === "OBSERVADA" ? "ACEPTADA CON OBSERVACIONES" : "ACEPTADA"} EN ${String(modo || "PRUEBAS").toUpperCase()} · SIN VALIDEZ`;
  }
  return grt?.estado || "BORRADOR";
}

function renderTablaGuias() {
  const cuerpo = document.getElementById("tabla-guias-body");
  if (!cuerpo) return;
  const registradas = operacionesGuiasCache
    .filter(({ guia }) => guia?.remitente?.numero)
    .map(({ operacion, guia }) => ({
      guia,
      manual: false,
      orden: guia.numero_orden_servicio || operacion.cotizacion?.numero_orden_servicio,
      cliente: operacion.cotizacion?.cliente?.razon_social || operacion.datos_cotizados?.cliente_nombre || guia.remitente?.emisor?.razon_social,
      placa: operacion.unidad?.placa,
      conductor: operacion.conductor?.nombre,
    }));
  const manuales = guiasManualesCache.map((guia) => ({
    guia,
    manual: true,
    orden: guia.numero_orden_servicio,
    cliente: guia.transportista?.remitente?.razon_social,
  }));
  const filas = [...manuales, ...registradas]
    .sort((a, b) => new Date(b.guia.updatedAt || 0) - new Date(a.guia.updatedAt || 0));
  if (!filas.length) {
    cuerpo.innerHTML = `<tr><td colspan="8" class="guia-tabla-vacia">Todavía no hay guías registradas.</td></tr>`;
    return;
  }
  cuerpo.innerHTML = filas.map(({ guia, manual, orden, cliente, placa, conductor }) => {
    const grt = guia.transportista || {};
    const nubefact = grt.nubefact || {};
    const enviadaNubefact = Boolean(nubefact.enviado_en);
    const enviadaDirecta = Boolean(grt.sunat?.enviado_en);
    const puedeEditar = !["ENVIANDO", "INCIERTO", "ACEPTADA", "OBSERVADA", "ANULADA", "CANCELADA"].includes(grt.estado) &&
      !enviadaDirecta && !enviadaNubefact;
    const tieneArtefactos = enviadaNubefact && ["ACEPTADA", "OBSERVADA", "RECHAZADA", "ANULADA", "CANCELADA"].includes(grt.estado);
    const claseEstado = ["ANULADA", "CANCELADA"].includes(grt.estado)
      ? "guia-estado--anulada"
      : ["ACEPTADA", "OBSERVADA"].includes(grt.estado) && (grt.sunat?.modo === "produccion" || grt.nubefact?.modo === "produccion")
        ? "guia-estado--emitida"
        : "";
    const botonEditar = tienePermiso("GUIAS_GESTIONAR") && (puedeEditar || grt.estado === "RECHAZADA")
      ? `<button class="maestro-listado__btn-action" type="button" onclick="${manual ? "editarGuiaManual" : "editarGuiaRemision"}('${esc(guia._id)}')">${grt.numero ? "Editar" : "Preparar GRE Transportista"}</button>`
      : "";
    const accionesNubefact = grt.numero ? htmlAccionesNubefact(grt, {
      id: guia._id, permiso: "GUIAS_GESTIONAR",
      enviar: "enviarGuiaNubefact", consultar: "consultarGuiaNubefact",
      mostrarControles: true,
    }) : "";
    const archivosNubefact = grt.numero ? [
      ["pdf", "PDF Nubefact"], ["xml", "XML Nubefact"], ["cdr", "CDR Nubefact"],
    ].map(([tipo, nombre]) => {
      const accion = tieneArtefactos || nubefact.enlaces?.[tipo]
        ? `onclick="abrirArtefactoGuiaNubefact('${esc(guia._id)}','${tipo}')"`
        : 'disabled title="Disponible cuando Nubefact entregue el archivo"';
      return `<button class="maestro-listado__btn-action" type="button" ${accion}>${nombre}</button>`;
    }).join("") : "";
    const archivosLocales = grt.numero ? `
      <button class="maestro-listado__btn-action" type="button" onclick="abrirPdfAutenticado('/api/guias-remision/${esc(guia._id)}/pdf')">Ver</button>
      <button class="maestro-listado__btn-action guia-pdf-actualizar" type="button" title="Temporal: vuelve a generar esta representación impresa con el formato V2" onclick="actualizarFormatoPdfGuia('${esc(guia._id)}')">Actualizar formato</button>
      <button class="maestro-listado__btn-action" type="button" onclick="abrirPdfAutenticado('/api/guias-remision/${esc(guia._id)}/pdf?descargar=1', true)">PDF</button>
      ${grt.estado !== "SIMULADA" ? `<button class="maestro-listado__btn-action" type="button" onclick="abrirPdfAutenticado('/api/guias-remision/${esc(guia._id)}/xml', true)">XML</button>` : ""}
      ${grt.sunat?.modo !== "beta" && ["BORRADOR", "ERROR"].includes(grt.estado) && !enviadaNubefact ? `<button class="maestro-listado__btn-action" type="button" onclick="enviarGuiaSunat('${esc(guia._id)}')">SUNAT directo</button>` : ""}
      ${grt.estado === "ENVIANDO" && !enviadaNubefact ? `<button class="maestro-listado__btn-action" type="button" onclick="consultarGuiaSunat('${esc(guia._id)}')">Consultar SUNAT</button>` : ""}
      ${["ACEPTADA", "OBSERVADA", "RECHAZADA", "ANULADA", "CANCELADA"].includes(grt.estado) && grt.sunat?.respondido_en ? `<button class="maestro-listado__btn-action" type="button" onclick="abrirPdfAutenticado('/api/guias-remision/${esc(guia._id)}/sunat/cdr', true)">CDR</button>` : ""}
    ` : "";
    return `
      <tr id="guia-registrada-${esc(guia._id)}" tabindex="-1">
        <td>${grt.numero ? `<span class="guia-numero guia-numero--transportista">${esc(grt.numero)}</span>` : "Pendiente"}</td>
        <td>
          <div class="nubefact-validacion">
            <span class="guia-estado ${claseEstado}">
              ${grt.numero ? esc(textoEstadoGuiaNubefact(grt)) : "GRR registrada"}
              ${enviadaNubefact ? `<small>Nubefact ${esc(nubefact.modo || "")}</small>` : ""}
            </span>
            ${grt.numero ? "" : '<small class="nubefact-validacion__detalle">Prepare la GRE Transportista.</small>'}
          </div>
        </td>
        <td><strong>${esc(orden || "---")}</strong>${manual ? '<span class="doc-etiqueta-manual">Manual</span>' : ""}</td>
        <td>${esc(cliente || "---")}</td>
        <td>${guia.remitente?.numero ? `<span class="guia-numero guia-numero--remitente">${esc(guia.remitente.numero)}</span>` : "---"}</td>
        <td>${esc(grt.numero ? grt.vehiculo?.placa_principal || "---" : placa || "---")}</td>
        <td>${esc(grt.numero ? grt.conductor?.nombre || "---" : conductor || "---")}</td>
        <td>
          <div class="guia-pdf-actions">
            ${accionesNubefact}
            ${archivosNubefact}
            ${botonEditar}
            ${archivosLocales}
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

function actualizarFormatoPdfGuia(guiaId) {
  const marcaTiempo = Date.now();
  abrirPdfAutenticado(`/api/guias-remision/${guiaId}/pdf?formato=v2&actualizar=1&_=${marcaTiempo}`);
}


async function cargarDatosGuias(guiaGuardada) {
  const [datos, manuales] = await Promise.allSettled([
    api("/api/guias-remision/operaciones"),
    api("/api/guias-remision?origen=MANUAL"),
  ]);
  if (datos.status === "fulfilled" && Array.isArray(datos.value)) {
    operacionesGuiasCache = datos.value.filter(({ operacion }) => Boolean(operacion?.cotizacion));
  }
  if (manuales.status === "fulfilled" && Array.isArray(manuales.value)) guiasManualesCache = manuales.value;
  if (guiaGuardada?.origen === "MANUAL") {
    const posicion = guiasManualesCache.findIndex((guia) => String(guia._id) === String(guiaGuardada._id));
    if (posicion === -1) guiasManualesCache.unshift(guiaGuardada);
    else if (guiasManualesCache[posicion].updatedAt < guiaGuardada.updatedAt) guiasManualesCache[posicion] = guiaGuardada;
  } else if (guiaGuardada?.operacion) {
    const operacionId = String(guiaGuardada.operacion);
    const entrada = operacionesGuiasCache.find(({ operacion }) => String(operacion._id) === operacionId);
    if (!entrada) operacionesGuiasCache.unshift({ operacion: { _id: operacionId }, guia: guiaGuardada });
    else if (!entrada.guia || entrada.guia.updatedAt < guiaGuardada.updatedAt) entrada.guia = guiaGuardada;
  }
  renderSelectorGuias();
  renderTablaGuias();
  seleccionarOperacionGuia();
  if (!operacionesGuiasCache.length && !guiasManualesCache.length) {
    const error = [datos, manuales].find((resultado) => resultado.status === "rejected")?.reason;
    const cuerpo = document.getElementById("tabla-guias-body");
    if (error && cuerpo) cuerpo.innerHTML = `<tr><td colspan="8" class="guia-tabla-error">${esc(error.message)}</td></tr>`;
  }
}

function mostrarGuiaRegistrada(id) {
  if (!id) return;
  const fila = document.getElementById(`guia-registrada-${id}`);
  fila?.focus({ preventScroll: true });
  fila?.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function sincronizarEstadosGuias() {
  if (sincronizacionGuiasEnCurso) return;
  sincronizacionGuiasEnCurso = true;
  const boton = document.getElementById("btn-sincronizar-estados-guias");
  if (boton) {
    boton.disabled = true;
    boton.textContent = "Sincronizando...";
  }

  try {
    await cargarDatosGuias();
    const ids = [...new Set([...operacionesGuiasCache, ...guiasManualesCache.map((guia) => ({ guia }))]
      .filter(({ guia }) => {
        const transportista = guia?.transportista;
        return transportista?.nubefact?.enviado_en &&
          transportista.nubefact.modo === "produccion" &&
          ["ENVIANDO", "INCIERTO", "ACEPTADA", "OBSERVADA"].includes(transportista.estado);
      })
      .map(({ guia }) => String(guia._id))
    )];

    for (let indice = 0; indice < ids.length; indice += 4) {
      await Promise.allSettled(ids.slice(indice, indice + 4).map((id) =>
        api(`/api/guias-remision/${id}/nubefact/estado`)
      ));
    }
    if (ids.length) await cargarDatosGuias();
  } finally {
    sincronizacionGuiasEnCurso = false;
    const botonActual = document.getElementById("btn-sincronizar-estados-guias");
    if (botonActual) {
      botonActual.disabled = false;
      botonActual.textContent = "Sincronizar estados";
    }
  }
}

async function registrarGreRemitente(event) {
  event.preventDefault();
  const operacion = document.getElementById("gre_operacion")?.value;
  if (!operacion) {
    alertarCampo("gre_operacion", "Selecciona una operación antes de registrar la guía.");
    return;
  }
  if (!usuarioActual?.id) {
    alert("La sesión no contiene un usuario válido.");
    return;
  }

  const boton = document.getElementById("btn-registrar-gre-remitente");
  if (boton) boton.disabled = true;
  try {
    const resultado = await api("/api/guias-remision/remitente", {
      method: "POST",
      body: JSON.stringify({
        operacion,
        responsable: usuarioActual.id,
        numero: document.getElementById("gre_rem_numero")?.value,
        motivo_traslado: document.getElementById("gre_rem_motivo")?.value,
        fecha_emision: document.getElementById("gre_rem_fecha_emision")?.value,
        remitente: {
          ruc: document.getElementById("gre_rem_emisor_ruc")?.value,
          razon_social: document.getElementById("gre_rem_emisor_razon")?.value,
          direccion: document.getElementById("gre_rem_emisor_direccion")?.value,
        },
        punto_partida: document.getElementById("gre_rem_partida")?.value,
        punto_partida_ubigeo: document.getElementById("gre_rem_partida_ubigeo")?.value,
        punto_partida_codigo_local: document.getElementById("gre_rem_partida_local")?.value,
        punto_llegada: document.getElementById("gre_rem_llegada")?.value,
        punto_llegada_ubigeo: document.getElementById("gre_rem_llegada_ubigeo")?.value,
        punto_llegada_codigo_local: document.getElementById("gre_rem_llegada_local")?.value,
        destinatario: {
          ruc: document.getElementById("gre_rem_destinatario_ruc")?.value,
          razon_social: document.getElementById("gre_rem_destinatario_razon")?.value,
          direccion: document.getElementById("gre_rem_destinatario_direccion")?.value,
        },
        documento_relacionado_tipo: document.getElementById("gre_rem_documento_tipo")?.value,
        documento_relacionado_numero: document.getElementById("gre_rem_documento_numero")?.value,
        carga: {
          descripcion: document.getElementById("gre_rem_incluir_carga")?.checked ? document.getElementById("gre_rem_carga_descripcion")?.value : "",
          cantidad: document.getElementById("gre_rem_incluir_carga")?.checked ? Number(document.getElementById("gre_rem_cantidad")?.value || 0) : 0,
          unidad_medida: document.getElementById("gre_rem_incluir_carga")?.checked ? document.getElementById("gre_rem_unidad")?.value : "",
          peso_bruto: document.getElementById("gre_rem_incluir_carga")?.checked ? Number(document.getElementById("gre_rem_peso")?.value || 0) : 0,
          contenedor_numero: document.getElementById("gre_rem_incluir_carga")?.checked ? document.getElementById("gre_rem_contenedor")?.value : "",
          precinto_numero: document.getElementById("gre_rem_incluir_carga")?.checked ? document.getElementById("gre_rem_precinto")?.value : "",
        },
      }),
    });
    alert(`✅ ${resultado.mensaje}`);
    await cargarDatosGuias();
  } catch (error) {
    alert(`❌ ${error.message}`);
    if (boton) boton.disabled = false;
  }
}

async function emitirGreTransportista(event) {
  event.preventDefault();
  const operacion = document.getElementById("gre_operacion")?.value;
  if (!operacion) {
    alertarCampo("gre_operacion", "Selecciona una operación antes de emitir la guía.");
    return;
  }
  if (!usuarioActual?.id) {
    alert("La sesión no contiene un usuario válido.");
    return;
  }

  const boton = document.getElementById("btn-emitir-gre-transportista");
  if (boton?.disabled) return;
  const etiquetaBoton = boton?.textContent;
  if (boton) {
    boton.disabled = true;
    boton.textContent = "EMITIENDO...";
  }
  try {
    const resultado = await api("/api/guias-remision/transportista", {
      method: "POST",
      body: JSON.stringify({
        operacion,
        responsable: usuarioActual.id,
        fecha_inicio_traslado: document.getElementById("gre_tra_fecha_inicio")?.value,
        fecha_entrega_transportista: document.getElementById("gre_tra_fecha_entrega")?.value,
        incluir_vehiculo: Boolean(document.getElementById("gre_tra_incluir_vehiculo")?.checked),
        incluir_conductor: Boolean(document.getElementById("gre_tra_incluir_conductor")?.checked),
        transbordo_programado: Boolean(document.getElementById("gre_tra_transbordo")?.checked),
        retorno_vehiculo_vacio: Boolean(document.getElementById("gre_tra_retorno_vacio")?.checked),
        retorno_envases_vacios: Boolean(document.getElementById("gre_tra_retorno_envases")?.checked),
        transporte_subcontratado: Boolean(document.getElementById("gre_tra_subcontratado")?.checked),
        pagador_flete: document.getElementById("gre_tra_pagador")?.value,
        pagador: {
          ruc: document.getElementById("gre_tra_pagador_documento")?.value,
          razon_social: document.getElementById("gre_tra_pagador_razon")?.value,
        },
        observaciones: document.getElementById("gre_tra_observaciones")?.value,
      }),
    });
    guiaRemisionEditandoId = null;
    await cargarDatosGuias(resultado.guia);
    alert(`✅ ${resultado.mensaje}`);
    mostrarGuiaRegistrada(resultado.guia?._id);
  } catch (error) {
    alert(`❌ ${error.message}`);
    if (boton) {
      boton.disabled = false;
      boton.textContent = etiquetaBoton;
    }
    if (error.guiaRegistrada) {
      await cargarDatosGuias();
      mostrarGuiaRegistrada(error.guiaRegistrada);
    }
  }
}

async function enviarGuiaSunat(id) {
  if (!confirm("¿Enviar esta GRE Transportista a SUNAT? Después de ser aceptada no podrá editarse.")) return;
  try {
    const resultado = await api(`/api/guias-remision/${id}/sunat/enviar`, { method: "POST" });
    alert(`✅ ${resultado.mensaje}`);
    await cargarDatosGuias();
  } catch (error) {
    alert(`❌ ${error.message}`);
    await cargarDatosGuias();
  }
}

async function consultarGuiaSunat(id) {
  try {
    const resultado = await api(`/api/guias-remision/${id}/sunat/estado`);
    alert(`${["ACEPTADA", "OBSERVADA"].includes(resultado.estado) ? "✅" : "ℹ️"} ${resultado.mensaje || resultado.estado}`);
    await cargarDatosGuias();
  } catch (error) {
    alert(`❌ ${error.message}`);
  }
}

async function enviarGuiaNubefact(id) {
  const modo = configuracionNubefactCache?.modo === "produccion" ? "PRODUCCIÓN" : "DEMO";
  const advertencia = modo === "DEMO"
    ? "Este envío será de prueba y no sustentará el traslado de bienes."
    : "Si SUNAT la acepta, la GRE tendrá validez tributaria y ya no podrá editarse.";
  if (!confirm(`¿Enviar esta GRE Transportista mediante Nubefact en ${modo}?\n\n${advertencia}`)) return;
  try {
    const resultado = await api(`/api/guias-remision/${id}/nubefact/enviar`, { method: "POST" });
    alert(`${["ACEPTADA", "OBSERVADA"].includes(resultado.estado) ? "✅" : "ℹ️"} ${resultado.mensaje}`);
    await cargarDatosGuias();
  } catch (error) {
    alert(`❌ ${error.message}`);
    await cargarDatosGuias();
  }
}

async function consultarGuiaNubefact(id) {
  try {
    const resultado = await api(`/api/guias-remision/${id}/nubefact/estado`);
    alert(`${["ACEPTADA", "OBSERVADA"].includes(resultado.estado) ? "✅" : "ℹ️"} ${resultado.mensaje || resultado.estado}`);
    await cargarDatosGuias();
  } catch (error) {
    alert(`❌ ${error.message}`);
  }
}

function abrirArtefactoGuiaNubefact(id, tipo) {
  const guia = guiasManualesCache.find((item) => String(item._id) === String(id)) ||
    operacionesGuiasCache.find((entrada) => String(entrada.guia?._id) === String(id))?.guia;
  const enlace = guia?.transportista?.nubefact?.enlaces?.[tipo];
  if (enlace) return abrirEnlaceNubefactSeguro(enlace);
  return abrirPdfAutenticado(`/api/guias-remision/${id}/nubefact/${tipo}`, true);
}


