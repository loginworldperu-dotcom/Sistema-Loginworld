// ================================================================
// MAESTRO DE ENTIDADES
// ================================================================

let almacenesCache = [];
let almacenEditandoId = null;
let puntoPartidaEditandoId = null;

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
    ["#tabla-trabajadores", "TRABAJADORES_VER"],
    ["#tabla-clientes-body", "ENTIDADES_VER"],
    ["#tabla-proveedores-body", "ENTIDADES_VER"],
    ["#tabla-solicitantes", "SOLICITANTES_VER"],
    ["#tabla-conductores", "CONDUCTORES_VER"],
    ["#tabla-unidades", "UNIDADES_VER"],
    ["#tabla-puntos-partida", "ENTIDADES_VER"],
    ["#tabla-almacenes", "ENTIDADES_VER"],
  ];

  bloques.forEach(([selector, permiso]) =>
    retirarBloqueSinPermiso(area, selector, permiso, ".registros-panel")
  );
}


function renderEntidades(area) {


  trabajadorEditandoId = null;
  solicitanteEditandoId = null;
  conductorEditandoId = null;
  unidadEditandoId = null;
  almacenEditandoId = null;
  puntoPartidaEditandoId = null;


  cambiarTitulo(
    "Maestros — Entidades"
  );


  area.innerHTML = `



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



            <div class="maestro-form__field-group">

              <label class="maestro-form__label" for="ent_fecha_inicio">
                Fecha de Inicio de Actividades
              </label>

              <input
                type="date"
                id="ent_fecha_inicio"
                class="maestro-form__input"
              >

            </div>



            <div class="maestro-form__field-group">

              <label class="maestro-form__label" for="ent_actividades">
                Actividad(es) Económica(s)
              </label>

              <textarea
                id="ent_actividades"
                class="maestro-form__input"
                rows="2"
                placeholder="Principal - 4923 - TRANSPORTE DE CARGA POR CARRETERA"
              ></textarea>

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

  const catalogos = [];
  if (tienePermiso("SOLICITANTES_GESTIONAR")) {
    catalogos.push(cargarClientesSolicitanteFormulario());
  }

  if (
    tienePermiso("CONDUCTORES_GESTIONAR") ||
    tienePermiso("UNIDADES_GESTIONAR")
  ) {
    catalogos.push(cargarProveedoresMaestros());
  }
  return Promise.all(catalogos);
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
        </div>

        <div class="maestro-form__actions">
          <button id="btn-guardar-punto-partida" type="submit" class="maestro-form__btn-submit">
            GUARDAR PUNTO DE PARTIDA
          </button>
          <button type="button" id="btn-cancelar-punto-partida" class="button-refresh" onclick="mostrarModulo('tabla-registros')" hidden>Cancelar edición</button>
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
      <div class="maestro-form__actions"><button id="btn-guardar-almacen" type="submit" class="maestro-form__btn-submit">GUARDAR ALMACÉN</button><button id="btn-cancelar-almacen" type="button" class="button-refresh" onclick="mostrarModulo('tabla-registros')" hidden>Cancelar edición</button></div>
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

function renderMisClientes(area) {
  cambiarTitulo("Mis clientes");
  area.innerHTML = `
    <div class="page-header page-header--acciones">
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

/* =========================================================
   BASE DE DATOS DE REGISTROS
   Vista organizada en pestañas por tipo de registro.
   Los identificadores de tablas, buscadores y botones se
   conservan para que las funciones de carga, filtro, edición
   y eliminación sigan funcionando igual.
   ========================================================= */

const REGISTROS_ICONOS = {
  clientes: '<path d="M3 21h18"></path><path d="M5 21V7l7-4 7 4v14"></path><path d="M9 21v-6h6v6"></path><path d="M9 10h.01M15 10h.01"></path>',
  proveedores: '<path d="M3 7h11v9H3z"></path><path d="M14 10h4l3 3v3h-7"></path><circle cx="7" cy="18" r="2"></circle><circle cx="17" cy="18" r="2"></circle>',
  solicitantes: '<circle cx="12" cy="8" r="3.5"></circle><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"></path>',
  trabajadores: '<rect x="4" y="3" width="16" height="18" rx="2"></rect><circle cx="12" cy="10" r="2.5"></circle><path d="M8 17c.6-1.8 2.1-2.8 4-2.8s3.4 1 4 2.8"></path>',
  conductores: '<circle cx="12" cy="12" r="8.5"></circle><circle cx="12" cy="12" r="2"></circle><path d="M4 11h6M14 11h6M12 14v6.5"></path>',
  unidades: '<path d="M2 16V8h12v8"></path><path d="M14 11h4.5L22 14v2h-8"></path><circle cx="6" cy="17.5" r="1.8"></circle><circle cx="17.5" cy="17.5" r="1.8"></circle>',
  "puntos-partida": '<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z"></path><circle cx="12" cy="9.5" r="2.5"></circle>',
  almacenes: '<path d="M3 21V9l9-5 9 5v12"></path><path d="M7 21v-8h10v8"></path><path d="M7 17h10"></path>',
};

const REGISTROS_GRUPOS = [
  {
    titulo: "Comercial",
    pestanas: [
      { clave: "clientes", nombre: "Clientes", tbody: "tabla-clientes-body" },
      { clave: "proveedores", nombre: "Proveedores", tbody: "tabla-proveedores-body" },
      { clave: "solicitantes", nombre: "Solicitantes", tbody: "tabla-solicitantes" },
    ],
  },
  {
    titulo: "Personal y flota",
    pestanas: [
      { clave: "trabajadores", nombre: "Trabajadores", tbody: "tabla-trabajadores" },
      { clave: "conductores", nombre: "Conductores", tbody: "tabla-conductores" },
      { clave: "unidades", nombre: "Unidades", tbody: "tabla-unidades" },
    ],
  },
  {
    titulo: "Logística",
    pestanas: [
      { clave: "puntos-partida", nombre: "Puntos de partida", tbody: "tabla-puntos-partida" },
      { clave: "almacenes", nombre: "Almacenes", tbody: "tabla-almacenes" },
    ],
  },
];

const REGISTROS_CLAVE_ALMACENADA = "loginworld.registros.pestana";
let registrosPestanaActiva = leerPestanaRegistrosGuardada();
let observadorRegistros = null;

function leerPestanaRegistrosGuardada() {
  try {
    return sessionStorage.getItem(REGISTROS_CLAVE_ALMACENADA) || "clientes";
  } catch (error) {
    return "clientes";
  }
}

function guardarPestanaRegistros(clave) {
  try {
    sessionStorage.setItem(REGISTROS_CLAVE_ALMACENADA, clave);
  } catch (error) {
    /* El almacenamiento puede no estar disponible; la pestaña se recuerda en memoria. */
  }
}

function iconoRegistros(clave) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${REGISTROS_ICONOS[clave] || ""}</svg>`;
}

function filaCargandoRegistros(columnas) {
  return `<tr><td colspan="${columnas}" class="table-empty">Cargando...</td></tr>`;
}

function buscadorRegistros({ id, placeholder, oninput, filtroTabla = "" }) {
  const atributoFiltro = filtroTabla ? ` data-filtro-tabla="${filtroTabla}"` : "";
  return `
    <div class="registros-panel__toolbar" role="search">
      <label class="registros-buscador">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"></circle><path d="m20 20-4.2-4.2"></path></svg>
        <span class="registros-sr-only">${placeholder}</span>
        <input type="search" id="${id}" class="registros-buscador__input" placeholder="${placeholder}" autocomplete="off" oninput="${oninput}"${atributoFiltro}>
      </label>
    </div>
  `;
}

function panelRegistros({ clave, eyebrow, titulo, descripcion, actualizar, toolbar, tabla }) {
  return `
    <section
      class="registros-panel"
      id="registros-panel-${clave}"
      data-registros-panel="${clave}"
      role="tabpanel"
      aria-labelledby="registros-tab-${clave}"
      hidden
    >
      <header class="registros-panel__header">
        <span class="registros-panel__icono">${iconoRegistros(clave)}</span>
        <div class="registros-panel__heading">
          <span class="eyebrow">${eyebrow}</span>
          <h2 class="registros-panel__title">${titulo}</h2>
          <p class="registros-panel__descripcion">${descripcion}</p>
        </div>
        <button type="button" class="registros-panel__refresh" onclick="${actualizar}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"></path><path d="M20 4v7h-7"></path></svg>
          Actualizar
        </button>
      </header>
      ${toolbar}
      <div class="registros-panel__tabla">${tabla}</div>
      <p class="registros-panel__sin-coincidencias" hidden>No hay coincidencias con la búsqueda.</p>
    </section>
  `;
}

function navegacionRegistros() {
  return `
    <nav class="registros-nav" aria-label="Tipos de registro">
      <div class="registros-nav__lista" role="tablist" aria-orientation="vertical" onkeydown="navegarPestanasRegistros(event)">
        ${REGISTROS_GRUPOS.map((grupo) => `
          <div class="registros-nav__grupo" role="presentation">
            <span class="registros-nav__grupo-titulo" role="presentation">${grupo.titulo}</span>
            <div class="registros-nav__pestanas" role="presentation">
              ${grupo.pestanas.map((pestana) => `
                <button
                  type="button"
                  role="tab"
                  class="registros-tab"
                  id="registros-tab-${pestana.clave}"
                  data-registros-tab="${pestana.clave}"
                  aria-controls="registros-panel-${pestana.clave}"
                  aria-selected="false"
                  tabindex="-1"
                  onclick="seleccionarPestanaRegistros('${pestana.clave}')"
                >
                  <span class="registros-tab__icono">${iconoRegistros(pestana.clave)}</span>
                  <span class="registros-tab__texto">${pestana.nombre}</span>
                  <span class="registros-tab__conteo" data-conteo-registros="${pestana.tbody}" aria-label="Cargando registros">…</span>
                </button>
              `).join("")}
            </div>
          </div>
        `).join("")}
      </div>
    </nav>
  `;
}

function renderTablaRegistros(area) {
  if (usuarioActual?.rol === "VENDEDOR") {
    return renderMisClientes(area);
  }

  cambiarTitulo("Maestros | Base de datos de registros");

  area.innerHTML = `
    <div class="registros-db">
      ${navegacionRegistros()}

      <div class="registros-db__paneles">
        ${panelRegistros({
          clave: "clientes",
          eyebrow: "Comercial",
          titulo: "Clientes registrados",
          descripcion: "Empresas y personas a las que se cotiza y factura.",
          actualizar: "cargarTablaEntidades()",
          toolbar: buscadorRegistros({
            id: "buscar-clientes-registros",
            placeholder: "Buscar por documento, razón social o dirección...",
            oninput: "filtrarFilasRegistros(this)",
            filtroTabla: "tabla-clientes-body",
          }),
          tabla: `
            <table class="maestro-listado__table registros-tabla">
              <thead>
                <tr><th>Documento</th><th>Razón social</th><th>Condición de pago</th><th>Dirección fiscal</th><th>Acciones</th></tr>
              </thead>
              <tbody id="tabla-clientes-body">${filaCargandoRegistros(5)}</tbody>
            </table>
          `,
        })}

        <section
          class="registros-panel"
          id="registros-panel-proveedores"
          data-registros-panel="proveedores"
          role="tabpanel"
          aria-labelledby="registros-tab-proveedores"
          hidden
        >
          <header class="registros-panel__header">
            <span class="registros-panel__icono">${iconoRegistros("proveedores")}</span>
            <div class="registros-panel__heading">
              <span class="eyebrow">Comercial</span>
              <h2 class="registros-panel__title">Proveedores y subproveedores</h2>
              <p class="registros-panel__descripcion">Empresas que prestan el servicio de transporte o almacenaje.</p>
            </div>
            <button type="button" class="registros-panel__refresh" onclick="cargarTablaEntidades()">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"></path><path d="M20 4v7h-7"></path></svg>
              Actualizar
            </button>
          </header>
          <div class="maestro-filtros registros-panel__filtros" role="search" aria-label="Filtros de proveedores">
            <label class="maestro-filtros__campo maestro-filtros__campo--busqueda">
              <span class="maestro-filtros__label">Buscar</span>
              <input type="search" id="prov_filtro_texto" class="maestro-filtros__control"
                placeholder="RUC, razón social o dirección" oninput="aplicarFiltrosProveedores()">
            </label>
            <label class="maestro-filtros__campo">
              <span class="maestro-filtros__label">Actividad económica</span>
              <select id="prov_filtro_actividad" class="maestro-filtros__control" onchange="aplicarFiltrosProveedores()">
                <option value="">Todas</option>
              </select>
            </label>
            <label class="maestro-filtros__campo">
              <span class="maestro-filtros__label">Clasificación</span>
              <select id="prov_filtro_tipo" class="maestro-filtros__control" onchange="aplicarFiltrosProveedores()">
                <option value="">Todas</option>
                <option value="PROVEEDOR">Proveedor</option>
                <option value="SUBPROVEEDOR">Subproveedor</option>
              </select>
            </label>
            <label class="maestro-filtros__campo">
              <span class="maestro-filtros__label">Ordenar por</span>
              <select id="prov_filtro_orden" class="maestro-filtros__control" onchange="aplicarFiltrosProveedores()">
                <option value="razon_asc">Razón social (A–Z)</option>
                <option value="razon_desc">Razón social (Z–A)</option>
                <option value="recientes">Registrados recientemente</option>
                <option value="antiguos">Registrados primero</option>
                <option value="inicio_asc">Inicio de actividades (más antiguo)</option>
                <option value="inicio_desc">Inicio de actividades (más reciente)</option>
              </select>
            </label>
            <div class="maestro-filtros__resumen">
              <span id="prov_filtro_conteo" aria-live="polite"></span>
              <button type="button" class="maestro-filtros__limpiar" onclick="limpiarFiltrosProveedores()">Limpiar filtros</button>
            </div>
          </div>
          <div class="registros-panel__tabla">
            <table class="maestro-listado__table maestro-listado__table--proveedores registros-tabla">
              <thead><tr><th>RUC</th><th>Proveedor</th><th>Actividad económica</th><th>Inicio de actividades</th><th>Clasificación</th><th>Acciones</th></tr></thead>
              <tbody id="tabla-proveedores-body">${filaCargandoRegistros(6)}</tbody>
            </table>
          </div>
        </section>

        ${panelRegistros({
          clave: "solicitantes",
          eyebrow: "Contactos del cliente",
          titulo: "Solicitantes",
          descripcion: "Personas de contacto que solicitan servicios en nombre de cada cliente.",
          actualizar: "cargarSolicitantes()",
          toolbar: buscadorRegistros({
            id: "buscar-solicitantes",
            placeholder: "Buscar por razón social, nombre o DNI...",
            oninput: "filtrarTablaSolicitantes()",
          }),
          tabla: `
            <table class="maestro-listado__table registros-tabla">
              <thead><tr><th>Razón social</th><th>Nombre</th><th>DNI</th><th>Teléfono</th><th>Correo</th><th>Acciones</th></tr></thead>
              <tbody id="tabla-solicitantes">${filaCargandoRegistros(6)}</tbody>
            </table>
          `,
        })}

        ${panelRegistros({
          clave: "trabajadores",
          eyebrow: "Personal interno",
          titulo: "Trabajadores",
          descripcion: "Colaboradores de la empresa y sus datos de contacto.",
          actualizar: "cargarTrabajadores()",
          toolbar: buscadorRegistros({
            id: "buscar-trabajadores",
            placeholder: "Buscar por nombre, DNI, cargo o correo...",
            oninput: "filtrarFilasRegistros(this)",
            filtroTabla: "tabla-trabajadores",
          }),
          tabla: `
            <table class="maestro-listado__table registros-tabla">
              <thead><tr><th>Nombres completos</th><th>DNI</th><th>Cargo</th><th>Correo</th><th>Teléfono</th><th>Acciones</th></tr></thead>
              <tbody id="tabla-trabajadores">${filaCargandoRegistros(6)}</tbody>
            </table>
          `,
        })}

        ${panelRegistros({
          clave: "conductores",
          eyebrow: "Personal operativo",
          titulo: "Conductores",
          descripcion: "Choferes asignados a cada proveedor o subproveedor.",
          actualizar: "cargarConductoresMaestro()",
          toolbar: buscadorRegistros({
            id: "buscar-conductores",
            placeholder: "Buscar por razón social, nombre, documento o licencia...",
            oninput: "filtrarConductoresMaestro()",
          }),
          tabla: `
            <table class="maestro-listado__table registros-tabla">
              <thead><tr><th>Razón social</th><th>Nombre</th><th>Documento</th><th>Licencia</th><th>Celular</th><th>Acciones</th></tr></thead>
              <tbody id="tabla-conductores">${filaCargandoRegistros(6)}</tbody>
            </table>
          `,
        })}

        ${panelRegistros({
          clave: "unidades",
          eyebrow: "Flota operativa",
          titulo: "Unidades",
          descripcion: "Vehículos y carretas registrados por proveedor.",
          actualizar: "cargarUnidadesMaestro()",
          toolbar: buscadorRegistros({
            id: "buscar-unidades",
            placeholder: "Buscar por razón social, placa, tipo, marca o modelo...",
            oninput: "filtrarUnidadesMaestro()",
          }),
          tabla: `
            <table class="maestro-listado__table registros-tabla">
              <thead><tr><th>Razón social</th><th>Placa</th><th>Carreta</th><th>Tipo</th><th>Marca / modelo</th><th>MTC</th><th>GPS</th><th>Acciones</th></tr></thead>
              <tbody id="tabla-unidades">${filaCargandoRegistros(8)}</tbody>
            </table>
          `,
        })}

        ${panelRegistros({
          clave: "puntos-partida",
          eyebrow: "Trayectos del servicio",
          titulo: "Puntos de partida",
          descripcion: "Orígenes frecuentes que se usan al cotizar y programar servicios.",
          actualizar: "cargarPuntosPartida()",
          toolbar: buscadorRegistros({
            id: "buscar-puntos-partida",
            placeholder: "Buscar punto de partida...",
            oninput: "filtrarPuntosPartida()",
          }),
          tabla: `
            <table class="maestro-listado__table registros-tabla registros-tabla--compacta">
              <thead><tr><th>Punto de partida</th><th>Acciones</th></tr></thead>
              <tbody id="tabla-puntos-partida">${filaCargandoRegistros(2)}</tbody>
            </table>
          `,
        })}

        ${panelRegistros({
          clave: "almacenes",
          eyebrow: "Logística",
          titulo: "Almacenes",
          descripcion: "Almacenes disponibles para operaciones y cotizaciones.",
          actualizar: "cargarAlmacenes()",
          toolbar: buscadorRegistros({
            id: "buscar-almacenes-registros",
            placeholder: "Buscar por almacén o ubicación...",
            oninput: "filtrarFilasRegistros(this)",
            filtroTabla: "tabla-almacenes",
          }),
          tabla: `
            <table class="maestro-listado__table registros-tabla registros-tabla--compacta">
              <thead><tr><th>Almacén</th><th>Ubicación</th><th>Acciones</th></tr></thead>
              <tbody id="tabla-almacenes">${filaCargandoRegistros(3)}</tbody>
            </table>
          `,
        })}
      </div>
    </div>
  `;

  aplicarPermisosTablasMaestros(area);
  prepararPestanasRegistros(area);

  if (tienePermiso("ENTIDADES_VER")) cargarTablaEntidades();
  if (tienePermiso("TRABAJADORES_VER")) cargarTrabajadores();
  if (tienePermiso("SOLICITANTES_VER")) cargarSolicitantes();
  if (tienePermiso("ENTIDADES_VER")) cargarPuntosPartida();
  if (tienePermiso("ENTIDADES_VER")) cargarAlmacenes();
  if (tienePermiso("CONDUCTORES_VER")) cargarConductoresMaestro();
  if (tienePermiso("UNIDADES_VER")) cargarUnidadesMaestro();
}

/* Quita las pestañas cuyo panel fue retirado por permisos,
   activa la última pestaña usada y empieza a vigilar conteos. */
function prepararPestanasRegistros(area) {
  const raiz = area.querySelector(".registros-db");
  if (!raiz) return;

  raiz.querySelectorAll("[data-registros-tab]").forEach((pestana) => {
    if (!raiz.querySelector(`[data-registros-panel="${pestana.dataset.registrosTab}"]`)) {
      pestana.remove();
    }
  });
  raiz.querySelectorAll(".registros-nav__grupo").forEach((grupo) => {
    if (!grupo.querySelector("[data-registros-tab]")) grupo.remove();
  });

  const disponibles = [...raiz.querySelectorAll("[data-registros-tab]")]
    .map((pestana) => pestana.dataset.registrosTab);

  if (!disponibles.length) {
    raiz.innerHTML = `
      <div class="registros-db__vacio">
        No tiene permisos para ver ninguna base de registros.
      </div>
    `;
    return;
  }

  const inicial = disponibles.includes(registrosPestanaActiva)
    ? registrosPestanaActiva
    : disponibles[0];
  seleccionarPestanaRegistros(inicial);
  vigilarTablasRegistros(raiz);
}

function seleccionarPestanaRegistros(clave, enfocar = false) {
  const raiz = document.querySelector(".registros-db");
  if (!raiz) return;
  const pestanaElegida = raiz.querySelector(`[data-registros-tab="${clave}"]`);
  if (!pestanaElegida) return;

  raiz.querySelectorAll("[data-registros-tab]").forEach((pestana) => {
    const activa = pestana === pestanaElegida;
    pestana.setAttribute("aria-selected", String(activa));
    pestana.tabIndex = activa ? 0 : -1;
    pestana.classList.toggle("is-active", activa);
  });

  raiz.querySelectorAll("[data-registros-panel]").forEach((panel) => {
    panel.hidden = panel.dataset.registrosPanel !== clave;
  });

  registrosPestanaActiva = clave;
  guardarPestanaRegistros(clave);

  if (enfocar) pestanaElegida.focus();

  // En pantallas angostas la lista es una franja horizontal: mantener visible la pestaña.
  const lista = pestanaElegida.closest(".registros-nav__lista");
  if (lista && lista.scrollWidth > lista.clientWidth) {
    const caja = lista.getBoundingClientRect();
    const boton = pestanaElegida.getBoundingClientRect();
    if (boton.left < caja.left || boton.right > caja.right) {
      lista.scrollLeft += boton.left - caja.left - 12;
    }
  }
}

function navegarPestanasRegistros(evento) {
  const teclas = ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"];
  if (!teclas.includes(evento.key)) return;

  const pestanas = [...evento.currentTarget.querySelectorAll("[data-registros-tab]")];
  const actual = pestanas.indexOf(document.activeElement);
  if (actual === -1) return;

  evento.preventDefault();
  let siguiente = actual;
  if (["ArrowRight", "ArrowDown"].includes(evento.key)) siguiente = (actual + 1) % pestanas.length;
  if (["ArrowLeft", "ArrowUp"].includes(evento.key)) siguiente = (actual - 1 + pestanas.length) % pestanas.length;
  if (evento.key === "Home") siguiente = 0;
  if (evento.key === "End") siguiente = pestanas.length - 1;

  seleccionarPestanaRegistros(pestanas[siguiente].dataset.registrosTab, true);
}

function esFilaEstadoRegistros(fila) {
  return fila.cells.length === 1 && fila.cells[0].colSpan > 1;
}

/* Buscador local para tablas que no tenían filtro propio
   (clientes, trabajadores y almacenes). Solo oculta filas. */
function filtrarFilasRegistros(input) {
  const tbody = document.getElementById(input?.dataset.filtroTabla || "");
  if (!tbody) return;

  const busqueda = textoBusquedaMaestro(input.value);
  let visibles = 0;
  let filasDatos = 0;

  [...tbody.rows].forEach((fila) => {
    if (esFilaEstadoRegistros(fila)) return;
    filasDatos += 1;
    const coincide = !busqueda || textoBusquedaMaestro(fila.textContent).includes(busqueda);
    fila.style.display = coincide ? "" : "none";
    if (coincide) visibles += 1;
  });

  const aviso = tbody.closest(".registros-panel")?.querySelector(".registros-panel__sin-coincidencias");
  if (aviso) aviso.hidden = !(busqueda && filasDatos && !visibles);
}

function actualizarConteosRegistros(raiz) {
  raiz.querySelectorAll("[data-conteo-registros]").forEach((conteo) => {
    const tbody = document.getElementById(conteo.dataset.conteoRegistros);
    if (!tbody) return;

    const filas = [...tbody.rows];
    const cargando = filas.length === 1 &&
      esFilaEstadoRegistros(filas[0]) &&
      /cargando|actualizando/i.test(filas[0].textContent);
    const total = filas.filter((fila) => !esFilaEstadoRegistros(fila)).length;
    const texto = cargando ? "…" : String(total);
    const etiqueta = cargando
      ? "Cargando registros"
      : `${total} ${total === 1 ? "registro" : "registros"}`;

    if (conteo.textContent !== texto) conteo.textContent = texto;
    if (conteo.getAttribute("aria-label") !== etiqueta) conteo.setAttribute("aria-label", etiqueta);
    conteo.classList.toggle("is-empty", !cargando && total === 0);
  });
}

function vigilarTablasRegistros(raiz) {
  observadorRegistros?.disconnect();

  let programado = false;
  const refrescar = () => {
    programado = false;
    if (!raiz.isConnected) {
      observadorRegistros?.disconnect();
      observadorRegistros = null;
      return;
    }
    actualizarConteosRegistros(raiz);
    raiz.querySelectorAll("input[data-filtro-tabla]").forEach((input) => {
      if (input.value) filtrarFilasRegistros(input);
    });
  };

  observadorRegistros = new MutationObserver(() => {
    if (programado) return;
    programado = true;
    requestAnimationFrame(refrescar);
  });

  raiz.querySelectorAll("tbody[id]").forEach((tbody) =>
    observadorRegistros.observe(tbody, { childList: true })
  );

  refrescar();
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

    fecha_inicio_actividades:
      document.getElementById("ent_fecha_inicio")?.value || "",

    actividades_economicas:
      document.getElementById("ent_actividades")?.value.trim() || "",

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
  const formulario = event.currentTarget;
  const boton = formulario.elements.namedItem("btn-guardar-punto-partida");
  const nombre = formulario.elements.namedItem("punto_partida_nombre").value.trim();
  const id = puntoPartidaEditandoId;
  if (!nombre || boton.disabled) return;
  boton.disabled = true;

  try {
    const resultado = await api(id ? `/api/puntos-partida/${id}` : "/api/puntos-partida", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify({ nombre }),
    });
    if (!formulario.isConnected) return;
    if (id) mostrarModulo("tabla-registros");
    else formulario.reset();
    alert(`✅ ${resultado.mensaje}`);
  } catch (error) {
    alert(`❌ ${error.message}`);
  } finally {
    boton.disabled = false;
  }
}

function editarPuntoPartida(id) {
  const punto = puntosPartidaCache.find((item) => item._id === id);
  if (!punto) return alert("No se encontró el punto de partida. Actualice la tabla.");
  mostrarModulo("entidades");
  const formulario = document.getElementById("form-punto-partida");
  if (!formulario) return;

  puntoPartidaEditandoId = id;
  const nombre = formulario.elements.namedItem("punto_partida_nombre");
  nombre.value = punto.nombre;
  formulario.elements.namedItem("btn-guardar-punto-partida").textContent = "ACTUALIZAR PUNTO DE PARTIDA";
  formulario.elements.namedItem("btn-cancelar-punto-partida").hidden = false;
  nombre.focus({ preventScroll: true });
  formulario.scrollIntoView({ behavior: "smooth", block: "start" });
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

  const puedeEditar = tienePermiso("ENTIDADES_CREAR") && puedeVerModulo("entidades");
  const puedeEliminar = tienePermiso("ENTIDADES_ELIMINAR");
  tbody.innerHTML = filtrados.map((punto) => `
    <tr>
      <td data-label="Punto de partida"><strong>${esc(punto.nombre)}</strong></td>
      <td data-label="Acciones">
        ${puedeEditar ? `
          <button type="button" class="maestro-listado__btn-action" onclick="editarPuntoPartida('${esc(punto._id)}')">Editar</button>
        ` : ""}
        ${puedeEliminar ? `
          <button
            type="button"
            class="maestro-listado__btn-action maestro-listado__btn-action--delete"
            onclick="eliminarPuntoPartida('${esc(punto._id)}')"
          >Eliminar</button>
        ` : ""}
        ${puedeEditar || puedeEliminar ? "" : "—"}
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
    const puedeEditar = tienePermiso("ENTIDADES_CREAR") && puedeVerModulo("entidades");
    const puedeEliminar = tienePermiso("ENTIDADES_ELIMINAR");
    if (tabla) tabla.innerHTML = almacenesCache.length ? almacenesCache.map((almacen) => `<tr>
      <td>${esc(almacen.nombre)}</td><td>${esc(almacen.ubicacion)}</td>
      <td>${puedeEditar ? `<button type="button" class="maestro-listado__btn-action" onclick="editarAlmacen('${esc(almacen._id)}')">Editar</button>` : ""}
      ${puedeEliminar ? `<button type="button" class="maestro-listado__btn-action maestro-listado__btn-action--delete" onclick="eliminarAlmacen('${esc(almacen._id)}')">Eliminar</button>` : ""}
      ${puedeEditar || puedeEliminar ? "" : "—"}</td></tr>`).join("") : '<tr><td colspan="3">No hay almacenes registrados.</td></tr>';
  } catch (error) {
    if (tabla) tabla.innerHTML = `<tr><td colspan="3">${esc(error.message)}</td></tr>`;
  }
}

function editarAlmacen(id) {
  const almacen = almacenesCache.find((item) => item._id === id);
  if (!almacen) return alert("No se encontró el almacén. Actualice la tabla.");
  mostrarModulo("entidades");
  const formulario = document.getElementById("form-almacen");
  if (!formulario) return;

  almacenEditandoId = id;
  const nombre = formulario.elements.namedItem("almacen_nombre");
  nombre.value = almacen.nombre;
  formulario.elements.namedItem("almacen_ubicacion").value = almacen.ubicacion;
  formulario.elements.namedItem("btn-guardar-almacen").textContent = "ACTUALIZAR ALMACÉN";
  formulario.elements.namedItem("btn-cancelar-almacen").hidden = false;
  nombre.focus({ preventScroll: true });
  formulario.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function guardarAlmacen(event) {
  event.preventDefault();
  const formulario = event.currentTarget;
  const boton = formulario.elements.namedItem("btn-guardar-almacen");
  if (boton.disabled) return;
  const id = almacenEditandoId;
  const datos = {
    nombre: formulario.elements.namedItem("almacen_nombre").value.trim(),
    ubicacion: formulario.elements.namedItem("almacen_ubicacion").value.trim(),
  };
  boton.disabled = true;
  try {
    const resultado = await api(id ? `/api/almacenes/${id}` : "/api/almacenes", {
      method: id ? "PUT" : "POST", body: JSON.stringify(datos),
    });
    if (!formulario.isConnected) return;
    if (id) mostrarModulo("tabla-registros");
    else formulario.reset();
    alert(`✅ ${resultado.mensaje}`);
  } catch (error) {
    alert(`❌ ${error.message}`);
  } finally {
    boton.disabled = false;
  }
}

async function eliminarAlmacen(id) {
  if (!confirm("¿Eliminar este almacén?")) return;
  try {
    await api(`/api/almacenes/${id}`, { method: "DELETE" });
    await cargarAlmacenes();
  } catch (error) { alert(`❌ ${error.message}`); }
}


