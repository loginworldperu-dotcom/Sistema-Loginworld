// ================================================================
// AUTENTICACIÓN
// ================================================================

async function ejecutarLogin(event) {
  event.preventDefault();

  const formData = new FormData(event.target);
  const datos = Object.fromEntries(formData);

  try {
    const resultado = await api("/api/login", {
      method: "POST",
      body: JSON.stringify(datos),
    });

    usuarioActual = resultado.usuario;

    sessionStorage.setItem(
      "loginworld_usuario",
      JSON.stringify(usuarioActual)
    );
    sessionStorage.setItem("loginworld_token", resultado.token);

    renderizarDashboard(usuarioActual);
    mostrarModulo(moduloInicialUsuario(usuarioActual));

  } catch (error) {
    alert("❌ " + error.message);
  }
}

function moduloInicialUsuario(usuario) {
  const correo = String(usuario?.email || "").trim().toLowerCase();
  return correo === "ventas@loginworldperu.com" && puedeVerModulo("cotizaciones")
    ? "cotizaciones"
    : "inicio";
}

function cerrarSesion() {
  if (typeof detenerAlertasOperaciones === "function") {
    detenerAlertasOperaciones();
  }
  sessionStorage.removeItem("loginworld_usuario");
  sessionStorage.removeItem("loginworld_token");
  location.reload();
}

window.addEventListener("DOMContentLoaded", async () => {
  const sesion = sessionStorage.getItem("loginworld_usuario");
  const token = sessionStorage.getItem("loginworld_token");

  if (!sesion || !token) {
    sessionStorage.removeItem("loginworld_usuario");
    sessionStorage.removeItem("loginworld_token");
    return;
  }

  try {
    JSON.parse(sesion);
    const resultado = await api("/api/me");
    usuarioActual = resultado.usuario;
    sessionStorage.setItem(
      "loginworld_usuario",
      JSON.stringify(usuarioActual)
    );

    renderizarDashboard(usuarioActual);

    mostrarModulo(moduloInicialUsuario(usuarioActual));

  } catch {
    sessionStorage.removeItem("loginworld_usuario");
    sessionStorage.removeItem("loginworld_token");
  }
});


// ================================================================
// DASHBOARD Y NAVEGACIÓN
// ================================================================

//Esta parte fue modificada//

function renderizarDashboard(usuario) {

  const body =
    document.getElementById(
      "body-principal"
    );

  if (!body) return;


  // =========================================================
  // GUARDAMOS LA PLANTILLA DE COTIZACIONES
  // =========================================================

  if (!templateCotizacionesHTML) {

    const templateCotizaciones =
      document.getElementById(
        "template-cotizaciones"
      );


    if (templateCotizaciones) {

      templateCotizacionesHTML =
        templateCotizaciones.innerHTML;

    }

  }


  // =========================================================
  // NOMBRE VISIBLE DEL USUARIO
  // =========================================================

  /*
  Por ahora usamos Jean Paul como nombre visible.

  Más adelante podemos agregar el campo "nombre"
  directamente al usuario en MongoDB para que
  cada usuario muestre automáticamente su nombre.
  */

  const nombreUsuario =
    usuario.nombre || "Jean Paul";


  // =========================================================
  // DASHBOARD
  // =========================================================

  body.innerHTML = `

    <div class="dashboard">


      <!-- ================================================= -->
      <!-- BOTÓN MENÚ MÓVIL -->
      <!-- ================================================= -->

      <button
        class="dashboard__toggle"
        type="button"
        onclick="toggleSidebar()"
        aria-label="Abrir menú de navegación"
        aria-controls="sidebar"
        aria-expanded="false"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16"></path>
        </svg>
      </button>


      <button
        id="sidebar-backdrop"
        class="dashboard__backdrop"
        type="button"
        onclick="cerrarSidebar()"
        aria-label="Cerrar menú de navegación"
        tabindex="-1"
      ></button>



      <!-- ================================================= -->
      <!-- SIDEBAR -->
      <!-- ================================================= -->

      <aside
        class="dashboard__sidebar"
        id="sidebar"
      >


        <!-- ================================================= -->
        <!-- LOGO / MARCA -->
        <!-- ================================================= -->

        <div class="dashboard__brand">


          <div class="dashboard__brand-lockup">

            <span class="dashboard__brand-mark" aria-hidden="true">
              LW
            </span>


            <div>

            <h2>
              LOGIN
              <span>
                WORLD
              </span>
            </h2>


            <small>
              Gestión Logística
            </small>

            </div>

          </div>


          <button
            type="button"
            class="dashboard__sidebar-close"
            onclick="cerrarSidebar()"
            aria-label="Cerrar menú"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m6 6 12 12M18 6 6 18"></path>
            </svg>
          </button>


        </div>



        <!-- ================================================= -->
        <!-- MENÚ -->
        <!-- ================================================= -->

        <nav class="dashboard__nav" aria-label="Navegación principal">

          <button
            class="dashboard__nav-btn"
            data-modulo="inicio"
            onclick="mostrarModulo('inicio', this)"
          >
            <span class="dashboard__nav-icon" aria-hidden="true">⌂</span>
            <span>Inicio</span>
          </button>

          <button type="button" class="dashboard__nav-btn" data-modulo="servicios" onclick="mostrarModulo('servicios', this)">
            <span class="dashboard__nav-icon" aria-hidden="true">▤</span><span>Servicios</span>
          </button>

          <section class="dashboard__nav-group dashboard__nav-group--collapsible" data-nav-group>
            <button type="button" class="dashboard__nav-parent dashboard__nav-parent--button" aria-expanded="false" aria-controls="submenu-registros" onclick="toggleGrupoNavegacion('submenu-registros', this)">
              <span class="dashboard__nav-icon" aria-hidden="true">▦</span>
              <span>${usuario.rol === "VENDEDOR" ? "Clientes" : "Registros"}</span>
              <span class="dashboard__nav-chevron" aria-hidden="true">⌄</span>
            </button>
            <div class="dashboard__submenu" id="submenu-registros" hidden>
              ${usuario.rol === "VENDEDOR" ? "" : `<button
                class="dashboard__nav-btn dashboard__nav-btn--child"
                data-modulo="entidades"
                onclick="mostrarModulo('entidades', this)"
              >
                <span>Registrar entidad</span>
              </button>`}
              <button
                class="dashboard__nav-btn dashboard__nav-btn--child"
                data-modulo="tabla-registros"
                onclick="mostrarModulo('tabla-registros', this)"
              >
                <span>${usuario.rol === "VENDEDOR" ? "Mis clientes" : "Base de datos de registros"}</span>
              </button>
            </div>
          </section>

          <button
            class="dashboard__nav-btn"
            data-modulo="cotizaciones"
            onclick="mostrarModulo('cotizaciones', this)"
          >
            <span class="dashboard__nav-icon" aria-hidden="true">◇</span>
            <span>Cotizaciones</span>
          </button>

          <section class="dashboard__nav-group dashboard__nav-group--collapsible" data-nav-group>
            <button type="button" class="dashboard__nav-parent dashboard__nav-parent--button" aria-expanded="false" aria-controls="submenu-operaciones" onclick="toggleGrupoNavegacion('submenu-operaciones', this)">
              <span class="dashboard__nav-icon" aria-hidden="true">⇄</span>
              <span>Operaciones</span>
              <span class="dashboard__nav-chevron" aria-hidden="true">⌄</span>
            </button>
            <div class="dashboard__submenu" id="submenu-operaciones" hidden>
              <button
                class="dashboard__nav-btn dashboard__nav-btn--child"
                data-modulo="operaciones"
                onclick="mostrarModulo('operaciones', this)"
              >
                <span>Tracking</span>
              </button>
              <button
                class="dashboard__nav-btn dashboard__nav-btn--child"
                data-modulo="guias-remision"
                onclick="mostrarModulo('guias-remision', this)"
              >
                <span>Guías de remisión</span>
              </button>
            </div>
          </section>

          <section class="dashboard__nav-group dashboard__nav-group--collapsible" data-nav-group>
            <button type="button" class="dashboard__nav-parent dashboard__nav-parent--button" aria-expanded="false" aria-controls="submenu-finanzas" onclick="toggleGrupoNavegacion('submenu-finanzas', this)">
              <span class="dashboard__nav-icon" aria-hidden="true">$</span>
              <span>Finanzas</span>
              <span class="dashboard__nav-chevron" aria-hidden="true">⌄</span>
            </button>
            <div class="dashboard__submenu" id="submenu-finanzas" hidden>
              <button
                class="dashboard__nav-btn dashboard__nav-btn--child"
                data-modulo="preliquidacion"
                onclick="mostrarModulo('preliquidacion', this)"
              >
                <span>Preliquidación</span>
              </button>
              <button
                class="dashboard__nav-btn dashboard__nav-btn--child"
                data-modulo="finanzas"
                onclick="mostrarModulo('finanzas', this)"
              >
                <span>Facturación</span>
              </button>
              <button type="button" class="dashboard__nav-btn dashboard__nav-btn--child" data-modulo="cobros" onclick="mostrarModulo('cobros', this)">
                <span>Cobros</span>
              </button>
              <button type="button" class="dashboard__nav-btn dashboard__nav-btn--child" data-modulo="pagos-proveedores" onclick="mostrarModulo('pagos-proveedores', this)"><span>Pagos a proveedores</span></button>
            </div>
          </section>

          <section class="dashboard__nav-group dashboard__nav-group--collapsible" data-nav-group>
            <button
              class="dashboard__nav-parent dashboard__nav-parent--button"
              type="button"
              aria-expanded="false"
              aria-controls="submenu-reportes"
              onclick="toggleGrupoNavegacion('submenu-reportes', this)"
            >
              <span class="dashboard__nav-icon" aria-hidden="true">▥</span>
              <span>BI / Reportes</span>
              <span class="dashboard__nav-chevron" aria-hidden="true">⌄</span>
            </button>
            <div class="dashboard__submenu" id="submenu-reportes" hidden>
              <button
                class="dashboard__nav-btn dashboard__nav-btn--child"
                data-modulo="bi"
                onclick="mostrarModulo('bi', this)"
              >
                <span>BI</span>
              </button>
              <button type="button" class="dashboard__nav-btn dashboard__nav-btn--child" data-modulo="resumen-financiero" onclick="mostrarModulo('resumen-financiero', this)"><span>Resumen financiero</span></button>
              <button
                class="dashboard__nav-btn dashboard__nav-btn--child"
                data-modulo="reportes-credito"
                onclick="mostrarModulo('reportes-credito', this)"
              >
                <span>Reportes de venta a crédito</span>
              </button>
            </div>
          </section>

          <button type="button" class="dashboard__nav-btn" data-modulo="auditoria" onclick="mostrarModulo('auditoria', this)">
            <span class="dashboard__nav-icon" aria-hidden="true">≡</span><span>Historial y auditoría</span>
          </button>
          <button
            class="dashboard__nav-btn"
            data-modulo="${usuario.rol === "DEVELOPER" ? "mantenimiento" : "usuarios"}"
            onclick="mostrarModulo('${usuario.rol === "DEVELOPER" ? "mantenimiento" : "usuarios"}', this)"
          >
            <span class="dashboard__nav-icon" aria-hidden="true">⚙</span>
            <span>${usuario.rol === "DEVELOPER" ? "Mantenimiento" : "Usuarios"}</span>
          </button>



          <!-- ================================================= -->
          <!-- CERRAR SESIÓN -->
          <!-- ================================================= -->

          <button
            class="
              dashboard__nav-btn
              dashboard__nav-btn--logout
            "
            type="button"
            onclick="cerrarSesion()"
          >

            <span class="dashboard__nav-icon">
              ↪
            </span>

            <span>
              Cerrar sesión
            </span>

          </button>


        </nav>


      </aside>



      <!-- ================================================= -->
      <!-- CONTENIDO PRINCIPAL -->
      <!-- ================================================= -->

      <main class="dashboard__content">


        <!-- ================================================= -->
        <!-- BARRA SUPERIOR -->
        <!-- ================================================= -->

        <header class="dashboard__top-bar">


          <!-- IZQUIERDA -->

          <div class="dashboard__top-title">

            <strong id="titulo-modulo">
              Panel de control
            </strong>

          </div>



          <!-- DERECHA -->

          <div class="dashboard__user-info">

            <div id="centro-alertas-operaciones" class="alertas-centro" hidden>
              <button
                id="boton-alertas-operaciones"
                type="button"
                class="alertas-boton"
                aria-label="Abrir alertas de Operaciones"
                aria-expanded="false"
                onclick="alternarPanelAlertasOperaciones(event)"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"></path>
                  <path d="M10 21h4"></path>
                </svg>
                <b id="contador-alertas-operaciones" hidden>0</b>
              </button>
              <section
                id="panel-alertas-operaciones"
                class="alertas-panel"
                aria-label="Alertas de Operaciones"
                hidden
              >
                <header>
                  <div><small>FLUJO OPERATIVO</small><strong>Alertas</strong></div>
                  <div class="alertas-panel__acciones">
                    <button
                      id="boton-sonido-alertas-operaciones"
                      type="button"
                      onclick="alternarSonidoAlertasOperaciones()"
                      aria-label="Silenciar alertas"
                      title="Silenciar alertas"
                    >🔊</button>
                    <button type="button" onclick="cargarAlertasOperaciones()" aria-label="Actualizar alertas" title="Actualizar alertas">↻</button>
                  </div>
                </header>
                <div id="lista-alertas-operaciones" class="alertas-panel__lista">
                  <p class="alertas-panel__vacio">Cargando alertas…</p>
                </div>
              </section>
            </div>


            <span class="dashboard__user-email">

              ${esc(
                usuario.email ||
                "Usuario"
              )}

            </span>


            <span class="dashboard__user-name">

              ${esc(
                nombreUsuario
              )}

            </span>


          </div>


        </header>



        <!-- ================================================= -->
        <!-- ÁREA DE TRABAJO -->
        <!-- ================================================= -->

        <section
          id="area-trabajo"
          class="dashboard__workspace"
        >
        </section>


      </main>


    </div>

  `;

  if (usuario.rol === "JEFE_OPERACIONES") {
    document.getElementById("submenu-registros")
      ?.closest("[data-nav-group]")
      ?.remove();
  }

  document
    .querySelectorAll(".dashboard__nav-btn[data-modulo]")
    .forEach((boton) => {
      if (!puedeVerModulo(boton.dataset.modulo)) boton.remove();
    });

  document.querySelectorAll("[data-nav-group]").forEach((grupo) => {
    const tieneOpciones = grupo.querySelector(
      ".dashboard__nav-btn[data-modulo]"
    );

    if (!tieneOpciones) grupo.remove();
  });

  // INICIO PROVISIONAL: acceso aislado, retirarlo junto con /provisional.
  if (usuario.rol === 'DEVELOPER') {
    const nav = document.querySelector('.dashboard__nav-btn[data-modulo="mantenimiento"]');
    api('/api/provisional/estado').then(() => {
      if (!nav?.isConnected || document.querySelector('[data-acceso-provisional]')) return;
      const acceso = document.createElement('button');
      acceso.type = 'button'; acceso.className = 'dashboard__nav-btn';
      acceso.dataset.accesoProvisional = 'true'; acceso.textContent = 'Eliminación provisional';
      acceso.addEventListener('click', () => { location.href = '/provisional/'; });
      nav.before(acceso);
    }).catch(() => {});
  }
  // FIN PROVISIONAL

  if (typeof inicializarAlertasOperaciones === "function") {
    inicializarAlertasOperaciones();
  }

}

//Fin de parte modificada//


function establecerSidebar(abierto) {
  const sidebar = document.getElementById("sidebar");
  const backdrop = document.getElementById("sidebar-backdrop");
  const toggle = document.querySelector(".dashboard__toggle");
  const esMovil = window.innerWidth <= 980;

  sidebar?.classList.toggle(
    "dashboard__sidebar--active",
    abierto
  );

  backdrop?.classList.toggle(
    "dashboard__backdrop--active",
    abierto && esMovil
  );

  toggle?.setAttribute(
    "aria-expanded",
    abierto ? "true" : "false"
  );

  document.body.classList.toggle(
    "dashboard-menu-open",
    abierto && esMovil
  );
}


function toggleSidebar() {
  const sidebar = document.getElementById("sidebar");
  establecerSidebar(
    !sidebar?.classList.contains("dashboard__sidebar--active")
  );
}


function cerrarSidebar() {
  establecerSidebar(false);
}


function toggleGrupoNavegacion(idSubmenu, boton) {
  const submenu = document.getElementById(idSubmenu);
  if (!submenu || !boton) return;

  const seAbrira = submenu.hidden;
  submenu.hidden = !seAbrira;
  boton.setAttribute("aria-expanded", String(seAbrira));
  boton.closest("[data-nav-group]")?.classList.toggle(
    "dashboard__nav-group--open",
    seAbrira
  );
}


function marcarModuloActivo(
  nombre,
  boton
) {

  document
    .querySelectorAll(
      ".dashboard__nav-btn"
    )
    .forEach((btn) => {

      btn.classList.toggle(
        "dashboard__nav-btn--active",
        btn.dataset.modulo === nombre
      );

    });

  document
    .querySelectorAll("[data-nav-group]")
    .forEach((grupo) => {
      grupo.classList.toggle(
        "dashboard__nav-group--active",
        Boolean(grupo.querySelector(`.dashboard__nav-btn[data-modulo="${nombre}"]`))
      );
    });


  if (boton) {

    boton.classList.add(
      "dashboard__nav-btn--active"
    );

  }

  const botonActivo = boton || document.querySelector(
    `.dashboard__nav-btn[data-modulo="${nombre}"]`
  );
  const submenu = botonActivo?.closest(".dashboard__submenu");

  if (submenu?.hidden) {
    const control = document.querySelector(
      `[aria-controls="${submenu.id}"]`
    );

    if (control) toggleGrupoNavegacion(submenu.id, control);
  }

}


function cerrarSidebarMovil() {

  const sidebar =
    document.getElementById(
      "sidebar"
    );


  if (
    sidebar &&
    window.innerWidth <= 980
  ) {
    cerrarSidebar();
  }

}


window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    cerrarRegistroRapido();
    cerrarSidebar();
  }
});


window.addEventListener("resize", () => {
  if (window.innerWidth > 980) {
    cerrarSidebar();
  }
});


function cambiarTitulo(titulo) {

  const nodo =
    document.getElementById(
      "titulo-modulo"
    );


  if (nodo) {

    nodo.textContent =
      titulo;

  }

}


function mostrarModulo(nombre, boton = null) {
  const area = document.getElementById("area-trabajo");

  if (!area) return;

  if (!puedeVerModulo(nombre)) {
    alert("No tiene permisos para acceder a este módulo.");
    return;
  }

  marcarModuloActivo(nombre, boton);
  cerrarSidebarMovil();

  if (nombre === "inicio") {
    const resultado = renderInicio(area);
    area
      .querySelectorAll('[onclick*="mostrarModulo"]')
      .forEach((acceso) => {
        const coincidencia = acceso.getAttribute("onclick")
          ?.match(/mostrarModulo\(['\"]([^'\"]+)/);
        if (coincidencia && !puedeVerModulo(coincidencia[1])) acceso.remove();
      });
    return resultado;
  }

  if (nombre === "entidades") {
    return renderEntidades(area);
  }

  if (nombre === "servicios") return renderServicios(area);

  if (nombre === "tabla-registros") {
    return renderTablaRegistros(area);
  }

  if (nombre === "cotizaciones") {
    return renderCotizaciones(area);
  }

  //Esta parte fue modificada//
  if (nombre === "operaciones") {
    return renderOperaciones(area);
  }
  //Fin de parte modificada//

  if (nombre === "guias-remision") {
    return renderGuiasRemision(area);
  }

  if (nombre === "preliquidacion") {
    return renderPreliquidacion(area);
  }

  if (nombre === "finanzas") {
    return renderFacturacion(area);
  }
  if (nombre === "cobros") return renderCobros(area);
  if (nombre === 'pagos-proveedores') return renderPagosProveedores(area);
  if (nombre === 'resumen-financiero') return renderResumenFinanciero(area);

  if (nombre === "bi") {
    return renderBI(area);
  }

  if (nombre === "reportes-credito") {
    return renderReporteVentasCredito(area);
  }

  if (nombre === "auditoria") return renderAuditoria(area);

  if (["mantenimiento", "usuarios"].includes(nombre)) {
    return renderMantenimiento(area);
  }
}


