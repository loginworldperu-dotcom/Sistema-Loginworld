// ================================================================
// MAESTRO DE ENTIDADES
// ================================================================

let almacenesCache = [];
let almacenEditandoId = null;

function retirarBloqueSinPermiso(area, selector, permiso, contenedorCss) {
  if (tienePermiso(permiso)) return;
  const elemento = area.querySelector(selector);
  elemento?.closest(contenedorCss)?.remove();
}

function aplicarPermisosFormulariosMaestros(area) {
  retirarBloqueSinPermiso(
    area,
    "#form-entidad",
    "ENTIDADES_CREAR",
    ".maestro-form"
  );
  retirarBloqueSinPermiso(
    area,
    "#form-trabajador",
    "TRABAJADORES_GESTIONAR",
    ".maestro-form"
  );
  retirarBloqueSinPermiso(
    area,
    "#form-solicitante",
    "SOLICITANTES_GESTIONAR",
    ".maestro-form"
  );
  retirarBloqueSinPermiso(
    area,
    "#form-conductor-maestro",
    "CONDUCTORES_GESTIONAR",
    ".maestro-form"
  );
  retirarBloqueSinPermiso(
    area,
    "#form-unidad-maestro",
    "UNIDADES_GESTIONAR",
    ".maestro-form"
  );
  retirarBloqueSinPermiso(
    area,
    "#form-punto-partida",
    "ENTIDADES_CREAR",
    ".maestro-form"
  );
  retirarBloqueSinPermiso(area, "#form-almacen", "ENTIDADES_CREAR", ".maestro-form");

  area.querySelectorAll(".maestro-transporte-grid").forEach((grupo) => {
    if (!grupo.querySelector(".maestro-form")) grupo.remove();
  });
}

function aplicarPermisosTablasMaestros(area) {
  const bloques = [
    ["#tabla-trabajadores", "TRABAJADORES_VER", ".maestro-form"],
    ["#tabla-clientes-body", "ENTIDADES_VER", ".maestro-listado"],
    ["#tabla-proveedores-body", "ENTIDADES_VER", ".maestro-listado"],
    ["#tabla-solicitantes", "SOLICITANTES_VER", ".maestro-form"],
    ["#tabla-conductores", "CONDUCTORES_VER", ".maestro-form"],
    ["#tabla-unidades", "UNIDADES_VER", ".maestro-form"],
    ["#tabla-puntos-partida", "ENTIDADES_VER", ".maestro-form"],
    ["#tabla-almacenes", "ENTIDADES_VER", ".maestro-form"],
  ];

  bloques.forEach(([selector, permiso, contenedor]) =>
    retirarBloqueSinPermiso(area, selector, permiso, contenedor)
  );

  area.querySelectorAll(".maestro-transporte-grid").forEach((grupo) => {
    if (!grupo.querySelector(".maestro-form")) grupo.remove();
  });
}


function renderEntidades(area) {


  trabajadorEditandoId = null;
  solicitanteEditandoId = null;
  conductorEditandoId = null;
  unidadEditandoId = null;
  almacenEditandoId = null;


  cambiarTitulo(
    "Maestros — Entidades"
  );


  area.innerHTML = `

    <div class="page-header">

      <div>

        <span class="eyebrow">
          MAESTROS / CATÁLOGOS
        </span>

        <h1>
          Registros generales
        </h1>

      </div>

    </div>



    <div class="maestro-form">


      <header class="maestro-form__header">

        <h2 class="maestro-form__title">
          Registro de entidad
        </h2>

      </header>



      <form
        id="form-entidad"
        class="maestro-form__body"
        onsubmit="guardarEntidad(event)"
      >


        <div class="maestro-form__grid">


          <div class="maestro-form__column">


            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                RUC
              </label>


              <div class="maestro-form__input-group-api">


                <input
                  type="text"
                  id="ent_doc"
                  class="maestro-form__input"
                  placeholder="20XXXXXXXXX"
                  maxlength="11"
                  minlength="11"
                  inputmode="numeric"
                  oninput="
                    this.value =
                    this.value.replace(
                      /[^0-9]/g,
                      ''
                    );
                    limpiarResultadoSunatSiCambio()
                  "
                  required
                >


                <button
                  type="button"
                  id="ent_buscar_sunat"
                  onclick="consultarSunat()"
                  class="maestro-form__btn-search"
                >
                  BUSCAR
                </button>


              </div>

              <small
                id="ent_sunat_estado"
                class="consulta-sunat-estado"
                aria-live="polite"
              >
                Ingrese el RUC y consulte los datos registrados en SUNAT.
              </small>


            </div>



            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Razón Social
              </label>

              <input
                type="text"
                id="ent_nombre"
                class="maestro-form__input"
                required
              >

            </div>



            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Dirección Fiscal
              </label>

              <input
                type="text"
                id="ent_direccion"
                class="maestro-form__input"
              >

            </div>


          </div>



          <div class="maestro-form__column">


            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Tipo de Entidad
              </label>


              <div class="maestro-form__checkbox-row">


                <label class="maestro-form__checkbox-label">

                  <input
                    type="checkbox"
                    name="tipo"
                    value="CLIENTE"
                    onchange="actualizarCondicionPagoEntidad()"
                  >

                  Cliente

                </label>


                <label class="maestro-form__checkbox-label">

                  <input
                    type="checkbox"
                    name="tipo"
                    value="PROVEEDOR"
                  >

                  Proveedor

                </label>

                <label class="maestro-form__checkbox-label">

                  <input
                    type="checkbox"
                    name="tipo"
                    value="SUBPROVEEDOR"
                  >

                  Subproveedor

                </label>


              </div>


            </div>



            <div class="maestro-form__field-group" id="ent_condicion_pago_grupo" hidden>

              <label class="maestro-form__label" for="ent_condicion_pago">
                Condición de pago
              </label>

              <select
                id="ent_condicion_pago"
                class="maestro-form__input"
                onchange="actualizarCondicionPagoEntidad()"
              >
                <option value="CONTADO">Contado</option>
                <option value="CREDITO">Crédito</option>
              </select>

            </div>



            <div class="maestro-form__field-group" id="ent_credito_grupo" hidden>

              <label class="maestro-form__label">
                Días de Crédito
              </label>

              <input
                type="number"
                id="ent_credito"
                class="maestro-form__input"
                min="1"
                step="1"
              >

            </div>



            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Cuenta de Detracción
              </label>

              <input
                type="text"
                id="ent_detraccion"
                class="maestro-form__input"
                placeholder="Cuenta BN (si corresponde)"
              >

            </div>


          </div>


        </div>
        <div class="maestro-form__actions">

          <button
            type="submit"
            class="maestro-form__btn-submit"
          >
            GUARDAR ENTIDAD
          </button>

        </div>


      </form>


    </div>


    <div class="maestro-form">

  <header class="maestro-form__header">

    <h2 class="maestro-form__title">
      Registro de trabajador
    </h2>

  </header>


  <form
    id="form-trabajador"
    class="maestro-form__body"
    onsubmit="guardarTrabajador(event)"
  >


    <div class="maestro-form__grid">


      <div class="maestro-form__column">


        <div class="maestro-form__field-group">

          <label class="maestro-form__label">
            Nombres completos
          </label>

          <input
            type="text"
            id="trab_nombres"
            class="maestro-form__input"
            required
          >

        </div>


        <div class="maestro-form__field-group">

          <label class="maestro-form__label">
            DNI
          </label>

          <input
            type="text"
            id="trab_dni"
            class="maestro-form__input"
            maxlength="8"
            required
          >

        </div>


        <div class="maestro-form__field-group">

          <label class="maestro-form__label">
            Cargo
          </label>

          <select
            id="trab_cargo"
            class="maestro-form__input"
            required
          >

            <option value="">
              Seleccionar cargo
            </option>

            <option value="VENDEDOR">
              Vendedor
            </option>

            <option value="COORDINADOR">
              Coordinador
            </option>

            <option value="CONTABILIDAD">
              Contabilidad
            </option>

          </select>

        </div>


      </div>



      <div class="maestro-form__column">


        <div class="maestro-form__field-group">

          <label class="maestro-form__label">
            Correo electrónico
          </label>

          <input
            type="email"
            id="trab_correo"
            class="maestro-form__input"
          >

        </div>


        <div class="maestro-form__field-group">

          <label class="maestro-form__label">
            Teléfono
          </label>

          <input
            type="text"
            id="trab_telefono"
            class="maestro-form__input"
          >

        </div>


      </div>


    </div>



    <div class="maestro-form__actions">


      <button
        id="btn-guardar-trabajador"
        type="submit"
        class="maestro-form__btn-submit"
      >

        GUARDAR TRABAJADOR

      </button>


    </div>


  </form>


</div>


    <div class="maestro-form" id="registro-solicitante">

      <header class="maestro-form__header">
        <div>
          <span class="eyebrow">CONTACTOS DEL CLIENTE</span>
          <h2 class="maestro-form__title">Registro de solicitante</h2>
        </div>
      </header>

      <form
        id="form-solicitante"
        class="maestro-form__body"
        onsubmit="guardarSolicitante(event)"
      >

        <div class="maestro-form__grid">

          <div class="maestro-form__column">

            <div class="maestro-form__field-group">
              <label class="maestro-form__label" for="sol_cliente">
                Razón social
              </label>
              <select
                id="sol_cliente"
                class="maestro-form__input"
                required
              >
                <option value="">Cargando clientes...</option>
              </select>
              <small>
                La persona quedará vinculada a este cliente.
              </small>
            </div>

            <div class="maestro-form__field-group">
              <label class="maestro-form__label" for="sol_nombre">
                Nombre
              </label>
              <input
                type="text"
                id="sol_nombre"
                class="maestro-form__input"
                required
              >
            </div>

            <div class="maestro-form__field-group">
              <label class="maestro-form__label" for="sol_dni">
                DNI <small>(opcional)</small>
              </label>
              <input
                type="text"
                id="sol_dni"
                class="maestro-form__input"
                maxlength="8"
                inputmode="numeric"
                pattern="[0-9]{8}"
                oninput="this.value = this.value.replace(/[^0-9]/g, '')"
              >
            </div>

          </div>

          <div class="maestro-form__column">

            <div class="maestro-form__field-group">
              <label class="maestro-form__label" for="sol_telefono">
                Teléfono
              </label>
              <input
                type="tel"
                id="sol_telefono"
                class="maestro-form__input"
                required
              >
            </div>

            <div class="maestro-form__field-group">
              <label class="maestro-form__label" for="sol_correo">
                Correo electrónico
              </label>
              <input
                type="email"
                id="sol_correo"
                class="maestro-form__input"
                required
              >
            </div>

          </div>

        </div>

        <div class="maestro-form__actions">
          <button
            id="btn-guardar-solicitante"
            type="submit"
            class="maestro-form__btn-submit"
          >
            GUARDAR SOLICITANTE
          </button>
        </div>

      </form>

    </div>

    ${renderFormularioPuntoPartida()}
    ${renderFormularioAlmacen()}
    ${renderFormulariosTransporte()}
  `;

  aplicarPermisosFormulariosMaestros(area);

  if (tienePermiso("SOLICITANTES_GESTIONAR")) {
    cargarClientesSolicitanteFormulario();
  }

  if (
    tienePermiso("CONDUCTORES_GESTIONAR") ||
    tienePermiso("UNIDADES_GESTIONAR")
  ) {
    cargarProveedoresMaestros();
  }

}

function renderFormularioPuntoPartida() {
  return `
    <div class="maestro-form">
      <header class="maestro-form__header">
        <div>
          <span class="eyebrow">TRAYECTOS DEL SERVICIO</span>
          <h2 class="maestro-form__title">Registro de punto de partida</h2>
        </div>
      </header>

      <form
        id="form-punto-partida"
        class="maestro-form__body"
        onsubmit="guardarPuntoPartida(event)"
      >
        <div class="maestro-form__field-group">
          <label class="maestro-form__label" for="punto_partida_nombre">
            Nombre o dirección del punto de partida
          </label>
          <input
            id="punto_partida_nombre"
            class="maestro-form__input"
            type="text"
            maxlength="250"
            placeholder="Ej. Almacén Callao - Av. Néstor Gambetta 123"
            required
          >
          <small>
            Este punto aparecerá como opción en el trayecto de las cotizaciones.
          </small>
        </div>

        <div class="maestro-form__actions">
          <button type="submit" class="maestro-form__btn-submit">
            GUARDAR PUNTO DE PARTIDA
          </button>
        </div>
      </form>
    </div>
  `;
}

function renderFormularioAlmacen() {
  return `<div class="maestro-form">
    <header class="maestro-form__header"><div><span class="eyebrow">TRAYECTOS DEL SERVICIO</span><h2 class="maestro-form__title">Base de datos de almacenes</h2></div></header>
    <form id="form-almacen" class="maestro-form__body" onsubmit="guardarAlmacen(event)">
      <div class="maestro-form__grid">
        <div class="maestro-form__field-group"><label class="maestro-form__label" for="almacen_nombre">Nombre del almacén</label><input id="almacen_nombre" class="maestro-form__input" maxlength="150" required></div>
        <div class="maestro-form__field-group"><label class="maestro-form__label" for="almacen_ubicacion">Ubicación del almacén</label><input id="almacen_ubicacion" class="maestro-form__input" maxlength="250" required></div>
      </div>
      <div class="maestro-form__actions"><button id="btn-guardar-almacen" type="submit" class="maestro-form__btn-submit">GUARDAR ALMACÉN</button><button id="btn-cancelar-almacen" type="button" onclick="limpiarAlmacen()" hidden>Cancelar edición</button></div>
    </form>
  </div>`;
}

function renderFormulariosTransporte() {
  return `
    <section class="maestro-transporte-grid">
      <div class="maestro-form">
        <header class="maestro-form__header">
          <div>
            <span class="eyebrow">PERSONAL OPERATIVO</span>
            <h2 class="maestro-form__title">Registro de conductor</h2>
          </div>
        </header>

        <form id="form-conductor-maestro" class="maestro-form__body" onsubmit="guardarConductorMaestro(event)">
          <div class="maestro-form__grid">
            <div class="maestro-form__column">
              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="con_proveedor">Razón social</label>
                <select id="con_proveedor" class="maestro-form__input" required>
                  <option value="">Cargando proveedores...</option>
                </select>
                <small>El conductor quedará vinculado únicamente a este proveedor.</small>
              </div>
              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="con_nombre">Nombre completo</label>
                <input id="con_nombre" class="maestro-form__input" required>
              </div>
              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="con_nombres">Nombres para GRE</label>
                <input id="con_nombres" class="maestro-form__input" required>
              </div>
              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="con_apellidos">Apellidos para GRE</label>
                <input id="con_apellidos" class="maestro-form__input" required>
              </div>
              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="con_documento">DNI / Documento</label>
                <input id="con_documento" class="maestro-form__input" required>
              </div>
            </div>
            <div class="maestro-form__column">
              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="con_licencia">Licencia</label>
                <input id="con_licencia" class="maestro-form__input" required>
              </div>
              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="con_telefono">Celular</label>
                <input id="con_telefono" class="maestro-form__input">
              </div>
            </div>
          </div>
          <div class="maestro-form__actions">
            <button type="button" id="btn-cancelar-conductor" class="button-refresh" onclick="limpiarConductorMaestro()" hidden>Cancelar</button>
            <button type="submit" id="btn-guardar-conductor" class="maestro-form__btn-submit">GUARDAR CONDUCTOR</button>
          </div>
        </form>
      </div>

      <div class="maestro-form">
        <header class="maestro-form__header">
          <div>
            <span class="eyebrow">FLOTA OPERATIVA</span>
            <h2 class="maestro-form__title">Registro de unidad</h2>
          </div>
        </header>

        <form id="form-unidad-maestro" class="maestro-form__body" onsubmit="guardarUnidadMaestro(event)">
          <div class="maestro-form__grid">
            <div class="maestro-form__column">
              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="uni_proveedor">Razón social</label>
                <select id="uni_proveedor" class="maestro-form__input" required>
                  <option value="">Cargando proveedores...</option>
                </select>
                <small>La unidad quedará vinculada únicamente a este proveedor.</small>
              </div>
              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="uni_placa">Placa del tracto</label>
                <input id="uni_placa" class="maestro-form__input" required>
              </div>
              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="uni_carreta">Placa de la carreta</label>
                <input id="uni_carreta" class="maestro-form__input">
              </div>
              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="uni_tipo">Tipo de unidad</label>
                <input id="uni_tipo" class="maestro-form__input" placeholder="Ej. Camión / Furgón" required>
              </div>
              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="uni_mtc">Registro MTC</label>
                <input id="uni_mtc" class="maestro-form__input">
              </div>
            </div>
            <div class="maestro-form__column">
              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="uni_marca">Marca</label>
                <input id="uni_marca" class="maestro-form__input">
              </div>
              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="uni_modelo">Modelo</label>
                <input id="uni_modelo" class="maestro-form__input">
              </div>
              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="uni_color">Color</label>
                <input id="uni_color" class="maestro-form__input">
              </div>
              <label class="operacion-checkbox">
                <input id="uni_gps" type="checkbox">
                <span>Monitoreo GPS habilitado</span>
              </label>
            </div>
          </div>
          <div class="maestro-form__actions">
            <button type="button" id="btn-cancelar-unidad" class="button-refresh" onclick="limpiarUnidadMaestro()" hidden>Cancelar</button>
            <button type="submit" id="btn-guardar-unidad" class="maestro-form__btn-submit">GUARDAR UNIDAD</button>
          </div>
        </form>
      </div>
    </section>
  `;
}

function renderTablasTransporte() {
  return `
    <section class="maestro-transporte-grid">
      <div class="maestro-form">
        <header class="maestro-form__header">
          <div>
            <span class="eyebrow">PERSONAL OPERATIVO</span>
            <h2 class="maestro-form__title">Conductores guardados</h2>
          </div>
        </header>

        <div class="tabla-header">
          <input id="buscar-conductores" type="search" class="maestro-form__input" placeholder="Buscar por razón social, nombre, documento o licencia..." oninput="filtrarConductoresMaestro()">
          <button type="button" class="maestro-form__btn-submit" onclick="cargarConductoresMaestro()">ACTUALIZAR</button>
        </div>
        <div class="tabla-contenedor">
          <table class="tabla-registros">
            <thead><tr><th>RAZÓN SOCIAL</th><th>NOMBRE</th><th>DOCUMENTO</th><th>LICENCIA</th><th>CELULAR</th><th>ACCIONES</th></tr></thead>
            <tbody id="tabla-conductores"></tbody>
          </table>
        </div>
      </div>

      <div class="maestro-form">
        <header class="maestro-form__header">
          <div>
            <span class="eyebrow">FLOTA OPERATIVA</span>
            <h2 class="maestro-form__title">Unidades guardadas</h2>
          </div>
        </header>

        <div class="tabla-header">
          <input id="buscar-unidades" type="search" class="maestro-form__input" placeholder="Buscar por razón social, placa, tipo, marca o modelo..." oninput="filtrarUnidadesMaestro()">
          <button type="button" class="maestro-form__btn-submit" onclick="cargarUnidadesMaestro()">ACTUALIZAR</button>
        </div>
        <div class="tabla-contenedor">
          <table class="tabla-registros">
            <thead><tr><th>RAZÓN SOCIAL</th><th>PLACA</th><th>CARRETA</th><th>TIPO</th><th>MARCA / MODELO</th><th>MTC</th><th>GPS</th><th>ACCIONES</th></tr></thead>
            <tbody id="tabla-unidades"></tbody>
          </table>
        </div>
      </div>
    </section>
  `;
}

function renderMisClientes(area) {
  cambiarTitulo("Mis clientes");
  area.innerHTML = `
    <div class="page-header">
      <div>
        <span class="eyebrow">GESTIÓN COMERCIAL</span>
        <h1>Mis clientes</h1>
        <p>Solo se muestran los clientes registrados por tu usuario.</p>
      </div>
      <button
        type="button"
        class="maestro-form__btn-submit"
        onclick="abrirRegistroRapido('clientes', 'CLIENTE')"
      >
        + AGREGAR CLIENTE
      </button>
    </div>
    <div class="maestro-listado">
      <header class="maestro-listado__header">
        <div>
          <span class="eyebrow">CARTERA PERSONAL</span>
          <h2 class="maestro-listado__title">Clientes registrados</h2>
        </div>
        <button type="button" class="maestro-listado__btn-refresh" onclick="cargarTablaEntidades()">Actualizar</button>
      </header>
      <div class="maestro-listado__table-wrapper">
        <table class="maestro-listado__table">
          <thead>
            <tr><th>Documento</th><th>Razón social</th><th>Condición de pago</th><th>Dirección fiscal</th><th>Acciones</th></tr>
          </thead>
          <tbody id="tabla-clientes-body"><tr><td colspan="5">Cargando...</td></tr></tbody>
        </table>
      </div>
    </div>
  `;
  cargarTablaEntidades();
}

function renderTablaRegistros(area) {

    if (usuarioActual?.rol === "VENDEDOR") {
      return renderMisClientes(area);
    }

    cambiarTitulo(
        "Maestros | Base de datos de registros"
    );


    area.innerHTML = `


        <div class="page-header">

    <div>

        <span class="eyebrow">
            MAESTROS / CATÁLOGOS
        </span>

        <h1>
            BASE DE DATOS DE REGISTROS
        </h1>

    </div>

</div>


<div class="maestro-form">

    <header class="maestro-form__header">

        <h2 class="maestro-form__title">
            Trabajadores guardados
        </h2>

    </header>


    <div class="tabla-header">

        <input
            type="text"
            class="maestro-form__input"
            placeholder="Buscar registros..."
        >


        <button
            class="maestro-form__btn-submit"
            type="button"
            onclick="cargarTrabajadores()"
        >
            ACTUALIZAR
        </button>

    </div>


    <div class="tabla-contenedor">


        <table class="tabla-registros">


            <thead>

                <tr>

                    <th>
                        NOMBRES COMPLETOS
                    </th>

                    <th>
                        DNI
                    </th>

                    <th>
                        CARGO
                    </th>

                    <th>
                        CORREO
                    </th>

                    <th>
                        TELÉFONO
                    </th>

                    <th>
                        ACCIONES
                    </th>

                </tr>

            </thead>


            <tbody id="tabla-trabajadores">

            </tbody>


        </table>


    </div>


</div>


<div class="maestro-listado">

    <header class="maestro-listado__header">

        <div>
            <span class="eyebrow">
                BASE MAESTRA
            </span>

            <h3 class="maestro-listado__title">
                Clientes registrados
            </h3>
        </div>

        <button
            type="button"
            class="maestro-listado__btn-refresh"
            onclick="cargarTablaEntidades()"
        >
            Actualizar
        </button>

    </header>

    <div class="maestro-listado__table-wrapper">

        <table class="maestro-listado__table">

            <thead>
                <tr>
                    <th>Documento</th>
                    <th>Razón social</th>
                    <th>Condición de pago</th>
                    <th>Dirección fiscal</th>
                    <th>Acciones</th>
                </tr>
            </thead>

            <tbody id="tabla-clientes-body">
                <tr>
                    <td colspan="5">
                        Cargando...
                    </td>
                </tr>
            </tbody>

        </table>

    </div>

</div>

<div class="maestro-listado">
    <header class="maestro-listado__header">
        <div>
            <span class="eyebrow">BASE MAESTRA</span>
            <h3 class="maestro-listado__title">Proveedores y subproveedores registrados</h3>
        </div>
        <button type="button" class="maestro-listado__btn-refresh" onclick="cargarTablaEntidades()">Actualizar</button>
    </header>
    <div class="maestro-listado__table-wrapper">
        <table class="maestro-listado__table">
            <thead><tr><th>Documento</th><th>Razón social</th><th>Clasificación</th><th>Dirección fiscal</th><th>Acciones</th></tr></thead>
            <tbody id="tabla-proveedores-body"><tr><td colspan="5">Cargando...</td></tr></tbody>
        </table>
    </div>
</div>


<div class="maestro-form">

    <header class="maestro-form__header">
        <div>
            <span class="eyebrow">CONTACTOS DEL CLIENTE</span>
            <h2 class="maestro-form__title">
                Solicitantes guardados
            </h2>
        </div>
    </header>

    <div class="tabla-header">
        <input
            type="search"
            id="buscar-solicitantes"
            class="maestro-form__input"
            placeholder="Buscar por razón social, nombre o DNI..."
            oninput="filtrarTablaSolicitantes()"
        >

        <button
            class="maestro-form__btn-submit"
            type="button"
            onclick="cargarSolicitantes()"
        >
            ACTUALIZAR
        </button>
    </div>

    <div class="tabla-contenedor">
        <table class="tabla-registros">
            <thead>
                <tr>
                    <th>RAZÓN SOCIAL</th>
                    <th>NOMBRE</th>
                    <th>DNI</th>
                    <th>TELÉFONO</th>
                    <th>CORREO</th>
                    <th>ACCIONES</th>
                </tr>
            </thead>
            <tbody id="tabla-solicitantes"></tbody>
        </table>
    </div>

</div>

<div class="maestro-form">

    <header class="maestro-form__header">
        <div>
            <span class="eyebrow">TRAYECTOS DEL SERVICIO</span>
            <h2 class="maestro-form__title">Puntos de partida guardados</h2>
        </div>
    </header>

    <div class="tabla-header">
        <input
            type="search"
            id="buscar-puntos-partida"
            class="maestro-form__input"
            placeholder="Buscar punto de partida..."
            oninput="filtrarPuntosPartida()"
        >
        <button
            class="maestro-form__btn-submit"
            type="button"
            onclick="cargarPuntosPartida()"
        >
            ACTUALIZAR
        </button>
    </div>

    <div class="tabla-contenedor">
        <table class="tabla-registros">
            <thead>
                <tr>
                    <th>PUNTO DE PARTIDA</th>
                    <th>ACCIONES</th>
                </tr>
            </thead>
            <tbody id="tabla-puntos-partida"></tbody>
        </table>
    </div>

</div>

<div class="maestro-form">
  <header class="maestro-form__header"><h2 class="maestro-form__title">Almacenes registrados</h2></header>
  <div class="tabla-contenedor"><table class="tabla-registros"><thead><tr><th>ALMACÉN</th><th>UBICACIÓN</th><th>ACCIONES</th></tr></thead><tbody id="tabla-almacenes"></tbody></table></div>
</div>
${renderTablasTransporte()}
    `;

    aplicarPermisosTablasMaestros(area);

    if (tienePermiso("ENTIDADES_VER")) cargarTablaEntidades();
    if (tienePermiso("TRABAJADORES_VER")) cargarTrabajadores();
    if (tienePermiso("SOLICITANTES_VER")) cargarSolicitantes();
    if (tienePermiso("ENTIDADES_VER")) cargarPuntosPartida();
    if (tienePermiso("ENTIDADES_VER")) cargarAlmacenes();
    if (tienePermiso("CONDUCTORES_VER")) cargarConductoresMaestro();
    if (tienePermiso("UNIDADES_VER")) cargarUnidadesMaestro();


}








function filaCuentaHtml() {

  return `

    <div class="
      maestro-form__table-row
      fila-cuenta
    ">


      <select
        class="
          sel-banco
          maestro-form__select
        "
        style="flex:1"
      >

        <option value="BCP">
          BCP
        </option>

        <option value="BBVA">
          BBVA
        </option>

        <option value="INTERBANK">
          Interbank
        </option>

      </select>


      <select
        class="
          sel-moneda
          maestro-form__select
        "
        style="flex:1"
      >

        <option value="PEN">
          Soles
        </option>

        <option value="USD">
          Dólares
        </option>

      </select>


      <input
        type="text"
        class="
          input-cuenta
          maestro-form__input
        "
        placeholder="N° Cuenta"
        style="flex:2"
      >


      <input
        type="text"
        class="
          input-cci
          maestro-form__input
        "
        placeholder="CCI"
        style="flex:2"
      >


    </div>
  `;

}


function agregarFilaCuenta() {

  document
    .getElementById(
      "contenedor-cuentas"
    )
    ?.insertAdjacentHTML(
      "beforeend",
      filaCuentaHtml()
    );

}


function obtenerCuentasBancarias() {

  return Array
    .from(
      document.querySelectorAll(
        ".fila-cuenta"
      )
    )
    .map((fila) => ({

      banco:
        fila
          .querySelector(
            ".sel-banco"
          )
          ?.value || "",

      moneda:
        fila
          .querySelector(
            ".sel-moneda"
          )
          ?.value || "",

      nro_cuenta:
        fila
          .querySelector(
            ".input-cuenta"
          )
          ?.value
          .trim() || "",

      cci:
        fila
          .querySelector(
            ".input-cci"
          )
          ?.value
          .trim() || "",

    }))
    .filter(
      (cuenta) =>
        cuenta.nro_cuenta ||
        cuenta.cci
    );

}


function actualizarCondicionPagoEntidad() {
  const esCliente = Boolean(
    document.querySelector('input[name="tipo"][value="CLIENTE"]:checked')
  );
  const condicion = document.getElementById("ent_condicion_pago");
  const grupoCondicion = document.getElementById("ent_condicion_pago_grupo");
  const grupoCredito = document.getElementById("ent_credito_grupo");
  const diasCredito = document.getElementById("ent_credito");

  if (grupoCondicion) grupoCondicion.hidden = !esCliente;

  const esCredito = esCliente && condicion?.value === "CREDITO";
  if (grupoCredito) grupoCredito.hidden = !esCredito;

  if (diasCredito) {
    diasCredito.required = esCredito;
    if (!esCredito) diasCredito.value = "";
  }

  if (!esCliente && condicion) condicion.value = "CONTADO";
}


async function guardarEntidad(event) {

  event.preventDefault();


  const tipos = Array
    .from(
      document.querySelectorAll(
        'input[name="tipo"]:checked'
      )
    )
    .map(
      (cb) =>
        cb.value
    );


  if (!tipos.length) {
    return alertarCampo(
      document.querySelector('input[name="tipo"]'),
      "Selecciona si la entidad es cliente, proveedor o subproveedor."
    );

  }


  const datos = {

    documento:
      document
        .getElementById("ent_doc")
        .value
        .trim(),

    razon_social:
      document
        .getElementById("ent_nombre")
        .value
        .trim(),

    direccion_fiscal:
      document
        .getElementById("ent_direccion")
        .value
        .trim(),

    tipo:
      tipos,

    condicion_pago:
      tipos.includes("CLIENTE")
        ? document.getElementById("ent_condicion_pago")?.value || "CONTADO"
        : "CONTADO",

    dias_credito:
      tipos.includes("CLIENTE") &&
      document.getElementById("ent_condicion_pago")?.value === "CREDITO"
        ? Number(document.getElementById("ent_credito")?.value || 0)
        : 0,

    cuenta_detraccion:
      document
        .getElementById("ent_detraccion")
        .value
        .trim(),

    cuentas_bancarias:
      obtenerCuentasBancarias(),

  };


  try {

    await api(
      "/api/entidades",
      {
        method:
          "POST",

        body:
          JSON.stringify(datos),
      }
    );


    alert(
      "✅ Entidad guardada correctamente"
    );


    event
      .target
      .reset();

    actualizarCondicionPagoEntidad();
    limpiarEstadoConsultaSunat();

    const contenedorCuentas =
      document.getElementById(
        "contenedor-cuentas"
      );

    if (contenedorCuentas) {
      contenedorCuentas.innerHTML =
        filaCuentaHtml();
    }


    cargarTablaEntidades();


  } catch (error) {

    alert(
      "❌ " +
      error.message
    );

  }

}


async function guardarPuntoPartida(event) {
  event.preventDefault();

  const nombre = document.getElementById("punto_partida_nombre")?.value.trim();
  if (!nombre) return;

  try {
    const resultado = await api("/api/puntos-partida", {
      method: "POST",
      body: JSON.stringify({ nombre }),
    });

    alert(`✅ ${resultado.mensaje}`);
    event.target.reset();
  } catch (error) {
    alert(`❌ ${error.message}`);
  }
}


function renderizarPuntosPartida() {
  const tbody = document.getElementById("tabla-puntos-partida");
  if (!tbody) return;

  const busqueda = textoBusquedaMaestro(
    document.getElementById("buscar-puntos-partida")?.value
  );
  const filtrados = puntosPartidaCache.filter((punto) =>
    textoBusquedaMaestro(punto.nombre).includes(busqueda)
  );

  if (!filtrados.length) {
    tbody.innerHTML = `
      <tr><td colspan="2" style="text-align:center">
        ${busqueda ? "No hay coincidencias." : "No hay puntos de partida registrados."}
      </td></tr>
    `;
    return;
  }

  tbody.innerHTML = filtrados.map((punto) => `
    <tr>
      <td data-label="Punto de partida"><strong>${esc(punto.nombre)}</strong></td>
      <td data-label="Acciones">
        ${tienePermiso("ENTIDADES_ELIMINAR") ? `
          <button
            type="button"
            class="maestro-listado__btn-action maestro-listado__btn-action--delete"
            onclick="eliminarPuntoPartida('${esc(punto._id)}')"
          >Eliminar</button>
        ` : "—"}
      </td>
    </tr>
  `).join("");
}


async function cargarPuntosPartida() {
  const tbody = document.getElementById("tabla-puntos-partida");
  if (!tbody) return;

  try {
    puntosPartidaCache = await api("/api/puntos-partida");
    renderizarPuntosPartida();
  } catch (error) {
    tbody.innerHTML = `
      <tr><td colspan="2" style="text-align:center;color:#b91c1c">
        ${esc(error.message)}
      </td></tr>
    `;
  }
}


function filtrarPuntosPartida() {
  renderizarPuntosPartida();
}


async function eliminarPuntoPartida(id) {
  if (!confirm("¿Eliminar este punto de partida del registro?")) return;

  try {
    const resultado = await api(`/api/puntos-partida/${id}`, {
      method: "DELETE",
    });
    alert(`✅ ${resultado.mensaje}`);
    await cargarPuntosPartida();
  } catch (error) {
    alert(`❌ ${error.message}`);
  }
}

async function cargarAlmacenes() {
  const tabla = document.getElementById("tabla-almacenes");
  try {
    almacenesCache = await api("/api/almacenes");
    if (tabla) tabla.innerHTML = almacenesCache.length ? almacenesCache.map((almacen) => `<tr>
      <td>${esc(almacen.nombre)}</td><td>${esc(almacen.ubicacion)}</td>
      <td>${tienePermiso("ENTIDADES_CREAR") ? `<button type="button" class="maestro-listado__btn-action" onclick="editarAlmacen('${esc(almacen._id)}')">Editar</button>` : ""}
      ${tienePermiso("ENTIDADES_ELIMINAR") ? `<button type="button" class="maestro-listado__btn-action maestro-listado__btn-action--delete" onclick="eliminarAlmacen('${esc(almacen._id)}')">Eliminar</button>` : ""}</td></tr>`).join("") : '<tr><td colspan="3">No hay almacenes registrados.</td></tr>';
  } catch (error) {
    if (tabla) tabla.innerHTML = `<tr><td colspan="3">${esc(error.message)}</td></tr>`;
  }
}

function editarAlmacen(id) {
  const almacen = almacenesCache.find((item) => item._id === id);
  if (!almacen) return;
  almacenEditandoId = id;
  document.getElementById("almacen_nombre").value = almacen.nombre;
  document.getElementById("almacen_ubicacion").value = almacen.ubicacion;
  document.getElementById("btn-guardar-almacen").textContent = "ACTUALIZAR ALMACÉN";
  document.getElementById("btn-cancelar-almacen").hidden = false;
  document.getElementById("form-almacen").scrollIntoView({ behavior: "smooth" });
}

function limpiarAlmacen() {
  almacenEditandoId = null;
  document.getElementById("form-almacen")?.reset();
  document.getElementById("btn-guardar-almacen").textContent = "GUARDAR ALMACÉN";
  document.getElementById("btn-cancelar-almacen").hidden = true;
}

async function guardarAlmacen(event) {
  event.preventDefault();
  const datos = {
    nombre: document.getElementById("almacen_nombre").value.trim(),
    ubicacion: document.getElementById("almacen_ubicacion").value.trim(),
  };
  try {
    const resultado = await api(almacenEditandoId ? `/api/almacenes/${almacenEditandoId}` : "/api/almacenes", {
      method: almacenEditandoId ? "PUT" : "POST", body: JSON.stringify(datos),
    });
    limpiarAlmacen();
    await cargarAlmacenes();
    alert(`✅ ${resultado.mensaje}`);
  } catch (error) { alert(`❌ ${error.message}`); }
}

async function eliminarAlmacen(id) {
  if (!confirm("¿Eliminar este almacén?")) return;
  try {
    await api(`/api/almacenes/${id}`, { method: "DELETE" });
    if (almacenEditandoId === id) limpiarAlmacen();
    await cargarAlmacenes();
  } catch (error) { alert(`❌ ${error.message}`); }
}


