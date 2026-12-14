function renderOperaciones(area) {

  cambiarTitulo("Tracking de la operación");

  area.innerHTML = `

    <section class="maestro-form operacion-form-shell">

      <section
        id="op_cotizaciones_pendientes"
        class="operacion-cotizaciones-pendientes"
        aria-live="polite"
        hidden
      ></section>


      <form
        id="form-operacion"
        class="maestro-form__body operacion-form"
      >

        <!-- ===================================================== -->
        <!-- INFORMACIÓN GENERAL -->
        <!-- ===================================================== -->

        <details class="operacion-bloque" open>
          <summary>
            <span>Información principal</span>
          </summary>
          <div class="operacion-bloque__contenido">

        <div class="maestro-form__grid operacion-principal-grid">

            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Número de orden de servicio
              </label>

              <select
                id="op_orden_servicio"
                class="maestro-form__select"
                required
              >

                <option value="">
                  Seleccione una orden de servicio
                </option>

              </select>

            </div>


            <div class="maestro-form__field-group">

              <label class="maestro-form__label" for="op_numero_cotizacion">
                Número de cotización
              </label>

              <input
                type="text"
                id="op_numero_cotizacion"
                class="maestro-form__input"
                placeholder="Se completa según la orden de servicio"
                readonly
              >

            </div>


            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Estado
              </label>

              <select
                id="op_estado"
                class="maestro-form__select"
              >

                <option value="POR_REVISAR">
                  Por revisar
                </option>

                <option value="EN_CURSO">
                  En curso
                </option>

                <option value="FINALIZADA">
                  Finalizada
                </option>

              </select>

            </div>


            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Proveedor asignado
              </label>

              <select
                id="op_proveedor"
                class="maestro-form__select"
                required
                disabled
              >

                <option value="">
                  Seleccione un proveedor
                </option>

              </select>

            </div>


            <div class="maestro-form__field-group operacion-principal-grid__subproveedor">

              <label class="maestro-form__label" for="op_subproveedor_busqueda">
                Subproveedor
              </label>

              <input
                type="search"
                id="op_subproveedor_busqueda"
                class="maestro-form__input"
                list="op_subproveedores_lista"
                placeholder="Escriba el nombre o RUC"
                oninput="seleccionarSubproveedorOperacion()"
              >
              <input type="hidden" id="op_sub_proveedor_ruc">
              <datalist id="op_subproveedores_lista"></datalist>

            </div>


        </div>

        <div class="operacion-fechas-grid">
          <div class="maestro-form__field-group">
            <label class="maestro-form__label" for="op_inicio">Fecha de inicio del servicio</label>
            <input type="date" id="op_inicio" class="maestro-form__input" required>
          </div>
        </div>

          </div>
        </details>


        <details class="operacion-bloque" open>
          <summary>
            <span>Trayecto del servicio</span>
          </summary>
          <div class="operacion-bloque__contenido">
            <p class="field-help">El trayecto se hereda de Cotizaciones con el nombre y la dirección de cada punto. Si quedó pendiente, complétalo aquí.</p>
            <div class="form-grid form-grid--3">
              <div class="form-field">
                <label for="op_trayecto_inicio">Punto de partida</label>
                <select id="op_almacen_inicio" onchange="seleccionarAlmacenOperacion('inicio')">
                  <option value="">Almacén guardado (opcional)</option>
                </select>
                <input id="op_trayecto_inicio" type="text" list="op_puntos_partida" placeholder="Escriba o seleccione un punto" oninput="mostrarAlmacenesTrayectoOperacion()">
                <datalist id="op_puntos_partida"></datalist>
                <small id="op_trayecto_inicio_detalle" class="operacion-trayecto__detalle"></small>
              </div>
              <div class="form-field">
                <label for="op_trayecto_final">Punto de llegada</label>
                <select id="op_almacen_final" onchange="seleccionarAlmacenOperacion('final')">
                  <option value="">Almacén guardado (opcional)</option>
                </select>
                <input id="op_trayecto_final" type="text" list="op_puntos_partida" placeholder="Escriba o seleccione un punto" oninput="mostrarAlmacenesTrayectoOperacion()">
                <small id="op_trayecto_final_detalle" class="operacion-trayecto__detalle"></small>
              </div>
              <div class="form-field">
                <label for="op_trayecto_devolucion">Punto de devolución</label>
                <select id="op_almacen_devolucion" onchange="seleccionarAlmacenOperacion('devolucion')">
                  <option value="">Almacén guardado (opcional)</option>
                </select>
                <input id="op_trayecto_devolucion" type="text" list="op_puntos_partida" placeholder="Opcional" oninput="mostrarAlmacenesTrayectoOperacion()">
                <small id="op_trayecto_devolucion_detalle" class="operacion-trayecto__detalle"></small>
              </div>
            </div>
            <button id="btn-nuevo-almacen-operacion" class="registro-rapido-inline" type="button" onclick="abrirRegistroRapido('OPERACION', 'ALMACEN')">+ Nuevo almacén</button>
          </div>
        </details>


        ${renderDatosCotizadosOperacion()}


        <!-- ===================================================== -->
        <!-- CONDUCTOR -->
        <!-- ===================================================== -->

        <details class="operacion-bloque" open>
          <summary>
            <span>Datos del conductor</span>
          </summary>
          <div class="operacion-bloque__contenido">

          <div class="maestro-form__field-group operacion-maestro-selector">
            <label class="maestro-form__label" for="op_conductor_busqueda">
              Buscar conductor registrado
            </label>
            <input
              type="search"
              id="op_conductor_busqueda"
              class="maestro-form__input"
              list="op_conductores_lista"
              placeholder="Escriba nombre, documento o licencia"
              oninput="seleccionarConductorOperacion()"
            >
            <datalist id="op_conductores_lista"></datalist>
            <button type="button" class="registro-rapido-inline" onclick="abrirRegistroRapido('operaciones', 'CONDUCTOR')">+ AGREGAR CONDUCTOR</button>
          </div>

          <div class="maestro-form__grid">

            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Nombre completo del chofer
              </label>

              <input
                type="text"
                id="op_conductor_nombre"
                class="maestro-form__input"
                placeholder="Nombre del conductor"
              >

            </div>

            <input type="hidden" id="op_conductor_nombres">
            <input type="hidden" id="op_conductor_apellidos">


            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                DNI / Documento
              </label>

              <input
                type="text"
                id="op_conductor_documento"
                class="maestro-form__input"
                placeholder="Documento"
              >

            </div>


            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Licencia del chofer
              </label>

              <input
                type="text"
                id="op_conductor_licencia"
                class="maestro-form__input"
                placeholder="N.º de licencia"
              >

            </div>


            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Celular del chofer
              </label>

              <input
                type="text"
                id="op_conductor_telefono"
                class="maestro-form__input"
                placeholder="Teléfono"
              >

            </div>

          </div>

          </div>
        </details>


        <!-- ===================================================== -->
        <!-- UNIDAD -->
        <!-- ===================================================== -->

        <details class="operacion-bloque" open>
          <summary>
            <span>Datos de la unidad</span>
          </summary>
          <div class="operacion-bloque__contenido">

          <div class="maestro-form__field-group operacion-maestro-selector">
            <label class="maestro-form__label" for="op_unidad_busqueda">
              Buscar unidad registrada
            </label>
            <input
              type="search"
              id="op_unidad_busqueda"
              class="maestro-form__input"
              list="op_unidades_lista"
              placeholder="Escriba la placa, marca o modelo"
              oninput="seleccionarUnidadOperacion()"
            >
            <datalist id="op_unidades_lista"></datalist>
            <button
              type="button"
              class="registro-rapido-inline"
              onclick="abrirRegistroRapido('operaciones', 'UNIDAD')"
            >
              + Nueva unidad
            </button>
          </div>

          <div class="maestro-form__grid">

            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Placa del tracto
              </label>

              <input
                type="text"
                id="op_unidad_placa"
                class="maestro-form__input"
                placeholder="Placa de la unidad"
              >

            </div>


            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Tipo de unidad
              </label>

              <input
                type="text"
                id="op_unidad_tipo"
                class="maestro-form__input"
                placeholder="Ej. Camión / Furgón"
              >

            </div>


            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Marca / modelo de referencia
              </label>

              <input
                type="text"
                id="op_unidad_marca_modelo"
                class="maestro-form__input"
                placeholder="Marca y modelo"
              >

            </div>


            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Placa de la carreta
              </label>

              <input
                type="text"
                id="op_unidad_carreta_placa"
                class="maestro-form__input"
                placeholder="Placa de la carreta"
              >

            </div>


            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Marca del vehículo
              </label>

              <input
                type="text"
                id="op_unidad_marca"
                class="maestro-form__input"
                placeholder="Marca"
              >

            </div>


            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Color del vehículo
              </label>

              <input
                type="text"
                id="op_unidad_color"
                class="maestro-form__input"
                placeholder="Color"
              >

            </div>


            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Modelo del vehículo
              </label>

              <input
                type="text"
                id="op_unidad_modelo"
                class="maestro-form__input"
                placeholder="Modelo"
              >

            </div>


            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Registro MTC
              </label>

              <input
                type="text"
                id="op_unidad_mtc_registro"
                class="maestro-form__input"
                placeholder="Registro MTC"
              >

            </div>


            <label class="operacion-checkbox">
              <input
                type="checkbox"
                id="op_unidad_gps_monitoreo"
              >
              <span>Monitoreo GPS habilitado</span>
            </label>

          </div>

          </div>
        </details>


        ${renderBloqueAsignacionesOperacion()}


        ${renderTrazabilidadOperacion()}


        ${renderDocumentosOperacion()}


        <!-- ===================================================== -->
        <!-- REGISTRO DE HORAS EXTRAS -->
        <!-- ===================================================== -->

        <details class="operacion-bloque" open>
          <summary>
            <span>Registro de horas extras</span>
          </summary>
          <div class="operacion-bloque__contenido">

            <div class="maestro-form__field-group">

              <label class="maestro-form__label" for="op_horas_extra">
                Horas extras
              </label>

              <input
                type="number"
                id="op_horas_extra"
                class="maestro-form__input"
                value="0"
                min="0"
                step="0.5"
              >

            </div>

          </div>
        </details>


        <!-- ===================================================== -->
        <!-- INCIDENCIAS -->
        <!-- ===================================================== -->

        <details class="operacion-bloque" open>
          <summary>
            <span>Incidencias</span>
          </summary>
          <div class="operacion-bloque__contenido">

          <div id="contenedor-incidencias">
          </div>


          <button
            type="button"
            class="maestro-form__btn-add"
            onclick="agregarIncidenciaOperacion()"
          >
            + AGREGAR INCIDENCIA
          </button>

          </div>
        </details>


        <!-- ===================================================== -->
        <!-- OBSERVACIONES -->
        <!-- ===================================================== -->

        <details class="operacion-bloque" open>
          <summary>
            <span>Notas operativas</span>
          </summary>
          <div class="operacion-bloque__contenido">

        <div class="maestro-form__field-group">

          <label class="maestro-form__label">
            Observaciones de ruta
          </label>

          <textarea
            id="op_observaciones"
            class="maestro-form__input"
            rows="4"
            placeholder="Observaciones adicionales de la operación"
          ></textarea>

        </div>

          </div>
        </details>


        <!-- ===================================================== -->
        <!-- BOTONES -->
        <!-- ===================================================== -->

        <div class="maestro-form__actions operacion-form__actions">

          <span class="operacion-form__actions-copy">
            Revisa los datos antes de guardar la operación.
          </span>

          <button
            type="submit"
            id="btn-guardar-operacion"
            class="maestro-form__btn-submit"
          >
            GUARDAR OPERACIÓN
          </button>


          <button
            type="button"
            id="btn-cancelar-edicion-operacion"
            class="button-refresh"
            style="display:none;"
            onclick="cancelarEdicionOperacion()"
          >
            CANCELAR EDICIÓN
          </button>

        </div>

      </form>

    </section>


    <!-- ========================================================= -->
    <!-- HISTORIAL -->
    <!-- ========================================================= -->

    <section class="maestro-listado operacion-listado">

      <header class="maestro-listado__header">

        <div>

          <span class="eyebrow">
            SEGUIMIENTO
          </span>

          <h3 class="maestro-listado__title">
            Operaciones registradas
          </h3>

        </div>


        <button
          type="button"
          class="maestro-listado__btn-refresh"
          onclick="cargarTablaOperaciones()"
        >
          Actualizar
        </button>

      </header>


      <div class="maestro-listado__table-wrapper">

        <table class="maestro-listado__table">

          <thead>

            <tr>

              <th>Orden de servicio</th>

              <th>Cotización</th>

              <th>Cliente</th>

              <th>Proveedor</th>

              <th>Conductor</th>

              <th>Placa</th>

              <th>Estado</th>

              <th>Acciones</th>

            </tr>

          </thead>


          <tbody id="tabla-operaciones-body">

            <tr>

              <td
                colspan="8"
                class="table-empty"
              >
                Cargando operaciones...
              </td>

            </tr>

          </tbody>

        </table>

      </div>

    </section>

  `;


  document
    .getElementById("form-operacion")
    ?.addEventListener(
      "submit",
      guardarOperacion
    );

  const btnNuevoAlmacen = document.getElementById("btn-nuevo-almacen-operacion");
  if (btnNuevoAlmacen && !tienePermiso("ENTIDADES_CREAR")) {
    btnNuevoAlmacen.remove();
  }

  agregarIncidenciaOperacion();

  if (typeof iniciarNavegadorOperacion === "function") {
    iniciarNavegadorOperacion();
  }


  return Promise.all([
    cargarDatosInicialesOperacion(),
    cargarTablaOperaciones(),
    typeof cargarAlertasOperaciones === "function"
      ? cargarAlertasOperaciones()
      : Promise.resolve(),
  ]);

}

//Fin de parte modificada//



// ================================================================
// PROVEEDORES POR CONTENEDOR / UNIDAD DE CARGA
// ================================================================

const ETIQUETAS_TAMANO_CONTENEDOR_OPERACION = { "20_FT": "20 FT", "40_FT": "40 FT" };
const ETIQUETAS_MODELO_CONTENEDOR_OPERACION = {
  DRY_STANDARD: "Dry Standard",
  HIGH_CUBE: "High Cube",
  OPEN_TOP: "Open Top",
  FLAT_RACK: "Flat Rack",
  REFRIGERADO: "Refrigerado",
};

function renderBloqueAsignacionesOperacion() {
  return `
    <details class="operacion-bloque" open>
      <summary>
        <span>Contenedores / unidades y proveedores</span>
      </summary>
      <div class="operacion-bloque__contenido">
        <p class="field-help">
          Se genera una fila por cada contenedor o vehículo cotizado. Cada uno puede tener un proveedor distinto;
          por defecto se usa el proveedor asignado por Cotizaciones.
        </p>
        <div id="op_asignaciones_unidades" class="operacion-asignaciones" aria-live="polite">
          <p class="field-help">Seleccione una orden de servicio para cargar sus contenedores o unidades.</p>
        </div>
        <div class="operacion-asignaciones__acciones">
          <button type="button" class="registro-rapido-inline" onclick="agregarFilaAsignacionOperacion()">
            + Agregar contenedor / unidad
          </button>
        </div>
      </div>
    </details>
  `;
}

function tipoAsignacionPorCotizacion() {
  const cotizacion = cotizacionSeleccionadaOperacion();
  return cotizacion?.servicio?.tipo_carga === "CARGA_SUELTA" ? "VEHICULO" : "CONTENEDOR";
}

function asignacionesDesdeCotizacionOperacion(cotizacion = {}, proveedorId = "") {
  const servicio = cotizacion?.servicio || {};
  const filas = [];

  if (servicio.tipo_carga === "CONTENEDOR") {
    let contenedores = Array.isArray(servicio.contenedores) ? servicio.contenedores : [];
    if (!contenedores.length) {
      contenedores = [{ tamano: servicio.tamano_contenedor, modelo: servicio.modelo_contenedor, cantidad: 1 }];
    }
    contenedores.forEach((contenedor) => {
      const descripcion = [
        ETIQUETAS_TAMANO_CONTENEDOR_OPERACION[contenedor.tamano] || contenedor.tamano,
        ETIQUETAS_MODELO_CONTENEDOR_OPERACION[contenedor.modelo] || contenedor.modelo,
      ].filter(Boolean).join(" · ");
      for (let i = 0; i < Math.max(1, Number(contenedor.cantidad || 1)); i += 1) {
        filas.push({ tipo: "CONTENEDOR", descripcion });
      }
    });
  } else if (servicio.tipo_carga === "CARGA_SUELTA") {
    let unidades = Array.isArray(servicio.unidades_carga) ? servicio.unidades_carga : [];
    if (!unidades.length) unidades = [{ tipo_unidad: "", cantidad: 1 }];
    unidades.forEach((unidad) => {
      for (let i = 0; i < Math.max(1, Number(unidad.cantidad || 1)); i += 1) {
        filas.push({ tipo: "VEHICULO", descripcion: unidad.tipo_unidad || "" });
      }
    });
  }

  return filas.map((fila, indice) => ({
    ...fila,
    referencia: `${fila.tipo === "CONTENEDOR" ? "Contenedor" : "Unidad"} ${indice + 1}`,
    proveedor: proveedorId,
  }));
}

function opcionesProveedoresAsignacionOperacion(seleccionado = "") {
  const proveedores = Array.isArray(proveedoresOperacionCache) ? proveedoresOperacionCache : [];
  return `<option value="">Seleccione un proveedor</option>` +
    proveedores.map((proveedor) => `
      <option value="${esc(proveedor._id)}"${String(proveedor._id) === String(seleccionado) ? " selected" : ""}>
        ${esc(proveedor.documento || "")} · ${esc(proveedor.razon_social || "")}
      </option>
    `).join("");
}

function crearFilaAsignacionOperacion(datos = {}) {
  const lista = document.getElementById("op_asignaciones_unidades");
  if (!lista) return;

  lista.querySelector(":scope > .field-help")?.remove();

  const tipo = datos.tipo === "VEHICULO" ? "VEHICULO" : "CONTENEDOR";
  const proveedorId = String(datos.proveedor?._id || datos.proveedor || "");
  const fila = document.createElement("article");
  fila.className = "operacion-asignacion";
  fila.dataset.tipo = tipo;
  fila.dataset.descripcion = datos.descripcion || "";
  // El costo ya no se edita en Operaciones; se conserva el valor guardado
  // para no borrarlo al actualizar (Preliquidación usa el de la cotización).
  fila.dataset.costo = String(Number(datos.costo || 0) > 0 ? Number(datos.costo) : 0);
  fila.innerHTML = `
    <div class="maestro-form__field-group operacion-asignacion__ref">
      <label class="maestro-form__label">Referencia</label>
      <input type="text" class="maestro-form__input" data-campo="referencia" maxlength="80">
      <small>${esc(datos.descripcion || (tipo === "CONTENEDOR" ? "Contenedor" : "Vehículo"))}</small>
    </div>
    <div class="maestro-form__field-group">
      <label class="maestro-form__label">${tipo === "CONTENEDOR" ? "N.º de contenedor" : "Tipo"}</label>
      ${tipo === "CONTENEDOR"
        ? `<input type="text" class="maestro-form__input" data-campo="contenedor_numero" maxlength="20" placeholder="Ej. MSKU1234567">`
        : `<input type="text" class="maestro-form__input" value="Vehículo" disabled>`}
    </div>
    <div class="maestro-form__field-group">
      <label class="maestro-form__label">Proveedor</label>
      <select class="maestro-form__select" data-campo="proveedor" required>
        ${opcionesProveedoresAsignacionOperacion(proveedorId)}
      </select>
    </div>
    <div class="maestro-form__field-group">
      <label class="maestro-form__label">Placa</label>
      <input type="text" class="maestro-form__input" data-campo="placa" maxlength="15" placeholder="Opcional">
    </div>
    <div class="maestro-form__field-group">
      <label class="maestro-form__label">Conductor</label>
      <input type="text" class="maestro-form__input" data-campo="conductor_nombre" maxlength="150" placeholder="Opcional">
    </div>
    <button type="button" class="operacion-asignacion__quitar" data-accion="quitar-asignacion">Quitar</button>
  `;

  const valores = {
    referencia: datos.referencia || "",
    contenedor_numero: datos.contenedor_numero || "",
    placa: datos.placa || "",
    conductor_nombre: datos.conductor_nombre || "",
  };
  Object.entries(valores).forEach(([campo, valor]) => {
    const control = fila.querySelector(`[data-campo="${campo}"]`);
    if (control) control.value = valor;
  });

  fila.querySelector('[data-accion="quitar-asignacion"]')?.addEventListener("click", () => {
    fila.remove();
    actualizarResumenAsignacionesOperacion();
  });
  fila.querySelector('[data-campo="proveedor"]')?.addEventListener("change", actualizarResumenAsignacionesOperacion);

  lista.appendChild(fila);
  actualizarResumenAsignacionesOperacion();
}

function agregarFilaAsignacionOperacion() {
  const filas = document.querySelectorAll("#op_asignaciones_unidades .operacion-asignacion");
  const tipo = tipoAsignacionPorCotizacion();
  crearFilaAsignacionOperacion({
    tipo,
    referencia: `${tipo === "CONTENEDOR" ? "Contenedor" : "Unidad"} ${filas.length + 1}`,
    proveedor: document.getElementById("op_proveedor")?.value || "",
  });
}

function cargarAsignacionesOperacion(asignaciones = []) {
  const lista = document.getElementById("op_asignaciones_unidades");
  if (!lista) return;

  lista.innerHTML = "";
  if (!asignaciones.length) {
    lista.innerHTML = `<p class="field-help">Seleccione una orden de servicio para cargar sus contenedores o unidades.</p>`;
    actualizarResumenAsignacionesOperacion();
    return;
  }
  asignaciones.forEach(crearFilaAsignacionOperacion);
}

function obtenerAsignacionesOperacion() {
  return [...document.querySelectorAll("#op_asignaciones_unidades .operacion-asignacion")]
    .map((fila) => ({
      tipo: fila.dataset.tipo || "CONTENEDOR",
      descripcion: fila.dataset.descripcion || "",
      referencia: fila.querySelector('[data-campo="referencia"]')?.value.trim() || "",
      contenedor_numero: fila.querySelector('[data-campo="contenedor_numero"]')?.value.trim().toUpperCase() || "",
      proveedor: fila.querySelector('[data-campo="proveedor"]')?.value || "",
      costo: Number(fila.dataset.costo || 0),
      placa: fila.querySelector('[data-campo="placa"]')?.value.trim().toUpperCase() || "",
      conductor_nombre: fila.querySelector('[data-campo="conductor_nombre"]')?.value.trim() || "",
    }));
}

function actualizarResumenAsignacionesOperacion() {
  // El resumen de cantidades y costos se retiró de la vista de Operaciones.
  const resumen = document.getElementById("op_asignaciones_resumen");
  if (resumen) resumen.textContent = "";
}

async function cargarDatosInicialesOperacion() {

  try {

    const [
      cotizaciones,
      proveedores,
      operaciones,
      subproveedores,
      conductores,
      unidades,
      puntosPartida,
      almacenes
    ] = await Promise.all([
      api("/api/operaciones/cotizaciones-disponibles"),
      api("/api/entidades?tipo=PROVEEDOR"),
      api("/api/operaciones"),
      api("/api/entidades?tipo=SUBPROVEEDOR"),
      api("/api/conductores"),
      api("/api/unidades"),
      api("/api/puntos-partida"),
      api("/api/almacenes"),
    ]);


    // Guardamos solamente las cotizaciones aceptadas.
    cotizacionesOperacionCache =
      cotizaciones.filter(
        (cotizacion) =>
          cotizacion.estado === "ACEPTADA"
      );

    proveedoresOperacionCache = proveedores;
    subproveedoresCache = Array.isArray(subproveedores) ? subproveedores : [];
    conductoresCache = (Array.isArray(conductores) ? conductores : [])
      .filter((conductor) => conductor.activo !== false);
    unidadesCache = (Array.isArray(unidades) ? unidades : [])
      .filter((unidad) => unidad.activo !== false);
    puntosPartidaCache = Array.isArray(puntosPartida) ? puntosPartida : [];
    almacenesCache = Array.isArray(almacenes) ? almacenes : [];
    renderCatalogosOperacion();
    renderCatalogosTrayectoOperacion();


    // Cotizaciones que ya tienen una operación.
    const cotizacionesUtilizadas = new Set(
      operaciones
        .map((operacion) =>
          operacion.cotizacion?._id ||
          operacion.cotizacion
        )
        .filter(Boolean)
    );

    renderCotizacionesPendientesOperacion(
      cotizacionesOperacionCache.filter(
        (cotizacion) => !cotizacionesUtilizadas.has(cotizacion._id)
      )
    );


    const selectOrdenServicio =
      document.getElementById("op_orden_servicio");

    const selectProveedor =
      document.getElementById("op_proveedor");


    if (selectOrdenServicio) {

      const opciones =
        cotizacionesOperacionCache
          .filter((cotizacion) => {

            // Si estamos editando, conservamos
            // la cotización correspondiente.
            if (operacionEditandoId) {
              return true;
            }

            return !cotizacionesUtilizadas.has(cotizacion._id) &&
              Boolean(cotizacion.proveedor_sugerido);

          })
          .map((cotizacion) => `

            <option value="${esc(cotizacion.numero_orden_servicio || "")}">

              ${esc(
                cotizacion.numero_orden_servicio ||
                "---"
              )}

              ·

              ${esc(
                cotizacion.cliente?.razon_social ||
                "Cliente"
              )}

            </option>

          `)
          .join("");


      selectOrdenServicio.innerHTML = `

        <option value="">
          Seleccione una orden de servicio
        </option>

        ${opciones}

      `;


      // La orden de servicio identifica la cotización
      // y permite heredar todos sus datos.
      selectOrdenServicio.onchange =
        precargarProveedorOperacion;
    }


    if (selectProveedor) {

      selectProveedor.innerHTML = `

        <option value="">
          Seleccione un proveedor
        </option>

        ${proveedores.map((proveedor) => `

          <option value="${esc(proveedor._id)}">

            ${esc(proveedor.documento || "")}
            ·
            ${esc(proveedor.razon_social || "")}

          </option>

        `).join("")}

      `;

      selectProveedor.onchange =
        precargarDatosCotizadosOperacion;
    }

  } catch (error) {

    alert(
      "❌ No fue posible cargar los datos de Operaciones:\n" +
      error.message
    );

  }

}

//Fin de parte modificada//

function faltantesCotizacionOperacion(cotizacion = {}) {
  const faltantes = [];
  if (!cotizacion.proveedor_sugerido) faltantes.push("Proveedor");
  if (!["CONTADO", "CREDITO"].includes(String(cotizacion.pago_proveedor || "").toUpperCase())) {
    faltantes.push("Pago proveedor");
  }
  return faltantes;
}

function renderCotizacionesPendientesOperacion(cotizaciones = []) {
  const contenedor = document.getElementById("op_cotizaciones_pendientes");
  if (!contenedor) return;

  const pendientes = cotizaciones
    .map((cotizacion) => ({
      cotizacion,
      faltantes: faltantesCotizacionOperacion(cotizacion),
    }))
    .filter((item) => item.faltantes.length);

  contenedor.hidden = pendientes.length === 0;
  contenedor.innerHTML = pendientes.length ? `
    <header>
      <div>
        <strong>Cotizaciones pendientes de completar</strong>
        <span>Requieren atención de Cotizaciones; sin proveedor no pueden iniciar</span>
      </div>
      <b>${pendientes.length}</b>
    </header>
    <div class="operacion-cotizaciones-pendientes__lista">
      ${pendientes.map(({ cotizacion, faltantes }) => `
        <article>
          <div>
            <strong>${esc(cotizacion.numero_orden_servicio || "Sin orden")}</strong>
            <span>${esc(cotizacion.cliente?.razon_social || "Cliente sin identificar")}</span>
          </div>
          <p>${faltantes.map((faltante) => `<span>Falta ${esc(faltante.toLowerCase())}</span>`).join("")}</p>
        </article>
      `).join("")}
    </div>
  ` : "";
}

function renderCatalogosOperacion() {
  const listaSubproveedores = document.getElementById("op_subproveedores_lista");
  const listaConductores = document.getElementById("op_conductores_lista");
  const listaUnidades = document.getElementById("op_unidades_lista");
  const proveedorActivoId = proveedorActivoCatalogosOperacion();
  const conductoresProveedor = filtrarMaestrosPorProveedor(
    conductoresCache,
    proveedorActivoId
  );
  const unidadesProveedor = filtrarMaestrosPorProveedor(
    unidadesCache,
    proveedorActivoId
  );

  if (proveedorCatalogosOperacionActivoId !== proveedorActivoId) {
    limpiarSeleccionTransporteOperacion();
    proveedorCatalogosOperacionActivoId = proveedorActivoId;
  }

  if (listaSubproveedores) {
    listaSubproveedores.innerHTML = subproveedoresCache
      .flatMap((subproveedor) => [
        `<option value="${esc(subproveedor.razon_social || "")}">${esc(subproveedor.documento || "")}</option>`,
        `<option value="${esc(subproveedor.documento || "")}">${esc(subproveedor.razon_social || "")}</option>`,
      ])
      .join("");
  }

  if (listaConductores) {
    listaConductores.innerHTML = conductoresProveedor
      .flatMap((conductor) => [
        `<option value="${esc(conductor.nombre || "")}">${esc(conductor.documento || "")} · ${esc(conductor.licencia || "")}</option>`,
        `<option value="${esc(conductor.documento || "")}">${esc(conductor.nombre || "")}</option>`,
      ])
      .join("");
  }

  if (listaUnidades) {
    listaUnidades.innerHTML = unidadesProveedor
      .map((unidad) => `
        <option value="${esc(unidad.placa || "")}">
          ${esc([unidad.tipo, unidad.marca, unidad.modelo].filter(Boolean).join(" · "))}
        </option>
      `)
      .join("");
  }
}

function renderCatalogosTrayectoOperacion() {
  const datalist = document.getElementById("op_puntos_partida");
  if (datalist) {
    datalist.innerHTML = puntosPartidaCache
      .map((punto) => `<option value="${esc(punto.punto_partida || "")}"></option>`)
      .join("");
  }

  const opcionesAlmacen = `
    <option value="">Almacén guardado (opcional)</option>
    ${almacenesCache.map((almacen) => `
      <option value="${esc(almacen._id)}">${esc(almacen.nombre)} · ${esc(almacen.ubicacion)}</option>
    `).join("")}
  `;

  ["inicio", "final", "devolucion"].forEach((punto) => {
    const selector = document.getElementById(`op_almacen_${punto}`);
    if (selector) selector.innerHTML = opcionesAlmacen;
  });
}

function seleccionarAlmacenOperacion(punto) {
  const almacenId = document.getElementById(`op_almacen_${punto}`)?.value;
  const almacen = almacenesCache.find(
    (item) => String(item._id) === String(almacenId)
  );
  const campo = document.getElementById(`op_trayecto_${punto}`);
  if (campo && almacen) campo.value = almacen.ubicacion || almacen.nombre || "";
  mostrarAlmacenesTrayectoOperacion();
}

function normalizarTextoTrayectoOperacion(valor) {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

// Cotizaciones guarda la dirección del punto; aquí se reconoce el almacén
// guardado para mostrar su nombre junto a la dirección.
function almacenDeTextoTrayectoOperacion(texto) {
  const clave = normalizarTextoTrayectoOperacion(texto);
  if (!clave) return null;
  const almacenes = Array.isArray(almacenesCache) ? almacenesCache : [];
  return almacenes.find((item) => normalizarTextoTrayectoOperacion(item.ubicacion) === clave) ||
    almacenes.find((item) => normalizarTextoTrayectoOperacion(item.nombre) === clave) ||
    almacenes.find((item) =>
      normalizarTextoTrayectoOperacion(`${item.nombre} · ${item.ubicacion}`) === clave
    ) ||
    null;
}

function mostrarAlmacenesTrayectoOperacion() {
  ["inicio", "final", "devolucion"].forEach((punto) => {
    const texto = document.getElementById(`op_trayecto_${punto}`)?.value || "";
    const almacen = almacenDeTextoTrayectoOperacion(texto);
    const selector = document.getElementById(`op_almacen_${punto}`);
    if (selector) selector.value = almacen ? String(almacen._id) : "";
    const detalle = document.getElementById(`op_trayecto_${punto}_detalle`);
    if (!detalle) return;
    if (almacen) {
      detalle.innerHTML = `<strong>${esc(almacen.nombre || "")}</strong> · ${esc(almacen.ubicacion || "")}`;
    } else if (texto.trim()) {
      detalle.innerHTML = `<strong>Dirección:</strong> ${esc(texto.trim())}`;
    } else {
      detalle.textContent = "";
    }
  });
}

function proveedorIdDeMaestro(maestro) {
  return String(maestro?.proveedor?._id || maestro?.proveedor || "");
}

function proveedorActivoCatalogosOperacion() {
  const rucSubproveedor = document.getElementById("op_sub_proveedor_ruc")?.value || "";
  const subproveedor = subproveedoresCache.find(
    (item) => item.documento === rucSubproveedor
  );

  return String(
    subproveedor?._id ||
    document.getElementById("op_proveedor")?.value ||
    ""
  );
}

function filtrarMaestrosPorProveedor(maestros, proveedorId) {
  if (!proveedorId) return [];
  return maestros.filter(
    (maestro) => proveedorIdDeMaestro(maestro) === proveedorId
  );
}

function limpiarSeleccionTransporteOperacion() {
  [
    "op_conductor_busqueda",
    "op_conductor_nombre",
    "op_conductor_nombres",
    "op_conductor_apellidos",
    "op_conductor_documento",
    "op_conductor_licencia",
    "op_conductor_telefono",
    "op_unidad_busqueda",
    "op_unidad_placa",
    "op_unidad_carreta_placa",
    "op_unidad_tipo",
    "op_unidad_marca",
    "op_unidad_color",
    "op_unidad_modelo",
    "op_unidad_marca_modelo",
    "op_unidad_mtc_registro",
  ].forEach((id) => {
    const campo = document.getElementById(id);
    if (campo) campo.value = "";
  });

  const gps = document.getElementById("op_unidad_gps_monitoreo");
  if (gps) gps.checked = false;
}

function seleccionarSubproveedorOperacion() {
  const busqueda = document.getElementById("op_subproveedor_busqueda")?.value || "";
  const clave = textoBusquedaMaestro(busqueda);
  const subproveedor = subproveedoresCache.find((item) =>
    [item.razon_social, item.documento]
      .some((valor) => textoBusquedaMaestro(valor) === clave)
  );
  const ruc = document.getElementById("op_sub_proveedor_ruc");
  if (ruc) {
    ruc.value = subproveedor?.documento || (/^\d{11}$/.test(busqueda.trim()) ? busqueda.trim() : "");
  }
  renderCatalogosOperacion();
}

function seleccionarConductorOperacion() {
  const busqueda = document.getElementById("op_conductor_busqueda")?.value || "";
  const clave = textoBusquedaMaestro(busqueda);
  const conductor = filtrarMaestrosPorProveedor(
    conductoresCache,
    proveedorActivoCatalogosOperacion()
  ).find((item) =>
    [item.nombre, item.documento, item.licencia]
      .some((valor) => textoBusquedaMaestro(valor) === clave)
  );
  if (!conductor) return;

  document.getElementById("op_conductor_nombre").value = conductor.nombre || "";
  document.getElementById("op_conductor_nombres").value = conductor.nombres || "";
  document.getElementById("op_conductor_apellidos").value = conductor.apellidos || "";
  document.getElementById("op_conductor_documento").value = conductor.documento || "";
  document.getElementById("op_conductor_licencia").value = conductor.licencia || "";
  document.getElementById("op_conductor_telefono").value = conductor.telefono || "";
}

function seleccionarUnidadOperacion() {
  const busqueda = document.getElementById("op_unidad_busqueda")?.value || "";
  const clave = textoBusquedaMaestro(busqueda);
  const unidad = filtrarMaestrosPorProveedor(
    unidadesCache,
    proveedorActivoCatalogosOperacion()
  ).find((item) =>
    [item.placa, item.carreta_placa]
      .some((valor) => textoBusquedaMaestro(valor) === clave)
  );
  if (!unidad) return;

  document.getElementById("op_unidad_placa").value = unidad.placa || "";
  document.getElementById("op_unidad_carreta_placa").value = unidad.carreta_placa || "";
  document.getElementById("op_unidad_tipo").value = unidad.tipo || "";
  document.getElementById("op_unidad_marca").value = unidad.marca || "";
  document.getElementById("op_unidad_color").value = unidad.color || "";
  document.getElementById("op_unidad_modelo").value = unidad.modelo || "";
  document.getElementById("op_unidad_marca_modelo").value =
    [unidad.marca, unidad.modelo].filter(Boolean).join(" / ");
  document.getElementById("op_unidad_mtc_registro").value = unidad.mtc_registro || "";
  document.getElementById("op_unidad_gps_monitoreo").checked = Boolean(unidad.gps_monitoreo);
}

//Esta parte fue modificada//

function cotizacionSeleccionadaOperacion() {
  const numeroOrden = document.getElementById(
    "op_orden_servicio"
  )?.value || "";

  const cotizacion = cotizacionesOperacionCache.find(
    (item) =>
      item.numero_orden_servicio === numeroOrden
  );

  const numeroCotizacion = document.getElementById(
    "op_numero_cotizacion"
  );

  if (numeroCotizacion) {
    numeroCotizacion.value =
      cotizacion?.numero_cotizacion || "";
  }

  return cotizacion;
}

function precargarProveedorOperacion() {

  const cotizacion =
    cotizacionSeleccionadaOperacion();


  if (!cotizacion) {
    cargarAsignacionesOperacion([]);
    ["inicio", "final", "devolucion"].forEach((punto) => {
      const campo = document.getElementById(`op_trayecto_${punto}`);
      if (campo) campo.value = "";
    });
    mostrarAlmacenesTrayectoOperacion();
    precargarDatosCotizadosOperacion();
    return;
  }


  const proveedorId =
    cotizacion.proveedor_sugerido?._id ||
    cotizacion.proveedor_sugerido ||
    "";


  const selectProveedor =
    document.getElementById(
      "op_proveedor"
    );


  if (selectProveedor) {

    selectProveedor.value = "";

    const existeProveedor =
      Array.from(
        selectProveedor.options
      ).some(
        (option) =>
          option.value === proveedorId
      );


    if (proveedorId && existeProveedor) {
      selectProveedor.value =
        proveedorId;
    }

  }

  cargarAsignacionesOperacion(
    asignacionesDesdeCotizacionOperacion(cotizacion, proveedorId)
  );


  const inputInicio =
    document.getElementById(
      "op_inicio"
    );


  if (inputInicio) {
    inputInicio.value = "";
    inputInicio.dataset.original = "";
  }

  ["inicio", "final", "devolucion"].forEach((punto) => {
    const campo = document.getElementById(`op_trayecto_${punto}`);
    if (campo) campo.value = cotizacion.ruta?.[`punto_${punto}`] || "";
  });
  mostrarAlmacenesTrayectoOperacion();


  precargarDatosCotizadosOperacion();

}

//Fin de parte modificada//

//Esta parte fue modificada//

function fechaHoraParaInput(valor) {

  if (!valor) {
    return "";
  }


  const fecha = new Date(valor);


  if (
    Number.isNaN(
      fecha.getTime()
    )
  ) {
    return "";
  }


  const compensacion =
    fecha.getTimezoneOffset() *
    60000;


  return new Date(
    fecha.getTime() -
    compensacion
  )
    .toISOString()
    .slice(0, 16);
}

// La operación solo registra la FECHA de inicio (sin hora).
// Se muestra en la zona horaria del navegador (Lima).
function fechaInicioOperacionParaInput(valor) {
  return fechaHoraParaInput(valor).slice(0, 10);
}

// Si la fecha no cambió, se reenvía el valor original (conserva su hora);
// si es una fecha nueva, se registra a las 00:00 hora de Lima.
function fechaInicioOperacionParaEnvio() {
  const input = document.getElementById("op_inicio");
  const fecha = input?.value || "";
  if (!fecha) return null;
  const original = input.dataset.original || "";
  if (original && fechaInicioOperacionParaInput(original) === fecha) {
    return original;
  }
  return `${fecha}T00:00:00-05:00`;
}

function fechaHoraCotizadaParaInput(cotizacion) {
  const fecha = fechaParaInputOperacion(
    cotizacion?.fechas?.carga
  );

  if (!fecha) {
    return "";
  }

  const horaRegistrada = String(
    cotizacion?.ruta?.hora_inicio || "00:00"
  ).trim();
  const hora = /^\d{2}:\d{2}$/.test(horaRegistrada)
    ? horaRegistrada
    : "00:00";

  return `${fecha}T${hora}`;
}

function fechaParaInputOperacion(valor) {
  if (!valor) {
    return "";
  }

  const fecha = new Date(valor);

  return Number.isNaN(fecha.getTime())
    ? ""
    : fecha.toISOString().slice(0, 10);
}

function leerCampoConfiguradoOperacion(campo, prefijo) {
  const elemento = document.getElementById(
    idCampoOperacion(prefijo, campo.nombre)
  );

  if (!elemento) {
    return campo.tipo === "checkbox" ? false : "";
  }

  if (campo.tipo === "checkbox") {
    return Boolean(elemento.checked);
  }

  if (campo.tipo === "number") {
    return elemento.value === ""
      ? 0
      : numeroInputSeguro(elemento.value);
  }

  if (campo.tipo === "date") {
    return elemento.value || null;
  }

  return elemento.value.trim();
}

function numeroInputSeguro(valor) {
  const numero = Number(valor || 0);
  return Number.isFinite(numero) ? Math.max(0, numero) : 0;
}

function construirBloqueCamposOperacion(campos, prefijo) {
  // Los campos autocompletados (p. ej. guías) los gestiona otro módulo
  // y no se envían desde el formulario para no sobrescribirlos.
  return Object.fromEntries(
    campos.filter((campo) => !campo.autocompletado).map((campo) => [
      campo.nombre,
      leerCampoConfiguradoOperacion(campo, prefijo),
    ])
  );
}

function asignarCampoConfiguradoOperacion(
  campo,
  prefijo,
  valor,
  conservarActualSiVacio = false
) {
  const elemento = document.getElementById(
    idCampoOperacion(prefijo, campo.nombre)
  );

  if (!elemento) {
    return;
  }

  const sinValor =
    valor === undefined ||
    valor === null ||
    valor === "";

  if (conservarActualSiVacio && sinValor) {
    return;
  }

  if (campo.tipo === "checkbox") {
    elemento.checked = Boolean(valor);
    return;
  }

  if (campo.tipo === "date") {
    elemento.value = fechaParaInputOperacion(valor);
    return;
  }

  elemento.value = sinValor ? "" : valor;
}

function cargarBloqueCamposOperacion(
  campos,
  prefijo,
  datos = {},
  conservarActualSiVacio = false
) {
  campos.forEach((campo) => {
    asignarCampoConfiguradoOperacion(
      campo,
      prefijo,
      datos?.[campo.nombre],
      conservarActualSiVacio
    );
  });
}

function camposTrazabilidadOperacion() {
  return GRUPOS_TRAZABILIDAD_OPERACION.flatMap(
    (grupo) => grupo.campos
  );
}

function precargarDatosCotizadosOperacion() {
  const proveedorId = document.getElementById(
    "op_proveedor"
  )?.value;

  const cotizacion =
    cotizacionSeleccionadaOperacion();
  const proveedor = proveedoresOperacionCache.find(
    (item) => item._id === proveedorId
  );
  const cliente = cotizacion?.cliente || {};
  const solicitante = cotizacion?.solicitante || {};
  cargarBloqueCamposOperacion(
    CAMPOS_DATOS_COTIZADOS_OPERACION,
    "datos_cotizados",
    {
      numero_orden_servicio:
        cotizacion?.numero_orden_servicio || "",
      numero_cotizacion:
        cotizacion?.numero_cotizacion || "",
      proveedor_nombre: proveedor?.razon_social || "",
      proveedor_ruc: proveedor?.documento || "",
      cliente_nombre: cliente?.razon_social || "",
      cliente_ruc: cliente?.documento || "",
      cliente_contacto:
        solicitante.nombre || "",
      cliente_celular:
        solicitante.telefono || "",
      servicio_empresa_nombre: cliente?.razon_social || "",
      tipo_carga: cotizacion?.servicio?.tipo_carga || "",
      tipo_servicio: cotizacion?.servicio?.tipo_servicio || "",
      carga_descripcion:
        cotizacion?.servicio?.descripcion_carga || "",
      peso_total: cotizacion?.servicio?.peso || 0,
    }
  );
  renderCatalogosOperacion();
}

//Fin de parte modificada//

//Esta parte fue modificada//

function textoEstadoOperacion(
  estado = ""
) {

  const estados = {

    POR_REVISAR:
      "Por revisar",

    PENDIENTE:
      "Por revisar",

    EN_CURSO:
      "En curso",

    EN_PROCESO:
      "En curso",

    FINALIZADA:
      "Finalizada",

    CERRADA:
      "Finalizada",

    CANCELADA:
      "Finalizada",

  };


  return (
    estados[estado] ||
    estado.replaceAll("_", " ")
  );
}


async function cargarTablaOperaciones() {

  const tbody =
    document.getElementById(
      "tabla-operaciones-body"
    );


  if (!tbody) {
    return;
  }


  tbody.innerHTML = `

    <tr>

      <td
        colspan="8"
        class="table-empty"
      >
        Cargando operaciones...
      </td>

    </tr>

  `;


  try {

    const operacionesRecibidas =
      await api(
        "/api/operaciones"
      );
    const operaciones = Array.isArray(operacionesRecibidas)
      ? operacionesRecibidas.filter((operacion) =>
          Boolean(operacion?.cotizacion)
        )
      : [];


    if (!operaciones.length) {

      tbody.innerHTML = `

        <tr>

          <td
            colspan="8"
            class="table-empty"
          >
            Todavía no existen operaciones registradas.
          </td>

        </tr>

      `;

      return;
    }


    tbody.innerHTML =
      operaciones
        .map((operacion) => {

          const finalizada =
            ["FINALIZADA", "CERRADA", "CANCELADA"].includes(
              operacion.estado
            );


          return `

            <tr>

              <td>
                <strong>
                  ${esc(
                    operacion.cotizacion
                      ?.numero_orden_servicio ||
                    operacion.datos_cotizados
                      ?.numero_orden_servicio ||
                    "---"
                  )}
                </strong>
              </td>

              <td>

                <strong>

                  ${esc(
                    operacion.cotizacion
                      ?.numero_cotizacion ||
                    "---"
                  )}

                </strong>

              </td>


              <td>

                ${esc(
                  operacion.cotizacion
                    ?.cliente
                    ?.razon_social ||
                  "---"
                )}

              </td>


              <td>

                ${esc(
                  operacion.proveedor
                    ?.razon_social ||
                  "---"
                )}
                ${(() => {
                  const asignaciones = Array.isArray(operacion.asignaciones_unidades)
                    ? operacion.asignaciones_unidades
                    : [];
                  const principal = String(operacion.proveedor?._id || operacion.proveedor || "");
                  const otros = new Set(
                    asignaciones
                      .map((item) => String(item.proveedor?._id || item.proveedor || ""))
                      .filter((id) => id && id !== principal)
                  );
                  return asignaciones.length
                    ? `<small style="display:block;color:#64748b;">${asignaciones.length} cont./unid.${otros.size ? ` · +${otros.size} proveedor(es)` : ""}</small>`
                    : "";
                })()}

              </td>


              <td>

                ${esc(
                  operacion.conductor
                    ?.nombre ||
                  "---"
                )}

              </td>


              <td>

                ${esc(
                  operacion.unidad
                    ?.placa ||
                  "---"
                )}

              </td>


              <td>

                <span
                  class="quote-status"
                >

                  ${esc(
                    textoEstadoOperacion(
                      operacion.estado
                    )
                  )}

                </span>

              </td>


              <td>

                <div
                  style="
                    display:flex;
                    gap:6px;
                    flex-wrap:wrap;
                  "
                >


                  <button
                    type="button"
                    class="button-refresh"
                    onclick="
                      verOperacion(
                        '${esc(
                          operacion._id
                        )}'
                      )
                    "
                  >
                    Ver
                  </button>


                  <button
                    type="button"
                    class="button-refresh"
                    onclick="editarOperacion('${esc(operacion._id)}')"
                  >
                    Editar
                  </button>


                  ${
                    !finalizada
                      ? `

                        <button
                          type="button"
                          class="
                            maestro-listado__btn-action
                          "
                          onclick="
                            finalizarOperacion(
                              '${esc(
                                operacion._id
                              )}'
                            )
                          "
                        >
                          Finalizar
                        </button>

                      `
                      : ""
                  }


                </div>

              </td>

            </tr>

          `;

        })
        .join("");


  } catch (error) {

    tbody.innerHTML = `

      <tr>

        <td
          colspan="8"
          class="table-empty"
        >
          ${esc(error.message)}
        </td>

      </tr>

    `;

  }

}

//Fin de parte modificada//

//Esta parte fue modificada//

function valorDetalleOperacion(valor, tipo = "text") {
  if (tipo === "checkbox") {
    return valor ? "Sí" : "No";
  }

  if (tipo === "date") {
    if (!valor) {
      return "---";
    }

    const fechaISO = String(valor).slice(0, 10);
    const partes = fechaISO.split("-");

    return partes.length === 3
      ? `${partes[2]}/${partes[1]}/${partes[0]}`
      : fechaISO;
  }

  if (valor === undefined || valor === null || valor === "") {
    return "---";
  }

  return String(valor);
}

function filaDetalleOperacion(numero, etiqueta, valor, tipo = "text") {
  return `
    <div class="operacion-detalle__fila">
      <dt>${esc(etiqueta)}</dt>
      <dd>${esc(valorDetalleOperacion(valor, tipo))}</dd>
    </div>
  `;
}

function filasConfiguradasDetalleOperacion(campos, datos = {}) {
  return campos.map((campo) =>
    filaDetalleOperacion(
      campo.numero,
      campo.etiqueta,
      datos?.[campo.nombre],
      campo.tipo
    )
  ).join("");
}

function cerrarDetalleOperacion() {
  document.getElementById(
    "detalle-operacion-modal"
  )?.remove();
}

function mostrarDetalleOperacion(operacion) {
  cerrarDetalleOperacion();

  const cotizacion = operacion.cotizacion || {};
  const cliente = cotizacion.cliente || {};
  const proveedor = operacion.proveedor || {};
  const datosCotizados = {
    numero_orden_servicio:
      cotizacion.numero_orden_servicio || "",
    numero_cotizacion:
      cotizacion.numero_cotizacion || "",
    proveedor_nombre: proveedor.razon_social || "",
    proveedor_ruc: proveedor.documento || "",
    cliente_nombre: cliente.razon_social || "",
    cliente_ruc: cliente.documento || "",
    cliente_contacto: cotizacion.solicitante?.nombre || "",
    cliente_celular: cotizacion.solicitante?.telefono || "",
    servicio_empresa_nombre: cliente.razon_social || "",
    tipo_carga: cotizacion.servicio?.tipo_carga || "",
    tipo_servicio: cotizacion.servicio?.tipo_servicio || "",
    carga_descripcion: cotizacion.servicio?.descripcion_carga || "",
    peso_total: cotizacion.servicio?.peso || 0,
    ...(operacion.datos_cotizados || {}),
  };
  const incidencias = Array.isArray(operacion.incidencias)
    ? operacion.incidencias
    : [];

  const detalle = `
    <div
      id="detalle-operacion-modal"
      class="operacion-modal"
      role="dialog"
      aria-modal="true"
      onclick="if (event.target === this) cerrarDetalleOperacion()"
    >
      <section class="operacion-modal__panel">
        <header class="operacion-modal__header">
          <div>
            <span class="eyebrow">OPERACIÓN</span>
            <h3>
              ${esc(cotizacion.numero_orden_servicio || datosCotizados.numero_orden_servicio || "Sin orden de servicio")}
            </h3>
            <p>
              ${esc(cotizacion.numero_cotizacion || datosCotizados.numero_cotizacion || "Sin cotización")}
              · ${esc(textoEstadoOperacion(operacion.estado || ""))}
            </p>
          </div>
          <button type="button" onclick="cerrarDetalleOperacion()" aria-label="Cerrar">×</button>
        </header>

        <div class="operacion-modal__body">
          <section class="operacion-detalle__grupo">
            <h4>Encabezado, transporte, cliente y carga</h4>
            <dl class="operacion-detalle__grid">
              ${filaDetalleOperacion(1, "Inicio del servicio", operacion.fechas?.inicio ? new Date(operacion.fechas.inicio).toLocaleDateString("es-PE") : "---")}
              ${["inicio", "final", "devolucion"].map((punto) => {
                const texto = operacion.trayecto?.[`punto_${punto}`] || cotizacion.ruta?.[`punto_${punto}`] || "";
                const almacen = almacenDeTextoTrayectoOperacion(texto);
                const etiqueta = { inicio: "Punto de partida", final: "Punto de llegada", devolucion: "Punto de devolución" }[punto];
                return filaDetalleOperacion("", etiqueta, almacen ? `${almacen.nombre} · ${almacen.ubicacion}` : texto);
              }).join("")}
              ${filasConfiguradasDetalleOperacion(CAMPOS_DATOS_COTIZADOS_OPERACION, datosCotizados)}
              ${filaDetalleOperacion(5, "Subproveedor", operacion.sub_proveedor_nombre_contratado || "---")}
              ${filaDetalleOperacion("5A", "RUC del subproveedor", operacion.sub_proveedor_ruc_contratado)}
              ${filaDetalleOperacion(6, "Nombre del chofer", operacion.conductor?.nombre)}
              ${filaDetalleOperacion(7, "Licencia del chofer", operacion.conductor?.licencia)}
              ${filaDetalleOperacion(8, "Celular del chofer", operacion.conductor?.telefono)}
              ${filaDetalleOperacion(9, "Placa del tracto", operacion.unidad?.placa)}
              ${filaDetalleOperacion(10, "Placa de la carreta", operacion.unidad?.carreta_placa)}
              ${filaDetalleOperacion(11, "Marca del vehículo", operacion.unidad?.marca)}
              ${filaDetalleOperacion(12, "Color del vehículo", operacion.unidad?.color)}
              ${filaDetalleOperacion(13, "Modelo del vehículo", operacion.unidad?.modelo)}
              ${filaDetalleOperacion(14, "Registro MTC", operacion.unidad?.mtc_registro)}
              ${filaDetalleOperacion(15, "Monitoreo GPS", operacion.unidad?.gps_monitoreo, "checkbox")}
            </dl>
          </section>

          ${Array.isArray(operacion.asignaciones_unidades) && operacion.asignaciones_unidades.length ? `
            <section class="operacion-detalle__grupo">
              <h4>Contenedores / unidades y proveedores</h4>
              <dl class="operacion-detalle__grid">
                ${operacion.asignaciones_unidades.map((item) => filaDetalleOperacion(
                  "",
                  [item.referencia, item.contenedor_numero, item.descripcion].filter(Boolean).join(" · "),
                  [
                    item.proveedor_nombre || "Proveedor sin nombre",
                    item.placa ? `Placa ${item.placa}` : "",
                    item.conductor_nombre,
                  ].filter(Boolean).join(" · ")
                )).join("")}
              </dl>
            </section>
          ` : ""}

          ${GRUPOS_TRAZABILIDAD_OPERACION.map((grupo) => `
            <section class="operacion-detalle__grupo">
              <h4>${grupo.titulo}</h4>
              <dl class="operacion-detalle__grid">
                ${filasConfiguradasDetalleOperacion(
                  grupo.campos,
                  operacion.trazabilidad || {}
                )}
              </dl>
            </section>
          `).join("")}

          <section class="operacion-detalle__grupo">
            <h4>Control operativo y documentación</h4>
            <dl class="operacion-detalle__grid">
              ${filaDetalleOperacion(66, "Horas extras", operacion.horas_extra)}
              ${filaDetalleOperacion(67, "Observaciones de ruta", operacion.observaciones)}
              ${filasConfiguradasDetalleOperacion(
                CAMPOS_DOCUMENTOS_OPERACION,
                operacion.documentos || {}
              )}
            </dl>
          </section>

          <section class="operacion-detalle__grupo">
            <h4>Campos adicionales existentes</h4>
            <dl class="operacion-detalle__grid">
              ${filaDetalleOperacion("A", "Documento del conductor", operacion.conductor?.documento)}
              ${filaDetalleOperacion("B", "Tipo de unidad", operacion.unidad?.tipo)}
              ${filaDetalleOperacion("C", "Marca / modelo anterior", operacion.unidad?.marca_modelo)}
              ${filaDetalleOperacion("D", "Estado operativo", textoEstadoOperacion(operacion.estado || ""))}
              ${filaDetalleOperacion("E", "Incidencias", incidencias.length ? incidencias.map((item) => `${item.tipo}: ${item.descripcion}`).join(" · ") : "Sin incidencias")}
            </dl>
          </section>
        </div>
      </section>
    </div>
  `;

  document.body.insertAdjacentHTML("beforeend", detalle);
}

async function verOperacion(id) {

  try {

    const operacion =
      await api(
        `/api/operaciones/${id}`
      );

    mostrarDetalleOperacion(operacion);


  } catch (error) {

    alert(
      "❌ " +
      error.message
    );

  }

}

//Fin de parte modificada//

//Esta parte fue modificada//

