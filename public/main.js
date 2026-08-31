// public/main.js

// ================================================================
// LOGIN WORLD - FRONTEND PRINCIPAL
// Entrega 1: Base transversal + Fase 1 (Cotizaciones)
// ================================================================

let usuarioActual = null;
let entidadesCache = [];
let solicitantesCotizacionCache = [];
let solicitanteCotizacionActivoIndex = -1;
let trabajadorEditandoId = null;
let solicitanteEditandoId = null;
let solicitantesRegistrosCache = [];

let cotizacionEditandoId = null;

//Esta parte pertenece a la carga de cotizaciones//
let cotizacionesOperacionCache = [];
let proveedoresOperacionCache = [];
let operacionEditandoId = null;
let operacionesPreliquidacionCache = [];
let preliquidacionesCache = [];
let preliquidacionEditandoId = null;
let resumenServiciosInicioCache = [];
let conductoresCache = [];
let unidadesCache = [];
let subproveedoresCache = [];
let proveedoresMaestrosCache = [];
let proveedorCatalogosOperacionActivoId = "";
let conductorEditandoId = null;
let unidadEditandoId = null;
//Fin de parte modificada//


//Esta parte fue modificada//
// Guardamos en memoria la plantilla HTML de Cotizaciones antes de que
// renderizarDashboard() reemplace el contenido del <body>.
let templateCotizacionesHTML = "";
//Fin de parte modificada//

const esc = (valor = "") => String(valor)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#039;");

function moneda(valor) {
  const numero = Number(valor || 0);

  return new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
    minimumFractionDigits: 2,
  }).format(numero);
}

function fechaCorta(valor) {
  if (!valor) return "---";

  return new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(valor));
}

async function api(url, opciones = {}) {
  const respuesta = await fetch(url, {
    ...opciones,
    headers: {
      "Content-Type": "application/json",
      ...(opciones.headers || {}),
    },
  });

  const contenido = await respuesta.json().catch(() => ({}));

  if (!respuesta.ok) {
    throw new Error(
      contenido.mensaje || "No fue posible completar la operación"
    );
  }

  return contenido;
}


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

    renderizarDashboard(usuarioActual);
    mostrarModulo("inicio");

  } catch (error) {
    alert("❌ " + error.message);
  }
}

function cerrarSesion() {
  sessionStorage.removeItem("loginworld_usuario");
  location.reload();
}

window.addEventListener("DOMContentLoaded", () => {
  const sesion = sessionStorage.getItem("loginworld_usuario");

  if (!sesion) return;

  try {
    usuarioActual = JSON.parse(sesion);

    renderizarDashboard(usuarioActual);

    mostrarModulo("inicio");

  } catch {
    sessionStorage.removeItem("loginworld_usuario");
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

        <nav class="dashboard__nav">


          <span class="dashboard__nav-label">
            GENERAL
          </span>


          <button
            class="dashboard__nav-btn"
            data-modulo="inicio"
            onclick="mostrarModulo('inicio', this)"
          >

            <span class="dashboard__nav-icon">
              ⌂
            </span>

            <span>
              Inicio
            </span>

          </button>



          <!-- ================================================= -->
          <!-- MAESTROS -->
          <!-- ================================================= -->

          <span class="dashboard__nav-label">
            MAESTROS
          </span>


          <button
            class="dashboard__nav-btn"
            data-modulo="entidades"
            onclick="mostrarModulo('entidades', this)"
          >

            <span class="dashboard__nav-icon">
              ▦
            </span>

            <span>
              Registros
            </span>

          </button>


          <!-- ================================================= -->
          <!-- TABLA DE REGISTROS -->
          <!-- ================================================= -->




           <button
           class="dashboard__nav-btn"
           data-modulo="tabla-registros"
           onclick="mostrarModulo('tabla-registros', this)"
           >

           <span class="dashboard__nav-icon">
              ▦
           </span>

           <span>
           Base de datos de registros
           </span>

           </button>

          <!-- ================================================= -->
          <!-- FLUJO OPERATIVO -->
          <!-- ================================================= -->

          <span class="dashboard__nav-label">
            FLUJO OPERATIVO
          </span>



          <!-- FASE 1 -->

          <button
            class="dashboard__nav-btn"
            data-modulo="cotizaciones"
            onclick="mostrarModulo('cotizaciones', this)"
          >

            <span class="dashboard__phase">
              1
            </span>

            <span>
              Cotizaciones
            </span>

          </button>



          <!-- FASE 2 -->

          <button
            class="dashboard__nav-btn"
            data-modulo="operaciones"
            onclick="mostrarModulo('operaciones', this)"
          >

            <span class="dashboard__phase">
              2
            </span>

            <span>
              Operaciones
            </span>

          </button>



          <!-- FASE 3 -->

          <button
            class="dashboard__nav-btn"
            data-modulo="preliquidacion"
            onclick="mostrarModulo('preliquidacion', this)"
          >

            <span class="dashboard__phase">
              3
            </span>

            <span>
              Preliquidación
            </span>

          </button>



          <!-- FASE 4 -->

          <button
            class="dashboard__nav-btn"
            data-modulo="finanzas"
            onclick="mostrarModulo('finanzas', this)"
          >

            <span class="dashboard__phase">
              4
            </span>

            <span>
              Facturación / Finanzas
            </span>

          </button>



          <!-- FASE 5 -->

          <button
            class="dashboard__nav-btn"
            data-modulo="bi"
            onclick="mostrarModulo('bi', this)"
          >

            <span class="dashboard__phase">
              5
            </span>

            <span>
              BI / Reportes
            </span>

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


  if (boton) {

    boton.classList.add(
      "dashboard__nav-btn--active"
    );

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

  marcarModuloActivo(nombre, boton);
  cerrarSidebarMovil();

  if (nombre === "inicio") {
    return renderInicio(area);
  }

  if (nombre === "entidades") {
    return renderEntidades(area);
  }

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

  if (nombre === "preliquidacion") {
    return renderPreliquidacion(area);
  }

  if (nombre === "finanzas") {
    return renderFasePendiente(
      area,
      4,
      "Facturación / Finanzas",
      "Facturación, cuentas por cobrar, cuentas por pagar y tesorería."
    );
  }

  if (nombre === "bi") {
    return renderFasePendiente(
      area,
      5,
      "BI / Reportes",
      "Indicadores y reportes construidos con la información de las fases anteriores."
    );
  }
}


//Esta parte fue modificada//

function renderInicio(area) {

  cambiarTitulo(
    "Panel de control"
  );


  const fechaInicio =
    new Intl.DateTimeFormat(
      "es-PE",
      {
        weekday: "long",
        day: "numeric",
        month: "long",
      }
    ).format(new Date());

  const fechaInicioVisible =
    fechaInicio.charAt(0).toUpperCase() +
    fechaInicio.slice(1);


  area.innerHTML = `

    <section class="home-dashboard">


      <!-- ================================================= -->
      <!-- BIENVENIDA -->
      <!-- ================================================= -->

      <div class="home-welcome">


        <div class="home-welcome__content">

          <div class="home-welcome__meta">

            <span class="home-welcome__eyebrow">
              <i aria-hidden="true"></i>
              CENTRO DE CONTROL LOGÍSTICO
            </span>

            <time datetime="${new Date().toISOString().slice(0, 10)}">
              ${esc(fechaInicioVisible)}
            </time>

          </div>


          <h1>
            Tu operación logística,
            <span>conectada de principio a fin.</span>
          </h1>


          <p>
            Cotiza, programa y controla cada servicio desde un solo lugar,
            con información clara para tomar mejores decisiones.
          </p>


          <div class="home-welcome__actions">


            <button
              type="button"
              class="home-btn home-btn--primary"
              onclick="mostrarModulo('cotizaciones')"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 5v14M5 12h14"></path>
              </svg>
              Nueva cotización
            </button>


            <button
              type="button"
              class="home-btn home-btn--secondary"
              onclick="mostrarModulo('operaciones')"
            >
              Ir a operaciones
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m9 18 6-6-6-6"></path>
              </svg>
            </button>


          </div>


          <div class="home-welcome__metrics" aria-label="Resumen del sistema">

            <span>
              <strong>05</strong>
              <small>Fases integradas</small>
            </span>

            <span>
              <strong>03</strong>
              <small>Módulos operativos</small>
            </span>

            <span>
              <strong>01</strong>
              <small>Base centralizada</small>
            </span>

          </div>


        </div>



        <div class="home-welcome__visual">


          <span class="home-visual-chip home-visual-chip--top">
            <i aria-hidden="true"></i>
            Flujo conectado
          </span>


          <div class="home-command-card">

            <div class="home-command-card__top">
              <span>ECOSISTEMA LOGIN WORLD</span>
              <i aria-hidden="true"></i>
            </div>

            <img
              src="/img/logo-empresa.png"
              alt="LoginWorld"
              class="home-command-card__logo"
            >

            <div class="home-command-card__route" aria-hidden="true">
              <span class="is-active"><b>01</b><small>Cotizar</small></span>
              <i></i>
              <span class="is-active"><b>02</b><small>Operar</small></span>
              <i></i>
              <span class="is-active"><b>03</b><small>Liquidar</small></span>
            </div>

          </div>


          <span class="home-visual-chip home-visual-chip--bottom">
            <b>●</b>
            Información centralizada
          </span>


        </div>


      </div>



      <!-- ================================================= -->
      <!-- CONTROL DE SERVICIOS -->
      <!-- ================================================= -->

      <section class="home-services" aria-labelledby="home-services-title">

        <header class="home-services__header">

          <div>
            <span class="home-services__eyebrow">
              CONTROL OPERATIVO
            </span>

            <h2 id="home-services-title">
              Resumen de servicios
            </h2>

            <p>
              Cotizaciones aceptadas que todavía requieren atención de Operaciones.
            </p>
          </div>


          <div class="home-services__actions">

            <label for="home-services-filter">
              Mostrar
            </label>

            <select
              id="home-services-filter"
              onchange="renderTablaResumenServiciosInicio()"
            >
              <option value="TODOS">Todos los servicios</option>
              <option value="HOY">Programados para hoy</option>
              <option value="PROXIMO">Próximos servicios</option>
              <option value="SIN_FECHA">Fecha por definir</option>
            </select>

            <button
              type="button"
              onclick="cargarResumenServiciosInicio()"
            >
              Actualizar
            </button>

          </div>

        </header>


        <div class="home-services__metrics" aria-label="Totales de servicios">

          <article>
            <span>Total activo</span>
            <strong id="home-services-total">—</strong>
          </article>

          <article class="home-services__metric--today">
            <span>Programados para hoy</span>
            <strong id="home-services-today">—</strong>
          </article>

          <article class="home-services__metric--next">
            <span>Próximos servicios</span>
            <strong id="home-services-next">—</strong>
          </article>

          <article class="home-services__metric--undefined">
            <span>Fecha por definir</span>
            <strong id="home-services-undefined">—</strong>
          </article>

        </div>


        <div class="home-services__table-wrap">

          <table class="home-services__table">

            <thead>
              <tr>
                <th>Programación</th>
                <th>Fecha y hora</th>
                <th>Orden de servicio</th>
                <th>Cotización</th>
                <th>Cliente</th>
                <th>Servicio</th>
                <th>Ruta</th>
                <th>Acción</th>
              </tr>
            </thead>

            <tbody id="home-services-body">
              <tr>
                <td colspan="8" class="home-services__empty">
                  Cargando servicios aceptados...
                </td>
              </tr>
            </tbody>

          </table>

        </div>

      </section>



      <!-- ================================================= -->
      <!-- ACCESOS PRINCIPALES -->
      <!-- ================================================= -->

      <div class="home-section-title">

        <div>

          <span>
            ACCESO RÁPIDO
          </span>

          <h2>
            Flujo operativo
          </h2>

        </div>


        <div class="home-section-title__actions">

          <button
            type="button"
            class="home-shortcut"
            onclick="mostrarModulo('entidades')"
          >
            <span>＋</span>
            Registros
          </button>

          <button
            type="button"
            class="home-shortcut"
            onclick="mostrarModulo('tabla-registros')"
          >
            <span>▦</span>
            Base de datos
          </button>

        </div>

      </div>



      <div class="home-modules">


        <!-- COTIZACIONES -->

        <button
          type="button"
          class="home-module-card home-module-card--ready"
          onclick="mostrarModulo('cotizaciones')"
        >

          <div class="home-module-card__number">
            01
          </div>


          <span class="home-module-card__status home-module-card__status--ready">
            Operativo
          </span>


          <div class="home-module-card__content">

            <h3>
              Cotizaciones
            </h3>

            <p>
              Crear y consultar solicitudes comerciales.
            </p>

          </div>


          <span class="home-module-card__arrow">
            →
          </span>

        </button>



        <!-- OPERACIONES -->

        <button
          type="button"
          class="home-module-card home-module-card--ready"
          onclick="mostrarModulo('operaciones')"
        >

          <div class="home-module-card__number">
            02
          </div>


          <span class="home-module-card__status home-module-card__status--ready">
            Operativo
          </span>


          <div class="home-module-card__content">

            <h3>
              Operaciones
            </h3>

            <p>
              Programar y dar seguimiento a cada servicio.
            </p>

          </div>


          <span class="home-module-card__arrow">
            →
          </span>

        </button>



        <!-- PRELIQUIDACIÓN -->

        <button
          type="button"
          class="home-module-card home-module-card--ready"
          onclick="mostrarModulo('preliquidacion')"
        >

          <div class="home-module-card__number">
            03
          </div>


          <span class="home-module-card__status home-module-card__status--ready">
            Operativo
          </span>


          <div class="home-module-card__content">

            <h3>
              Preliquidación
            </h3>

            <p>
              Contrastar lo cotizado con el servicio ejecutado.
            </p>

          </div>


          <span class="home-module-card__arrow">
            →
          </span>

        </button>



        <!-- FINANZAS -->

        <button
          type="button"
          class="home-module-card home-module-card--pending"
          onclick="mostrarModulo('finanzas')"
        >

          <div class="home-module-card__number">
            04
          </div>


          <span class="home-module-card__status">
            En preparación
          </span>


          <div class="home-module-card__content">

            <h3>
              Finanzas
            </h3>

            <p>
              Gestionar facturación, cobros, pagos y tesorería.
            </p>

          </div>


          <span class="home-module-card__arrow">
            →
          </span>

        </button>



        <!-- BI -->

        <button
          type="button"
          class="home-module-card home-module-card--pending"
          onclick="mostrarModulo('bi')"
        >

          <div class="home-module-card__number">
            05
          </div>


          <span class="home-module-card__status">
            En preparación
          </span>


          <div class="home-module-card__content">

            <h3>
              BI / Reportes
            </h3>

            <p>
              Convertir la operación en indicadores para decidir mejor.
            </p>

          </div>


          <span class="home-module-card__arrow">
            →
          </span>

        </button>


      </div>


    </section>

  `;

  cargarResumenServiciosInicio();

}

//Fin de parte modificada//


function claveFechaLocal(fecha) {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}


function datosFechaResumenServicio(cotizacion, operacion) {
  const inicioOperacion = operacion?.fechas?.inicio;

  if (inicioOperacion) {
    const fecha = new Date(inicioOperacion);

    if (!Number.isNaN(fecha.getTime())) {
      return {
        clave: claveFechaLocal(fecha),
        etiqueta: new Intl.DateTimeFormat("es-PE", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }).format(fecha),
      };
    }
  }

  const fechaCarga = cotizacion?.fechas?.carga;

  if (!fechaCarga) {
    return { clave: "", etiqueta: "Por definir" };
  }

  const clave = String(fechaCarga).slice(0, 10);
  const partes = clave.split("-").map(Number);

  if (
    partes.length !== 3 ||
    partes.some((parte) => !Number.isFinite(parte))
  ) {
    return { clave: "", etiqueta: "Por definir" };
  }

  const fechaLocal = new Date(
    partes[0],
    partes[1] - 1,
    partes[2]
  );
  const hora = cotizacion?.ruta?.hora_inicio || "";
  const fechaVisible = new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(fechaLocal);

  return {
    clave,
    etiqueta: hora ? `${fechaVisible} · ${hora}` : fechaVisible,
  };
}

function categoriaProgramacionServicio(claveFecha) {
  if (!claveFecha) {
    return "SIN_FECHA";
  }

  return claveFecha === claveFechaLocal(new Date())
    ? "HOY"
    : "PROXIMO";
}


function textoProgramacionServicio(categoria) {
  return {
    HOY: "Programado para hoy",
    PROXIMO: "Próximo servicio",
    SIN_FECHA: "Fecha por definir",
  }[categoria] || "Fecha por definir";
}


function idCotizacionOperacion(operacion) {
  return String(
    operacion?.cotizacion?._id ||
    operacion?.cotizacion ||
    ""
  );
}


function estadoOperacionFinalizado(estado) {
  return ["FINALIZADA", "CERRADA", "CANCELADA"].includes(
    String(estado || "").toUpperCase()
  );
}


function construirResumenServiciosInicio(cotizaciones, operaciones) {
  const operacionesPorCotizacion = new Map(
    operaciones.map((operacion) => [
      idCotizacionOperacion(operacion),
      operacion,
    ])
  );

  return cotizaciones
    .filter((cotizacion) => cotizacion.estado === "ACEPTADA")
    .map((cotizacion) => {
      const operacion = operacionesPorCotizacion.get(
        String(cotizacion._id)
      );

      if (operacion && estadoOperacionFinalizado(operacion.estado)) {
        return null;
      }

      const fecha = datosFechaResumenServicio(
        cotizacion,
        operacion
      );

      return {
        cotizacion,
        operacion,
        fecha,
        categoria: categoriaProgramacionServicio(fecha.clave),
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (!a.fecha.clave && !b.fecha.clave) return 0;
      if (!a.fecha.clave) return 1;
      if (!b.fecha.clave) return -1;
      return a.fecha.clave.localeCompare(b.fecha.clave);
    });
}


function actualizarMetricasResumenServiciosInicio() {
  const totales = resumenServiciosInicioCache.reduce(
    (acumulado, servicio) => {
      acumulado[servicio.categoria] += 1;
      return acumulado;
    },
    { HOY: 0, PROXIMO: 0, SIN_FECHA: 0 }
  );

  const valores = {
    "home-services-total": resumenServiciosInicioCache.length,
    "home-services-today": totales.HOY,
    "home-services-next": totales.PROXIMO,
    "home-services-undefined": totales.SIN_FECHA,
  };

  Object.entries(valores).forEach(([id, valor]) => {
    const elemento = document.getElementById(id);
    if (elemento) elemento.textContent = String(valor);
  });
}


function renderTablaResumenServiciosInicio() {
  const cuerpo = document.getElementById("home-services-body");
  const filtro = document.getElementById("home-services-filter")
    ?.value || "TODOS";

  if (!cuerpo) return;

  const servicios = resumenServiciosInicioCache.filter(
    (servicio) =>
      filtro === "TODOS" || servicio.categoria === filtro
  );

  if (!servicios.length) {
    cuerpo.innerHTML = `
      <tr>
        <td colspan="8" class="home-services__empty">
          No hay servicios aceptados en esta categoría.
        </td>
      </tr>
    `;
    return;
  }

  cuerpo.innerHTML = servicios.map((servicio) => {
    const cotizacion = servicio.cotizacion;
    const cliente = cotizacion.cliente || {};
    const tipoServicio =
      cotizacion.servicio?.tipo_servicio ||
      cotizacion.servicio?.tipo_carga ||
      "Servicio logístico";
    const ruta = [
      cotizacion.ruta?.punto_inicio,
      cotizacion.ruta?.punto_final,
    ].filter(Boolean).join(" → ") || "Por definir";

    return `
      <tr>
        <td>
          <span class="home-services__status home-services__status--${servicio.categoria.toLowerCase()}">
            ${esc(textoProgramacionServicio(servicio.categoria))}
          </span>
        </td>
        <td><strong>${esc(servicio.fecha.etiqueta)}</strong></td>
        <td>${esc(cotizacion.numero_orden_servicio || "—")}</td>
        <td>${esc(cotizacion.numero_cotizacion || "—")}</td>
        <td>${esc(cliente.razon_social || "Cliente sin identificar")}</td>
        <td>${esc(tipoServicio.replaceAll("_", " "))}</td>
        <td>${esc(ruta)}</td>
        <td>
          <button
            type="button"
            class="home-services__manage"
            onclick="mostrarModulo('operaciones')"
          >
            Gestionar
          </button>
        </td>
      </tr>
    `;
  }).join("");
}


async function cargarResumenServiciosInicio() {
  const cuerpo = document.getElementById("home-services-body");

  if (!cuerpo) return;

  cuerpo.innerHTML = `
    <tr>
      <td colspan="8" class="home-services__empty">
        Cargando servicios aceptados...
      </td>
    </tr>
  `;

  try {
    const [cotizaciones, operaciones] = await Promise.all([
      api("/api/cotizaciones"),
      api("/api/operaciones"),
    ]);

    resumenServiciosInicioCache = construirResumenServiciosInicio(
      cotizaciones,
      operaciones
    );

    actualizarMetricasResumenServiciosInicio();
    renderTablaResumenServiciosInicio();
  } catch (error) {
    cuerpo.innerHTML = `
      <tr>
        <td colspan="8" class="home-services__empty home-services__empty--error">
          No fue posible cargar el resumen de servicios.
        </td>
      </tr>
    `;
    console.error("Error al cargar el resumen de servicios:", error);
  }
}


// ================================================================
// FASE 3 - PRELIQUIDACIÓN
// ================================================================

function renderPreliquidacion(area) {
  cambiarTitulo("Fase 3 — Preliquidación");
  preliquidacionEditandoId = null;

  area.innerHTML = `
    <section class="module-page preliquidacion-page">

      <header class="module-header preliquidacion-hero">
        <div class="preliquidacion-hero__heading">
          <div class="preliquidacion-hero__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M4 5h16v14H4z"></path>
              <path d="M8 9h8M8 13h3M15 13h1M8 16h3M15 16h1"></path>
            </svg>
          </div>

          <div>
            <span class="module-header__phase">
              FASE 3 · CONTROL ECONÓMICO
            </span>
            <h1>Preliquidación del servicio</h1>
            <p>
              Compara los valores cotizados con los ajustes de la operación
              y determina el resultado económico final.
            </p>
          </div>
        </div>

        <div class="preliquidacion-hero__badges">
          <span>Operaciones finalizadas</span>
          <span>Rentabilidad final</span>
        </div>
      </header>

      <nav class="preliquidacion-flujo" aria-label="Flujo de preliquidación">
        <span class="preliquidacion-flujo__item preliquidacion-flujo__item--active">
          <i aria-hidden="true"></i>
          <span><b>Operación</b><small>Datos heredados</small></span>
        </span>
        <span class="preliquidacion-flujo__item">
          <i aria-hidden="true"></i>
          <span><b>Ajustes</b><small>Cargos y descuentos</small></span>
        </span>
        <span class="preliquidacion-flujo__item">
          <i aria-hidden="true"></i>
          <span><b>Resultado</b><small>Venta, costo y margen</small></span>
        </span>
        <span class="preliquidacion-flujo__item">
          <i aria-hidden="true"></i>
          <span><b>Revisión</b><small>Estado final</small></span>
        </span>
      </nav>

      <form
        id="form-preliquidacion"
        class="maestro-form preliquidacion-form"
        onsubmit="guardarPreliquidacion(event)"
      >

        <details class="operacion-bloque" open>
          <summary>
            <span>Operación vinculada</span>
            <small>Seleccione una operación finalizada</small>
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
                <small class="preliquidacion-field-help">
                  Solo se muestran operaciones finalizadas que aún no fueron preliquidadas.
                </small>
              </div>

              <div class="maestro-form__field-group">
                <label class="maestro-form__label" for="pre_estado">
                  Estado de revisión
                </label>
                <select id="pre_estado" class="maestro-form__select">
                                   <option value="PENDIENTE">Pendiente de revisión</option>
                  <option value="OBSERVADA">Observada</option>
                  <option value="APROBADA">Aprobada</option>
                </select>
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
              ${datoPreliquidacionHtml("Incidencias", "pre_dato_incidencias")}
            </div>
          </div>
        </details>

        <details class="operacion-bloque" open>
          <summary>
            <span>Ajustes económicos</span>
            <small>Adicionales, descuentos y penalidades</small>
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
            <small>Totales sin IGV para la revisión operativa</small>
          </summary>

          <div class="operacion-bloque__contenido">
            <div class="preliquidacion-resumen">
              <article class="preliquidacion-resumen__card">
                <span>Venta cotizada</span>
                <strong id="pre_venta_base" data-valor="0">S/ 0.00</strong>
                <small id="pre_resumen_ajustes_cliente">Sin ajustes</small>
              </article>

              <article class="preliquidacion-resumen__card">
                <span>Costo cotizado</span>
                <strong id="pre_costo_base" data-valor="0">S/ 0.00</strong>
                <small id="pre_resumen_ajustes_proveedor">Sin ajustes</small>
              </article>

              <article class="preliquidacion-resumen__card preliquidacion-resumen__card--final">
                <span>Venta final</span>
                <strong id="pre_venta_final">S/ 0.00</strong>
                <small>Total facturable antes de impuestos</small>
              </article>

              <article class="preliquidacion-resumen__card preliquidacion-resumen__card--final">
                <span>Costo final</span>
                <strong id="pre_costo_final">S/ 0.00</strong>
                <small>Total por pagar antes de impuestos</small>
              </article>

              <article class="preliquidacion-resumen__card preliquidacion-resumen__card--margen">
                <span>Utilidad final</span>
                <strong id="pre_utilidad_final">S/ 0.00</strong>
                <small id="pre_margen_final">Margen 0.00%</small>
              </article>
            </div>

            <div class="maestro-form__field-group preliquidacion-observaciones">
              <label class="maestro-form__label" for="pre_observaciones">
                Observaciones de revisión
              </label>
              <textarea
                id="pre_observaciones"
                class="maestro-form__input"
                rows="4"
                placeholder="Detalle sustentos, observaciones o condiciones de aprobación"
              ></textarea>
            </div>
          </div>
        </details>

        <footer class="preliquidacion-form__actions">
          <div>
            <strong id="pre_form_titulo">Nueva preliquidación</strong>
            <small>Los importes serán recalculados por el servidor antes de guardarse.</small>
          </div>

          <button
            id="btn-cancelar-preliquidacion"
            type="button"
            class="button-refresh"
            onclick="cancelarEdicionPreliquidacion()"
            style="display:none"
          >
            Cancelar edición
          </button>

          <button
            id="btn-guardar-preliquidacion"
            type="submit"
            class="maestro-form__btn-submit"
          >
            GUARDAR PRELIQUIDACIÓN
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
          placeholder="Ej. Horas extras"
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
          onchange="recalcularPreliquidacion()"
        >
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
      }
    });

  const ventaFinal = Math.max(
    0,
    ventaBase + cargosCliente - descuentosCliente
  );
  const costoFinal = Math.max(
    0,
    costoBase + cargosProveedor - descuentosProveedor
  );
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
  const costo = Number(cotizacion.valores?.proveedor?.subtotal || 0);

  return {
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

  recalcularPreliquidacion();
}

function seleccionarOperacionPreliquidacion() {
  const id = document.getElementById("pre_operacion")?.value;
  const operacion = operacionesPreliquidacionCache.find(
    (item) => item._id === id
  );

  if (!operacion) {
    mostrarDatosBasePreliquidacion();
    return;
  }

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
        <td>${esc(preliquidacion.proveedor?.razon_social || "---")}</td>
        <td>${moneda(preliquidacion.resumen?.venta_final)}</td>
        <td>${moneda(preliquidacion.resumen?.costo_final)}</td>
        <td class="${Number(preliquidacion.resumen?.utilidad_final || 0) < 0 ? "preliquidacion-valor--negativo" : ""}">
          ${moneda(preliquidacion.resumen?.utilidad_final)}
        </td>
        <td>
          <span class="preliquidacion-estado preliquidacion-estado--${String(preliquidacion.estado || "BORRADOR").toLowerCase()}">
            ${esc(textoEstadoPreliquidacion(preliquidacion.estado))}
          </span>
        </td>
        <td>
          <button
            type="button"
            class="maestro-listado__btn-action"
            onclick="editarPreliquidacion('${preliquidacion._id}')"
          >
            Editar
          </button>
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
      ? operaciones
      : [];
    preliquidacionesCache = Array.isArray(preliquidaciones)
      ? preliquidaciones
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
    alert("Seleccione una operación finalizada.");
    return;
  }

  if (!usuarioActual?.id) {
    alert("La sesión no contiene un usuario válido.");
    return;
  }

  const datos = {
    operacion,
    responsable: usuarioActual.id,
    estado: document.getElementById("pre_estado")?.value || "BORRADOR",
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

    const selector = document.getElementById("pre_operacion");
    const operacionId =
      preliquidacion.operacion?._id || preliquidacion.operacion || "";
    const orden = preliquidacion.datos_base?.numero_orden_servicio || "Sin orden";

    if (selector) {
      selector.innerHTML = `<option value="${operacionId}">${esc(orden)}</option>`;
      selector.value = operacionId;
      selector.disabled = true;
    }

    const datosBaseActualizados = {
      ...(preliquidacion.datos_base || {}),
      incidencias: Array.isArray(preliquidacion.operacion?.incidencias)
        ? preliquidacion.operacion.incidencias.length
        : Number(preliquidacion.datos_base?.incidencias || 0),
    };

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
      preliquidacion.estado || "BORRADOR";
    document.getElementById("pre_observaciones").value =
      preliquidacion.observaciones || "";

    const titulo = document.getElementById("pre_form_titulo");
    if (titulo) titulo.textContent = `Editando ${orden}`;

    const cancelar = document.getElementById("btn-cancelar-preliquidacion");
    if (cancelar) cancelar.style.display = "inline-flex";

    const guardar = document.getElementById("btn-guardar-preliquidacion");
    const agregar = document.getElementById("btn-agregar-ajuste-preliquidacion");

    if (guardar) guardar.style.display = "inline-flex";
    if (agregar) agregar.style.display = "inline-flex";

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


function renderFasePendiente(
  area,
  numero,
  titulo,
  descripcion
) {

  cambiarTitulo(
    `Fase ${numero} — ${titulo}`
  );


  area.innerHTML = `

    <div class="phase-placeholder">

      <span class="phase-placeholder__number">
        ${numero}
      </span>

      <span class="eyebrow">
        FASE ${numero}
      </span>

      <h1>
        ${esc(titulo)}
      </h1>

      <p>
        ${esc(descripcion)}
      </p>

      <div class="phase-placeholder__status">

        Pendiente de diseño funcional
        antes de programar

      </div>

    </div>
  `;

}
// ================================================================
// MAESTRO DE ENTIDADES
// ================================================================


function renderEntidades(area) {


  trabajadorEditandoId = null;
  solicitanteEditandoId = null;
  conductorEditandoId = null;
  unidadEditandoId = null;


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
                    )
                  "
                  required
                >


                <button
                  type="button"
                  onclick="consultarSunat()"
                  class="maestro-form__btn-search"
                >
                  BUSCAR
                </button>


              </div>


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



            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Días de Crédito
              </label>

              <input
                type="number"
                id="ent_credito"
                class="maestro-form__input"
                value="0"
                min="0"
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
                DNI
              </label>
              <input
                type="text"
                id="sol_dni"
                class="maestro-form__input"
                maxlength="8"
                minlength="8"
                inputmode="numeric"
                pattern="[0-9]{8}"
                oninput="this.value = this.value.replace(/[^0-9]/g, '')"
                required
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

    ${renderFormulariosTransporte()}
  `;


  cargarClientesSolicitanteFormulario();
  cargarProveedoresMaestros();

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

function renderTablaRegistros(area) {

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
                Clientes, proveedores y subproveedores registrados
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
                    <th>Tipo</th>
                    <th>Dirección fiscal</th>
                    <th>Acciones</th>
                </tr>
            </thead>

            <tbody id="tabla-entidades-body">
                <tr>
                    <td colspan="5">
                        Cargando...
                    </td>
                </tr>
            </tbody>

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

${renderTablasTransporte()}
    `;




    // LLAMADA A CARGA DE DATOS DE TABLA REGISTROS

    cargarTablaEntidades();
    cargarTrabajadores();
    cargarSolicitantes();
    cargarConductoresMaestro();
    cargarUnidadesMaestro();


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

    return alert(

      "Seleccione si la entidad es " +
      "Cliente, Proveedor o ambos."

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

    dias_credito:
      Number(
        document
          .getElementById("ent_credito")
          .value || 0
      ),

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


// REGISTRO DE TRABAJADORES

async function guardarTrabajador(event) {

    event.preventDefault();

    const idEdicion = trabajadorEditandoId;

    const trabajador = {
        nombres_completos:
            document.getElementById("trab_nombres").value,

        dni:
            document.getElementById("trab_dni").value,

        cargo:
            document.getElementById("trab_cargo").value,

        correo:
            document.getElementById("trab_correo").value,

        telefono:
            document.getElementById("trab_telefono").value
    };

    try {

        const respuesta = await fetch(
            idEdicion
                ? `/api/trabajadores/${idEdicion}`
                : "/api/trabajadores",
            {
                method:
                    idEdicion ? "PUT" : "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body:
                    JSON.stringify(trabajador)
            }
        );

        const data = await respuesta.json();

        if (!respuesta.ok) {

            throw new Error(
                data.mensaje ||
                `Error al ${
                    idEdicion
                        ? "actualizar"
                        : "registrar"
                } trabajador`
            );

        }

        alert(
            idEdicion
                ? "Trabajador actualizado correctamente"
                : "Trabajador registrado correctamente"
        );

        document
            .getElementById("form-trabajador")
            .reset();

        trabajadorEditandoId = null;

        const botonGuardar =
            document.getElementById(
                "btn-guardar-trabajador"
            );

        if (botonGuardar) {
            botonGuardar.textContent =
                "GUARDAR TRABAJADOR";
        }

        if (idEdicion) {
            mostrarModulo("tabla-registros");
        }

    } catch (error) {

        console.error("Error:", error);

        alert(error.message);

    }

}


// ================================================================
// REGISTRO DE SOLICITANTES VINCULADOS A CLIENTES
// ================================================================

async function cargarClientesSolicitanteFormulario(
  valorSeleccionado = ""
) {
  const selector =
    document.getElementById("sol_cliente");

  if (!selector) return;

  try {
    const clientes = await api(
      "/api/entidades?tipo=CLIENTE"
    );

    const valorFinal =
      valorSeleccionado || selector.value;

    selector.innerHTML = `
      <option value="">Seleccione una razón social</option>
      ${clientes
        .map((cliente) => `
          <option value="${esc(cliente._id)}">
            ${esc(cliente.documento)} · ${esc(cliente.razon_social)}
          </option>
        `)
        .join("")}
    `;

    selector.value = valorFinal;
  } catch (error) {
    selector.innerHTML = `
      <option value="">No se pudieron cargar los clientes</option>
    `;
    console.error(
      "Error cargando clientes para solicitantes:",
      error
    );
  }
}


async function guardarSolicitante(event) {
  event.preventDefault();

  const datos = {
    cliente:
      document.getElementById("sol_cliente")?.value || "",
    nombre:
      document.getElementById("sol_nombre")?.value.trim() || "",
    dni:
      document.getElementById("sol_dni")?.value.trim() || "",
    telefono:
      document.getElementById("sol_telefono")?.value.trim() || "",
    correo:
      document.getElementById("sol_correo")?.value.trim() || ""
  };

  try {
    const idEdicion = solicitanteEditandoId;

    const resultado = await api(
      idEdicion
        ? `/api/solicitantes/${idEdicion}`
        : "/api/solicitantes",
      {
        method: idEdicion ? "PUT" : "POST",
        body: JSON.stringify(datos)
      }
    );

    alert(
      `✅ ${resultado.mensaje || "Solicitante guardado correctamente"}`
    );

    document
      .getElementById("form-solicitante")
      ?.reset();

    solicitanteEditandoId = null;

    const boton =
      document.getElementById("btn-guardar-solicitante");

    if (boton) {
      boton.textContent = "GUARDAR SOLICITANTE";
    }

    if (idEdicion) {
      mostrarModulo("tabla-registros");
    }
  } catch (error) {
    alert("❌ " + error.message);
  }
}


function renderFilasSolicitantes(solicitantes) {
  const tabla =
    document.getElementById("tabla-solicitantes");

  if (!tabla) return;

  if (!solicitantes.length) {
    tabla.innerHTML = `
      <tr>
        <td colspan="6" class="table-empty">
          No hay solicitantes registrados para mostrar.
        </td>
      </tr>
    `;
    return;
  }

  tabla.innerHTML = solicitantes
    .map((solicitante) => {
      const cliente = solicitante.cliente || {};

      return `
        <tr>
          <td>
            <b>${esc(cliente.razon_social || "Sin razón social")}</b>
            <small class="tabla-registro__detalle">
              ${esc(cliente.documento || "")}
            </small>
          </td>
          <td>${esc(solicitante.nombre)}</td>
          <td>${esc(solicitante.dni)}</td>
          <td>${esc(solicitante.telefono)}</td>
          <td>${esc(solicitante.correo)}</td>
          <td class="acciones-tabla">
            <button
              type="button"
              class="btn-editar"
              title="Editar solicitante"
              onclick="editarSolicitante('${esc(solicitante._id)}')"
            >
              ✏️
            </button>
            <button
              type="button"
              class="btn-eliminar"
              title="Eliminar solicitante"
              onclick="eliminarSolicitante('${esc(solicitante._id)}')"
            >
              🗑
            </button>
          </td>
        </tr>
      `;
    })
    .join("");
}


async function cargarSolicitantes() {
  const tabla =
    document.getElementById("tabla-solicitantes");

  if (!tabla) return;

  tabla.innerHTML = `
    <tr>
      <td colspan="6" class="table-empty">Cargando...</td>
    </tr>
  `;

  try {
    const solicitantes = await api("/api/solicitantes");

    solicitantesRegistrosCache =
      Array.isArray(solicitantes)
        ? solicitantes
        : [];

    filtrarTablaSolicitantes();
  } catch (error) {
    tabla.innerHTML = `
      <tr>
        <td colspan="6" class="table-empty">
          ${esc(error.message)}
        </td>
      </tr>
    `;
  }
}


function filtrarTablaSolicitantes() {
  const busqueda = normalizarTextoCotizacion(
    document.getElementById("buscar-solicitantes")?.value || ""
  );

  const filtrados = solicitantesRegistrosCache.filter(
    (solicitante) => {
      const cliente = solicitante.cliente || {};
      const textoBusqueda = normalizarTextoCotizacion(
        [
          cliente.razon_social,
          cliente.documento,
          solicitante.nombre,
          solicitante.dni,
          solicitante.telefono,
          solicitante.correo
        ].filter(Boolean).join(" ")
      );

      return textoBusqueda.includes(busqueda);
    }
  );

  renderFilasSolicitantes(filtrados);
}


async function editarSolicitante(id) {
  try {
    const solicitante = await api(
      `/api/solicitantes/${id}`
    );

    mostrarModulo("entidades");
    solicitanteEditandoId = solicitante._id;

    const clienteId =
      solicitante.cliente?._id ||
      solicitante.cliente ||
      "";

    await cargarClientesSolicitanteFormulario(clienteId);

    document.getElementById("sol_nombre").value =
      solicitante.nombre || "";
    document.getElementById("sol_dni").value =
      solicitante.dni || "";
    document.getElementById("sol_telefono").value =
      solicitante.telefono || "";
    document.getElementById("sol_correo").value =
      solicitante.correo || "";

    const boton =
      document.getElementById("btn-guardar-solicitante");

    if (boton) {
      boton.textContent = "ACTUALIZAR SOLICITANTE";
    }

    document
      .getElementById("registro-solicitante")
      ?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
  } catch (error) {
    alert("❌ " + error.message);
  }
}


async function eliminarSolicitante(id) {
  if (!confirm("¿Deseas eliminar este solicitante?")) {
    return;
  }

  try {
    const resultado = await api(
      `/api/solicitantes/${id}`,
      { method: "DELETE" }
    );

    alert(`✅ ${resultado.mensaje}`);
    await cargarSolicitantes();
  } catch (error) {
    alert("❌ " + error.message);
  }
}






// TABLA ENTIDADES

async function cargarTablaEntidades() {

  const tbody =
    document.getElementById(
      "tabla-entidades-body"
    );


  if (!tbody) return;


  try {

    entidadesCache =
      await api(
        "/api/entidades"
      );


    if (!entidadesCache.length) {

      tbody.innerHTML = `

        <tr>

          <td
            colspan="5"
            style="text-align:center"
          >

            No hay entidades registradas.

          </td>

        </tr>
      `;

      return;

    }


    tbody.innerHTML =
      entidadesCache
        .map(
          (ent) => `

            <tr class="maestro-listado__row">


              <td data-label="Documento">

                <strong>
                  ${esc(ent.documento)}
                </strong>

              </td>


              <td data-label="Razón Social">

                ${esc(
                  ent.razon_social
                )}

              </td>


              <td data-label="Tipo">

                ${
                  (ent.tipo || [])
                    .map(
                      (t) => `

                        <span
                          class="
                            maestro-listado__badge
                            maestro-listado__badge--${t.toLowerCase()}
                          "
                        >
                          ${esc(t)}
                        </span>

                      `
                    )
                    .join(" ")
                }

              </td>


              <td data-label="Dirección">

                ${esc(
                  ent.direccion_fiscal ||
                  "---"
                )}

              </td>


              <td data-label="Acciones">

                <button
                  class="
                    maestro-listado__btn-action
                    maestro-listado__btn-action--delete
                  "
                  onclick="
                    eliminarEntidad(
                      '${ent._id}'
                    )
                  "
                >
                  Eliminar
                </button>

              </td>


            </tr>

          `
        )
        .join("");


  } catch (error) {

    tbody.innerHTML = `

      <tr>

        <td
          colspan="5"
          style="
            text-align:center;
            color:#b91c1c
          "
        >

          ${esc(
            error.message
          )}

        </td>

      </tr>
    `;

  }

}


async function eliminarEntidad(id) {

  if (
    !confirm(
      "¿Eliminar esta entidad? " +
      "Esta acción no debería usarse " +
      "cuando la entidad ya tenga " +
      "movimientos asociados."
    )
  ) {

    return;

  }


  try {

    await api(
      `/api/entidades/${id}`,
      {
        method:
          "DELETE",
      }
    );


    cargarTablaEntidades();


  } catch (error) {

    alert(
      "❌ " +
      error.message
    );

  }

}


function consultarSunat() {

  const doc =
    document
      .getElementById(
        "ent_doc"
      )
      ?.value || "";


  if (
    doc.length !== 11
  ) {

    return alert(
      "Ingrese un RUC de 11 dígitos."
    );

  }


  alert(

    "La integración SUNAT todavía " +
    "no está implementada. " +
    "El botón se mantiene como punto " +
    "de integración futura."

  );

}

async function cargarTrabajadores() {

    const tabla = document.getElementById("tabla-trabajadores");

    if (!tabla) return;


    try {

        const respuesta = await fetch("/api/trabajadores");

        const trabajadores = await respuesta.json();


        tabla.innerHTML = "";


        trabajadores.forEach(trabajador => {


            tabla.innerHTML += `

                <tr>

                    <td>
                        ${trabajador.nombres_completos}
                    </td>


                    <td>
                        ${trabajador.dni}
                    </td>


                    <td>
                        ${trabajador.cargo}
                    </td>


                    <td>
                        ${trabajador.correo}
                    </td>


                    <td>
                        ${trabajador.telefono}
                    </td>


                   <td class="acciones-tabla">

    <button
        class="btn-editar"
        onclick="editarTrabajador('${trabajador._id}')"
    >
        ✏️
    </button>


    <button
        class="btn-eliminar"
        onclick="eliminarTrabajador('${trabajador._id}')"
    >
        🗑
    </button>

</td>


                </tr>

            `;


        });


    } catch(error) {

        console.error(
            "Error cargando trabajadores:",
            error
        );

    }

}



async function eliminarTrabajador(id){

    const confirmar = confirm(
        "¿Deseas eliminar este trabajador?"
    );


    if(!confirmar) return;


    try{

        const respuesta = await fetch(
            `/api/trabajadores/${id}`,
            {
                method:"DELETE"
            }
        );


        if(!respuesta.ok){
            throw new Error(
                "No se pudo eliminar"
            );
        }


        alert(
            "Trabajador eliminado correctamente"
        );


        cargarTrabajadores();


    }catch(error){

        console.error(error);

        alert(
            "Error eliminando trabajador"
        );

    }

}




async function editarTrabajador(id) {

    try {

        const trabajador = await api(
            `/api/trabajadores/${id}`
        );

        if (!trabajador || !trabajador._id) {
            throw new Error(
                "Trabajador no encontrado"
            );
        }

        mostrarModulo("entidades");

        trabajadorEditandoId =
            trabajador._id;

        document
            .getElementById("trab_nombres")
            .value =
                trabajador.nombres_completos || "";

        document
            .getElementById("trab_dni")
            .value =
                trabajador.dni || "";

        document
            .getElementById("trab_cargo")
            .value =
                trabajador.cargo || "";

        document
            .getElementById("trab_correo")
            .value =
                trabajador.correo || "";

        document
            .getElementById("trab_telefono")
            .value =
                trabajador.telefono || "";

        const botonGuardar =
            document.getElementById(
                "btn-guardar-trabajador"
            );

        if (botonGuardar) {
            botonGuardar.textContent =
                "ACTUALIZAR TRABAJADOR";
        }

        document
            .getElementById("form-trabajador")
            ?.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

    } catch (error) {

        console.error(
            "Error al cargar trabajador:",
            error
        );

        alert(error.message);

    }

}

// ================================================================
// FASE 1 - COTIZACIONES
// ================================================================


//Esta parte fue modificada//


function renderCotizaciones(area) {

  cambiarTitulo(
    "Proceso de Cotización"
  );


  /*
  -------------------------------------------------------------
  En lugar de generar nuevamente el formulario desde JavaScript,
  utilizamos el <template> que creamos en index.html.
  -------------------------------------------------------------
  */

  if (!templateCotizacionesHTML) {

    area.innerHTML = `

      <div class="phase-placeholder">

        <span class="eyebrow">
          FASE 1
        </span>

        <h1>
          Cotizaciones
        </h1>

        <p>

          No se encontró la plantilla

          <strong>
            template-cotizaciones
          </strong>

          en index.html.

        </p>

      </div>
    `;


    return;

  }


  area.innerHTML =
    templateCotizacionesHTML;


  /*
  -------------------------------------------------------------
  Una vez mostrado el HTML conectamos:

  - Guardar
  - Cliente
  - Limpiar
  - Actualizar
  - Cálculos
  -------------------------------------------------------------
  */

  conectarEventosCotizacion();


  /*
  -------------------------------------------------------------
  Consultamos los datos existentes en MongoDB
  -------------------------------------------------------------
  */

  cargarDatosCotizacion();
 /*
  -------------------------------------------------------------
  FECHA COTIZACIÓN
  -------------------------------------------------------------
  */

   establecerFechaEmisionCotizacion();


  /*
  -------------------------------------------------------------
  Inicializamos los cálculos visuales
  -------------------------------------------------------------
  */

  calcularVistaCotizacion();
 
//Esta parte fue modificada//

document
  .getElementById(
    "cot_tipo_carga"
  )
  ?.addEventListener(
    "change",
    actualizarCamposTipoCarga
  );


document
  .getElementById(
    "cot_tipo_carga_suelta"
  )
  ?.addEventListener(
    "change",
    actualizarTipoCargaOtro
  );


actualizarCamposTipoCarga();
actualizarTipoCargaOtro();

//Fin de parte modificada//







}

//Esta parte fue modificada//

//Esta parte fue modificada//

//Esta parte fue modificada//

function actualizarCamposTipoCarga() {

  const tipoCarga =
    document.getElementById(
      "cot_tipo_carga"
    )?.value || "";


  const camposContenedor =
    document.getElementById(
      "campos-contenedor"
    );


  const camposCargaSuelta =
    document.getElementById(
      "campos-carga-suelta"
    );


  if (
    !camposContenedor ||
    !camposCargaSuelta
  ) {
    return;
  }


  // Por defecto ambos quedan ocultos.
  camposContenedor.style.display =
    "none";

  camposCargaSuelta.style.display =
    "none";






    //Esta parte fue modificada//

const rutaDevolucion =
  document.getElementById(
    "ruta-devolucion-contenedor"
  );

//Fin de parte modificada//

  // ============================================================
  // CARGA SUELTA
  // ============================================================

  if (
    tipoCarga === "CARGA_SUELTA"
  ) {

    camposCargaSuelta.style.display =
      "block";

  }


  // ============================================================
  // CONTENEDOR
  // ============================================================

  if (
    tipoCarga === "CONTENEDOR"
  ) {

    camposContenedor.style.display =
      "block";

if (rutaDevolucion) {
  rutaDevolucion.style.display = "block";
}


  }

}

//Fin de parte modificada//

function actualizarTipoCargaOtro() {

  const tipo =
    document.getElementById("cot_tipo_carga_suelta")?.value || "";

  const campoOtro =
    document.getElementById("campo-tipo-carga-otro");

  const inputOtro =
    document.getElementById("cot_tipo_carga_otro");


  if (!campoOtro) {
    return;
  }


  if (tipo === "OTRO") {

    campoOtro.style.display = "block";

  } else {

    campoOtro.style.display = "none";

    if (inputOtro) {
      inputOtro.value = "";
    }

  }

}

//Fin de parte modificada//






function conectarEventosCotizacion() {

  const form =
    document.getElementById(
      "form-cotizacion"
    );


  const cliente =
    document.getElementById(
      "cot_cliente"
    );


  const btnLimpiar =
    document.getElementById(
      "btn-limpiar-cotizacion"
    );


  const btnActualizar =
    document.getElementById(
      "btn-actualizar-cotizaciones"
    );


  /*
  -------------------------------------------------------------
  GUARDAR
  -------------------------------------------------------------
  */

  form?.addEventListener(
    "submit",
    guardarCotizacion
  );


  /*
  -------------------------------------------------------------
  CAMBIO DE CLIENTE
  -------------------------------------------------------------
  */

  cliente?.addEventListener(
    "change",
    sincronizarClienteCotizacion
  );


  conectarBuscadorSolicitanteCotizacion();


  /*
  -------------------------------------------------------------
  BOTÓN LIMPIAR
  -------------------------------------------------------------
  */

  btnLimpiar?.addEventListener(
    "click",
    limpiarFormularioCotizacion
  );


  /*
  -------------------------------------------------------------
  ACTUALIZAR HISTORIAL
  -------------------------------------------------------------
  */

  btnActualizar?.addEventListener(
    "click",
    cargarTablaCotizaciones
  );


  /*
  -------------------------------------------------------------
  CAMPOS QUE RECALCULAN LA COTIZACIÓN
  -------------------------------------------------------------
  */

  [

    "cot_cli_subtotal",

    "cot_cli_igv_pct",

    "cot_prov_subtotal",

    "cot_prov_igv_pct",

    "cot_comision",

  ].forEach((id) => {


    document
      .getElementById(id)
      ?.addEventListener(
        "input",
        calcularVistaCotizacion
      );


  });

  //Esta parte fue modificada//

const selectorTipoCarga =
  document.getElementById(
    "cot_tipo_carga"
  );


selectorTipoCarga?.addEventListener(
  "change",
  actualizarCamposTipoCarga
);


const selectorTipoCargaSuelta =
  document.getElementById(
    "cot_tipo_carga_suelta"
  );


selectorTipoCargaSuelta?.addEventListener(
  "change",
  actualizarTipoCargaOtro
);


actualizarCamposTipoCarga();
actualizarTipoCargaOtro();

//Fin de parte modificada//







}



function normalizarTextoCotizacion(valor = "") {

  return String(valor)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();

}


function coincideSolicitanteCotizacionEnOrden(
  nombre,
  busqueda
) {

  const texto =
    normalizarTextoCotizacion(nombre);

  const terminos =
    normalizarTextoCotizacion(busqueda)
      .split(" ")
      .filter(Boolean);


  if (!terminos.length) {
    return true;
  }


  let posicion = 0;


  return terminos.every((termino) => {

    const coincidencia =
      texto.indexOf(
        termino,
        posicion
      );


    if (coincidencia === -1) {
      return false;
    }


    posicion =
      coincidencia + termino.length;

    return true;

  });

}


function obtenerSolicitantesCotizacionFiltrados(
  busqueda = ""
) {

  const clienteId =
    document.getElementById("cot_cliente")?.value || "";

  return solicitantesCotizacionCache
    .filter((solicitante) => {
      const solicitanteClienteId =
        solicitante.cliente?._id ||
        solicitante.cliente ||
        "";

      return (
        String(solicitanteClienteId) === String(clienteId) &&
        coincideSolicitanteCotizacionEnOrden(
          `${solicitante.nombre || ""} ${solicitante.dni || ""}`,
          busqueda
        )
      );
    })
    .slice(0, 12);

}


function cerrarOpcionesSolicitantesCotizacion() {

  const input =
    document.getElementById(
      "cot_solicitante"
    );

  const opciones =
    document.getElementById(
      "cot_solicitante_opciones"
    );


  if (opciones) {
    opciones.hidden = true;
    opciones.innerHTML = "";
  }


  if (input) {
    input.setAttribute(
      "aria-expanded",
      "false"
    );
  }


  solicitanteCotizacionActivoIndex = -1;

}


function limpiarSolicitanteCotizacion() {
  [
    "cot_solicitante",
    "cot_solicitante_id",
    "cot_solicitante_dni",
    "cot_solicitante_tel",
    "cot_solicitante_email"
  ].forEach((id) => {
    const campo = document.getElementById(id);
    if (campo) campo.value = "";
  });

  cerrarOpcionesSolicitantesCotizacion();
}


function actualizarOpcionActivaSolicitanteCotizacion() {

  const contenedor =
    document.getElementById(
      "cot_solicitante_opciones"
    );


  if (!contenedor) {
    return;
  }


  const opciones = Array.from(
    contenedor.querySelectorAll(
      "[data-solicitante-id]"
    )
  );


  opciones.forEach(
    (opcion, indice) => {

      const activa =
        indice ===
        solicitanteCotizacionActivoIndex;

      opcion.classList.toggle(
        "cotizacion-trabajador-option--active",
        activa
      );

      opcion.setAttribute(
        "aria-selected",
        activa ? "true" : "false"
      );

      if (activa) {
        opcion.scrollIntoView({
          block: "nearest",
        });
      }

    }
  );

}


function renderizarOpcionesSolicitantesCotizacion(
  busqueda = ""
) {

  const input =
    document.getElementById(
      "cot_solicitante"
    );

  const contenedor =
    document.getElementById(
      "cot_solicitante_opciones"
    );


  if (!input || !contenedor) {
    return;
  }


  const solicitantes =
    obtenerSolicitantesCotizacionFiltrados(
      busqueda
    );

  const clienteId =
    document.getElementById("cot_cliente")?.value || "";


  solicitanteCotizacionActivoIndex = -1;


  if (!clienteId) {

    contenedor.innerHTML = `
      <div class="cotizacion-trabajador-empty">
        Seleccione primero la razón social del cliente.
      </div>
    `;

  } else if (!solicitantesCotizacionCache.length) {

    contenedor.innerHTML = `
      <div class="cotizacion-trabajador-empty">
        No hay solicitantes registrados para esta razón social.
      </div>
    `;

  } else if (!solicitantes.length) {

    contenedor.innerHTML = `
      <div class="cotizacion-trabajador-empty">
        No encontramos solicitantes con ese nombre o DNI.
      </div>
    `;

  } else {

    contenedor.innerHTML =
      solicitantes
        .map((solicitante) => {

          const nombre =
            solicitante.nombre ||
            "SOLICITANTE SIN NOMBRE";

          const detalle = [
            solicitante.dni
              ? `DNI ${solicitante.dni}`
              : "",
            solicitante.telefono,
          ]
            .filter(Boolean)
            .join(" · ");

          const iniciales =
            nombre
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((parte) => parte[0])
              .join("");


          return `
            <button
              type="button"
              class="cotizacion-trabajador-option"
              role="option"
              aria-selected="false"
              data-solicitante-id="${esc(solicitante._id)}"
            >
              <span class="cotizacion-trabajador-option__avatar">
                ${esc(iniciales || "LW")}
              </span>
              <span class="cotizacion-trabajador-option__content">
                <b>${esc(nombre)}</b>
                <small>${esc(detalle || "Contacto registrado")}</small>
              </span>
            </button>
          `;

        })
        .join("");

  }


  contenedor.hidden = false;

  input.setAttribute(
    "aria-expanded",
    "true"
  );

}


function aplicarDatosSolicitanteCotizacion(solicitante) {
  const valores = {
    cot_solicitante: solicitante.nombre || "",
    cot_solicitante_id: solicitante._id || "",
    cot_solicitante_dni: solicitante.dni || "",
    cot_solicitante_tel: solicitante.telefono || "",
    cot_solicitante_email: solicitante.correo || ""
  };

  Object.entries(valores).forEach(([id, valor]) => {
    const campo = document.getElementById(id);
    if (campo) campo.value = valor;
  });
}


function seleccionarSolicitanteCotizacion(id) {

  const solicitante =
    solicitantesCotizacionCache.find(
      (item) =>
        String(item._id) === String(id)
    );


  if (!solicitante) {
    return;
  }


  aplicarDatosSolicitanteCotizacion(solicitante);

  cerrarOpcionesSolicitantesCotizacion();

}


function reconocerSolicitanteCotizacion(
  referencia = "",
  nombre = "",
  dni = ""
) {

  const inputId =
    document.getElementById(
      "cot_solicitante_id"
    );


  if (!inputId) {
    return;
  }


  const nombreNormalizado =
    normalizarTextoCotizacion(nombre);

  const solicitante =
    solicitantesCotizacionCache.find(
      (item) => {
        const clienteId =
          document.getElementById("cot_cliente")?.value || "";
        const solicitanteClienteId =
          item.cliente?._id || item.cliente || "";

        return (
          String(solicitanteClienteId) === String(clienteId) &&
          (
            String(item._id) === String(referencia) ||
        (
          normalizarTextoCotizacion(item.nombre) === nombreNormalizado &&
          (!dni || String(item.dni) === String(dni))
        )
          )
        );
      }
    );


  inputId.value =
    solicitante?._id || "";

}


function conectarBuscadorSolicitanteCotizacion() {

  const input =
    document.getElementById(
      "cot_solicitante"
    );

  const inputId =
    document.getElementById(
      "cot_solicitante_id"
    );

  const boton =
    document.getElementById(
      "btn-mostrar-solicitantes-cotizacion"
    );

  const opciones =
    document.getElementById(
      "cot_solicitante_opciones"
    );


  if (!input || !opciones) {
    return;
  }


  input.addEventListener(
    "focus",
    () => {
      renderizarOpcionesSolicitantesCotizacion(
        input.value
      );
    }
  );


  input.addEventListener(
    "input",
    () => {

      const seleccionado =
        solicitantesCotizacionCache.find(
          (item) =>
            String(item._id) ===
            String(inputId?.value || "")
        );

      const conservaSeleccion =
        seleccionado &&
        normalizarTextoCotizacion(input.value) ===
        normalizarTextoCotizacion(seleccionado.nombre);

      if (inputId && !conservaSeleccion) {
        inputId.value = "";
      }

      if (!conservaSeleccion) {
        [
          "cot_solicitante_dni",
          "cot_solicitante_tel",
          "cot_solicitante_email"
        ].forEach((id) => {
          const campo = document.getElementById(id);
          if (campo) campo.value = "";
        });
      }

      renderizarOpcionesSolicitantesCotizacion(
        input.value
      );

    }
  );


  input.addEventListener(
    "keydown",
    (event) => {

      let botones = Array.from(
        opciones.querySelectorAll(
          "[data-solicitante-id]"
        )
      );


      if (
        event.key === "ArrowDown" ||
        event.key === "ArrowUp"
      ) {

        event.preventDefault();


        if (opciones.hidden) {
          renderizarOpcionesSolicitantesCotizacion(
            input.value
          );

          botones = Array.from(
            opciones.querySelectorAll(
              "[data-solicitante-id]"
            )
          );
        }


        const total = botones.length;


        if (!total) {
          return;
        }


        const cambio =
          event.key === "ArrowDown"
            ? 1
            : -1;

        solicitanteCotizacionActivoIndex =
          (
            solicitanteCotizacionActivoIndex +
            cambio +
            total
          ) % total;

        actualizarOpcionActivaSolicitanteCotizacion();

        return;

      }


      if (event.key === "Enter") {

        const opcion =
          botones[
            solicitanteCotizacionActivoIndex
          ] ||
          (
            botones.length === 1
              ? botones[0]
              : null
          );


        if (opcion) {
          event.preventDefault();
          seleccionarSolicitanteCotizacion(
            opcion.dataset.solicitanteId
          );
        }

      }


      if (event.key === "Escape") {
        cerrarOpcionesSolicitantesCotizacion();
      }

    }
  );


  input.addEventListener(
    "blur",
    () => {
      setTimeout(
        cerrarOpcionesSolicitantesCotizacion,
        150
      );
    }
  );


  boton?.addEventListener(
    "mousedown",
    (event) => {
      event.preventDefault();
    }
  );


  boton?.addEventListener(
    "click",
    () => {

      if (opciones.hidden) {
        renderizarOpcionesSolicitantesCotizacion(
          input.value
        );
        input.focus();
      } else {
        cerrarOpcionesSolicitantesCotizacion();
      }

    }
  );


  opciones.addEventListener(
    "mousedown",
    (event) => {
      event.preventDefault();
    }
  );


  opciones.addEventListener(
    "click",
    (event) => {

      const opcion =
        event.target.closest(
          "[data-solicitante-id]"
        );


      if (!opcion) {
        return;
      }


      seleccionarSolicitanteCotizacion(
        opcion.dataset.solicitanteId
      );

    }
  );

}


async function cargarDatosCotizacion() {

  try {


    /*
    -------------------------------------------------------------
    Pedimos al backend:

    CLIENTES
    PROVEEDORES

    Ambos provienen del Maestro de Entidades.
    -------------------------------------------------------------
    */

    const [
      clientes,
      proveedores,
      solicitantes
    ] = await Promise.all([

      api(
        "/api/entidades?tipo=CLIENTE"
      ),

      api(
        "/api/entidades?tipo=PROVEEDOR"
      ),

      api(
        "/api/solicitantes"
      ),

    ]);



    /*
    -------------------------------------------------------------
    Una entidad puede ser:

    CLIENTE
    PROVEEDOR
    CLIENTE + PROVEEDOR

    Por eso usamos Map para que una misma entidad
    no quede duplicada en entidadesCache.
    -------------------------------------------------------------
    */

    const mapaEntidades =
      new Map();


    [
      ...clientes,
      ...proveedores

    ].forEach(
      (entidad) => {

        mapaEntidades.set(
          entidad._id,
          entidad
        );

      }
    );


    entidadesCache =
      Array.from(
        mapaEntidades.values()
      );


    solicitantesCotizacionCache =
      Array.isArray(solicitantes)
        ? [...solicitantes].sort(
            (a, b) =>
              String(
                a.nombre || ""
              ).localeCompare(
                String(
                  b.nombre || ""
                ),
                "es",
                { sensitivity: "base" }
              )
          )
        : [];



    const selCliente =
      document.getElementById(
        "cot_cliente"
      );


    const selProveedor =
      document.getElementById(
        "cot_proveedor"
      );



    /*
    -------------------------------------------------------------
    LLENAMOS SELECT DE CLIENTES
    -------------------------------------------------------------
    */

    if (selCliente) {

      selCliente.innerHTML = `

        <option value="">
          Seleccione un cliente
        </option>


        ${
          clientes
            .map(
              (entidad) => `

                <option
                  value="${esc(entidad._id)}"
                >

                  ${esc(entidad.documento)}
                  ·
                  ${esc(entidad.razon_social)}

                </option>

              `
            )
            .join("")
        }

      `;

    }



    /*
    -------------------------------------------------------------
    LLENAMOS SELECT DE PROVEEDORES
    -------------------------------------------------------------
    */

    if (selProveedor) {

      selProveedor.innerHTML = `

        <option value="">
          Sin proveedor definido
        </option>


        ${
          proveedores
            .map(
              (entidad) => `

                <option
                  value="${esc(entidad._id)}"
                >

                  ${esc(entidad.documento)}
                  ·
                  ${esc(entidad.razon_social)}

                </option>

              `
            )
            .join("")
        }

      `;

    }



    /*
    -------------------------------------------------------------
    CARGAMOS HISTORIAL
    -------------------------------------------------------------
    */

    await cargarTablaCotizaciones();


  } catch (error) {


    alert(

      "❌ No se pudieron cargar los " +
      "clientes, proveedores y solicitantes para cotizar: " +
      error.message

    );


  }

}



function sincronizarClienteCotizacion() {

  const clienteId =
    document
      .getElementById(
        "cot_cliente"
      )
      ?.value;


  const cliente =
    entidadesCache.find(

      (entidad) =>
        entidad._id === clienteId

    );


  if (!cliente) {
    const inputCredito =
      document.getElementById("cot_credito");
    if (inputCredito) inputCredito.value = 0;

    limpiarSolicitanteCotizacion();

    const inputSolicitante =
      document.getElementById("cot_solicitante");
    if (inputSolicitante) {
      inputSolicitante.placeholder =
        "Seleccione primero una razón social";
    }
    return;

  }



  /*
  -------------------------------------------------------------
  DÍAS DE CRÉDITO

  Ya existe en el maestro del cliente.

  Por eso lo copiamos automáticamente al formulario.
  -------------------------------------------------------------
  */

  const inputCredito =
    document.getElementById(
      "cot_credito"
    );


  if (inputCredito) {

    inputCredito.value =
      Number(
        cliente.dias_credito || 0
      );

  }


  // Un cambio de razón social invalida cualquier contacto anterior.
  limpiarSolicitanteCotizacion();

  const inputSolicitante =
    document.getElementById("cot_solicitante");

  if (inputSolicitante) {
    inputSolicitante.placeholder =
      "Escriba el nombre o DNI del solicitante";
  }

}



function leerNumeroInput(
  id,
  porDefecto = 0
) {

  const valor =
    Number(
      document
        .getElementById(id)
        ?.value
    );


  return Number.isFinite(valor)
    ?
      valor
    :
      porDefecto;

}



//Esta parte fue modificada//

function calcularVistaCotizacion() {

  const subtotalCliente =
    leerNumeroInput(
      "cot_cli_subtotal"
    );

  const igvClientePct =
    leerNumeroInput(
      "cot_cli_igv_pct",
      18
    );


  const subtotalProveedor =
    leerNumeroInput(
      "cot_prov_subtotal"
    );

  const igvProveedorPct =
    leerNumeroInput(
      "cot_prov_igv_pct",
      18
    );


  const comision =
    leerNumeroInput(
      "cot_comision"
    );


  // ============================================================
  // 1. CLIENTE + IGV
  // ============================================================

  const igvCliente =
    subtotalCliente *
    (igvClientePct / 100);


  const totalClienteBruto =
    subtotalCliente +
    igvCliente;


  // ============================================================
  // 2. DETRACCIÓN AUTOMÁTICA
  //
  // Si el total con IGV >= S/ 400:
  // aplicar 4%.
  //
  // El resultado se redondea al entero.
  // Ejemplo:
  // 70.8 -> 71
  // ============================================================

  const detraccionCliente =
    totalClienteBruto >= 400
      ? Math.round(
          totalClienteBruto * 0.04
        )
      : 0;


  // ============================================================
  // 3. TOTAL DE VENTA DESPUÉS DE DETRACCIÓN
  // ============================================================

  const totalVentaNeta =
    totalClienteBruto -
    detraccionCliente;


  // ============================================================
  // 4. PROVEEDOR + IGV
  // ============================================================

  const igvProveedor =
    subtotalProveedor *
    (igvProveedorPct / 100);


  const totalProveedor =
    subtotalProveedor +
    igvProveedor;


  // ============================================================
  // 5. UTILIDAD NETA
  //
  // Venta neta
  // - comisión
  // - total proveedor
  // ============================================================

  const utilidadNeta =
    totalVentaNeta -
    comision -
    totalProveedor;


  // ============================================================
  // RENTABILIDAD
  //
  // El documento no define esta fórmula.
  // Por ahora conservamos el criterio anterior del sistema:
  // utilidad / total cliente con IGV.
  // ============================================================

  const rentabilidad =
    totalClienteBruto > 0
      ? (
          utilidadNeta /
          totalClienteBruto
        ) * 100
      : 0;


  // ============================================================
  // ACTUALIZAR PANTALLA
  // ============================================================

  const detraccionNodo =
    document.getElementById(
      "cot_detraccion_cliente"
    );

  const totalClienteNodo =
    document.getElementById(
      "cot_cli_total"
    );

  const totalProveedorNodo =
    document.getElementById(
      "cot_prov_total"
    );

  const margenNodo =
    document.getElementById(
      "cot_margen"
    );

  const margenPctNodo =
    document.getElementById(
      "cot_margen_pct"
    );


  if (detraccionNodo) {

    detraccionNodo.value =
      detraccionCliente;

  }


  if (totalClienteNodo) {

    totalClienteNodo.textContent =
      moneda(totalVentaNeta);

  }


  if (totalProveedorNodo) {

    totalProveedorNodo.textContent =
      moneda(totalProveedor);

  }


  if (margenNodo) {

    margenNodo.textContent =
      moneda(utilidadNeta);

  }


  if (margenPctNodo) {

    margenPctNodo.textContent =
      `${rentabilidad.toFixed(2)}%`;

  }

}

//Fin de parte modificada//

//Esta parte fue modificada//

function establecerFechaEmisionCotizacion() {

  const input =
    document.getElementById(
      "cot_fecha_emision"
    );


  if (!input) {
    return;
  }


  // Si estamos editando una cotización,
  // no cambiamos su fecha original.
  if (cotizacionEditandoId) {
    return;
  }


  const hoy = new Date();

  const offset =
    hoy.getTimezoneOffset() *
    60000;


  input.value =
    new Date(
      hoy.getTime() - offset
    )
      .toISOString()
      .slice(0, 10);

}

//Fin de parte modificada//

function construirDatosCotizacion() {


  /*
  -------------------------------------------------------------
  Esta función toma TODOS los campos visibles del formulario
  y los convierte en el objeto que enviaremos al backend.
  -------------------------------------------------------------
  */


  return {


    /*
    -------------------------------------------------------------
    USUARIO / VENDEDOR
    -------------------------------------------------------------
    */

    vendedor:
      usuarioActual?.id,



    /*
    -------------------------------------------------------------
    CLIENTE
    -------------------------------------------------------------
    */

    cliente:

      document
        .getElementById(
          "cot_cliente"
        )
        ?.value || "",



    /*
    -------------------------------------------------------------
    PROVEEDOR
    -------------------------------------------------------------
    */

    proveedor_sugerido:

      document
        .getElementById(
          "cot_proveedor"
        )
        ?.value || null,



    /*
    -------------------------------------------------------------
    CRÉDITO
    -------------------------------------------------------------
    */

    dias_credito:

      leerNumeroInput(
        "cot_credito"
      ),



    /*
    -------------------------------------------------------------
    SOLICITANTE
    -------------------------------------------------------------
    */

    solicitante: {


      referencia:

        document
          .getElementById(
            "cot_solicitante_id"
          )
          ?.value || "",


      nombre:

        document
          .getElementById(
            "cot_solicitante"
          )
          ?.value
          .trim() || "",


      dni:

        document
          .getElementById(
            "cot_solicitante_dni"
          )
          ?.value
          .trim() || "",


      telefono:

        document
          .getElementById(
            "cot_solicitante_tel"
          )
          ?.value
          .trim() || "",


      email:

        document
          .getElementById(
            "cot_solicitante_email"
          )
          ?.value
          .trim() || "",


    },



    /*
    -------------------------------------------------------------
    FECHA PREVISTA DEL SERVICIO
    -------------------------------------------------------------
    */

   //Esta parte fue modificada//

fechas: {

  carga:
    document.getElementById(
      "cot_fecha_servicio"
    )?.value || null,

  limite_confirmacion:
    document.getElementById(
      "cot_fecha_limite_confirmacion"
    )?.value || null,

},

//Fin de parte modificada//



    /*
    -------------------------------------------------------------
    INFORMACIÓN DEL SERVICIO
    -------------------------------------------------------------
    */

    servicio: {


      tipo_servicio:

        document
          .getElementById(
            "cot_tipo_servicio"
          )
          ?.value
          .trim() || "",


      tipo_transporte:

        document
          .getElementById(
            "cot_tipo_transporte"
          )
          ?.value
          .trim() || "",


      tipo_carga:

        document
          .getElementById(
            "cot_tipo_carga"
          )
          ?.value
          .trim() || "",


      descripcion_carga:

        document
          .getElementById(
            "cot_desc_carga"
          )
          ?.value
          .trim() || "",


      peso:

        leerNumeroInput(
          "cot_peso"
        ),


      unidad_medida:
  document.getElementById(
    "cot_tipo_carga"
  )?.value === "CARGA_SUELTA"
    ? document.querySelector(
        'input[name="cot_unidad"]:checked'
      )?.value || ""
    : "",


      cantidad:

        leerNumeroInput(
          "cot_cantidad",
          1
        ),


      medidas:

        document
          .getElementById(
            "cot_medidas"
          )
          ?.value
          .trim() || "",
      




          ///////////////LLLL
          modalidad:
  document.getElementById("cot_modalidad")?.value || "",

tamano_contenedor:
  document.getElementById("cot_tipo_carga")?.value === "CONTENEDOR"
    ? document.getElementById("cot_tamano_contenedor")?.value || ""
    : "",

modelo_contenedor:
  document.getElementById("cot_tipo_carga")?.value === "CONTENEDOR"
    ? document.getElementById("cot_modelo_contenedor")?.value || ""
    : "",

tipo_carga_suelta:
  document.getElementById("cot_tipo_carga")?.value === "CARGA_SUELTA"
    ? document.getElementById("cot_tipo_carga_suelta")?.value || ""
    : "",

tipo_carga_otro:
  document.getElementById("cot_tipo_carga_suelta")?.value === "OTRO"
    ? document.getElementById("cot_tipo_carga_otro")?.value.trim() || ""
    : "",


        },
    /*
    -------------------------------------------------------------
    PUNTO DE INICIO / PUNTO FINAL

    Como acordamos:

    NO:

    - zona
    - ruta predefinida
    - punto intermedio

    Por ahora solamente:

    INICIO -> FINAL
    -------------------------------------------------------------
    */

   //Esta parte fue modificada//

ruta: {

  punto_inicio:
    document
      .getElementById(
        "cot_inicio"
      )
      ?.value
      .trim() || "",


  hora_inicio:
    document
      .getElementById(
        "cot_hora_inicio"
      )
      ?.value || "",


  punto_final:
    document
      .getElementById(
        "cot_final"
      )
      ?.value
      .trim() || "",


  punto_devolucion:
    document
      .getElementById(
        "cot_tipo_carga"
      )
      ?.value === "CONTENEDOR"

        ? document
            .getElementById(
              "cot_devolucion"
            )
            ?.value
            .trim() || ""

        : "",

},

//Fin de parte modificada//



    /*
    -------------------------------------------------------------
    VALORES FINANCIEROS
    -------------------------------------------------------------
    */

    valores: {


      /*
      -----------------------------------------------------------
      CLIENTE
      -----------------------------------------------------------
      */

      cliente: {


        subtotal:

          leerNumeroInput(
            "cot_cli_subtotal"
          ),


        igv_porcentaje:

          leerNumeroInput(
            "cot_cli_igv_pct",
            18
          ),


      },



      /*
      -----------------------------------------------------------
      PROVEEDOR
      -----------------------------------------------------------
      */

      proveedor: {


        subtotal:

          leerNumeroInput(
            "cot_prov_subtotal"
          ),


        igv_porcentaje:

          leerNumeroInput(
            "cot_prov_igv_pct",
            18
          ),


      },



      /*
      -----------------------------------------------------------
      DETRACCIONES

      Todavía son montos manuales.

      NO estamos automatizando ninguna regla tributaria.
      -----------------------------------------------------------
      */

      detraccion_cliente:

        leerNumeroInput(
          "cot_detraccion_cliente"
        ),

      detraccion_proveedor:
      0,

      /*
      -----------------------------------------------------------
      COMISIÓN
      -----------------------------------------------------------
      */

      comision_venta:

        leerNumeroInput(
          "cot_comision"
        ),


    },



    /*
    -------------------------------------------------------------
    ESTADO
    -------------------------------------------------------------
    */

    estado:

      document
        .getElementById(
          "cot_estado"
        )
        ?.value ||
      "EN_NEGOCIACION",



    /*
    -------------------------------------------------------------
    OBSERVACIONES
    -------------------------------------------------------------
    */

    observaciones:

      document
        .getElementById(
          "cot_observaciones"
        )
        ?.value
        .trim() || "",


  };

}



//Esta parte fue modificada//

async function guardarCotizacion(event) {

  event.preventDefault();


  if (!usuarioActual?.id) {

    alert(
      "La sesión no contiene un usuario válido. Vuelva a iniciar sesión."
    );

    return;
  }


  const datos =
    construirDatosCotizacion();
//Esta parte fue modificada//

async function guardarCotizacion(event) {

  event.preventDefault();


  const datos =
    construirDatosCotizacion();


  //Esta parte fue modificada//

  const fechaEmision =
    document.getElementById(
      "cot_fecha_emision"
    )?.value;


  const fechaLimite =
    datos.fechas?.limite_confirmacion;


  const fechaServicio =
    datos.fechas?.carga;


  // ============================================================
  // VALIDAR FECHA LÍMITE CONTRA FECHA DE EMISIÓN
  // ============================================================

  if (
    fechaEmision &&
    fechaLimite
  ) {

    const emision =
      new Date(
        `${fechaEmision}T00:00:00`
      );

    const limite =
      new Date(
        `${fechaLimite}T00:00:00`
      );


    if (limite < emision) {

      alert(
        "La fecha límite de confirmación no puede ser anterior a la fecha de emisión."
      );

      return;

    }

  }


  // ============================================================
  // VALIDAR FECHA DE SERVICIO CONTRA FECHA LÍMITE
  // ============================================================

  if (
    fechaLimite &&
    fechaServicio
  ) {

    const limite =
      new Date(
        `${fechaLimite}T00:00:00`
      );

    const servicio =
      new Date(
        `${fechaServicio}T00:00:00`
      );


    if (servicio < limite) {

      alert(
        "La fecha prevista del servicio no puede ser anterior a la fecha límite de confirmación."
      );

      return;

    }

  }

  //Fin de parte modificada//


  if (!datos.cliente) {

    alert(
      "Seleccione un cliente antes de guardar la cotización."
    );

    return;

  }

  // ... continúa el código que ya tienes
}





const fechaLimiteConfirmacion =
  datos.fechas?.limite_confirmacion;


if (fechaLimiteConfirmacion) {

  const hoy = new Date();

  hoy.setHours(
    0,
    0,
    0,
    0
  );


  const limite =
    new Date(
      `${fechaLimiteConfirmacion}T00:00:00`
    );


  if (limite < hoy) {

    alert(
      "La fecha límite de confirmación no puede ser anterior a la fecha de emisión de la cotización."
    );

    return;

  }

}

//Fin de parte modificada//

  if (!datos.cliente) {

    alert(
      "Seleccione un cliente antes de guardar la cotización."
    );

    return;
  }

  if (!datos.solicitante?.referencia) {
    alert(
      "Seleccione un solicitante registrado para la razón social del cliente."
    );
    return;
  }

//Esta parte fue modificada//

if (!datos.servicio?.modalidad) {

  alert("Seleccione una modalidad.");
  return;

}


if (!datos.servicio?.tipo_carga) {

  alert(
    "Seleccione el tipo de carga: Carga suelta o Contenedor."
  );

  return;

}


if (
  datos.servicio.tipo_carga === "CONTENEDOR"

) {



    // ============================================================
  // TAMAÑO DEL CONTENEDOR
  // ============================================================

  if (!datos.servicio.tamano_contenedor) {

    alert(
      "Seleccione el tamaño del contenedor."
    );

    return;

  }


  // ============================================================
  // MODELO DEL CONTENEDOR
  // ============================================================

  if (!datos.servicio.modelo_contenedor) {

    alert(
      "Seleccione el modelo del contenedor."
    );

    return;

  }


  // ============================================================
  // PUNTO C - DEVOLUCIÓN
  // ============================================================

   if (
  !datos.ruta?.punto_devolucion
) {

  alert(
    "Ingrese o seleccione el punto de devolución del contenedor."
  );

  return;

}


}


if (
  datos.servicio.tipo_carga === "CARGA_SUELTA"
) {

  if (!datos.servicio.tipo_carga_suelta) {

    alert(
      "Seleccione el tipo de carga suelta."
    );

    return;

  }


  if (
    datos.servicio.tipo_carga_suelta === "OTRO" &&
    !datos.servicio.tipo_carga_otro
  ) {

    alert(
      "Digite el tipo de carga suelta."
    );

    return;

  }


  if (
    Number(datos.servicio.cantidad) <= 0
  ) {

    alert(
      "Ingrese una cantidad válida."
    );

    return;

  }


  if (
    Number(datos.servicio.peso) <= 0
  ) {

    alert(
      "Ingrese un peso válido."
    );

    return;

  }


  if (!datos.servicio.unidad_medida) {

    alert(
      "Ingrese la unidad de medida."
    );

    return;

  }

}

//Fin de parte modificada//




  try {

    let resultado;


    // ============================================================
    // EDITAR COTIZACIÓN EXISTENTE
    // ============================================================

    if (cotizacionEditandoId) {

      resultado =
        await api(
          `/api/cotizaciones/${cotizacionEditandoId}`,
          {
            method: "PUT",
            body: JSON.stringify(datos),
          }
        );

    }

    // ============================================================
    // CREAR COTIZACIÓN NUEVA
    // ============================================================

    else {

      resultado =
        await api(
          "/api/cotizaciones",
          {
            method: "POST",
            body: JSON.stringify(datos),
          }
        );

    }


    const cotizacion =
      resultado.cotizacion;


    alert(
      `✅ ${
        resultado.mensaje ||
        (
          cotizacionEditandoId
            ? "Cotización actualizada correctamente"
            : "Cotización registrada correctamente"
        )
      }\n` +
      `Orden de servicio: ${cotizacion?.numero_orden_servicio || "---"}\n` +
      `Cotización: ${cotizacion?.numero_cotizacion || "---"}`
    );


    limpiarFormularioCotizacion();

    await cargarTablaCotizaciones();


  } catch (error) {

    alert(
      "❌ " +
      error.message
    );

  }

}

//Fin de parte modificada//



function limpiarFormularioCotizacion() {

  const form =
    document.getElementById(
      "form-cotizacion"
    );


    cotizacionEditandoId = null;

  if (!form) {

    return;

  }


  /*
  -------------------------------------------------------------
  RESET GENERAL
  -------------------------------------------------------------
  */

  form.reset();

  // El buscador de solicitantes mantiene campos auxiliares que no siempre
  // se limpian visualmente con reset(). Los restablecemos de forma explícita.
  limpiarSolicitanteCotizacion();

  document
    .querySelectorAll('input[name="cot_unidad"]')
    .forEach((radio) => {
      radio.checked = false;
    });


//Esta parte fue modificada//
establecerFechaEmisionCotizacion();
//Fin de parte modificada//
  /*
  -------------------------------------------------------------
  REESTABLECEMOS VALORES POR DEFECTO
  -------------------------------------------------------------
  */

  const igvCliente =
    document.getElementById(
      "cot_cli_igv_pct"
    );


  const igvProveedor =
    document.getElementById(
      "cot_prov_igv_pct"
    );


  const cantidad =
    document.getElementById(
      "cot_cantidad"
    );


  const credito =
    document.getElementById(
      "cot_credito"
    );



  if (igvCliente) {

    igvCliente.value =
      18;

  }


  if (igvProveedor) {

    igvProveedor.value =
      18;

  }


  if (cantidad) {

    cantidad.value =
      1;

  }


  if (credito) {

    credito.value =
      0;

  }






  //Esta parte fue modificada//

const estado =
  document.getElementById(
    "cot_estado"
  );

if (estado) {
  estado.value =
    "EN_NEGOCIACION";
}

actualizarCamposTipoCarga();
actualizarTipoCargaOtro();

const botonGuardar =
  document.querySelector(
    '#form-cotizacion button[type="submit"]'
  );

if (botonGuardar) {
  botonGuardar.textContent =
    "GUARDAR COTIZACIÓN";
}

calcularVistaCotizacion();

}

function textoBusquedaMaestro(valor) {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

async function cargarProveedoresMaestros() {
  const selects = [
    document.getElementById("con_proveedor"),
    document.getElementById("uni_proveedor"),
  ].filter(Boolean);

  if (!selects.length) return false;

  try {
    const entidades = await api("/api/entidades");
    proveedoresMaestrosCache = (Array.isArray(entidades) ? entidades : [])
      .filter((entidad) =>
        (entidad.tipo || []).some((tipo) =>
          ["PROVEEDOR", "SUBPROVEEDOR"].includes(tipo)
        )
      )
      .sort((a, b) =>
        String(a.razon_social || "").localeCompare(
          String(b.razon_social || ""),
          "es"
        )
      );

    const opciones = proveedoresMaestrosCache
      .map((proveedor) => `
        <option value="${esc(proveedor._id)}">
          ${esc(proveedor.razon_social || "")} · ${esc(proveedor.documento || "")}
        </option>
      `)
      .join("");

    selects.forEach((select) => {
      const valorActual = select.value;
      select.innerHTML = `
        <option value="">Seleccione una razón social</option>
        ${opciones}
      `;
      if (valorActual) select.value = valorActual;
    });

    return true;
  } catch (error) {
    selects.forEach((select) => {
      select.innerHTML = '<option value="">No fue posible cargar los proveedores</option>';
    });
    return false;
  }
}

function renderFilasConductores(conductores) {
  const cuerpo = document.getElementById("tabla-conductores");
  if (!cuerpo) return;

  cuerpo.innerHTML = conductores.length
    ? conductores.map((conductor) => `
        <tr>
          <td>${esc(conductor.proveedor?.razon_social || "Sin asignar")}</td>
          <td>${esc(conductor.nombre || "---")}</td>
          <td>${esc(conductor.documento || "---")}</td>
          <td>${esc(conductor.licencia || "---")}</td>
          <td>${esc(conductor.telefono || "---")}</td>
          <td>
            <button type="button" class="maestro-listado__btn-action" onclick="editarConductorMaestro('${esc(conductor._id)}')">Editar</button>
            <button type="button" class="maestro-listado__btn-action maestro-listado__btn-action--delete" onclick="eliminarConductorMaestro('${esc(conductor._id)}')">Eliminar</button>
          </td>
        </tr>
      `).join("")
    : '<tr><td colspan="6" class="table-empty">No hay conductores registrados.</td></tr>';
}

async function cargarConductoresMaestro() {
  const cuerpo = document.getElementById("tabla-conductores");
  if (!cuerpo) return;
  cuerpo.innerHTML = '<tr><td colspan="6">Cargando...</td></tr>';

  try {
    conductoresCache = await api("/api/conductores");
    filtrarConductoresMaestro();
  } catch (error) {
    cuerpo.innerHTML = `<tr><td colspan="5">${esc(error.message)}</td></tr>`;
  }
}

function filtrarConductoresMaestro() {
  const busqueda = textoBusquedaMaestro(
    document.getElementById("buscar-conductores")?.value
  );
  const filtrados = conductoresCache.filter((conductor) =>
    textoBusquedaMaestro([
      conductor.nombre,
      conductor.proveedor?.razon_social,
      conductor.proveedor?.documento,
      conductor.documento,
      conductor.licencia,
      conductor.telefono,
    ].join(" ")).includes(busqueda)
  );
  renderFilasConductores(filtrados);
}

async function guardarConductorMaestro(event) {
  event.preventDefault();
  const datos = {
    proveedor: document.getElementById("con_proveedor")?.value || "",
    nombre: document.getElementById("con_nombre")?.value.trim() || "",
    documento: document.getElementById("con_documento")?.value.trim() || "",
    licencia: document.getElementById("con_licencia")?.value.trim() || "",
    telefono: document.getElementById("con_telefono")?.value.trim() || "",
  };

  try {
    const editando = Boolean(conductorEditandoId);
    const resultado = await api(
      editando ? `/api/conductores/${conductorEditandoId}` : "/api/conductores",
      {
        method: editando ? "PUT" : "POST",
        body: JSON.stringify(datos),
      }
    );
    alert(`✅ ${resultado.mensaje}`);
    limpiarConductorMaestro();
    if (editando) {
      mostrarModulo("tabla-registros");
    }
  } catch (error) {
    alert(`❌ ${error.message}`);
  }
}

async function editarConductorMaestro(id) {
  const conductor = conductoresCache.find((item) => item._id === id);
  if (!conductor) return;

  mostrarModulo("entidades");
  await cargarProveedoresMaestros();
  conductorEditandoId = id;
  document.getElementById("con_proveedor").value =
    conductor.proveedor?._id || conductor.proveedor || "";
  document.getElementById("con_nombre").value = conductor.nombre || "";
  document.getElementById("con_documento").value = conductor.documento || "";
  document.getElementById("con_licencia").value = conductor.licencia || "";
  document.getElementById("con_telefono").value = conductor.telefono || "";
  document.getElementById("btn-guardar-conductor").textContent = "ACTUALIZAR CONDUCTOR";
  document.getElementById("btn-cancelar-conductor").hidden = false;
  document.getElementById("form-conductor-maestro")?.scrollIntoView({ behavior: "smooth" });
}

function limpiarConductorMaestro() {
  conductorEditandoId = null;
  document.getElementById("form-conductor-maestro")?.reset();
  const guardar = document.getElementById("btn-guardar-conductor");
  const cancelar = document.getElementById("btn-cancelar-conductor");
  if (guardar) guardar.textContent = "GUARDAR CONDUCTOR";
  if (cancelar) cancelar.hidden = true;
}

async function eliminarConductorMaestro(id) {
  if (!confirm("¿Desea eliminar este conductor del catálogo?")) return;
  try {
    const resultado = await api(`/api/conductores/${id}`, { method: "DELETE" });
    alert(`✅ ${resultado.mensaje}`);
    await cargarConductoresMaestro();
  } catch (error) {
    alert(`❌ ${error.message}`);
  }
}

function renderFilasUnidades(unidades) {
  const cuerpo = document.getElementById("tabla-unidades");
  if (!cuerpo) return;

  cuerpo.innerHTML = unidades.length
    ? unidades.map((unidad) => `
        <tr>
          <td>${esc(unidad.proveedor?.razon_social || "Sin asignar")}</td>
          <td>${esc(unidad.placa || "---")}</td>
          <td>${esc(unidad.carreta_placa || "---")}</td>
          <td>${esc(unidad.tipo || "---")}</td>
          <td>${esc([unidad.marca, unidad.modelo].filter(Boolean).join(" / ") || "---")}</td>
          <td>${esc(unidad.mtc_registro || "---")}</td>
          <td>${unidad.gps_monitoreo ? "Sí" : "No"}</td>
          <td>
            <button type="button" class="maestro-listado__btn-action" onclick="editarUnidadMaestro('${esc(unidad._id)}')">Editar</button>
            <button type="button" class="maestro-listado__btn-action maestro-listado__btn-action--delete" onclick="eliminarUnidadMaestro('${esc(unidad._id)}')">Eliminar</button>
          </td>
        </tr>
      `).join("")
    : '<tr><td colspan="8" class="table-empty">No hay unidades registradas.</td></tr>';
}

async function cargarUnidadesMaestro() {
  const cuerpo = document.getElementById("tabla-unidades");
  if (!cuerpo) return;
  cuerpo.innerHTML = '<tr><td colspan="8">Cargando...</td></tr>';

  try {
    unidadesCache = await api("/api/unidades");
    filtrarUnidadesMaestro();
  } catch (error) {
    cuerpo.innerHTML = `<tr><td colspan="7">${esc(error.message)}</td></tr>`;
  }
}

function filtrarUnidadesMaestro() {
  const busqueda = textoBusquedaMaestro(
    document.getElementById("buscar-unidades")?.value
  );
  const filtradas = unidadesCache.filter((unidad) =>
    textoBusquedaMaestro([
      unidad.placa,
      unidad.proveedor?.razon_social,
      unidad.proveedor?.documento,
      unidad.carreta_placa,
      unidad.tipo,
      unidad.marca,
      unidad.modelo,
      unidad.mtc_registro,
    ].join(" ")).includes(busqueda)
  );
  renderFilasUnidades(filtradas);
}

async function guardarUnidadMaestro(event) {
  event.preventDefault();
  const datos = {
    proveedor: document.getElementById("uni_proveedor")?.value || "",
    placa: document.getElementById("uni_placa")?.value.trim() || "",
    carreta_placa: document.getElementById("uni_carreta")?.value.trim() || "",
    tipo: document.getElementById("uni_tipo")?.value.trim() || "",
    marca: document.getElementById("uni_marca")?.value.trim() || "",
    modelo: document.getElementById("uni_modelo")?.value.trim() || "",
    color: document.getElementById("uni_color")?.value.trim() || "",
    mtc_registro: document.getElementById("uni_mtc")?.value.trim() || "",
    gps_monitoreo: Boolean(document.getElementById("uni_gps")?.checked),
  };

  try {
    const editando = Boolean(unidadEditandoId);
    const resultado = await api(
      editando ? `/api/unidades/${unidadEditandoId}` : "/api/unidades",
      {
        method: editando ? "PUT" : "POST",
        body: JSON.stringify(datos),
      }
    );
    alert(`✅ ${resultado.mensaje}`);
    limpiarUnidadMaestro();
    if (editando) {
      mostrarModulo("tabla-registros");
    }
  } catch (error) {
    alert(`❌ ${error.message}`);
  }
}

async function editarUnidadMaestro(id) {
  const unidad = unidadesCache.find((item) => item._id === id);
  if (!unidad) return;

  mostrarModulo("entidades");
  await cargarProveedoresMaestros();
  unidadEditandoId = id;
  document.getElementById("uni_proveedor").value =
    unidad.proveedor?._id || unidad.proveedor || "";
  document.getElementById("uni_placa").value = unidad.placa || "";
  document.getElementById("uni_carreta").value = unidad.carreta_placa || "";
  document.getElementById("uni_tipo").value = unidad.tipo || "";
  document.getElementById("uni_marca").value = unidad.marca || "";
  document.getElementById("uni_modelo").value = unidad.modelo || "";
  document.getElementById("uni_color").value = unidad.color || "";
  document.getElementById("uni_mtc").value = unidad.mtc_registro || "";
  document.getElementById("uni_gps").checked = Boolean(unidad.gps_monitoreo);
  document.getElementById("btn-guardar-unidad").textContent = "ACTUALIZAR UNIDAD";
  document.getElementById("btn-cancelar-unidad").hidden = false;
  document.getElementById("form-unidad-maestro")?.scrollIntoView({ behavior: "smooth" });
}

function limpiarUnidadMaestro() {
  unidadEditandoId = null;
  document.getElementById("form-unidad-maestro")?.reset();
  const guardar = document.getElementById("btn-guardar-unidad");
  const cancelar = document.getElementById("btn-cancelar-unidad");
  if (guardar) guardar.textContent = "GUARDAR UNIDAD";
  if (cancelar) cancelar.hidden = true;
}

async function eliminarUnidadMaestro(id) {
  if (!confirm("¿Desea eliminar esta unidad del catálogo?")) return;
  try {
    const resultado = await api(`/api/unidades/${id}`, { method: "DELETE" });
    alert(`✅ ${resultado.mensaje}`);
    await cargarUnidadesMaestro();
  } catch (error) {
    alert(`❌ ${error.message}`);
  }
}



function textoEstadoCotizacion(
  estado = ""
) {

  const nombres = {

    EN_NEGOCIACION:
      "En negociación",

    ACEPTADA:
      "Aceptada",

    RECHAZADA:
      "Rechazada",

  };


  return (

    nombres[estado] ||

    estado.replaceAll(
      "_",
      " "
    )

  );

}



async function cargarTablaCotizaciones() {


  const tbody =
    document.getElementById(
      "tabla-cotizaciones-body"
    );


  if (!tbody) {

    return;

  }



  tbody.innerHTML = `

    <tr>

      <td
        colspan="9"
        class="table-empty"
      >

        Cargando cotizaciones...

      </td>

    </tr>
  `;



  try {


    /*
    -------------------------------------------------------------
    PEDIMOS TODAS LAS COTIZACIONES
    -------------------------------------------------------------
    */

    const cotizaciones =
      await api(
        "/api/cotizaciones"
      );



    /*
    -------------------------------------------------------------
    SIN REGISTROS
    -------------------------------------------------------------
    */

    if (!cotizaciones.length) {

      tbody.innerHTML = `

        <tr>

          <td
            colspan="9"
            class="table-empty"
          >

            Todavía no existen
            cotizaciones registradas.

          </td>

        </tr>
      `;


      return;

    }



    /*
    -------------------------------------------------------------
    CONSTRUIMOS TABLA
    -------------------------------------------------------------
    */

    tbody.innerHTML =

      cotizaciones
        .map(
          (cotizacion) => `


            <tr>


              <td>
                <strong>
                  ${esc(
                    cotizacion.numero_orden_servicio ||
                    "---"
                  )}
                </strong>
              </td>


              <td>

                <strong>

                  ${esc(
                    cotizacion
                      .numero_cotizacion ||
                    "---"
                  )}

                </strong>

              </td>



              <td>

                ${esc(
                  cotizacion
                    .cliente
                    ?.razon_social ||
                  "---"
                )}

              </td>



              <td>

                ${esc(
                  cotizacion
                    .servicio
                    ?.tipo_servicio ||
                  "---"
                )}

              </td>



              <td>

                ${moneda(
  cotizacion.valores?.cliente?.total_neto ??
  cotizacion.valores?.cliente?.total
)}

              </td>



              <td>

                <strong>

                  ${moneda(
                    cotizacion
                      .valores
                      ?.margen_monto
                  )}

                </strong>


                <br>


                <small>

                  ${
                    Number(

                      cotizacion
                        .valores
                        ?.margen_porcentaje ||
                      0

                    ).toFixed(2)
                  }%

                </small>

              </td>



              <td>

                <span
                  class="
                    quote-status
                    quote-status--${esc(
                      String(
                        cotizacion.estado ||
                        ""
                      ).toLowerCase()
                    )}
                  "
                >

                  ${esc(
                    textoEstadoCotizacion(
                      cotizacion.estado
                    )
                  )}

                </span>

              </td>



              <td>

                ${fechaCorta(
                  cotizacion.createdAt
                )}

              </td>



             <td>

  <div style="display:flex; gap:8px; align-items:center;">

    <button
      type="button"
      class="button-refresh"
      onclick="
        verCotizacion(
          '${esc(
            cotizacion._id
          )}'
        )
      "
    >
      Ver
    </button>

    
    <!-- //Esta parte fue modificada// -->
    <button
      type="button"
      class="button-refresh"
      onclick="editarCotizacion('${esc(cotizacion._id)}')"
    >
      Editar
    </button>
    <!-- //Fin de parte modificada// -->





    <!-- //Esta parte fue modificada// -->
    <button
      type="button"
      class="maestro-listado__btn-action maestro-listado__btn-action--delete"
      onclick="
        eliminarCotizacion(
          '${esc(
            cotizacion._id
          )}'
        )
      "
    >
      Eliminar
    </button>
    <!-- //Fin de parte modificada// -->

  </div>

</td>


            </tr>


          `
        )
        .join("");


  } catch (error) {


    tbody.innerHTML = `

      <tr>

        <td
          colspan="9"
          class="table-empty"
        >

          ${esc(
            error.message
          )}

        </td>

      </tr>
    `;


  }

}



async function verCotizacion(id) {


  try {


    /*
    -------------------------------------------------------------
    CONSULTAMOS UNA SOLA COTIZACIÓN
    -------------------------------------------------------------
    */

    const cotizacion =
      await api(
        `/api/cotizaciones/${id}`
      );



    const cliente =

      cotizacion
        .cliente
        ?.razon_social ||

      "Sin cliente";



    const numero =

      cotizacion
        .numero_cotizacion ||

      "Cotización";

    const ordenServicio =
      cotizacion.numero_orden_servicio ||
      "Sin orden de servicio";



    const estado =

      textoEstadoCotizacion(
        cotizacion.estado
      );

    //FECHAS AGREGADAS 

const fechaEmision =
  cotizacion.fechas?.emision
    ? fechaCorta(
        cotizacion.fechas.emision
      )
    : "---";


const fechaLimite =
  cotizacion.fechas?.limite_confirmacion
    ? fechaCorta(
        cotizacion.fechas.limite_confirmacion
      )
    : "---";


const fechaServicio =
  cotizacion.fechas?.carga
    ? fechaCorta(
        cotizacion.fechas.carga
      )
    : "---";

//Fin de parte modificada//

    /*
    -------------------------------------------------------------
    POR AHORA MOSTRAMOS UN RESUMEN

    Más adelante cambiaremos esto por un MODAL o una pantalla
    de edición de la cotización.
    -------------------------------------------------------------
    */

    alert(

      `Orden de servicio: ${ordenServicio}\n` +
      `Cotización: ${numero}\n\n` +

      `Cliente: ${cliente}\n` +

      `Estado: ${estado}\n` +

      `\nFecha de emisión: ${fechaEmision}\n` +
      `Límite de confirmación: ${fechaLimite}\n` +
      `Fecha prevista del servicio: ${fechaServicio}\n` +

      `Total venta: ${moneda(
  cotizacion.valores?.cliente?.total_neto ??
  cotizacion.valores?.cliente?.total
)}\n` +

      `Margen preliminar: ${
        moneda(
          cotizacion
            .valores
            ?.margen_monto
        )
      }\n` +

      `Detracción: ${moneda(
        cotizacion.valores?.detraccion_cliente
      )}\n` +

      `Comisión: ${moneda(
        cotizacion.valores?.comision_venta
      )}\n` +

      `Utilidad neta: ${moneda(
        cotizacion.valores?.margen_monto
      )}\n`



    );


  } catch (error) {


    alert(

      "❌ " +
      error.message

    );


  }

}

//Esta parte fue modificada//
// Eliminación de registros del historial de cotizaciones.



//EDITAR COTIZACIONES//

async function editarCotizacion(id) {

  try {

    const cotizacion =
      await api(`/api/cotizaciones/${id}`);


    cotizacionEditandoId = id;


    // ============================================================
    // CLIENTE Y PROVEEDOR
    // ============================================================

    const clienteId =
      cotizacion.cliente?._id ||
      cotizacion.cliente ||
      "";

    const proveedorId =
      cotizacion.proveedor_sugerido?._id ||
      cotizacion.proveedor_sugerido ||
      "";


    const cliente =
      document.getElementById("cot_cliente");

    const proveedor =
      document.getElementById("cot_proveedor");


    if (cliente) {
      cliente.value = clienteId;
    }

    if (proveedor) {
      proveedor.value = proveedorId;
    }


    // ============================================================
    // DATOS GENERALES
    // ============================================================

    document.getElementById(
      "cot_orden_servicio"
    ).value =
      cotizacion.numero_orden_servicio || "";

    document.getElementById(
      "cot_credito"
    ).value =
      Number(cotizacion.dias_credito || 0);


    document.getElementById(
      "cot_solicitante"
    ).value =
      cotizacion.solicitante?.nombre || "";


    reconocerSolicitanteCotizacion(
      cotizacion.solicitante?.referencia || "",
      cotizacion.solicitante?.nombre || "",
      cotizacion.solicitante?.dni || ""
    );


    document.getElementById(
      "cot_solicitante_dni"
    ).value =
      cotizacion.solicitante?.dni || "";


    document.getElementById(
      "cot_solicitante_tel"
    ).value =
      cotizacion.solicitante?.telefono || "";


    document.getElementById(
      "cot_solicitante_email"
    ).value =
      cotizacion.solicitante?.email || "";


    // ============================================================
    // FECHA
    // ============================================================

    const fechaCarga =
      cotizacion.fechas?.carga;

    document.getElementById(
      "cot_fecha_servicio"
    ).value =
      fechaCarga
        ? new Date(fechaCarga)
            .toISOString()
            .slice(0, 10)
        : "";



        //Esta parte fue modificada//

const inputLimiteConfirmacion =
  document.getElementById(
    "cot_fecha_limite_confirmacion"
  );


if (inputLimiteConfirmacion) {

  inputLimiteConfirmacion.value =
    cotizacion.fechas?.limite_confirmacion
      ? new Date(
          cotizacion.fechas.limite_confirmacion
        )
          .toISOString()
          .slice(0, 10)
      : "";

}

//Fin de parte modificada//


//Esta parte fue modificada//

const inputFechaEmision =
  document.getElementById(
    "cot_fecha_emision"
  );


if (inputFechaEmision) {

  inputFechaEmision.value =
    cotizacion.fechas?.emision
      ? new Date(
          cotizacion.fechas.emision
        )
          .toISOString()
          .slice(0, 10)
      : "";

}

//Fin de parte modificada//

    // ============================================================
    // SERVICIO
    // ============================================================

    document.getElementById(
      "cot_tipo_servicio"
    ).value =
      cotizacion.servicio?.tipo_servicio ||
      "";


    document.getElementById(
      "cot_tipo_transporte"
    ).value =
      cotizacion.servicio?.tipo_transporte ||
      "";


    document.getElementById(
      "cot_tipo_carga"
    ).value =
      cotizacion.servicio?.tipo_carga ||
      "";


    const camposEspecificosServicio = {
      cot_modalidad:
        cotizacion.servicio?.modalidad || "",
      cot_tamano_contenedor:
        cotizacion.servicio?.tamano_contenedor || "",
      cot_modelo_contenedor:
        cotizacion.servicio?.modelo_contenedor || "",
      cot_tipo_carga_suelta:
        cotizacion.servicio?.tipo_carga_suelta || "",
      cot_tipo_carga_otro:
        cotizacion.servicio?.tipo_carga_otro || "",
    };


    Object.entries(camposEspecificosServicio).forEach(
      ([idCampo, valor]) => {
        const campo = document.getElementById(idCampo);
        if (campo) campo.value = valor;
      }
    );


    document.getElementById(
      "cot_desc_carga"
    ).value =
      cotizacion.servicio?.descripcion_carga ||
      "";


    document.getElementById(
      "cot_peso"
    ).value =
      Number(
        cotizacion.servicio?.peso || 0
      );


    //Esta parte fue modificada//

const unidadGuardada =
  cotizacion.servicio?.unidad_medida || "";


document
  .querySelectorAll(
    'input[name="cot_unidad"]'
  )
  .forEach((radio) => {

    radio.checked =
      radio.value === unidadGuardada;

  });

//Fin de parte modificada//


    document.getElementById(
      "cot_cantidad"
    ).value =
      Number(
        cotizacion.servicio?.cantidad || 1
      );


    document.getElementById(
      "cot_medidas"
    ).value =
      cotizacion.servicio?.medidas ||
      "";


    // ============================================================
    // RUTA
    // ============================================================

    //Esta parte fue modificada//

const inputHoraInicio =
  document.getElementById(
    "cot_hora_inicio"
  );

if (inputHoraInicio) {

  inputHoraInicio.value =
    cotizacion.ruta?.hora_inicio || "";

}


const inputDevolucion =
  document.getElementById(
    "cot_devolucion"
  );

if (inputDevolucion) {

  inputDevolucion.value =
    cotizacion.ruta?.punto_devolucion || "";

}

actualizarCamposTipoCarga();
actualizarTipoCargaOtro();

//Fin de parte modificada//





    document.getElementById(
      "cot_inicio"
    ).value =
      cotizacion.ruta?.punto_inicio ||
      "";


    document.getElementById(
      "cot_final"
    ).value =
      cotizacion.ruta?.punto_final ||
      "";


    // ============================================================
    // VALORES CLIENTE
    // ============================================================

    document.getElementById(
      "cot_cli_subtotal"
    ).value =
      Number(
        cotizacion.valores
          ?.cliente
          ?.subtotal || 0
      );


    document.getElementById(
      "cot_cli_igv_pct"
    ).value =
      Number(
        cotizacion.valores
          ?.cliente
          ?.igv_porcentaje ?? 18
      );


    // ============================================================
    // VALORES PROVEEDOR
    // ============================================================

    document.getElementById(
      "cot_prov_subtotal"
    ).value =
      Number(
        cotizacion.valores
          ?.proveedor
          ?.subtotal || 0
      );


    document.getElementById(
      "cot_prov_igv_pct"
    ).value =
      Number(
        cotizacion.valores
          ?.proveedor
          ?.igv_porcentaje ?? 18
      );


    document.getElementById(
      "cot_detraccion_cliente"
    ).value =
      Number(
        cotizacion.valores
          ?.detraccion_cliente || 0
      );


    // Este campo no está presente en la versión actual del formulario.
    // La validación evita que el modo edición se interrumpa por ese motivo.
    const detraccionProveedor =
      document.getElementById(
        "cot_detraccion_proveedor"
      );

    if (detraccionProveedor) {
      detraccionProveedor.value =
        Number(
          cotizacion.valores
            ?.detraccion_proveedor || 0
        );
    }


    document.getElementById(
      "cot_comision"
    ).value =
      Number(
        cotizacion.valores
          ?.comision_venta || 0
      );


    // ============================================================
    // ESTADO
    // ============================================================

    document.getElementById(
      "cot_estado"
    ).value =
      cotizacion.estado ||
      "EN_NEGOCIACION";


    // ============================================================
    // OBSERVACIONES
    // ============================================================

    document.getElementById(
      "cot_observaciones"
    ).value =
      cotizacion.observaciones ||
      "";


    // Volvemos a calcular los valores visibles.
    calcularVistaCotizacion();


    // Cambiamos el texto del botón Guardar.
    const botonGuardar =
      document.querySelector(
        '#form-cotizacion button[type="submit"]'
      );


    if (botonGuardar) {

      botonGuardar.textContent =
        "ACTUALIZAR COTIZACIÓN";

    }


    // Llevamos al usuario hacia arriba.
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });


  } catch (error) {

    alert(
      "❌ No se pudo cargar la cotización:\n" +
      error.message
    );

  }

}

//Fin de parte modificada//






async function eliminarCotizacion(id) {

  const confirmar = confirm(
    "¿Está seguro de eliminar esta cotización?\n\n" +
    "Esta acción eliminará el registro de la base de datos."
  );

  if (!confirmar) {
    return;
  }

  try {

    const resultado = await api(`/api/cotizaciones/${id}`, {
      method: "DELETE",
    });

    alert(
      "✅ " +
      (resultado.mensaje || "Cotización eliminada correctamente")
    );

    // Recargamos únicamente el historial.
    await cargarTablaCotizaciones();

  } catch (error) {

    alert(
      "❌ No se pudo eliminar la cotización:\n" +
      error.message
    );

  }
}
//Fin de parte modificada//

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
    titulo: "A. Recojo de contenedor vacío",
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
    titulo: "B. Recojo en puerto",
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
    titulo: "C. Recojo en cliente",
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
    titulo: "D. Descarga en cliente",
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
    titulo: "E. Descarga en puerto",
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
    titulo: "F. Devolución de vacío",
    campos: [
      { numero: 61, nombre: "devolucion_vacio_punto", etiqueta: "Punto" },
      { numero: 62, nombre: "devolucion_vacio_h_cita", etiqueta: "Hora de cita", tipo: "time" },
      { numero: 63, nombre: "devolucion_vacio_h_llegada", etiqueta: "Hora de llegada", tipo: "time" },
      { numero: 64, nombre: "devolucion_vacio_h_salida", etiqueta: "Hora de salida", tipo: "time" },
      { numero: 65, nombre: "devolucion_vacio_fecha", etiqueta: "Fecha", tipo: "date" },
    ],
  },
];

const CAMPOS_DOCUMENTOS_OPERACION = [
  { numero: 68, nombre: "contenedor_numero", etiqueta: "Número de contenedor" },
  { numero: 69, nombre: "dua_numero", etiqueta: "Número de DUA" },
  { numero: 70, nombre: "dam_numero", etiqueta: "Número de DAM" },
  { numero: 71, nombre: "gr_remitente", etiqueta: "Guía de remisión del remitente" },
  { numero: 72, nombre: "gr_transportista_proveedor", etiqueta: "Guía del transportista proveedor" },
  { numero: 73, nombre: "gr_transportista_logistc_world", etiqueta: "Guía de LOGIN WORLD" },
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
    <details class="operacion-bloque">
      <summary>
        <span>Datos heredados de cotización</span>
        <small>Datos automáticos · Solo lectura</small>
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
    <details class="operacion-bloque">
      <summary>
        <span>Trazabilidad del servicio</span>
        <small>Recojo, carga, descarga y devolución</small>
      </summary>
      <div class="operacion-bloque__contenido">
        ${GRUPOS_TRAZABILIDAD_OPERACION.map((grupo) => `
          <section class="operacion-subgrupo">
            <h4>${grupo.titulo}</h4>
            ${renderCamposConfiguradosOperacion(grupo.campos, "trazabilidad")}
          </section>
        `).join("")}
      </div>
    </details>
  `;
}

function renderDocumentosOperacion() {
  return `
    <details class="operacion-bloque">
      <summary>
        <span>Control operativo y documentación</span>
        <small>Documentos del servicio</small>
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
    <details class="operacion-bloque">
      <summary>
        <span>Facturación y cierre</span>
        <small>Reservado para la fase de Facturación</small>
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

function renderOperaciones(area) {

  cambiarTitulo("Fase 2 — Operaciones");

  area.innerHTML = `

    <section class="maestro-form operacion-form-shell">

      <header class="maestro-form__header operacion-form__header">

        <div class="operacion-form__heading">

          <div class="operacion-form__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" role="img">
              <path d="M3 6h11v9H3z"></path>
              <path d="M14 9h4l3 3v3h-7z"></path>
              <circle cx="7" cy="17" r="2"></circle>
              <circle cx="18" cy="17" r="2"></circle>
            </svg>
          </div>

          <div>
            <span class="eyebrow">
              FASE 2 · CONTROL OPERATIVO
            </span>

            <h2 class="maestro-form__title">
              Registro de operación
            </h2>

            <p class="maestro-form__subtitle">
              Organiza el servicio, la unidad y cada punto del recorrido
              desde una cotización aceptada.
            </p>
          </div>
        </div>

        <div class="operacion-form__badges" aria-label="Características del registro">
          <span>Cotización vinculada</span>
          <span>Seguimiento integral</span>
        </div>

      </header>


      <form
        id="form-operacion"
        class="maestro-form__body operacion-form"
        novalidate
      >

        <nav class="operacion-flujo" aria-label="Flujo del formulario">
          <span class="operacion-flujo__item operacion-flujo__item--active">
            <i aria-hidden="true"></i>
            <span><b>Servicio</b><small>Cotización y fechas</small></span>
          </span>
          <span class="operacion-flujo__item">
            <i aria-hidden="true"></i>
            <span><b>Transporte</b><small>Chofer y unidad</small></span>
          </span>
          <span class="operacion-flujo__item">
            <i aria-hidden="true"></i>
            <span><b>Seguimiento</b><small>Trazabilidad del recorrido</small></span>
          </span>
          <span class="operacion-flujo__item">
            <i aria-hidden="true"></i>
            <span><b>Documentación</b><small>Guías e incidencias</small></span>
          </span>
        </nav>

        <!-- ===================================================== -->
        <!-- INFORMACIÓN GENERAL -->
        <!-- ===================================================== -->

        <details class="operacion-bloque">
          <summary>
            <span>Información principal</span>
            <small>Orden de servicio, cotización y fechas</small>
          </summary>
          <div class="operacion-bloque__contenido">

        <div class="maestro-form__grid">

          <div class="maestro-form__column">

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
                Proveedor asignado
              </label>

              <select
                id="op_proveedor"
                class="maestro-form__select"
                required
              >

                <option value="">
                  Seleccione un proveedor
                </option>

              </select>

            </div>


            <div class="maestro-form__field-group">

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
              <small>Seleccione de la lista o escriba las primeras palabras.</small>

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

          </div>


          <div class="maestro-form__column">

            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Fecha y hora de inicio del servicio
              </label>

              <input
                type="datetime-local"
                id="op_inicio"
                class="maestro-form__input"
                aria-describedby="op_inicio_ayuda"
                readonly
              >

              <small id="op_inicio_ayuda">
                Se completa automáticamente con la fecha y hora registradas en la cotización.
              </small>

            </div>


            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Fecha y hora de término del servicio
              </label>

              <input
                type="datetime-local"
                id="op_fin"
                class="maestro-form__input"
              >

            </div>


            <div class="maestro-form__field-group">

              <label class="maestro-form__label">
                Horas excedentes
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

        </div>

          </div>
        </details>


        ${renderDatosCotizadosOperacion()}


        <!-- ===================================================== -->
        <!-- CONDUCTOR -->
        <!-- ===================================================== -->

        <details class="operacion-bloque">
          <summary>
            <span>Datos del conductor</span>
            <small>Contacto, documento y licencia</small>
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
            <small>Solo se muestran conductores vinculados al proveedor o subproveedor seleccionado.</small>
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

        <details class="operacion-bloque">
          <summary>
            <span>Datos de la unidad</span>
            <small>Tracto, carreta y monitoreo GPS</small>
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
            <small>Solo se muestran unidades vinculadas al proveedor o subproveedor seleccionado.</small>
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


        ${renderTrazabilidadOperacion()}


        ${renderDocumentosOperacion()}


        <!-- ===================================================== -->
        <!-- INCIDENCIAS -->
        <!-- ===================================================== -->

        <details class="operacion-bloque">
          <summary>
            <span>Incidencias</span>
            <small>Eventos, demoras o situaciones imprevistas</small>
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

        <details class="operacion-bloque">
          <summary>
            <span>Notas operativas</span>
            <small>Observaciones adicionales de la ruta</small>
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

  agregarIncidenciaOperacion();


  cargarDatosInicialesOperacion();

  cargarTablaOperaciones();

}

//Fin de parte modificada//



async function cargarDatosInicialesOperacion() {

  try {

    const [
      cotizaciones,
      proveedores,
      operaciones,
      subproveedores,
      conductores,
      unidades
    ] = await Promise.all([
      api("/api/cotizaciones"),
      api("/api/entidades?tipo=PROVEEDOR"),
      api("/api/operaciones"),
      api("/api/entidades?tipo=SUBPROVEEDOR"),
      api("/api/conductores"),
      api("/api/unidades"),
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
    renderCatalogosOperacion();


    // Cotizaciones que ya tienen una operación.
    const cotizacionesUtilizadas = new Set(
      operaciones
        .map((operacion) =>
          operacion.cotizacion?._id ||
          operacion.cotizacion
        )
        .filter(Boolean)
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

            return !cotizacionesUtilizadas.has(
              cotizacion._id
            );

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


  if (
    selectProveedor &&
    proveedorId
  ) {

    const existeProveedor =
      Array.from(
        selectProveedor.options
      ).some(
        (option) =>
          option.value === proveedorId
      );


    if (existeProveedor) {
      selectProveedor.value =
        proveedorId;
    }

  }


  const inputInicio =
    document.getElementById(
      "op_inicio"
    );


  if (inputInicio) {
    inputInicio.value = fechaHoraCotizadaParaInput(cotizacion);
  }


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
  return Object.fromEntries(
    campos.map((campo) => [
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

    const operaciones =
      await api(
        "/api/operaciones"
      );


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
              ${filaDetalleOperacion(1, "Inicio del servicio", operacion.fechas?.inicio ? new Date(operacion.fechas.inicio).toLocaleString("es-PE") : "---")}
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
              ${filaDetalleOperacion(66, "Horas excedentes", operacion.horas_extra)}
              ${filaDetalleOperacion(67, "Observaciones de ruta", operacion.observaciones)}
              ${filasConfiguradasDetalleOperacion(
                CAMPOS_DOCUMENTOS_OPERACION,
                operacion.documentos || {}
              )}
              ${filaDetalleOperacion(74, "Término del servicio", operacion.fechas?.fin ? new Date(operacion.fechas.fin).toLocaleString("es-PE") : "---")}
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

async function editarOperacion(id) {

  try {

    const operacion =
      await api(
        `/api/operaciones/${id}`
      );


    operacionEditandoId = id;


    // Primero cargamos nuevamente
    // los combos.
    await cargarDatosInicialesOperacion();


    const cotizacionId =
      operacion.cotizacion?._id ||
      operacion.cotizacion ||
      "";

    const cotizacionVinculada =
      cotizacionesOperacionCache.find(
        (item) => item._id === cotizacionId
      ) || operacion.cotizacion || {};

    const ordenServicio =
      document.getElementById("op_orden_servicio");

    const numeroCotizacion =
      document.getElementById("op_numero_cotizacion");

    const proveedor =
      document.getElementById(
        "op_proveedor"
      );


    if (ordenServicio) {
      ordenServicio.value =
        cotizacionVinculada.numero_orden_servicio ||
        operacion.datos_cotizados?.numero_orden_servicio ||
        "";

      // No permitimos cambiar la orden vinculada
      // de una operación existente.
      ordenServicio.disabled = true;
    }

    if (numeroCotizacion) {
      numeroCotizacion.value =
        cotizacionVinculada.numero_cotizacion ||
        operacion.datos_cotizados?.numero_cotizacion ||
        "";
    }


    if (proveedor) {

      proveedor.value =
        operacion.proveedor?._id ||
        operacion.proveedor ||
        "";

    }


    precargarDatosCotizadosOperacion();

    cargarBloqueCamposOperacion(
      CAMPOS_DATOS_COTIZADOS_OPERACION,
      "datos_cotizados",
      operacion.datos_cotizados || {},
      true
    );


    document.getElementById(
      "op_sub_proveedor_ruc"
    ).value =
      operacion.sub_proveedor_ruc_contratado || "";

    const subproveedorVinculado = subproveedoresCache.find(
      (item) => item.documento === operacion.sub_proveedor_ruc_contratado
    );
    document.getElementById("op_subproveedor_busqueda").value =
      subproveedorVinculado?.razon_social ||
      operacion.sub_proveedor_nombre_contratado ||
      operacion.sub_proveedor_ruc_contratado ||
      "";


    document.getElementById(
      "op_estado"
    ).value =
      operacion.estado ||
      "POR_REVISAR";


    document.getElementById(
      "op_inicio"
    ).value =
      fechaHoraCotizadaParaInput(cotizacionVinculada);


    document.getElementById(
      "op_fin"
    ).value =
      fechaHoraParaInput(
        operacion.fechas?.fin
      );


    document.getElementById(
      "op_horas_extra"
    ).value =
      Number(
        operacion.horas_extra ||
        0
      );


    document.getElementById(
      "op_conductor_nombre"
    ).value =
      operacion.conductor?.nombre ||
      "";


    document.getElementById(
      "op_conductor_documento"
    ).value =
      operacion.conductor?.documento ||
      "";


    document.getElementById(
      "op_conductor_licencia"
    ).value =
      operacion.conductor?.licencia ||
      "";


    document.getElementById(
      "op_conductor_telefono"
    ).value =
      operacion.conductor?.telefono ||
      "";

    document.getElementById("op_conductor_busqueda").value =
      operacion.conductor?.nombre || "";


    document.getElementById(
      "op_unidad_placa"
    ).value =
      operacion.unidad?.placa ||
      "";


    document.getElementById(
      "op_unidad_tipo"
    ).value =
      operacion.unidad?.tipo ||
      "";


    document.getElementById(
      "op_unidad_marca_modelo"
    ).value =
      operacion.unidad
        ?.marca_modelo ||
      "";


    document.getElementById(
      "op_unidad_carreta_placa"
    ).value =
      operacion.unidad?.carreta_placa || "";


    document.getElementById(
      "op_unidad_marca"
    ).value =
      operacion.unidad?.marca || "";


    document.getElementById(
      "op_unidad_color"
    ).value =
      operacion.unidad?.color || "";


    document.getElementById(
      "op_unidad_modelo"
    ).value =
      operacion.unidad?.modelo || "";


    document.getElementById(
      "op_unidad_mtc_registro"
    ).value =
      operacion.unidad?.mtc_registro || "";


    document.getElementById(
      "op_unidad_gps_monitoreo"
    ).checked =
      Boolean(operacion.unidad?.gps_monitoreo);

    document.getElementById("op_unidad_busqueda").value =
      operacion.unidad?.placa || "";


    cargarBloqueCamposOperacion(
      camposTrazabilidadOperacion(),
      "trazabilidad",
      operacion.trazabilidad || {}
    );


    cargarBloqueCamposOperacion(
      CAMPOS_DOCUMENTOS_OPERACION,
      "documentos",
      operacion.documentos || {}
    );


    document.getElementById(
      "op_observaciones"
    ).value =
      operacion.observaciones ||
      "";


    cargarIncidenciasEnFormulario(
      operacion.incidencias ||
      []
    );


    const botonGuardar =
      document.getElementById(
        "btn-guardar-operacion"
      );


    const botonCancelar =
      document.getElementById(
        "btn-cancelar-edicion-operacion"
      );


    if (botonGuardar) {

      botonGuardar.textContent =
        "ACTUALIZAR OPERACIÓN";

    }


    if (botonCancelar) {

      botonCancelar.style.display =
        "inline-flex";

    }


    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });


  } catch (error) {

    alert(
      "❌ " +
      error.message
    );

  }

}

//Fin de parte modificada//

//Esta parte fue modificada//

function cargarIncidenciasEnFormulario(
  incidencias = []
) {

  const contenedor =
    document.getElementById(
      "contenedor-incidencias"
    );


  if (!contenedor) {
    return;
  }


  contenedor.innerHTML = "";


  incidencias.forEach(
    (incidencia) => {

      contenedor.insertAdjacentHTML(
        "beforeend",
        `

          <div
            class="
              maestro-form__table-row
              fila-incidencia
            "
            style="margin-bottom:10px;"
          >

            <input
              type="datetime-local"
              class="
                op-incidencia-fecha
                maestro-form__input
              "
              value="${esc(
                fechaHoraParaInput(
                  incidencia.fecha
                )
              )}"
            >


            <select
              class="
                op-incidencia-tipo
                maestro-form__select
              "
            >

              ${[
                "DEMORA",
                "AVERIA",
                "ACCIDENTE",
                "CLIENTE",
                "PROVEEDOR",
                "OTRO",
              ]
                .map(
                  (tipo) => `

                    <option
                      value="${tipo}"
                      ${
                        incidencia.tipo ===
                        tipo
                          ? "selected"
                          : ""
                      }
                    >
                      ${tipo}
                    </option>

                  `
                )
                .join("")}

            </select>


            <label class="operacion-incidencia__descripcion">
              <span>Descripción de la incidencia</span>
              <textarea
                class="op-incidencia-descripcion maestro-form__input"
                maxlength="1000"
                rows="3"
                placeholder="Describe lo ocurrido, sus efectos y las acciones tomadas"
              >${esc(incidencia.descripcion || "")}</textarea>
            </label>


            <button
              type="button"
              class="
                maestro-listado__btn-action
                maestro-listado__btn-action--delete
              "
              onclick="
                this
                  .closest(
                    '.fila-incidencia'
                  )
                  .remove()
              "
            >
              Quitar
            </button>

          </div>

        `
      );

    }
  );

}

//Fin de parte modificada//

//Esta parte fue modificada//

async function guardarOperacion(
  event
) {

  event.preventDefault();


  if (!usuarioActual?.id) {

    alert(
      "La sesión no contiene un usuario válido."
    );

    return;
  }


  const datos =
    construirDatosOperacion();


  if (!datos.cotizacion) {

    alert(
      "Seleccione un número de orden de servicio."
    );

    return;
  }


  if (!datos.proveedor) {

    alert(
      "Seleccione un proveedor."
    );

    return;
  }

  if (
    datos.sub_proveedor_nombre_contratado &&
    !datos.sub_proveedor_ruc_contratado
  ) {
    alert(
      "Seleccione el subproveedor de la lista o ingrese su RUC completo."
    );
    return;
  }


  if (
    datos.sub_proveedor_ruc_contratado &&
    !/^\d{11}$/.test(
      datos.sub_proveedor_ruc_contratado
    )
  ) {
    alert(
      "El RUC del subproveedor debe contener 11 dígitos."
    );
    return;
  }


  // Validamos coherencia entre
  // fecha inicial y final.
  if (
    datos.fechas.inicio &&
    datos.fechas.fin &&
    new Date(
      datos.fechas.fin
    ) <
    new Date(
      datos.fechas.inicio
    )
  ) 
  
  {

    alert(
      "La fecha de fin no puede ser anterior a la fecha de inicio."
    );

    return;
  }


  try {

    let resultado;


    if (operacionEditandoId) {

      resultado =
        await api(
          `/api/operaciones/${operacionEditandoId}`,
          {
            method: "PUT",

            body:
              JSON.stringify(
                datos
              ),
          }
        );

    } else {

      resultado =
        await api(
          "/api/operaciones",
          {
            method: "POST",

            body:
              JSON.stringify(
                datos
              ),
          }
        );

    }


    alert(
      "✅ " +
      (
        resultado.mensaje ||
        "Operación guardada correctamente"
      )
    );


    limpiarFormularioOperacion();


    await cargarDatosInicialesOperacion();

    await cargarTablaOperaciones();


  } catch (error) {

    alert(
      "❌ " +
      error.message
    );

  }

}

//Fin de parte modificada//

//Esta parte fue modificada//

function limpiarFormularioOperacion() {

  operacionEditandoId = null;


  const form =
    document.getElementById(
      "form-operacion"
    );


  form?.reset();


  const ordenServicio =
    document.getElementById(
      "op_orden_servicio"
    );


  if (ordenServicio) {
    ordenServicio.disabled = false;
  }


  const incidencias =
    document.getElementById(
      "contenedor-incidencias"
    );


  if (incidencias) {
    incidencias.innerHTML = "";
    agregarIncidenciaOperacion();
  }


  const horas =
    document.getElementById(
      "op_horas_extra"
    );


  if (horas) {
    horas.value = 0;
  }


  const estado =
    document.getElementById(
      "op_estado"
    );


  if (estado) {
    estado.value =
      "POR_REVISAR";
  }


  const botonGuardar =
    document.getElementById(
      "btn-guardar-operacion"
    );


  if (botonGuardar) {

    botonGuardar.textContent =
      "GUARDAR OPERACIÓN";

  }


  const botonCancelar =
    document.getElementById(
      "btn-cancelar-edicion-operacion"
    );


  if (botonCancelar) {

    botonCancelar.style.display =
      "none";

  }

}


async function cancelarEdicionOperacion() {

  limpiarFormularioOperacion();

  await cargarDatosInicialesOperacion();

}

//Fin de parte modificada//

//Esta parte fue modificada//

async function finalizarOperacion(id) {

  const confirmar =
    confirm(
      "¿Desea finalizar esta operación?\n\n" +
      "Una vez finalizada quedará disponible para la Fase 3 — Preliquidación y ya no podrá modificarse desde Operaciones."
    );


  if (!confirmar) {
    return;
  }


  try {

    const resultado =
      await api(
        `/api/operaciones/${id}/finalizar`,
        {
          method: "PUT",
        }
      );


    alert(
      "✅ " +
      (
        resultado.mensaje ||
        "Operación finalizada correctamente."
      )
    );


    if (
      operacionEditandoId === id
    ) {

      limpiarFormularioOperacion();

    }


    await cargarDatosInicialesOperacion();

    await cargarTablaOperaciones();


  } catch (error) {

    alert(
      "❌ No se pudo finalizar la operación:\n" +
      error.message
    );

  }

}

//Fin de parte modificada//

function agregarIncidenciaOperacion() {

  const contenedor =
    document.getElementById(
      "contenedor-incidencias"
    );

  if (!contenedor) {
    return;
  }


  contenedor.insertAdjacentHTML(
    "beforeend",
    `
      <div
        class="maestro-form__table-row fila-incidencia"
        style="margin-bottom:10px;"
      >

        <input
          type="datetime-local"
          class="op-incidencia-fecha maestro-form__input"
        >

        <select
          class="op-incidencia-tipo maestro-form__select"
        >
          <option value="DEMORA">
            Demora
          </option>

          <option value="AVERIA">
            Avería
          </option>

          <option value="ACCIDENTE">
            Accidente
          </option>

          <option value="CLIENTE">
            Cliente
          </option>

          <option value="PROVEEDOR">
            Proveedor
          </option>

          <option value="OTRO">
            Otro
          </option>
        </select>


        <label class="operacion-incidencia__descripcion">
          <span>Descripción de la incidencia</span>
          <textarea
            class="op-incidencia-descripcion maestro-form__input"
            maxlength="1000"
            rows="3"
            placeholder="Describe lo ocurrido, sus efectos y las acciones tomadas"
          ></textarea>
        </label>


        <button
          type="button"
          class="maestro-listado__btn-action maestro-listado__btn-action--delete"
          onclick="this.closest('.fila-incidencia').remove()"
        >
          Quitar
        </button>

      </div>
    `
  );
}


function obtenerIncidenciasOperacion() {

  return Array.from(
    document.querySelectorAll(
      ".fila-incidencia"
    )
  )
    .map((fila) => ({

      fecha:
        fila.querySelector(
          ".op-incidencia-fecha"
        )?.value || null,

      tipo:
        fila.querySelector(
          ".op-incidencia-tipo"
        )?.value || "OTRO",

      descripcion:
        fila.querySelector(
          ".op-incidencia-descripcion"
        )?.value.trim() || "",

    }))
    .filter(
      (incidencia) =>
        incidencia.descripcion
    );
}

//Fin de parte modificada//


//Esta parte se trata del registro de incidencia-Horas extras//

function construirDatosOperacion() {

  return {

    cotizacion:
      document.getElementById(
        "op_orden_servicio"
      )?.value || "",

    proveedor:
      document.getElementById(
        "op_proveedor"
      )?.value || "",

    responsable:
      usuarioActual?.id,

    sub_proveedor_ruc_contratado:
      document.getElementById(
        "op_sub_proveedor_ruc"
      )?.value.trim() || "",

    sub_proveedor_nombre_contratado: (() => {
      const ruc = document.getElementById("op_sub_proveedor_ruc")?.value || "";
      const seleccionado = subproveedoresCache.find(
        (item) => item.documento === ruc
      );
      return seleccionado?.razon_social ||
        document.getElementById("op_subproveedor_busqueda")?.value.trim() ||
        "";
    })(),

    conductor: {

      nombre:
        document.getElementById(
          "op_conductor_nombre"
        )?.value.trim() || "",

      documento:
        document.getElementById(
          "op_conductor_documento"
        )?.value.trim() || "",

      licencia:
        document.getElementById(
          "op_conductor_licencia"
        )?.value.trim() || "",

      telefono:
        document.getElementById(
          "op_conductor_telefono"
        )?.value.trim() || "",
    },

    unidad: {

      placa:
        document.getElementById(
          "op_unidad_placa"
        )?.value.trim() || "",

      carreta_placa:
        document.getElementById(
          "op_unidad_carreta_placa"
        )?.value.trim() || "",

      tipo:
        document.getElementById(
          "op_unidad_tipo"
        )?.value.trim() || "",

      marca:
        document.getElementById(
          "op_unidad_marca"
        )?.value.trim() || "",

      color:
        document.getElementById(
          "op_unidad_color"
        )?.value.trim() || "",

      modelo:
        document.getElementById(
          "op_unidad_modelo"
        )?.value.trim() || "",

      marca_modelo:
        document.getElementById(
          "op_unidad_marca_modelo"
        )?.value.trim() || "",

      mtc_registro:
        document.getElementById(
          "op_unidad_mtc_registro"
        )?.value.trim() || "",

      gps_monitoreo:
        Boolean(
          document.getElementById(
            "op_unidad_gps_monitoreo"
          )?.checked
        ),
    },

    fechas: {

      inicio:
        document.getElementById(
          "op_inicio"
        )?.value || null,

      fin:
        document.getElementById(
          "op_fin"
        )?.value || null,
    },

    trazabilidad:
      construirBloqueCamposOperacion(
        camposTrazabilidadOperacion(),
        "trazabilidad"
      ),

    horas_extra:
      leerNumeroInput(
        "op_horas_extra"
      ),

    incidencias:
      obtenerIncidenciasOperacion(),

    observaciones:
      document.getElementById(
        "op_observaciones"
      )?.value.trim() || "",

    documentos:
      construirBloqueCamposOperacion(
        CAMPOS_DOCUMENTOS_OPERACION,
        "documentos"
      ),

    estado:
      document.getElementById(
        "op_estado"
      )?.value || "POR_REVISAR",
  };
}


