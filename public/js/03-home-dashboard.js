function renderMantenimiento(area) {
  return renderGestionUsuarios(area);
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

  const horaInicio = new Date().getHours();
  const saludoInicio = horaInicio < 12
    ? "Buenos días"
    : horaInicio < 19
      ? "Buenas tardes"
      : "Buenas noches";
  const nombreInicio = esc(
    usuarioActual?.nombre ||
    usuarioActual?.email?.split("@")[0] ||
    "equipo"
  );
  const vistaInicioOperativa = ["OPERACIONES", "JEFE_OPERACIONES"].includes(
    String(usuarioActual?.rol || "").toUpperCase()
  );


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
              LOGIN WORLD · CONTROL LOGÍSTICO
            </span>

            <time datetime="${new Date().toISOString().slice(0, 10)}">
              ${esc(fechaInicioVisible)}
            </time>

          </div>


          <h1>
            ${saludoInicio},
            <span>${nombreInicio}.</span>
          </h1>


          <p>
            Todo el flujo de tu operación, ordenado en un solo lugar.
            Revisa las prioridades del día o continúa exactamente donde lo dejaste.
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


            <button
              type="button"
              class="home-btn home-btn--ghost"
              onclick="mostrarModulo('entidades')"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 6h16M4 12h16M4 18h10"></path>
              </svg>
              Registros
            </button>


          </div>


          <div class="home-welcome__metrics" aria-label="Resumen del sistema">

            <span>
              <strong>05</strong>
              <small>Etapas conectadas</small>
            </span>

            <span>
              <strong>06</strong>
              <small>Módulos disponibles</small>
            </span>

            <span>
              <strong>24/7</strong>
              <small>Visibilidad operativa</small>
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
              <span>CADENA OPERATIVA</span>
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
              <span class="is-active"><b>03</b><small>Cerrar</small></span>
            </div>

          </div>


          <span class="home-visual-chip home-visual-chip--bottom">
            <b>●</b>
            Sistema operativo
          </span>


        </div>


      </div>



      <!-- ================================================= -->
      <!-- CONTROL DE SERVICIOS -->
      <!-- ================================================= -->

      <section class="home-services" aria-labelledby="home-services-title">

        <header class="home-services__header">

          <div class="home-services__header-copy">
            <span class="home-services__eyebrow">
              CENTRO DE PRIORIDADES
            </span>

            <h2 id="home-services-title">
              Servicios que requieren atención
            </h2>

            <p>
              Consulta el estado real de cada servicio y cambia de vista usando las tarjetas.
            </p>
          </div>


          <div class="home-services__actions">

            <span id="home-services-updated" class="home-services__updated">
              Sincronizando información…
            </span>

            <button
              type="button"
              class="home-services__refresh"
              onclick="cargarResumenServiciosInicio()"
              aria-label="Actualizar servicios que requieren atención"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20 6v5h-5"></path>
                <path d="M4 18v-5h5"></path>
                <path d="M6.1 9a7 7 0 0 1 11.5-2.6L20 11"></path>
                <path d="m4 13 2.4 4.6A7 7 0 0 0 17.9 15"></path>
              </svg>
              Actualizar
            </button>

          </div>

        </header>


        <div class="home-services__metrics" aria-label="Filtros por estado del servicio">

          <button
            type="button"
            class="home-services__metric home-services__metric--attention is-active"
            data-filter="POR_ATENDER"
            aria-pressed="true"
            onclick="aplicarFiltroServiciosInicio('POR_ATENDER')"
          >
            <span>Servicios por atender</span>
            <strong id="home-services-attention">—</strong>
            <small>Requieren completar una acción</small>
          </button>

          <button
            type="button"
            class="home-services__metric home-services__metric--today"
            data-filter="HOY"
            aria-pressed="false"
            onclick="aplicarFiltroServiciosInicio('HOY')"
          >
            <span>Servicios para hoy</span>
            <strong id="home-services-today">—</strong>
            <small>Programados para el día</small>
          </button>

          <button
            type="button"
            class="home-services__metric home-services__metric--next"
            data-filter="PROXIMO"
            aria-pressed="false"
            onclick="aplicarFiltroServiciosInicio('PROXIMO')"
          >
            <span>Próximos servicios</span>
            <strong id="home-services-next">—</strong>
            <small>Programados después de hoy</small>
          </button>

          <button
            type="button"
            class="home-services__metric home-services__metric--completed"
            data-filter="CONCLUIDO"
            aria-pressed="false"
            onclick="aplicarFiltroServiciosInicio('CONCLUIDO')"
          >
            <span>Servicios concluidos</span>
            <strong id="home-services-completed">—</strong>
            <small>${vistaInicioOperativa
              ? "Completaron la fase de operaciones"
              : "Completaron todas las fases"}</small>
          </button>

          <button
            type="button"
            class="home-services__metric home-services__metric--all"
            data-filter="TODOS"
            aria-pressed="false"
            onclick="aplicarFiltroServiciosInicio('TODOS')"
          >
            <span>Todos los servicios</span>
            <strong id="home-services-all">—</strong>
            <small>Vista completa del historial</small>
          </button>

        </div>


        <section class="home-week" id="home-week" data-day="" aria-labelledby="home-week-title">
          <header>
            <div>
              <span>Agenda operativa</span>
              <h3 id="home-week-title">Programación por días</h3>
            </div>
            <small>Semana actual · lunes a viernes</small>
          </header>
          <div class="home-week__days" role="group" aria-label="Filtrar por día de la semana">
            ${[
              [1, "Lunes"],
              [2, "Martes"],
              [3, "Miércoles"],
              [4, "Jueves"],
              [5, "Viernes"],
            ].map(([dia, etiqueta]) => `
              <button type="button" data-week-day="${dia}" aria-pressed="false" onclick="aplicarDiaProgramacionInicio(${dia})">
                <span>${etiqueta}</span>
                <strong id="home-week-day-${dia}">0</strong>
              </button>
            `).join("")}
          </div>
        </section>


        <div class="home-services__toolbar">

          <label class="home-services__search" for="home-services-search">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="7"></circle>
              <path d="m20 20-4-4"></path>
            </svg>
            <input
              id="home-services-search"
              type="search"
              placeholder="Buscar por orden, cliente o ruta"
              oninput="renderTablaResumenServiciosInicio()"
            >
          </label>

          <div class="home-services__filters" aria-label="Filtros de servicios">
            <label class="home-services__filter" for="home-services-period-filter">
              <span>Período</span>
              <select
                id="home-services-period-filter"
                onchange="limpiarDiaProgramacionInicio(); renderTablaResumenServiciosInicio()"
              >
                <option value="TODOS">Cualquier fecha</option>
                <option value="DIA">Hoy</option>
                <option value="SEMANA">Esta semana</option>
                <option value="MES">Este mes</option>
              </select>
            </label>

            <label class="home-services__filter" for="home-services-client-filter">
              <span>Cliente</span>
              <select
                id="home-services-client-filter"
                onchange="renderTablaResumenServiciosInicio()"
              >
                <option value="TODOS">Todos los clientes</option>
              </select>
            </label>

            <label class="home-services__filter" for="home-services-status-filter">
              <span>Estado</span>
              <select
                id="home-services-status-filter"
                onchange="renderTablaResumenServiciosInicio()"
              >
                <option value="TODOS">Todos los estados</option>
                <option value="POR_ATENDER" selected>Por atender</option>
                <option value="HOY">Programado para hoy</option>
                <option value="PROXIMO">Próximo servicio</option>
                <option value="CONCLUIDO">Concluido</option>
                <option value="CANCELADO">Cancelado</option>
              </select>
            </label>

            <button
              type="button"
              class="home-services__clear"
              onclick="limpiarFiltrosServiciosInicio()"
            >
              Limpiar filtros
            </button>
          </div>

          <span id="home-services-results" class="home-services__results">
            Preparando bandeja…
          </span>

        </div>


        <div class="home-services__table-wrap">

          <table class="home-services__table">

            <thead>
              <tr>
                <th>Estado</th>
                <th>Servicio</th>
                <th>Cliente</th>
                <th>Programación</th>
                <th>Ruta</th>
                <th>Seguimiento</th>
                <th>Acción</th>
              </tr>
            </thead>

            <tbody id="home-services-body">
              <tr>
                <td colspan="7" class="home-services__empty">
                  Cargando el estado completo de los servicios...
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
            NAVEGACIÓN PRINCIPAL
          </span>

          <h2>
            Continúa con tu flujo de trabajo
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



        <!-- GUÍAS DE REMISIÓN -->

        <button
          type="button"
          class="home-module-card home-module-card--ready"
          onclick="mostrarModulo('guias-remision')"
        >

          <div class="home-module-card__number">
            02B
          </div>


          <span class="home-module-card__status home-module-card__status--ready">
            Operativo
          </span>


          <div class="home-module-card__content">

            <h3>
              Guías de remisión
            </h3>

            <p>
              Emitir y consultar documentos de traslado.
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
          class="home-module-card home-module-card--ready"
          onclick="mostrarModulo('finanzas')"
        >

          <div class="home-module-card__number">
            04
          </div>


          <span class="home-module-card__status home-module-card__status--ready">
            Operativo
          </span>


          <div class="home-module-card__content">

            <h3>
              Facturación
            </h3>

            <p>
              Emitir comprobantes y controlar el ciclo de cobro.
            </p>

          </div>


          <span class="home-module-card__arrow">
            →
          </span>

        </button>



        <!-- BI -->

        <button
          type="button"
          class="home-module-card home-module-card--ready"
          onclick="mostrarModulo('bi')"
        >

          <div class="home-module-card__number">
            05
          </div>


          <span class="home-module-card__status home-module-card__status--ready">
            Operativo
          </span>


          <div class="home-module-card__content">

            <h3>
              BI / Reportes
            </h3>

            <p>
              Analizar indicadores, alertas y rentabilidad del negocio.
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
        orden: fecha.getTime(),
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
  const [horas, minutos] = String(hora).split(":").map(Number);
  if (Number.isFinite(horas)) {
    fechaLocal.setHours(horas, Number.isFinite(minutos) ? minutos : 0);
  }
  const fechaVisible = new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(fechaLocal);

  return {
    clave,
    orden: fechaLocal.getTime(),
    etiqueta: hora ? `${fechaVisible} · ${hora}` : fechaVisible,
  };
}


// Agrupa los servicios por día de inicio, del más antiguo al más reciente.
// Los servicios sin fecha quedan en un grupo final con clave vacía.
function agruparServiciosPorFechaInicio(servicios = []) {
  const grupos = new Map();

  servicios.forEach((servicio) => {
    const clave = servicio?.fecha?.clave || "";
    if (!grupos.has(clave)) grupos.set(clave, []);
    grupos.get(clave).push(servicio);
  });

  const ordenServicio = (servicio) =>
    Number.isFinite(servicio?.fecha?.orden) ? servicio.fecha.orden : Infinity;

  return [...grupos.entries()]
    .sort(([a], [b]) => {
      if (!a) return 1;
      if (!b) return -1;
      return a.localeCompare(b);
    })
    .map(([clave, lista]) => ({
      clave,
      servicios: lista.slice().sort((a, b) =>
        ordenServicio(a) - ordenServicio(b) ||
        String(a?.cotizacion?.numero_orden_servicio || "").localeCompare(
          String(b?.cotizacion?.numero_orden_servicio || ""),
          "es",
          { numeric: true }
        )
      ),
    }));
}


function etiquetaDiaAgendaInicio(clave) {
  const fecha = fechaLocalDesdeClaveInicio(clave);
  if (!fecha) {
    return { numero: "", dia: "Fecha por definir", mes: "" };
  }

  return {
    numero: String(fecha.getDate()),
    dia: new Intl.DateTimeFormat("es-PE", { weekday: "long" }).format(fecha),
    mes: new Intl.DateTimeFormat("es-PE", { month: "long", year: "numeric" }).format(fecha),
  };
}

function categoriaProgramacionServicio(claveFecha) {
  if (!claveFecha) return "POR_ATENDER";

  const hoy = claveFechaLocal(new Date());

  if (claveFecha < hoy) return "POR_ATENDER";
  if (claveFecha === hoy) return "HOY";
  return "PROXIMO";
}


function textoProgramacionServicio(categoria) {
  return {
    POR_ATENDER: "Por atender",
    HOY: "Programado para hoy",
    PROXIMO: "Próximo servicio",
    CONCLUIDO: "Servicio concluido",
    CANCELADO: "Servicio cancelado",
  }[categoria] || "Fecha por definir";
}


function diferenciaDiasProgramacion(claveFecha) {
  if (!claveFecha) return null;

  const partes = claveFecha.split("-").map(Number);
  if (partes.length !== 3 || partes.some((parte) => !Number.isFinite(parte))) {
    return null;
  }

  const fecha = new Date(partes[0], partes[1] - 1, partes[2]);
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  return Math.round((fecha.getTime() - hoy.getTime()) / 86400000);
}


function detalleProgramacionServicio(servicio) {
  const diferencia = diferenciaDiasProgramacion(servicio.fecha.clave);

  if (servicio.categoria === "CONCLUIDO") {
    if (servicio.alcance === "OPERACIONES") {
      return "Fase de operaciones completada";
    }
    return servicio.factura?.numero
      ? `Facturado como ${servicio.factura.numero}`
      : "Flujo completado exitosamente";
  }

  if (servicio.categoria === "CANCELADO") {
    return "No completó el flujo";
  }

  if (servicio.categoria === "HOY") {
    return "Atención durante el día";
  }

  if (servicio.categoria === "POR_ATENDER") {
    if (servicio.preliquidacion?.estado === "APROBADA") {
      return "Pendiente de facturación";
    }
    if (servicio.preliquidacion) {
      return "Preliquidación pendiente";
    }
    if (estadoOperacionExitoso(servicio.operacion?.estado)) {
      return "Pendiente de preliquidación";
    }
    if (!servicio.fecha.clave) {
      return "Falta fecha y hora";
    }
    if (diferencia !== null && diferencia < 0) {
      const dias = Math.abs(diferencia);
      return `${dias} ${dias === 1 ? "día pendiente" : "días pendientes"}`;
    }
    return servicio.operacion
      ? "Gestión operativa pendiente"
      : "Pendiente de iniciar";
  }

  if (diferencia === 1) return "Programado para mañana";
  return diferencia > 1 ? `Programado en ${diferencia} días` : "En agenda";
}


function textoSeguimientoServicioInicio(
  operacion,
  preliquidacion,
  factura,
  alcance = "COMPLETO"
) {
  if (!operacion) return "Sin iniciar";

  if (estadoOperacionCancelado(operacion.estado)) return "Cancelado";
  if (alcance === "OPERACIONES") {
    if (estadoOperacionExitoso(operacion.estado)) return "Operación completada";
    return {
      POR_REVISAR: "Por revisar",
      EN_CURSO: "En curso",
    }[String(operacion.estado || "").toUpperCase()] || "En seguimiento";
  }
  if (["ACEPTADA", "OBSERVADA"].includes(factura?.estado)) return "Concluido";
  if (factura) return "Factura pendiente de SUNAT";
  if (preliquidacion?.estado === "APROBADA") return "Por facturar";
  if (preliquidacion) return "En preliquidación";
  if (estadoOperacionExitoso(operacion.estado)) return "Por preliquidar";

  return {
    POR_REVISAR: "Por revisar",
    EN_CURSO: "En curso",
  }[String(operacion.estado || "").toUpperCase()] || "En seguimiento";
}


function claseSeguimientoServicioInicio(
  operacion,
  preliquidacion,
  factura,
  alcance = "COMPLETO"
) {
  if (!operacion) return "sin_iniciar";
  if (estadoOperacionCancelado(operacion.estado)) return "cancelado";
  if (alcance === "OPERACIONES") {
    if (estadoOperacionExitoso(operacion.estado)) return "concluido";
    return String(operacion.estado || "seguimiento").toLowerCase();
  }
  if (["ACEPTADA", "OBSERVADA"].includes(factura?.estado)) return "concluido";
  if (factura) return "por_facturar";
  if (preliquidacion?.estado === "APROBADA") return "por_facturar";
  if (preliquidacion) return "en_preliquidacion";
  if (estadoOperacionExitoso(operacion.estado)) return "por_preliquidar";
  return String(operacion.estado || "seguimiento").toLowerCase();
}


function idCotizacionOperacion(operacion) {
  return String(
    operacion?.cotizacion?._id ||
    operacion?.cotizacion ||
    ""
  );
}


function estadoOperacionExitoso(estado) {
  return ["FINALIZADA", "CERRADA"].includes(
    String(estado || "").toUpperCase()
  );
}


function estadoOperacionCancelado(estado) {
  return String(estado || "").toUpperCase() === "CANCELADA";
}


function idReferenciaInicio(valor) {
  return String(valor?._id || valor || "");
}


function construirResumenServiciosInicio(
  cotizaciones,
  operaciones,
  preliquidaciones = [],
  facturas = [],
  alcance = "COMPLETO"
) {
  const operacionesPorCotizacion = new Map(
    operaciones.map((operacion) => [
      idCotizacionOperacion(operacion),
      operacion,
    ])
  );
  const preliquidacionesPorOperacion = new Map(
    preliquidaciones.map((preliquidacion) => [
      idReferenciaInicio(preliquidacion.operacion),
      preliquidacion,
    ])
  );
  const facturasPorOperacion = new Map(
    facturas.map((factura) => [
      idReferenciaInicio(factura.operacion),
      factura,
    ])
  );
  const facturasPorPreliquidacion = new Map(
    facturas.map((factura) => [
      idReferenciaInicio(factura.preliquidacion),
      factura,
    ])
  );

  return cotizaciones
    .filter((cotizacion) => cotizacion.estado === "ACEPTADA")
    .map((cotizacion) => {
      const operacion = operacionesPorCotizacion.get(
        String(cotizacion._id)
      );
      const preliquidacion = preliquidacionesPorOperacion.get(
        idReferenciaInicio(operacion?._id)
      );
      const factura = facturasPorOperacion.get(
        idReferenciaInicio(operacion?._id)
      ) || facturasPorPreliquidacion.get(
        idReferenciaInicio(preliquidacion?._id)
      );
      const concluido = alcance === "OPERACIONES"
        ? estadoOperacionExitoso(operacion?.estado)
        : Boolean(
            estadoOperacionExitoso(operacion?.estado) &&
            preliquidacion?.estado === "APROBADA" &&
            ["ACEPTADA", "OBSERVADA"].includes(factura?.estado)
          );

      const fecha = datosFechaResumenServicio(
        cotizacion,
        operacion
      );
      const categoria = estadoOperacionCancelado(operacion?.estado)
        ? "CANCELADO"
        : concluido
          ? "CONCLUIDO"
          : (
              estadoOperacionExitoso(operacion?.estado) ||
              preliquidacion
            )
            ? "POR_ATENDER"
            : categoriaProgramacionServicio(fecha.clave);

      return {
        cotizacion,
        operacion,
        preliquidacion,
        factura,
        alcance,
        fecha,
        categoria,
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      const prioridad = {
        POR_ATENDER: 0,
        HOY: 1,
        PROXIMO: 2,
        CONCLUIDO: 3,
        CANCELADO: 4,
      };
      const diferenciaPrioridad =
        (prioridad[a.categoria] ?? 9) - (prioridad[b.categoria] ?? 9);

      if (diferenciaPrioridad !== 0) return diferenciaPrioridad;
      if (!a.fecha.clave && !b.fecha.clave) return 0;
      if (!a.fecha.clave) return 1;
      if (!b.fecha.clave) return -1;
      return a.fecha.clave.localeCompare(b.fecha.clave);
    });
}


function actualizarMetricasResumenServiciosInicio() {
  const totales = resumenServiciosInicioCache.reduce(
    (acumulado, servicio) => {
      if (Object.hasOwn(acumulado, servicio.categoria)) {
        acumulado[servicio.categoria] += 1;
      }
      return acumulado;
    },
    { POR_ATENDER: 0, HOY: 0, PROXIMO: 0, CONCLUIDO: 0, CANCELADO: 0 }
  );
  const porAtender =
    totales.POR_ATENDER +
    totales.HOY +
    totales.PROXIMO;

  const valores = {
    "home-services-attention": porAtender,
    "home-services-completed": totales.CONCLUIDO,
    "home-services-today": totales.HOY,
    "home-services-next": totales.PROXIMO,
    "home-services-all": resumenServiciosInicioCache.length,
  };

  Object.entries(valores).forEach(([id, valor]) => {
    const elemento = document.getElementById(id);
    if (elemento) elemento.textContent = String(valor);
  });

  actualizarProgramacionSemanalInicio();
}


function aplicarFiltroServiciosInicio(filtro) {
  const selector = document.getElementById("home-services-status-filter");
  if (selector) selector.value = filtro;
  renderTablaResumenServiciosInicio();
}


function coincidePeriodoServicioInicio(claveFecha, periodo, referencia = new Date()) {
  if (periodo === "TODOS") return true;
  if (!claveFecha) return false;

  const hoy = new Date(
    referencia.getFullYear(),
    referencia.getMonth(),
    referencia.getDate()
  );

  if (periodo === "DIA") return claveFecha === claveFechaLocal(hoy);
  if (periodo === "MES") {
    return claveFecha.startsWith(claveFechaLocal(hoy).slice(0, 7));
  }
  if (periodo === "SEMANA") {
    const inicio = new Date(hoy);
    const diaSemana = (inicio.getDay() + 6) % 7;
    inicio.setDate(inicio.getDate() - diaSemana);
    const fin = new Date(inicio);
    fin.setDate(fin.getDate() + 6);
    return claveFecha >= claveFechaLocal(inicio) && claveFecha <= claveFechaLocal(fin);
  }

  return true;
}


function fechaLocalDesdeClaveInicio(claveFecha) {
  const partes = String(claveFecha || "").split("-").map(Number);
  if (partes.length !== 3 || partes.some((parte) => !Number.isFinite(parte))) {
    return null;
  }
  return new Date(partes[0], partes[1] - 1, partes[2]);
}


function coincideDiaProgramacionInicio(claveFecha, dia, referencia = new Date()) {
  if (!dia) return true;
  const fecha = fechaLocalDesdeClaveInicio(claveFecha);
  return Boolean(
    fecha &&
    fecha.getDay() === Number(dia) &&
    coincidePeriodoServicioInicio(claveFecha, "SEMANA", referencia)
  );
}


function actualizarProgramacionSemanalInicio() {
  for (let dia = 1; dia <= 5; dia += 1) {
    const cantidad = resumenServiciosInicioCache.filter((servicio) =>
      coincideDiaProgramacionInicio(servicio.fecha.clave, dia)
    ).length;
    const contador = document.getElementById(`home-week-day-${dia}`);
    if (contador) contador.textContent = String(cantidad);
  }
}


function aplicarDiaProgramacionInicio(dia) {
  const semana = document.getElementById("home-week");
  const periodo = document.getElementById("home-services-period-filter");
  if (semana) semana.dataset.day = String(dia);
  if (periodo) periodo.value = "SEMANA";
  renderTablaResumenServiciosInicio();
}


function limpiarDiaProgramacionInicio() {
  const semana = document.getElementById("home-week");
  if (semana) semana.dataset.day = "";
}


function faltantesCotizacionServicioInicio(servicio = {}) {
  const cotizacion = servicio.cotizacion || {};
  const faltantes = [];
  if (!cotizacion.proveedor_sugerido) faltantes.push("Proveedor");
  return faltantes;
}


function claveClienteServicioInicio(servicio) {
  const cliente = servicio?.cotizacion?.cliente || {};
  return String(cliente._id || cliente.razon_social || "SIN_CLIENTE");
}


function actualizarClientesFiltroServiciosInicio() {
  const selector = document.getElementById("home-services-client-filter");
  if (!selector) return;

  const seleccionAnterior = selector.value || "TODOS";
  const clientes = new Map();
  resumenServiciosInicioCache.forEach((servicio) => {
    const cliente = servicio?.cotizacion?.cliente || {};
    const clave = claveClienteServicioInicio(servicio);
    const nombre = cliente.razon_social || "Cliente sin identificar";
    if (!clientes.has(clave)) clientes.set(clave, nombre);
  });

  const opciones = [...clientes.entries()].sort((a, b) =>
    a[1].localeCompare(b[1], "es", { sensitivity: "base" })
  );
  selector.innerHTML = `
    <option value="TODOS">Todos los clientes</option>
    ${opciones.map(([clave, nombre]) =>
      `<option value="${esc(clave)}">${esc(nombre)}</option>`
    ).join("")}
  `;
  selector.value = opciones.some(([clave]) => clave === seleccionAnterior)
    ? seleccionAnterior
    : "TODOS";
}


function limpiarFiltrosServiciosInicio() {
  const busqueda = document.getElementById("home-services-search");
  const periodo = document.getElementById("home-services-period-filter");
  const cliente = document.getElementById("home-services-client-filter");
  const estado = document.getElementById("home-services-status-filter");
  if (busqueda) busqueda.value = "";
  if (periodo) periodo.value = "TODOS";
  if (cliente) cliente.value = "TODOS";
  if (estado) estado.value = "TODOS";
  limpiarDiaProgramacionInicio();
  renderTablaResumenServiciosInicio();
}


function renderTablaResumenServiciosInicio() {
  const cuerpo = document.getElementById("home-services-body");
  const filtro = document.getElementById("home-services-status-filter")
    ?.value || "POR_ATENDER";
  const periodo = document.getElementById("home-services-period-filter")
    ?.value || "TODOS";
  const clienteSeleccionado = document.getElementById("home-services-client-filter")
    ?.value || "TODOS";
  const diaProgramacion = document.getElementById("home-week")?.dataset.day || "";
  const busqueda = normalizarTextoCotizacion(
    document.getElementById("home-services-search")?.value || ""
  );

  if (!cuerpo) return;

  document.querySelectorAll(".home-services__metric").forEach((metrica) => {
    const activa = metrica.dataset.filter === filtro;
    metrica.classList.toggle("is-active", activa);
    metrica.setAttribute("aria-pressed", String(activa));
  });

  const servicios = resumenServiciosInicioCache.filter(
    (servicio) => {
      const coincideFiltro =
        filtro === "TODOS" ||
        (filtro === "POR_ATENDER"
          ? ["POR_ATENDER", "HOY", "PROXIMO"].includes(servicio.categoria)
          : servicio.categoria === filtro);
      if (!coincideFiltro) return false;
      if (!coincidePeriodoServicioInicio(servicio.fecha.clave, periodo)) {
        return false;
      }
      if (!coincideDiaProgramacionInicio(servicio.fecha.clave, diaProgramacion)) {
        return false;
      }
      if (
        clienteSeleccionado !== "TODOS" &&
        claveClienteServicioInicio(servicio) !== clienteSeleccionado
      ) return false;
      if (!busqueda) return true;

      const cotizacion = servicio.cotizacion;
      const cliente = cotizacion.cliente || {};
      const texto = normalizarTextoCotizacion([
        cotizacion.numero_orden_servicio,
        cotizacion.numero_cotizacion,
        cliente.razon_social,
        cotizacion.servicio?.tipo_servicio,
        cotizacion.servicio?.tipo_carga,
        cotizacion.ruta?.punto_inicio,
        cotizacion.ruta?.punto_final,
        servicio.operacion?.trayecto?.punto_inicio,
        servicio.operacion?.trayecto?.punto_final,
      ].filter(Boolean).join(" "));

      return texto.includes(busqueda);
    }
  );

  const resultados = document.getElementById("home-services-results");
  if (resultados) {
    resultados.textContent = `${servicios.length} de ${resumenServiciosInicioCache.length} ${
      resumenServiciosInicioCache.length === 1 ? "servicio" : "servicios"
    }`;
  }


  document.querySelectorAll("[data-week-day]").forEach((boton) => {
    const activo = boton.dataset.weekDay === String(diaProgramacion);
    boton.classList.toggle("is-active", activo);
    boton.setAttribute("aria-pressed", String(activo));
  });

  if (!servicios.length) {
    const mensajesVacios = {
      POR_ATENDER: [
        "No hay servicios por atender",
        "No existen acciones pendientes en este momento.",
      ],
      HOY: [
        "No hay servicios para hoy",
        "No existen servicios programados para la fecha actual.",
      ],
      PROXIMO: [
        "No hay próximos servicios",
        "No existen servicios programados después de hoy.",
      ],
      CONCLUIDO: [
        "Todavía no hay servicios concluidos",
        "Aquí aparecerán los servicios que completen todas las fases.",
      ],
      TODOS: [
        "Todavía no hay servicios registrados",
        "Los servicios aceptados aparecerán en esta vista.",
      ],
    };
    const mensaje = mensajesVacios[filtro] || mensajesVacios.TODOS;
    cuerpo.innerHTML = `
      <tr>
        <td colspan="7" class="home-services__empty">
          <span class="home-services__empty-icon" aria-hidden="true">✓</span>
          <strong>${mensaje[0]}</strong>
          <small>${mensaje[1]}</small>
        </td>
      </tr>
    `;
    return;
  }

  cuerpo.innerHTML = agruparServiciosPorFechaInicio(servicios).map((grupo) => {
    const dia = etiquetaDiaAgendaInicio(grupo.clave);
    const cantidad = grupo.servicios.length;
    const cabecera = `
      <tr class="home-services__day${grupo.clave === claveFechaLocal(new Date()) ? " home-services__day--today" : ""}">
        <th colspan="7" scope="rowgroup">
          <div class="home-services__day-label">
            ${dia.numero ? `<strong>${esc(dia.numero)}</strong>` : ""}
            <span>${esc(dia.dia)}</span>
            ${dia.mes ? `<small>${esc(dia.mes)}</small>` : ""}
            <em>${cantidad} ${cantidad === 1 ? "servicio" : "servicios"}</em>
          </div>
        </th>
      </tr>
    `;

    return cabecera + grupo.servicios.map(filaServicioResumenInicio).join("");
  }).join("");
}


function filaServicioResumenInicio(servicio) {
    const cotizacion = servicio.cotizacion;
    const cliente = cotizacion.cliente || {};
    const tipoServicio =
      cotizacion.servicio?.tipo_servicio ||
      cotizacion.servicio?.tipo_carga ||
      "Servicio logístico";
    const puntoInicio = cotizacion.ruta?.punto_inicio || "Origen por definir";
    const puntoFinal = cotizacion.ruta?.punto_final || "Destino por definir";
    const operacionId = servicio.operacion?._id || "";
    const facturaId = servicio.factura?._id || "";
    const concluido = servicio.categoria === "CONCLUIDO";
    const faltantes = faltantesCotizacionServicioInicio(servicio);
    const trayecto = servicio.operacion?.trayecto || cotizacion.ruta || {};

    return `
      <tr class="home-services__row home-services__row--${servicio.categoria.toLowerCase()} ${faltantes.length ? "home-services__row--missing" : ""}">
        <td data-label="Estado">
          <div class="home-services__priority">
            <span class="home-services__status home-services__status--${servicio.categoria.toLowerCase()}">
              ${esc(textoProgramacionServicio(servicio.categoria))}
            </span>
            <small class="home-services__priority-detail">
              ${faltantes.length
                ? `<span class="home-services__missing-label">Dato pendiente</span>${esc(faltantes.join(" · "))}`
                : esc(detalleProgramacionServicio(servicio))}
            </small>
          </div>
        </td>
        <td data-label="Servicio">
          <div class="home-services__service">
            <strong>${esc(cotizacion.numero_orden_servicio || "Sin orden")}</strong>
            <span>${esc(cotizacion.numero_cotizacion || "Sin cotización")}</span>
            <small>${esc(tipoServicio.replaceAll("_", " "))}</small>
          </div>
        </td>
        <td data-label="Cliente">
          <strong class="home-services__client">
            ${esc(cliente.razon_social || "Cliente sin identificar")}
          </strong>
        </td>
        <td data-label="Programación">
          <div class="home-services__schedule">
            <strong>${esc(servicio.fecha.etiqueta)}</strong>
            <small>${servicio.operacion ? "Fecha operativa" : "Fecha cotizada"}</small>
          </div>
        </td>
        <td data-label="Ruta">
          <div class="home-services__route">
            <span>${esc(trayecto.punto_inicio || puntoInicio)}</span>
            <i aria-hidden="true">→</i>
            <span>${esc(trayecto.punto_final || puntoFinal)}</span>
          </div>
        </td>
        <td data-label="Seguimiento">
          <span class="home-services__tracking home-services__tracking--${esc(
            claseSeguimientoServicioInicio(
              servicio.operacion,
              servicio.preliquidacion,
              servicio.factura,
              servicio.alcance
            )
          )}">
            <i aria-hidden="true"></i>
            ${esc(textoSeguimientoServicioInicio(
              servicio.operacion,
              servicio.preliquidacion,
              servicio.factura,
              servicio.alcance
            ))}
          </span>
        </td>
        <td data-label="Acción">
          <button
            type="button"
            class="home-services__manage"
            onclick="${concluido
              ? `verServicioConcluidoDesdeInicio('${esc(facturaId)}', '${esc(operacionId)}')`
              : `gestionarServicioDesdeInicio('${esc(cotizacion._id)}', '${esc(operacionId)}')`}"
          >
            ${concluido
              ? servicio.alcance === "OPERACIONES" ? "Ver operación" : "Ver cierre"
              : operacionId ? "Continuar" : "Iniciar gestión"}
            <span aria-hidden="true">→</span>
          </button>
        </td>
      </tr>
    `;
}


async function gestionarServicioDesdeInicio(cotizacionId, operacionId = "") {
  if (!puedeVerModulo("operaciones")) {
    alert("No tiene permisos para acceder al módulo de Operaciones.");
    return;
  }

  await mostrarModulo("operaciones");

  if (operacionId) {
    await editarOperacion(operacionId);
  } else {
    const cotizacion = cotizacionesOperacionCache.find(
      (item) => String(item._id) === String(cotizacionId)
    );
    const selector = document.getElementById("op_orden_servicio");

    if (selector && cotizacion?.numero_orden_servicio) {
      selector.value = cotizacion.numero_orden_servicio;
      precargarProveedorOperacion();
    }
  }

  document.getElementById("form-operacion")?.scrollIntoView({
    behavior: "smooth",
    block: "start",
  });
}


async function verServicioConcluidoDesdeInicio(
  facturaId,
  operacionId = ""
) {
  if (facturaId && puedeVerModulo("finanzas")) {
    await mostrarModulo("finanzas");
    editarFacturaSimulada(facturaId);
    return;
  }

  if (operacionId && puedeVerModulo("operaciones")) {
    await gestionarServicioDesdeInicio("", operacionId);
    return;
  }

  alert("No tiene permisos para consultar el cierre de este servicio.");
}


async function cargarResumenServiciosInicio() {
  const cuerpo = document.getElementById("home-services-body");

  if (!cuerpo) return;

  cuerpo.innerHTML = `
    <tr>
      <td colspan="7" class="home-services__empty">
        Cargando el estado completo de los servicios...
      </td>
    </tr>
  `;

  try {
    const resumen = await api("/api/inicio/servicios");

    resumenServiciosInicioCache = construirResumenServiciosInicio(
      Array.isArray(resumen?.cotizaciones) ? resumen.cotizaciones : [],
      Array.isArray(resumen?.operaciones) ? resumen.operaciones : [],
      Array.isArray(resumen?.preliquidaciones)
        ? resumen.preliquidaciones
        : [],
      Array.isArray(resumen?.facturas) ? resumen.facturas : [],
      resumen?.alcance === "OPERACIONES" ? "OPERACIONES" : "COMPLETO"
    );

    actualizarMetricasResumenServiciosInicio();
    actualizarClientesFiltroServiciosInicio();
    renderTablaResumenServiciosInicio();

    const actualizado = document.getElementById("home-services-updated");
    if (actualizado) {
      actualizado.textContent = `Actualizado a las ${new Intl.DateTimeFormat(
        "es-PE",
        { hour: "2-digit", minute: "2-digit" }
      ).format(new Date())}`;
    }
  } catch (error) {
    cuerpo.innerHTML = `
      <tr>
        <td colspan="7" class="home-services__empty home-services__empty--error">
          No fue posible cargar el resumen de servicios.
        </td>
      </tr>
    `;
    const actualizado = document.getElementById("home-services-updated");
    if (actualizado) actualizado.textContent = "No se pudo sincronizar";
    console.error("Error al cargar el resumen de servicios:", error);
  }
}


