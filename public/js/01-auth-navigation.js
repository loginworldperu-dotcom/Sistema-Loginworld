// ================================================================
// AUTENTICACIÓN
// ================================================================

async function ejecutarLogin(event) {
  event.preventDefault();

  const formulario = event.target;
  const formData = new FormData(formulario);
  const datos = Object.fromEntries(formData);
  const avisoError = document.getElementById("login-error");
  const boton = formulario.querySelector(".login-button");
  const textoBoton = boton?.textContent;

  if (avisoError) avisoError.hidden = true;
  if (boton) {
    boton.disabled = true;
    boton.setAttribute("aria-busy", "true");
    boton.textContent = "Ingresando…";
  }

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
    const mensaje = error?.message || "No se pudo iniciar sesión.";
    if (avisoError) {
      avisoError.textContent =
        mensaje === "Credenciales inválidas"
          ? "Correo o contraseña incorrectos. Revisa los datos e inténtalo de nuevo."
          : mensaje;
      avisoError.hidden = false;
    } else {
      alert(mensaje);
    }
  } finally {
    if (boton) {
      boton.disabled = false;
      boton.removeAttribute("aria-busy");
      boton.textContent = textoBoton;
    }
  }
}

// Muestra u oculta la contraseña en la pantalla de inicio de sesión.
function alternarPasswordLogin(boton) {
  const campo = document.getElementById("login_pass");
  if (!campo || !boton) return;

  const mostrar = campo.type === "password";
  campo.type = mostrar ? "text" : "password";
  boton.setAttribute("aria-pressed", String(mostrar));
  boton.setAttribute(
    "aria-label",
    mostrar ? "Ocultar contraseña" : "Mostrar contraseña"
  );
  campo.focus();
}

// Avisa si Bloq Mayús está activo mientras se escribe la contraseña.
function avisarMayusculasLogin(event) {
  const aviso = document.getElementById("login-mayusculas");
  if (!aviso) return;

  aviso.hidden = !(event && event.getModifierState?.("CapsLock"));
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

    // Tras recargar se vuelve al módulo en el que se estaba trabajando
    // (y se recupera su borrador; ver 33-form-drafts.js).
    const moduloRecordado = typeof moduloRecordadoTrasRecarga === "function"
      ? moduloRecordadoTrasRecarga()
      : null;
    mostrarModulo(moduloRecordado || moduloInicialUsuario(usuarioActual));

  } catch {
    sessionStorage.removeItem("loginworld_usuario");
    sessionStorage.removeItem("loginworld_token");
  }
});


// ================================================================
// DASHBOARD Y NAVEGACIÓN
// ================================================================

//Esta parte fue modificada//

// Íconos SVG del menú lateral (trazo uniforme, heredan el color del texto).
const ICONOS_NAVEGACION = {
  inicio: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
  servicios: '<path d="M2 6h12v10H2z"/><path d="M14 9h4l4 4v3h-8"/><circle cx="6.5" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/>',
  registros: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1"/>',
  cotizaciones: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  operaciones: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h8.5a3.5 3.5 0 0 0 0-7h-9a3.5 3.5 0 0 1 0-7H16"/>',
  finanzas: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  reportes: '<path d="M3 21h18"/><path d="M6 17v-6M11 17V6M16 17v-4M20 17V9"/>',
  auditoria: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
  ajustes: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  salir: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
};

function iconoNavegacion(nombre) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONOS_NAVEGACION[nombre] || ""}</svg>`;
}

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
            <span class="dashboard__nav-icon" aria-hidden="true">${iconoNavegacion("inicio")}</span>
            <span>Inicio</span>
          </button>

          <button type="button" class="dashboard__nav-btn" data-modulo="servicios" onclick="mostrarModulo('servicios', this)">
            <span class="dashboard__nav-icon" aria-hidden="true">${iconoNavegacion("servicios")}</span><span>Servicios</span>
          </button>

          <section class="dashboard__nav-group dashboard__nav-group--collapsible" data-nav-group>
            <button type="button" class="dashboard__nav-parent dashboard__nav-parent--button" aria-expanded="false" aria-controls="submenu-registros" onclick="toggleGrupoNavegacion('submenu-registros', this)">
              <span class="dashboard__nav-icon" aria-hidden="true">${iconoNavegacion("registros")}</span>
              <span>${usuario.rol === "VENDEDOR" ? "Clientes" : "Registros"}</span>
              <span class="dashboard__nav-chevron" aria-hidden="true">${iconoNavegacion("chevron")}</span>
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
            <span class="dashboard__nav-icon" aria-hidden="true">${iconoNavegacion("cotizaciones")}</span>
            <span>Cotizaciones</span>
          </button>

          <section class="dashboard__nav-group dashboard__nav-group--collapsible" data-nav-group>
            <button type="button" class="dashboard__nav-parent dashboard__nav-parent--button" aria-expanded="false" aria-controls="submenu-operaciones" onclick="toggleGrupoNavegacion('submenu-operaciones', this)">
              <span class="dashboard__nav-icon" aria-hidden="true">${iconoNavegacion("operaciones")}</span>
              <span>Operaciones</span>
              <span class="dashboard__nav-chevron" aria-hidden="true">${iconoNavegacion("chevron")}</span>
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
              <span class="dashboard__nav-icon" aria-hidden="true">${iconoNavegacion("finanzas")}</span>
              <span>Finanzas</span>
              <span class="dashboard__nav-chevron" aria-hidden="true">${iconoNavegacion("chevron")}</span>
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
              <button type="button" class="dashboard__nav-btn dashboard__nav-btn--child" data-modulo="bot-cobranza" onclick="mostrarModulo('bot-cobranza', this)"><span>Bot de cobranza</span></button>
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
              <span class="dashboard__nav-icon" aria-hidden="true">${iconoNavegacion("reportes")}</span>
              <span>BI / Reportes</span>
              <span class="dashboard__nav-chevron" aria-hidden="true">${iconoNavegacion("chevron")}</span>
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
            <span class="dashboard__nav-icon" aria-hidden="true">${iconoNavegacion("auditoria")}</span><span>Historial y auditoría</span>
          </button>
          <button
            class="dashboard__nav-btn"
            data-modulo="${usuario.rol === "DEVELOPER" ? "mantenimiento" : "usuarios"}"
            onclick="mostrarModulo('${usuario.rol === "DEVELOPER" ? "mantenimiento" : "usuarios"}', this)"
          >
            <span class="dashboard__nav-icon" aria-hidden="true">${iconoNavegacion("ajustes")}</span>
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

            <span class="dashboard__nav-icon" aria-hidden="true">${iconoNavegacion("salir")}</span>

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


const ICONOS_ENCABEZADO_MODULO = {
  inicio: '<path d="M3 11.5 12 4l9 7.5"></path><path d="M5.5 10v10h13V10"></path><path d="M9.5 20v-6h5v6"></path>',
  entidades: '<path d="M4 21V5a2 2 0 0 1 2-2h8v18"></path><path d="M14 9h4a2 2 0 0 1 2 2v10"></path><path d="M8 7h2M8 11h2M8 15h2M17 13h1M17 17h1M2 21h20"></path>',
  servicios: '<path d="M3 7h11v10H3z"></path><path d="M14 10h4l3 3v4h-7z"></path><circle cx="7" cy="18" r="2"></circle><circle cx="17" cy="18" r="2"></circle>',
  'tabla-registros': '<ellipse cx="12" cy="5" rx="8" ry="3"></ellipse><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5"></path><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"></path>',
  cotizaciones: '<path d="M6 3h9l3 3v15H6z"></path><path d="M15 3v4h4"></path><path d="M9 11h6M9 15h6"></path>',
  operaciones: '<path d="M3 7h11v10H3z"></path><path d="M14 10h4l3 3v4h-7z"></path><circle cx="7" cy="18" r="2"></circle><circle cx="17" cy="18" r="2"></circle>',
  'guias-remision': '<path d="M6 3h9l3 3v15H6z"></path><path d="M15 3v4h4"></path><path d="m9 14 2 2 4-5"></path>',
  preliquidacion: '<rect x="5" y="3" width="14" height="18" rx="2"></rect><path d="M8 7h8M8 11h2M14 11h2M8 15h2M14 15h2"></path>',
  finanzas: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"></path><path d="M9 8h6M9 12h6M9 16h3"></path>',
  cobros: '<path d="M4 7h15a2 2 0 0 1 2 2v10H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h13"></path><path d="M15 12h6v4h-6a2 2 0 0 1 0-4z"></path>',
  'pagos-proveedores': '<path d="M12 3v18M17 7.5c0-1.9-2.2-3.5-5-3.5S7 5.6 7 7.5 9.2 11 12 11s5 1.6 5 3.5-2.2 3.5-5 3.5-5-1.6-5-3.5"></path>',
  'bot-cobranza': '<rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="m3 7 9 6 9-6"></path>',
  'resumen-financiero': '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"></path>',
  bi: '<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"></path><path d="m4 6 6-3 6 4 5-5"></path>',
  'reportes-credito': '<rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="M3 10h18M7 15h4"></path>',
  auditoria: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path><path d="M3 3v5h5M12 7v5l3 2"></path>',
  mantenimiento: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M19 8v6M22 11h-6"></path>',
  usuarios: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M19 8v6M22 11h-6"></path>',
};

const TITULOS_ENCABEZADO_MODULO = {
  inicio: "Inicio",
  entidades: "Registrar entidad",
  servicios: "Servicios",
  "tabla-registros": "Base de datos de registros",
  cotizaciones: "Registro de cotización",
  operaciones: "Tracking de la operación",
  "guias-remision": "Guías de remisión",
  preliquidacion: "Preliquidación",
  finanzas: "Facturación",
  cobros: "Cobros",
  "pagos-proveedores": "Pagos a proveedores",
  "bot-cobranza": "Bot de cobranza",
  "resumen-financiero": "Resumen financiero",
  bi: "BI",
  "reportes-credito": "Reportes de venta a crédito",
  auditoria: "Historial y auditoría",
  mantenimiento: "Mantenimiento",
  usuarios: "Usuarios",
};

const LISTADOS_HISTORICOS_MODULO = {
  cotizaciones: ".cotizacion-history",
  operaciones: ".operacion-listado",
  "guias-remision": ".guia-listado",
  preliquidacion: ".preliquidacion-listado",
  finanzas: ".facturacion-listado",
};

function prepararListadoHistoricoMinimizado(area, modulo) {
  const selector = LISTADOS_HISTORICOS_MODULO[modulo];
  const listado = selector ? area.querySelector(selector) : null;
  if (!listado || listado.matches("details.module-listado-colapsable")) return;

  const encabezado = listado.querySelector(":scope > header");
  const titulo = encabezado?.querySelector("h2, h3, .history-card__title, .maestro-listado__title")
    ?.textContent.trim() || "Registros";
  const detalles = document.createElement("details");
  detalles.className = `${listado.className} module-listado-colapsable`;

  const resumen = document.createElement("summary");
  const nombre = document.createElement("span");
  nombre.textContent = `Historial: ${titulo}`;
  resumen.append(nombre);
  detalles.append(resumen);

  if (encabezado) {
    const acciones = document.createElement("div");
    acciones.className = "module-listado-colapsable__acciones";
    encabezado.querySelectorAll("button").forEach((boton) => acciones.append(boton));
    encabezado.remove();
    if (acciones.childElementCount) detalles.append(acciones);
  }

  while (listado.firstChild) detalles.append(listado.firstChild);
  listado.replaceWith(detalles);
  detalles.parentElement?.prepend(detalles);
  detalles.open = false;
}

function renderModuloConSeccionesAbiertas(area, renderizador, modulo = "") {
  const resultado = renderizador();
  prepararListadoHistoricoMinimizado(area, modulo);
  area.querySelectorAll("details:not(.module-listado-colapsable)").forEach((seccion) => {
    seccion.open = true;
  });

  const titulo = TITULOS_ENCABEZADO_MODULO[modulo] ||
    document.getElementById("titulo-modulo")?.textContent.trim();
  if (titulo) cambiarTitulo(titulo);

  if (titulo && !area.querySelector(".module-title-simple")) {
    const encabezado = document.createElement("header");
    encabezado.className = "module-title-simple";

    const grupo = document.createElement("div");
    grupo.className = "module-title-simple__heading";

    const icono = document.createElement("span");
    icono.className = "module-title-simple__icon";
    icono.setAttribute("aria-hidden", "true");
    icono.innerHTML = `<svg viewBox="0 0 24 24">${ICONOS_ENCABEZADO_MODULO[modulo] || ICONOS_ENCABEZADO_MODULO.servicios}</svg>`;

    const tituloVisible = document.createElement("h1");
    tituloVisible.textContent = titulo;
    grupo.append(icono, tituloVisible);
    encabezado.append(grupo);
    area.prepend(encabezado);
  }

  return resultado;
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
    return renderModuloConSeccionesAbiertas(area, () => resultado, nombre);
  }

  if (nombre === "entidades") {
    return renderModuloConSeccionesAbiertas(area, () => renderEntidades(area), nombre);
  }

  if (nombre === "servicios") {
    return renderModuloConSeccionesAbiertas(area, () => renderServicios(area), nombre);
  }

  if (nombre === "tabla-registros") {
    return renderModuloConSeccionesAbiertas(area, () => renderTablaRegistros(area), nombre);
  }

  if (nombre === "cotizaciones") {
    return renderModuloConSeccionesAbiertas(area, () => renderCotizaciones(area), nombre);
  }

  //Esta parte fue modificada//
  if (nombre === "operaciones") {
    return renderModuloConSeccionesAbiertas(area, () => renderOperaciones(area), nombre);
  }
  //Fin de parte modificada//

  if (nombre === "guias-remision") {
    return renderModuloConSeccionesAbiertas(area, () => renderGuiasRemision(area), nombre);
  }

  if (nombre === "preliquidacion") {
    return renderModuloConSeccionesAbiertas(area, () => renderPreliquidacion(area), nombre);
  }

  if (nombre === "finanzas") {
    return renderModuloConSeccionesAbiertas(area, () => renderFacturacion(area), nombre);
  }
  if (nombre === "cobros") {
    return renderModuloConSeccionesAbiertas(area, () => renderCobros(area), nombre);
  }
  if (nombre === "bot-cobranza") {
    return renderModuloConSeccionesAbiertas(area, () => renderBotCobranza(area), nombre);
  }
  if (nombre === 'pagos-proveedores') {
    return renderModuloConSeccionesAbiertas(area, () => renderPagosProveedores(area), nombre);
  }
  if (nombre === 'resumen-financiero') {
    return renderModuloConSeccionesAbiertas(area, () => renderResumenFinanciero(area), nombre);
  }

  if (nombre === "bi") {
    return renderModuloConSeccionesAbiertas(area, () => renderBI(area), nombre);
  }

  if (nombre === "reportes-credito") {
    return renderModuloConSeccionesAbiertas(area, () => renderReporteVentasCredito(area), nombre);
  }

  if (nombre === "auditoria") {
    return renderModuloConSeccionesAbiertas(area, () => renderAuditoria(area), nombre);
  }

  if (["mantenimiento", "usuarios"].includes(nombre)) {
    return renderModuloConSeccionesAbiertas(area, () => renderMantenimiento(area), nombre);
  }
}


