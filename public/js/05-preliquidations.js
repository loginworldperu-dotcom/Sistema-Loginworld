// ================================================================
// FASE 3 - PRELIQUIDACIÓN
// ================================================================
let preliquidacionActual = null;
let revisionPreliquidacionActual = null;
let operacionDetallePreliquidacion = null;
let lecturaOperativaContexto = null;
// Proveedores del servicio con su costo base: [{ referencia, razon_social, documento, unidades, costo_base }].
let proveedoresPreliquidacion = [];
let proveedorPrincipalPreliquidacion = "";
// Conceptos sugeridos en el desplegable de ajustes económicos (se puede escribir otro).
const CONCEPTOS_AJUSTE_PRELIQUIDACION = [
  "Montacargas", "Cuadrilla", "Peajes", "Impresiones", "Precintos", "Stocka",
  "Resguardo", "Pernocte", "Cochera", "Stand by", "Movilidad",
];

function idProveedorPreliquidacion(valor) {
  return String(valor?._id || valor || "");
}

// Igual que el servidor: suma de los costos por contenedor/vehículo de
// Operaciones; si no se registraron, el costo de la cotización al principal.
function costosProveedoresDesdeOperacionPreliquidacion(operacion = {}) {
  const filas = Array.isArray(operacion.asignaciones_unidades) ? operacion.asignaciones_unidades : [];
  const principal = idProveedorPreliquidacion(operacion.proveedor);
  if (!filas.some((fila) => Number(fila.costo || 0) > 0)) {
    return [{
      referencia: principal,
      razon_social: operacion.proveedor?.razon_social || "",
      documento: operacion.proveedor?.documento || "",
      unidades: filas.length || 1,
      costo_base: Number(operacion.cotizacion?.valores?.proveedor?.subtotal || 0),
      por_unidades: false,
    }];
  }
  const mapa = new Map();
  filas.forEach((fila) => {
    const id = idProveedorPreliquidacion(fila.proveedor) || principal;
    const actual = mapa.get(id) || { referencia: id, razon_social: fila.proveedor_nombre || "", documento: fila.proveedor_ruc || "", unidades: 0, costo_base: 0, por_unidades: true };
    actual.unidades += 1;
    actual.costo_base = Math.round((actual.costo_base + Number(fila.costo || 0)) * 100) / 100;
    mapa.set(id, actual);
  });
  return [...mapa.values()].sort((a, b) => Number(b.referencia === principal) - Number(a.referencia === principal));
}

function establecerProveedoresPreliquidacion(costos = [], principal = "") {
  proveedoresPreliquidacion = costos.map((fila) => ({ ...fila, referencia: idProveedorPreliquidacion(fila.referencia) }));
  proveedorPrincipalPreliquidacion = idProveedorPreliquidacion(principal) || proveedoresPreliquidacion[0]?.referencia || "";
  document.querySelectorAll(".fila-ajuste-preliquidacion").forEach((fila) => {
    const selector = fila.querySelector(".pre-ajuste-proveedor-ref");
    if (!selector) return;
    const actual = selector.value;
    selector.innerHTML = opcionesProveedorAjustePreliquidacion(actual);
    actualizarSelectorProveedorAjuste(fila);
  });
}

function opcionesProveedorAjustePreliquidacion(seleccionado = "") {
  const elegido = seleccionado || proveedorPrincipalPreliquidacion;
  return proveedoresPreliquidacion
    .map((fila) => `<option value="${esc(fila.referencia)}"${fila.referencia === elegido ? " selected" : ""}>${esc(fila.razon_social || fila.documento || "Proveedor")}</option>`)
    .join("");
}

function actualizarSelectorProveedorAjuste(fila) {
  const selector = fila.querySelector(".pre-ajuste-proveedor-ref");
  const aplica = fila.querySelector(".pre-ajuste-proveedor")?.checked;
  if (selector) selector.hidden = !aplica || proveedoresPreliquidacion.length < 2;
}

function destinoAjustePreliquidacion(id) {
  const ids = proveedoresPreliquidacion.map((fila) => fila.referencia);
  if (id && ids.includes(id)) return id;
  if (ids.includes(proveedorPrincipalPreliquidacion)) return proveedorPrincipalPreliquidacion;
  return ids[0] || "";
}

function pintarCostosProveedoresPreliquidacion(ajustesProveedor = []) {
  const bloque = document.getElementById("pre_costos_proveedores");
  if (!bloque) return;
  const filas = proveedoresPreliquidacion.map((fila) => ({ ...fila, cargos: 0, descuentos: 0 }));
  const porId = new Map(filas.map((fila) => [fila.referencia, fila]));
  ajustesProveedor.forEach(({ destino, naturaleza, importe }) => {
    const fila = porId.get(destinoAjustePreliquidacion(destino));
    if (!fila) return;
    if (naturaleza === "DESCUENTO") fila.descuentos += importe; else fila.cargos += importe;
  });

  if (filas.length < 2) {
    bloque.hidden = true;
    bloque.innerHTML = "";
    return;
  }
  bloque.hidden = false;
  bloque.innerHTML = `
    <h4>Costo por proveedor</h4>
    <p class="field-help">Base: costos por contenedor/vehículo registrados en Operaciones. Cada proveedor genera su propia cuenta por pagar.</p>
    <table class="preliquidacion-ajustes-table">
      <thead><tr><th>Proveedor</th><th>Cont./unid.</th><th>Costo base</th><th>Ajustes</th><th>Costo final</th></tr></thead>
      <tbody>${filas.map((fila) => `<tr>
        <td>${esc(fila.razon_social || "Proveedor")}<small style="display:block">${esc(fila.documento || "")}</small></td>
        <td>${Number(fila.unidades || 0)}</td>
        <td>${moneda(fila.costo_base)}</td>
        <td>+ ${moneda(fila.cargos)} · − ${moneda(fila.descuentos)}</td>
        <td><strong>${moneda(Math.max(0, fila.costo_base + fila.cargos - fila.descuentos))}</strong></td>
      </tr>`).join("")}</tbody>
    </table>`;
}

function renderPreliquidacion(area) {
  cambiarTitulo("Preliquidación");
  preliquidacionEditandoId = null;
  preliquidacionActual = null;
  operacionDetallePreliquidacion = null;
  lecturaOperativaContexto = null;
  proveedoresPreliquidacion = [];
  proveedorPrincipalPreliquidacion = "";

  area.innerHTML = `
    <section class="module-page preliquidacion-page">

      <form
        id="form-preliquidacion"
        class="maestro-form preliquidacion-form"
        onsubmit="guardarPreliquidacion(event)"
      >
        <p id="pre_revision_info" class="pre-revision-info"></p>
        <details class="operacion-bloque" open>
          <summary>
            <span>Operación vinculada</span>
          </summary>

          <div class="operacion-bloque__contenido">
            <div class="preliquidacion-selector-grid">
              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="pre_operacion">
                  Orden de servicio
                </label>
                <select
                  id="pre_operacion"
                  class="maestro-form__select"
                  onchange="seleccionarOperacionPreliquidacion()"
                  required
                >
                  <option value="">Cargando operaciones finalizadas...</option>
                </select>
              </div>

              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="pre_estado">
                  Estado de revisión
                </label>
                <input id="pre_estado" class="maestro-form__input" value="Borrador" readonly>
              </div>
            </div>

            <div class="preliquidacion-datos-grid">
              ${datoPreliquidacionHtml("Orden de servicio", "pre_dato_orden")}
              ${datoPreliquidacionHtml("Cotización", "pre_dato_cotizacion")}
              ${datoPreliquidacionHtml("Cliente", "pre_dato_cliente")}
              ${datoPreliquidacionHtml("Proveedor", "pre_dato_proveedor")}
              ${datoPreliquidacionHtml("Tipo de servicio", "pre_dato_servicio")}
              ${datoPreliquidacionHtml("Ruta", "pre_dato_ruta")}
              ${datoPreliquidacionHtml("Inicio", "pre_dato_inicio")}
              ${datoPreliquidacionHtml("Término", "pre_dato_fin")}
              ${datoPreliquidacionHtml("Horas extra", "pre_dato_horas")}
              ${datoOperativoPreliquidacionHtml("Incidencias", "pre_dato_incidencias")}
              ${datoOperativoPreliquidacionHtml("Nota operativa", "pre_dato_nota_operativa")}
            </div>
          </div>
        </details>

        <details class="operacion-bloque" open>
          <summary>
            <span>Ajustes económicos</span>
          </summary>

          <div class="operacion-bloque__contenido">
            <div class="preliquidacion-table-wrap">
              <table class="preliquidacion-ajustes-table">
                <thead>
                  <tr>
                    <th>Concepto</th>
                    <th>Tipo</th>
                    <th>Cantidad</th>
                    <th>Precio unitario</th>
                    <th>Cliente</th>
                    <th>Proveedor</th>
                    <th>Importe</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody id="pre_ajustes_body"></tbody>
              </table>
              <datalist id="pre_conceptos_ajuste">
                ${CONCEPTOS_AJUSTE_PRELIQUIDACION.map((concepto) => `<option value="${esc(concepto)}"></option>`).join("")}
              </datalist>
            </div>

            <button
              id="btn-agregar-ajuste-preliquidacion"
              type="button"
              class="maestro-form__btn-add"
              onclick="agregarAjustePreliquidacion()"
            >
              + AGREGAR AJUSTE
            </button>
          </div>
        </details>

        <details class="operacion-bloque" open>
          <summary>
            <span>Resultado económico</span>
          </summary>

          <div class="operacion-bloque__contenido">
            <div class="preliquidacion-resumen">
              <article class="preliquidacion-resumen__card">
                <span>Venta cotizada</span>
                <strong id="pre_venta_base" data-valor="0">S/ 0.00</strong>
                <small id="pre_resumen_ajustes_cliente">Sin ajustes</small>
              </article>

              <article class="preliquidacion-resumen__card">
                <span id="pre_costo_base_titulo">Costo cotizado</span>
                <strong id="pre_costo_base" data-valor="0">S/ 0.00</strong>
                <small id="pre_resumen_ajustes_proveedor">Sin ajustes</small>
              </article>

              <article class="preliquidacion-resumen__card preliquidacion-resumen__card--final">
                <span>Venta final</span>
                <strong id="pre_venta_final">S/ 0.00</strong>
              </article>

              <article class="preliquidacion-resumen__card preliquidacion-resumen__card--final">
                <span>Costo final</span>
                <strong id="pre_costo_final">S/ 0.00</strong>
              </article>

              <article class="preliquidacion-resumen__card preliquidacion-resumen__card--margen">
                <span>Utilidad final</span>
                <strong id="pre_utilidad_final">S/ 0.00</strong>
                <small id="pre_margen_final">Margen 0.00%</small>
              </article>
            </div>

            <p id="pre_costo_origen" class="field-help"></p>
            <section id="pre_costos_proveedores" class="preliquidacion-costos-proveedores" hidden></section>

            <div class="maestro-form__field-group preliquidacion-observaciones">
              <label class="maestro-form__label" for="pre_observaciones">
                Notas de preparación
              </label>
              <textarea
                id="pre_observaciones"
                class="maestro-form__input"
                rows="4"
                placeholder="Detalle los sustentos y ajustes del servicio"
              ></textarea>
            </div>
          </div>
        </details>

        <footer class="preliquidacion-form__actions">
          <div>
            <strong id="pre_form_titulo">Nueva preliquidación</strong>
          </div>

          <button
            id="btn-cancelar-preliquidacion"
            type="button"
            class="button-refresh"
            onclick="cancelarEdicionPreliquidacion()"
            style="display:none"
          >
            Volver a nueva preliquidación
          </button>

          <button
            id="btn-guardar-preliquidacion"
            type="submit"
            class="maestro-form__btn-submit"
          >
            GUARDAR BORRADOR
          </button>
        </footer>
      </form>

      <section class="maestro-listado preliquidacion-listado">
        <header class="maestro-listado__header">
          <div>
            <span class="eyebrow">CONTROL DE PRELIQUIDACIONES</span>
            <h3 class="maestro-listado__title">Preliquidaciones registradas</h3>
          </div>

          <button
            type="button"
            class="maestro-listado__btn-refresh"
            onclick="cargarDatosPreliquidacion()"
          >
            Actualizar
          </button>
        </header>

        <div class="maestro-listado__table-wrapper">
          <table class="maestro-listado__table">
            <thead>
              <tr>
                <th>Orden</th>
                <th>Cliente</th>
                <th>Proveedor</th>
                <th>Venta final</th>
                <th>Costo final</th>
                <th>Utilidad</th>
                <th>Estado</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody id="tabla-preliquidaciones-body">
              <tr><td colspan="8">Cargando...</td></tr>
            </tbody>
          </table>
        </div>
      </section>
      <dialog id="pre-revision-dialogo" class="servicios-dialog" aria-labelledby="pre-revision-titulo">
        <form onsubmit="event.preventDefault(); confirmarRevisionPreliquidacion()">
          <span class="credito-eyebrow">REVISIÓN DE PRELIQUIDACIÓN</span><h2 id="pre-revision-titulo"></h2>
          <div id="pre-revision-resumen"></div>
          <div id="pre-revision-lectura"></div>
          <label for="pre-revision-motivo">Comentario / motivo</label>
          <textarea id="pre-revision-motivo" rows="3" maxlength="500"></textarea>
          <p id="pre-revision-error" role="alert"></p>
          <div class="servicios-dialog-acciones"><button type="button" class="button-refresh" onclick="document.getElementById('pre-revision-dialogo').close()">Volver</button>
          <button id="pre-revision-confirmar" class="button-refresh" type="submit"></button></div>
        </form>
      </dialog>
      <dialog id="pre-operativo-dialogo" class="servicios-dialog pre-operativo-dialogo" aria-labelledby="pre-operativo-titulo">
        <h2 id="pre-operativo-titulo">Incidencias y nota operativa</h2>
        <div id="pre-operativo-contenido"></div>
        <p id="pre-operativo-ayuda"></p>
        <p id="pre-operativo-error" role="alert"></p>
        <div class="servicios-dialog-acciones">
          <button type="button" class="button-refresh" onclick="document.getElementById('pre-operativo-dialogo').close()">Volver</button>
          <button id="pre-operativo-confirmar" type="button" class="maestro-form__btn-submit" onclick="confirmarLecturaOperativaPreliquidacion()">HE LEÍDO ESTA INFORMACIÓN</button>
        </div>
      </dialog>
    </section>
  `;

  agregarAjustePreliquidacion();
  cargarDatosPreliquidacion();
}

function datoPreliquidacionHtml(etiqueta, id) {
  return `
    <div class="preliquidacion-dato">
      <span>${esc(etiqueta)}</span>
      <strong id="${id}">---</strong>
    </div>
  `;
}

function datoOperativoPreliquidacionHtml(etiqueta, id) {
  return `<button type="button" class="preliquidacion-dato preliquidacion-dato--accion" onclick="abrirLecturaOperativaPreliquidacion()">
    <span>${esc(etiqueta)} · Ver detalle</span><strong id="${id}">---</strong>
  </button>`;
}

function filaAjustePreliquidacionHtml(ajuste = {}) {
  const naturaleza = ajuste.naturaleza === "DESCUENTO"
    ? "DESCUENTO"
    : "CARGO";

  return `
    <tr class="fila-ajuste-preliquidacion">
      <td>
        <input
          type="text"
          class="pre-ajuste-concepto maestro-form__input"
          value="${esc(ajuste.concepto || "")}"
          list="pre_conceptos_ajuste"
          autocomplete="off"
          placeholder="Seleccione o escriba un concepto"
          aria-label="Concepto del ajuste"
        >
        <input
          type="text"
          class="pre-ajuste-descripcion maestro-form__input pre-ajuste-descripcion"
          value="${esc(ajuste.descripcion || "")}"
          placeholder="Detalle opcional"
        >
      </td>
      <td>
        <select
          class="pre-ajuste-naturaleza maestro-form__select"
          onchange="recalcularPreliquidacion()"
        >
          <option value="CARGO" ${naturaleza === "CARGO" ? "selected" : ""}>
            Adicional
          </option>
          <option value="DESCUENTO" ${naturaleza === "DESCUENTO" ? "selected" : ""}>
            Descuento / penalidad
          </option>
        </select>
      </td>
      <td>
        <input
          type="number"
          class="pre-ajuste-cantidad maestro-form__input"
          value="${Number(ajuste.cantidad ?? 1)}"
          min="0"
          step="0.01"
          oninput="recalcularPreliquidacion()"
        >
      </td>
      <td>
        <input
          type="number"
          class="pre-ajuste-precio maestro-form__input"
          value="${Number(ajuste.precio_unitario || 0)}"
          min="0"
          step="0.01"
          oninput="recalcularPreliquidacion()"
        >
      </td>
      <td class="preliquidacion-check-cell">
        <input
          type="checkbox"
          class="pre-ajuste-cliente"
          ${ajuste.aplica_cliente ? "checked" : ""}
          aria-label="Aplicar al cliente"
          onchange="recalcularPreliquidacion()"
        >
      </td>
      <td class="preliquidacion-check-cell">
        <input
          type="checkbox"
          class="pre-ajuste-proveedor"
          ${ajuste.aplica_proveedor ? "checked" : ""}
          aria-label="Aplicar al proveedor"
          onchange="actualizarSelectorProveedorAjuste(this.closest('tr')); recalcularPreliquidacion()"
        >
        <select
          class="pre-ajuste-proveedor-ref maestro-form__select"
          aria-label="Proveedor al que se aplica"
          onchange="recalcularPreliquidacion()"
          hidden
        >${opcionesProveedorAjustePreliquidacion(idProveedorPreliquidacion(ajuste.proveedor_referencia))}</select>
      </td>
      <td>
        <strong class="pre-ajuste-importe">${moneda(0)}</strong>
      </td>
      <td>
        <button
          type="button"
          class="maestro-listado__btn-action maestro-listado__btn-action--delete"
          onclick="quitarAjustePreliquidacion(this)"
        >
          Quitar
        </button>
      </td>
    </tr>
  `;
}

function agregarAjustePreliquidacion(ajuste = {}) {
  const cuerpo = document.getElementById("pre_ajustes_body");
  if (!cuerpo) return;

  cuerpo.insertAdjacentHTML(
    "beforeend",
    filaAjustePreliquidacionHtml(ajuste)
  );
  actualizarSelectorProveedorAjuste(cuerpo.lastElementChild);
  recalcularPreliquidacion();
}

function quitarAjustePreliquidacion(boton) {
  boton.closest(".fila-ajuste-preliquidacion")?.remove();
  recalcularPreliquidacion();
}

function numeroElementoPreliquidacion(id) {
  const elemento = document.getElementById(id);
  return Number(elemento?.dataset?.valor || 0);
}

function recopilarAjustesPreliquidacion() {
  return Array.from(
    document.querySelectorAll(".fila-ajuste-preliquidacion")
  )
    .map((fila) => ({
      concepto:
        fila.querySelector(".pre-ajuste-concepto")?.value.trim() || "",
      descripcion:
        fila.querySelector(".pre-ajuste-descripcion")?.value.trim() || "",
      naturaleza:
        fila.querySelector(".pre-ajuste-naturaleza")?.value || "CARGO",
      cantidad: Number(
        fila.querySelector(".pre-ajuste-cantidad")?.value || 0
      ),
      precio_unitario: Number(
        fila.querySelector(".pre-ajuste-precio")?.value || 0
      ),
      aplica_cliente: Boolean(
        fila.querySelector(".pre-ajuste-cliente")?.checked
      ),
      aplica_proveedor: Boolean(
        fila.querySelector(".pre-ajuste-proveedor")?.checked
      ),
      proveedor_referencia:
        fila.querySelector(".pre-ajuste-proveedor")?.checked && proveedoresPreliquidacion.length > 1
          ? fila.querySelector(".pre-ajuste-proveedor-ref")?.value || null
          : null,
    }))
    .filter(
      (ajuste) =>
        ajuste.concepto &&
        (ajuste.aplica_cliente || ajuste.aplica_proveedor)
    );
}

function recalcularPreliquidacion() {
  const ventaBase = numeroElementoPreliquidacion("pre_venta_base");
  const costoBase = numeroElementoPreliquidacion("pre_costo_base");
  let cargosCliente = 0;
  let descuentosCliente = 0;
  let cargosProveedor = 0;
  let descuentosProveedor = 0;
  const ajustesProveedor = [];

  document
    .querySelectorAll(".fila-ajuste-preliquidacion")
    .forEach((fila) => {
      const cantidad = Math.max(
        0,
        Number(fila.querySelector(".pre-ajuste-cantidad")?.value || 0)
      );
      const precio = Math.max(
        0,
        Number(fila.querySelector(".pre-ajuste-precio")?.value || 0)
      );
      const importe = cantidad * precio;
      const naturaleza =
        fila.querySelector(".pre-ajuste-naturaleza")?.value || "CARGO";
      const aplicaCliente = Boolean(
        fila.querySelector(".pre-ajuste-cliente")?.checked
      );
      const aplicaProveedor = Boolean(
        fila.querySelector(".pre-ajuste-proveedor")?.checked
      );

      const importeNodo = fila.querySelector(".pre-ajuste-importe");
      if (importeNodo) importeNodo.textContent = moneda(importe);

      if (aplicaCliente) {
        if (naturaleza === "DESCUENTO") descuentosCliente += importe;
        else cargosCliente += importe;
      }

      if (aplicaProveedor) {
        if (naturaleza === "DESCUENTO") descuentosProveedor += importe;
        else cargosProveedor += importe;
        ajustesProveedor.push({
          destino: fila.querySelector(".pre-ajuste-proveedor-ref")?.value || "",
          naturaleza,
          importe,
        });
      }
    });

  const ventaFinal = Math.max(
    0,
    ventaBase + cargosCliente - descuentosCliente
  );
  let costoFinal = Math.max(
    0,
    costoBase + cargosProveedor - descuentosProveedor
  );

  // Con varios proveedores el costo final es la suma de cada proveedor.
  if (proveedoresPreliquidacion.length > 1) {
    const porId = new Map(proveedoresPreliquidacion.map((fila) => [fila.referencia, { ...fila, ajuste: 0 }]));
    ajustesProveedor.forEach(({ destino, naturaleza, importe }) => {
      const fila = porId.get(destinoAjustePreliquidacion(destino));
      if (fila) fila.ajuste += naturaleza === "DESCUENTO" ? -importe : importe;
    });
    costoFinal = [...porId.values()].reduce(
      (total, fila) => total + Math.max(0, Number(fila.costo_base || 0) + fila.ajuste),
      0
    );
  }
  pintarCostosProveedoresPreliquidacion(ajustesProveedor);
  const utilidadFinal = ventaFinal - costoFinal;
  const margen = ventaFinal > 0
    ? (utilidadFinal / ventaFinal) * 100
    : 0;

  const valores = {
    pre_venta_final: moneda(ventaFinal),
    pre_costo_final: moneda(costoFinal),
    pre_utilidad_final: moneda(utilidadFinal),
  };

  Object.entries(valores).forEach(([id, valor]) => {
    const nodo = document.getElementById(id);
    if (nodo) nodo.textContent = valor;
  });

  const margenNodo = document.getElementById("pre_margen_final");
  if (margenNodo) margenNodo.textContent = `Margen ${margen.toFixed(2)}%`;

  const utilidadNodo = document.getElementById("pre_utilidad_final");
  utilidadNodo?.classList.toggle(
    "preliquidacion-valor--negativo",
    utilidadFinal < 0
  );

  const resumenCliente = document.getElementById(
    "pre_resumen_ajustes_cliente"
  );
  if (resumenCliente) {
    resumenCliente.textContent =
      `+ ${moneda(cargosCliente)} · − ${moneda(descuentosCliente)}`;
  }

  const resumenProveedor = document.getElementById(
    "pre_resumen_ajustes_proveedor"
  );
  if (resumenProveedor) {
    resumenProveedor.textContent =
      `+ ${moneda(cargosProveedor)} · − ${moneda(descuentosProveedor)}`;
  }

  return { ventaFinal, costoFinal, utilidadFinal, margen };
}

function datosBaseOperacionPreliquidacion(operacion) {
  const cotizacion = operacion?.cotizacion || {};
  const venta = Number(cotizacion.valores?.cliente?.subtotal || 0);
  const costoCotizacion = Number(cotizacion.valores?.proveedor?.subtotal || 0);
  const costos = costosProveedoresDesdeOperacionPreliquidacion(operacion);
  const porUnidades = costos.some((fila) => fila.por_unidades);
  const costo = porUnidades
    ? Math.round(costos.reduce((total, fila) => total + fila.costo_base, 0) * 100) / 100
    : costoCotizacion;

  return {
    costo_cotizacion: costoCotizacion,
    costo_por_unidades: porUnidades,
    numero_orden_servicio:
      cotizacion.numero_orden_servicio ||
      operacion?.datos_cotizados?.numero_orden_servicio ||
      "",
    numero_cotizacion:
      cotizacion.numero_cotizacion ||
      operacion?.datos_cotizados?.numero_cotizacion ||
      "",
    tipo_servicio:
      cotizacion.servicio?.tipo_servicio ||
      operacion?.datos_cotizados?.tipo_servicio ||
      "",
    origen: cotizacion.ruta?.punto_inicio || "",
    destino: cotizacion.ruta?.punto_final || "",
    fecha_inicio: operacion?.fechas?.inicio || null,
    fecha_fin: operacion?.fechas?.fin || null,
    horas_extra: Number(operacion?.horas_extra || 0),
    incidencias: Array.isArray(operacion?.incidencias)
      ? operacion.incidencias.length
      : 0,
    venta_cotizada: venta,
    costo_cotizado: costo,
  };
}

function mostrarDatosBasePreliquidacion(
  datos = {},
  cliente = {},
  proveedor = {}
) {
  const ruta = [datos.origen, datos.destino]
    .filter(Boolean)
    .join(" → ") || "---";

  const textos = {
    pre_dato_orden: datos.numero_orden_servicio || "---",
    pre_dato_cotizacion: datos.numero_cotizacion || "---",
    pre_dato_cliente: cliente.razon_social || "---",
    pre_dato_proveedor: proveedor.razon_social || "---",
    pre_dato_servicio: datos.tipo_servicio || "---",
    pre_dato_ruta: ruta,
    pre_dato_inicio: fechaCorta(datos.fecha_inicio),
    pre_dato_fin: fechaCorta(datos.fecha_fin),
    pre_dato_horas: `${Number(datos.horas_extra || 0)} h`,
    pre_dato_incidencias: String(Number(datos.incidencias || 0)),
  };

  Object.entries(textos).forEach(([id, valor]) => {
    const nodo = document.getElementById(id);
    if (nodo) nodo.textContent = valor;
  });

  const venta = document.getElementById("pre_venta_base");
  const costo = document.getElementById("pre_costo_base");

  if (venta) {
    venta.dataset.valor = Number(datos.venta_cotizada || 0);
    venta.textContent = moneda(datos.venta_cotizada || 0);
  }

  if (costo) {
    costo.dataset.valor = Number(datos.costo_cotizado || 0);
    costo.textContent = moneda(datos.costo_cotizado || 0);
  }

  const titulo = document.getElementById("pre_costo_base_titulo");
  if (titulo) titulo.textContent = datos.costo_por_unidades ? "Costo por contenedores" : "Costo cotizado";
  const origen = document.getElementById("pre_costo_origen");
  if (origen) {
    origen.textContent = datos.costo_por_unidades
      ? `El costo base es la suma de los costos por contenedor/vehículo registrados en Operaciones. Costo en la cotización: ${moneda(datos.costo_cotizacion || 0)}.`
      : "";
  }

  recalcularPreliquidacion();
}

function actualizarNotaOperativaPreliquidacion(operacion) {
  const indicador = document.getElementById("pre_dato_nota_operativa");
  if (indicador) indicador.textContent = operacion?.observaciones?.trim() ? "Registrada" : "Sin nota";
}

function contenidoOperativoPreliquidacion(operacion) {
  const incidencias = Array.isArray(operacion?.incidencias) ? operacion.incidencias : [];
  const nota = String(operacion?.observaciones || "").trim();
  return `<section><h3>Incidencias registradas (${incidencias.length})</h3>
    ${incidencias.length ? `<ol>${incidencias.map((incidencia) => `<li>
      <strong>${esc(incidencia.tipo || "Incidencia")}</strong>
      <small>${incidencia.fecha ? esc(new Date(incidencia.fecha).toLocaleString("es-PE")) : "Sin fecha"}</small>
      <p>${esc(incidencia.descripcion || "Sin descripción")}</p>
    </li>`).join("")}</ol>` : "<p>No se registraron incidencias.</p>"}</section>
    <section><h3>Nota operativa</h3><p>${nota ? esc(nota) : "No se registró una nota operativa."}</p></section>`;
}

function abrirLecturaOperativaPreliquidacion(origen = "formulario") {
  const preliquidacion = origen === "revision" ? revisionPreliquidacionActual?.documento : preliquidacionActual;
  const operacion = origen === "revision" ? preliquidacion?.operacion : operacionDetallePreliquidacion;
  if (!operacion?._id) return alert("Seleccione una operación para consultar las incidencias y la nota operativa.");
  const dialogo = document.getElementById("pre-operativo-dialogo");
  if (!dialogo) return;
  lecturaOperativaContexto = { origen, preliquidacion };
  document.getElementById("pre-operativo-contenido").innerHTML = contenidoOperativoPreliquidacion(operacion);
  document.getElementById("pre-operativo-error").textContent = "";
  // El servidor decide si la lectura es obligatoria (ignora notas vacías o de relleno).
  const requiere = preliquidacion?.lectura_operativa
    ? Boolean(preliquidacion.lectura_operativa.requerida)
    : Boolean(operacion.incidencias?.length || String(operacion.observaciones || "").trim());
  const puedeConfirmar = Boolean(preliquidacion?.acciones?.presentar || preliquidacion?.acciones?.aprobar);
  const confirmar = document.getElementById("pre-operativo-confirmar");
  confirmar.hidden = !preliquidacion?._id || !requiere || !puedeConfirmar || Boolean(preliquidacion?.lectura_operativa?.confirmada);
  confirmar.disabled = false;
  document.getElementById("pre-operativo-ayuda").textContent = !requiere
    ? "No hay incidencias ni nota operativa que requieran confirmación."
    : !preliquidacion?._id
      ? "Guarde el borrador para poder confirmar la lectura antes de enviarlo a revisión."
      : preliquidacion.lectura_operativa?.confirmada
        ? "Ya confirmó la lectura para esta revisión."
        : !puedeConfirmar
          ? "Puede consultar el detalle de esta operación."
        : "Confirme la lectura para poder avanzar con esta revisión.";
  dialogo.showModal();
}

async function confirmarLecturaOperativaPreliquidacion() {
  const contexto = lecturaOperativaContexto;
  if (!contexto?.preliquidacion?._id) return;
  const boton = document.getElementById("pre-operativo-confirmar");
  boton.disabled = true;
  try {
    const resultado = await api(`/api/preliquidaciones/${contexto.preliquidacion._id}/confirmar-lectura-operativa`, {
      method: "POST", body: JSON.stringify({ version: contexto.preliquidacion.version, huella: contexto.preliquidacion.lectura_operativa?.huella }),
    });
    if (contexto.origen === "revision" && revisionPreliquidacionActual) {
      revisionPreliquidacionActual.documento = resultado.preliquidacion;
      revisionPreliquidacionActual.version = resultado.preliquidacion.version;
      actualizarLecturaRevisionPreliquidacion();
    } else {
      preliquidacionActual = resultado.preliquidacion;
    }
    document.getElementById("pre-operativo-dialogo").close();
  } catch (error) {
    document.getElementById("pre-operativo-error").textContent = error.message;
  } finally {
    boton.disabled = false;
  }
}

function seleccionarOperacionPreliquidacion() {
  const id = document.getElementById("pre_operacion")?.value;
  const operacion = operacionesPreliquidacionCache.find(
    (item) => item._id === id
  );
  operacionDetallePreliquidacion = operacion || null;
  actualizarNotaOperativaPreliquidacion(operacion);

  if (!operacion) {
    establecerProveedoresPreliquidacion([]);
    mostrarDatosBasePreliquidacion();
    return;
  }

  establecerProveedoresPreliquidacion(
    costosProveedoresDesdeOperacionPreliquidacion(operacion),
    operacion.proveedor
  );

  mostrarDatosBasePreliquidacion(
    datosBaseOperacionPreliquidacion(operacion),
    operacion.cotizacion?.cliente || {},
    operacion.proveedor || {}
  );
}

function renderSelectorOperacionesPreliquidacion() {
  const selector = document.getElementById("pre_operacion");
  if (!selector || preliquidacionEditandoId) return;

  selector.innerHTML = `
    <option value="">Seleccione una operación finalizada</option>
    ${operacionesPreliquidacionCache
      .map((operacion) => {
        const cotizacion = operacion.cotizacion || {};
        const orden =
          cotizacion.numero_orden_servicio ||
          operacion.datos_cotizados?.numero_orden_servicio ||
          "Sin orden";
        const cliente =
          cotizacion.cliente?.razon_social ||
          operacion.datos_cotizados?.cliente_nombre ||
          "Cliente no identificado";

        return `<option value="${operacion._id}">${esc(orden)} · ${esc(cliente)}</option>`;
      })
      .join("")}
  `;
}

function textoEstadoPreliquidacion(estado) {
  return {
    BORRADOR: "Borrador",
    PENDIENTE: "Pendiente",
    OBSERVADA: "Observada",
    APROBADA: "Aprobada",
  }[estado] || estado || "---";
}

function renderTablaPreliquidaciones() {
  const cuerpo = document.getElementById("tabla-preliquidaciones-body");
  if (!cuerpo) return;

  if (!preliquidacionesCache.length) {
    cuerpo.innerHTML = `
      <tr>
        <td colspan="8" class="preliquidacion-tabla-vacia">
          No hay preliquidaciones registradas.
        </td>
      </tr>
    `;
    return;
  }

  cuerpo.innerHTML = preliquidacionesCache
    .map((preliquidacion) => `
      <tr>
        <td><strong>${esc(preliquidacion.datos_base?.numero_orden_servicio || "---")}</strong></td>
        <td>${esc(preliquidacion.cliente?.razon_social || "---")}</td>
        <td>${esc(preliquidacion.proveedor?.razon_social || "---")}${(preliquidacion.costos_proveedores?.length || 0) > 1 ? `<small style="display:block;color:#64748b;">+${preliquidacion.costos_proveedores.length - 1} proveedor(es)</small>` : ""}</td>
        <td>${moneda(preliquidacion.resumen?.venta_final)}</td>
        <td>${moneda(preliquidacion.resumen?.costo_final)}</td>
        <td class="${Number(preliquidacion.resumen?.utilidad_final || 0) < 0 ? "preliquidacion-valor--negativo" : ""}">
          ${moneda(preliquidacion.resumen?.utilidad_final)}
        </td>
        <td>
          <span class="preliquidacion-estado preliquidacion-estado--${String(preliquidacion.estado || "BORRADOR").toLowerCase()}">
            ${esc(textoEstadoPreliquidacion(preliquidacion.estado))}
          </span>
          <small class="pre-revision-meta">Revisión ${Number(preliquidacion.revision || 1)}</small>
          ${preliquidacion.cuenta_proveedor ? '<small class="pre-revision-meta">Cuenta por pagar vinculada</small>' : ''}
          ${preliquidacion.aprobado_por ? `<small class="pre-revision-meta">Aprobó: ${esc(preliquidacion.aprobado_por.nombre || preliquidacion.aprobado_por.email || "Usuario registrado")}</small>` : ""}
        </td>
        <td>
          ${menuPreliquidacion(preliquidacion)}
        </td>
      </tr>
    `)
    .join("");
}

async function cargarDatosPreliquidacion() {
  try {
    const [operaciones, preliquidaciones] = await Promise.all([
      api("/api/preliquidaciones/operaciones-disponibles"),
      api("/api/preliquidaciones"),
    ]);

    operacionesPreliquidacionCache = Array.isArray(operaciones)
      ? operaciones.filter((operacion) => Boolean(operacion?.cotizacion))
      : [];
    preliquidacionesCache = Array.isArray(preliquidaciones)
      ? preliquidaciones.filter((preliquidacion) =>
          Boolean(preliquidacion?.operacion?.cotizacion)
        )
      : [];

    renderSelectorOperacionesPreliquidacion();
    renderTablaPreliquidaciones();
  } catch (error) {
    const cuerpo = document.getElementById("tabla-preliquidaciones-body");
    if (cuerpo) {
      cuerpo.innerHTML = `
        <tr>
          <td colspan="8" class="preliquidacion-tabla-error">
            ${esc(error.message)}
          </td>
        </tr>
      `;
    }
  }
}

async function guardarPreliquidacion(event) {
  event.preventDefault();

  const operacion = document.getElementById("pre_operacion")?.value;
  if (!operacion) {
    alertarCampo("pre_operacion", "Selecciona una operación finalizada.");
    return;
  }

  if (!usuarioActual?.id) {
    alert("La sesión no contiene un usuario válido.");
    return;
  }

  const datos = {
    operacion,
    ...(preliquidacionEditandoId ? { version: preliquidacionActual?.version } : {}),
    observaciones:
      document.getElementById("pre_observaciones")?.value.trim() || "",
    ajustes: recopilarAjustesPreliquidacion(),
  };

  try {
    const url = preliquidacionEditandoId
      ? `/api/preliquidaciones/${preliquidacionEditandoId}`
      : "/api/preliquidaciones";
    const resultado = await api(url, {
      method: preliquidacionEditandoId ? "PUT" : "POST",
      body: JSON.stringify(datos),
    });

    alert(`✅ ${resultado.mensaje || "Preliquidación guardada correctamente."}`);
    renderPreliquidacion(document.getElementById("area-trabajo"));
  } catch (error) {
    alert(`❌ ${error.message}`);
  }
}

async function editarPreliquidacion(id) {
  try {
    const preliquidacion = await api(`/api/preliquidaciones/${id}`);
    preliquidacionEditandoId = id;
    preliquidacionActual = preliquidacion;
    operacionDetallePreliquidacion = preliquidacion.operacion || null;
    actualizarNotaOperativaPreliquidacion(operacionDetallePreliquidacion);
    cerrarMenusServicios();
    document.querySelectorAll("#form-preliquidacion input, #form-preliquidacion select, #form-preliquidacion textarea, #form-preliquidacion button").forEach(campo => { campo.disabled = false; });

    const selector = document.getElementById("pre_operacion");
    const operacionId =
      preliquidacion.operacion?._id || preliquidacion.operacion || "";
    const orden = preliquidacion.datos_base?.numero_orden_servicio || "Sin orden";

    if (selector) {
      selector.innerHTML = `<option value="${operacionId}">${esc(orden)}</option>`;
      selector.value = operacionId;
      selector.disabled = true;
    }

    const datosBaseActualizados = preliquidacion.datos_base || {};

    establecerProveedoresPreliquidacion(
      preliquidacion.costos_proveedores?.length
        ? preliquidacion.costos_proveedores
        : [{ ...(preliquidacion.proveedor || {}), costo_base: Number(datosBaseActualizados.costo_cotizado || 0), unidades: 1 }],
      preliquidacion.proveedor?.referencia
    );

    mostrarDatosBasePreliquidacion(
      datosBaseActualizados,
      preliquidacion.cliente || {},
      preliquidacion.proveedor || {}
    );

    const cuerpo = document.getElementById("pre_ajustes_body");
    if (cuerpo) cuerpo.innerHTML = "";

    (preliquidacion.ajustes || []).forEach((ajuste) =>
      agregarAjustePreliquidacion(ajuste)
    );

    if (!(preliquidacion.ajustes || []).length) {
      agregarAjustePreliquidacion();
    }

    document.getElementById("pre_estado").value =
      textoEstadoPreliquidacion(preliquidacion.estado);
    document.getElementById("pre_observaciones").value =
      preliquidacion.observaciones || "";

    const titulo = document.getElementById("pre_form_titulo");
    const editable = preliquidacion.acciones?.editar;
    if (titulo) titulo.textContent = `${editable ? "Editando" : "Detalle de"} ${orden}`;
    const responsable = preliquidacion.responsable?.nombre || preliquidacion.responsable?.email || "Responsable registrado";
    const aprobador = preliquidacion.aprobado_por?.nombre || preliquidacion.aprobado_por?.email;
    document.getElementById("pre_revision_info").textContent = `Revisión ${preliquidacion.revision || 1} · Preparó: ${responsable}${aprobador ? ` · Aprobó: ${aprobador}` : ""}. ${preliquidacion.acciones?.motivo_bloqueo || "Guarda los cambios y envía a revisión desde el menú … ."}${preliquidacion.comentario_revision ? ` Motivo de revisión: ${preliquidacion.comentario_revision}` : ""}`;

    const cancelar = document.getElementById("btn-cancelar-preliquidacion");
    if (cancelar) cancelar.style.display = "inline-flex";

    const guardar = document.getElementById("btn-guardar-preliquidacion");
    const agregar = document.getElementById("btn-agregar-ajuste-preliquidacion");

    if (guardar) guardar.style.display = editable ? "inline-flex" : "none";
    if (agregar) agregar.style.display = editable ? "inline-flex" : "none";
    if (!editable) {
      document.querySelectorAll("#form-preliquidacion input, #form-preliquidacion select, #form-preliquidacion textarea, #form-preliquidacion button").forEach(campo => { campo.disabled = true; });
      document.querySelectorAll("#form-preliquidacion .preliquidacion-dato--accion").forEach(boton => { boton.disabled = false; });
      if (cancelar) cancelar.disabled = false;
    }

    recalcularPreliquidacion();
    document
      .getElementById("form-preliquidacion")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    alert(`❌ ${error.message}`);
  }
}

function cancelarEdicionPreliquidacion() {
  const area = document.getElementById("area-trabajo");
  if (area) renderPreliquidacion(area);
}

function menuPreliquidacion(p) {
  const id = esc(p._id);
  const etiquetas = { presentar: "Enviar a revisión", aprobar: "Aprobar", observar: "Observar", reabrir: "Reabrir para corregir" };
  return `<button type="button" class="servicios-menu-trigger" aria-label="Acciones de preliquidación ${esc(p.datos_base?.numero_orden_servicio || id)}"
    aria-expanded="false" aria-controls="servicio-menu-pre-${id}" onclick="abrirMenuServicio(event, 'pre-${id}')">…</button>
    <div id="servicio-menu-pre-${id}" popover="auto" class="servicio-menu" role="group" aria-label="Acciones de preliquidación" ontoggle="sincronizarMenuServicio(event, 'pre-${id}')">
      <button type="button" onclick="editarPreliquidacion('${id}')">${p.acciones?.editar ? "Ver / editar detalle" : "Ver detalle"}</button>
      ${Object.entries(etiquetas).filter(([accion]) => p.acciones?.[accion]).map(([accion, etiqueta]) => `<button type="button" onclick="prepararRevisionPreliquidacion('${id}', '${accion}')">${etiqueta}</button>`).join("")}
      ${p.acciones?.motivo_bloqueo ? `<small>${esc(p.acciones.motivo_bloqueo)}</small>` : ""}
    </div>`;
}

async function prepararRevisionPreliquidacion(id, accion) {
  cerrarMenusServicios();
  try {
    const p = await api(`/api/preliquidaciones/${id}`);
    if (!document.getElementById("pre-revision-dialogo")) return;
    if (!p.acciones?.[accion]) return alert(p.acciones?.motivo_bloqueo || "Esta acción ya no está disponible. Actualiza el listado.");
    revisionPreliquidacionActual = { id, accion, version: p.version, documento: p };
    const etiquetas = { presentar: "Enviar a revisión", aprobar: "Aprobar preliquidación", observar: "Observar preliquidación", reabrir: "Reabrir para corregir" };
    document.getElementById("pre-revision-titulo").textContent = `${etiquetas[accion]} · ${p.datos_base?.numero_orden_servicio || "Servicio"}`;
    document.getElementById("pre-revision-resumen").innerHTML = `<p>Revisión ${Number(p.revision || 1)} · ${esc(textoEstadoPreliquidacion(p.estado))}</p>
      <dl class="servicios-datos"><div><dt>Venta final</dt><dd>${moneda(p.resumen?.venta_final)}</dd></div><div><dt>Costo final</dt><dd>${moneda(p.resumen?.costo_final)}</dd></div>
      <div><dt>Utilidad</dt><dd>${moneda(p.resumen?.utilidad_final)}</dd></div><div><dt>Preparó</dt><dd>${esc(p.responsable?.nombre || p.responsable?.email || "Responsable registrado")}</dd></div></dl>
      ${(p.costos_proveedores?.length || 0) > 1 ? `<p><strong>Costo por proveedor:</strong></p><ul>${p.costos_proveedores.map(c => `<li>${esc(c.razon_social || c.documento || "Proveedor")} · ${Number(c.unidades || 0)} cont./unid. · ${moneda(c.costo_final)}</li>`).join("")}</ul>` : ""}
      ${p.ajustes?.length ? `<p><strong>Ajustes:</strong></p><ul>${p.ajustes.map(a => `<li>${esc(a.concepto)} · ${esc(a.naturaleza)} · ${Number(a.cantidad)} × ${moneda(a.precio_unitario)} = ${moneda(a.importe)} · ${a.aplica_cliente ? "Cliente" : ""}${a.aplica_cliente && a.aplica_proveedor ? " / " : ""}${a.aplica_proveedor ? "Proveedor" : ""}${a.descripcion ? `<br>${esc(a.descripcion)}` : ""}</li>`).join("")}</ul>` : "<p>Sin ajustes.</p>"}
      ${p.observaciones ? `<p><strong>Notas:</strong> ${esc(p.observaciones)}</p>` : ""}
      <p>${accion === "reabrir" ? "Se retirará la aprobación y volverá a borrador. Tras corregirla, necesitará otra aprobación." : accion === "aprobar" ? "La aprobación se registrará con tu sesión y habilitará esta revisión para facturación." : accion === "observar" ? "Indica qué debe corregirse antes de volver a enviar a revisión." : "Los importes quedarán bloqueados durante la revisión. ADMIN y DEVELOPER pueden aprobar también sus propios documentos."}</p>`;
    const motivo = document.getElementById("pre-revision-motivo");
    motivo.value = "";
    motivo.required = ["observar", "reabrir"].includes(accion);
    motivo.minLength = motivo.required ? 5 : 0;
    document.getElementById("pre-revision-error").textContent = "";
    const boton = document.getElementById("pre-revision-confirmar");
    boton.textContent = etiquetas[accion];
    actualizarLecturaRevisionPreliquidacion();
    document.getElementById("pre-revision-dialogo").showModal();
  } catch (error) { alert(error.message); }
}

function actualizarLecturaRevisionPreliquidacion() {
  const revision = revisionPreliquidacionActual;
  const lectura = revision?.documento?.lectura_operativa;
  const bloque = document.getElementById("pre-revision-lectura");
  const boton = document.getElementById("pre-revision-confirmar");
  if (!bloque || !boton) return;
  const bloquea = ["presentar", "aprobar"].includes(revision?.accion) && lectura?.requerida && !lectura?.confirmada;
  boton.disabled = Boolean(bloquea);
  bloque.innerHTML = lectura?.requerida ? `<div class="pre-lectura-revision">
    <button type="button" class="button-refresh" onclick="abrirLecturaOperativaPreliquidacion('revision')">Ver incidencias y nota operativa</button>
    <span>${lectura.confirmada ? "Lectura confirmada para esta revisión." : "Debe leer y confirmar esta información antes de continuar."}</span>
  </div>` : "";
}

async function confirmarRevisionPreliquidacion() {
  const dialogo = document.getElementById("pre-revision-dialogo");
  const boton = document.getElementById("pre-revision-confirmar");
  const accion = { ...revisionPreliquidacionActual };
  if (["presentar", "aprobar"].includes(accion.accion) && accion.documento?.lectura_operativa?.requerida && !accion.documento?.lectura_operativa?.confirmada) {
    document.getElementById("pre-revision-error").textContent = "Lea y confirme las incidencias y la nota operativa antes de continuar.";
    return;
  }
  const motivo = document.getElementById("pre-revision-motivo").value.trim();
  boton.disabled = true;
  try {
    const resultado = await api(`/api/preliquidaciones/${accion.id}/${accion.accion}`, { method: "POST", body: JSON.stringify({ version: accion.version, motivo }) });
    if (!dialogo.isConnected) return;
    dialogo.close();
    alert(resultado.mensaje);
    renderPreliquidacion(document.getElementById("area-trabajo"));
  } catch (error) { if (dialogo.isConnected) document.getElementById("pre-revision-error").textContent = error.message; }
  finally { if (boton.isConnected) boton.disabled = false; }
}


