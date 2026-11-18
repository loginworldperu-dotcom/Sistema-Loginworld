function fechaInputDesdeBI(dias) {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() - dias);
  const desplazamiento = fecha.getTimezoneOffset() * 60000;
  return new Date(fecha.getTime() - desplazamiento)
    .toISOString()
    .slice(0, 10);
}


function fechaCortaBI(valor) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(valor || ""))) {
    const [anio, mes, dia] = String(valor).split("-").map(Number);
    return new Intl.DateTimeFormat("es-PE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(new Date(anio, mes - 1, dia));
  }
  return fechaCorta(valor);
}


function renderBI(area) {
  cambiarTitulo("BI y reportes");
  reporteBICache = null;

  area.innerHTML = `
    <section class="module-page bi-page">
      <header class="module-title-simple">
        <h1>BI y reportes</h1>
      </header>

      <section class="bi-toolbar" aria-label="Filtros del reporte">
        <div class="bi-toolbar__intro">
          <span>PERÍODO DE ANÁLISIS</span>
          <strong>Vista ejecutiva</strong>
        </div>

        <label class="bi-filter">
          <span>Período</span>
          <select id="bi_periodo" onchange="cambiarPeriodoBI()">
            <option value="30">Últimos 30 días</option>
            <option value="90">Últimos 90 días</option>
            <option value="365" selected>Últimos 12 meses</option>
            <option value="TODO">Todo el historial</option>
            <option value="PERSONALIZADO">Personalizado</option>
          </select>
        </label>

        <label class="bi-filter">
          <span>Desde</span>
          <input id="bi_desde" type="date" value="${fechaInputDesdeBI(365)}">
        </label>

        <label class="bi-filter">
          <span>Hasta</span>
          <input id="bi_hasta" type="date" value="${fechaInputHoy()}">
        </label>

        <div class="bi-toolbar__actions">
          <button
            id="btn-actualizar-bi"
            type="button"
            class="bi-button bi-button--primary"
            onclick="cargarDatosBI()"
          >Actualizar</button>
          <button
            id="btn-exportar-bi"
            type="button"
            class="bi-button"
            onclick="exportarDetalleBI()"
            disabled
          >Exportar CSV</button>
          <button
            type="button"
            class="bi-button bi-button--icon"
            onclick="window.print()"
            aria-label="Imprimir reporte"
            title="Imprimir reporte"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"></path>
              <path d="M7 14h10v7H7z"></path>
            </svg>
          </button>
        </div>
      </section>

      <div id="bi_estado_carga" class="bi-load-state" role="status">
        Preparando indicadores...
      </div>

      <section id="bi_kpis" class="bi-kpis" aria-label="Indicadores principales">
        ${Array.from({ length: 6 }, () => `
          <article class="bi-kpi bi-kpi--loading"><i></i><span></span><b></b></article>
        `).join("")}
      </section>

      <section class="bi-grid bi-grid--principal">
        <article class="bi-panel bi-panel--trend">
          <header class="bi-panel__header">
            <div>
              <span class="bi-eyebrow">EVOLUCIÓN</span>
              <h2>Facturación y utilidad mensual</h2>
              <p>Montos expresados sin IGV para una comparación homogénea.</p>
            </div>
            <div class="bi-legend" aria-label="Leyenda">
              <span><i class="bi-legend__facturado"></i>Facturado</span>
              <span><i class="bi-legend__utilidad"></i>Utilidad</span>
            </div>
          </header>
          <div id="bi_serie_mensual" class="bi-monthly-chart"></div>
        </article>

        <article class="bi-panel bi-panel--funnel">
          <header class="bi-panel__header">
            <div>
              <span class="bi-eyebrow">CONVERSIÓN</span>
              <h2>Embudo operativo</h2>
              <p>Avance de las cotizaciones creadas en el período.</p>
            </div>
          </header>
          <div id="bi_embudo" class="bi-funnel"></div>
        </article>
      </section>

      <section class="bi-grid bi-grid--secundaria">
        <article class="bi-panel bi-panel--states">
          <header class="bi-panel__header bi-panel__header--compact">
            <div>
              <span class="bi-eyebrow">DISTRIBUCIÓN</span>
              <h2>Estado del flujo</h2>
            </div>
            <select id="bi_tipo_estado" onchange="renderEstadosBI()">
              <option value="cotizaciones">Cotizaciones</option>
              <option value="operaciones">Operaciones</option>
              <option value="preliquidaciones">Preliquidaciones</option>
            </select>
          </header>
          <div id="bi_estados" class="bi-states"></div>
        </article>

        <article class="bi-panel bi-panel--alerts">
          <header class="bi-panel__header">
            <div>
              <span class="bi-eyebrow">ATENCIÓN REQUERIDA</span>
              <h2>Alertas de gestión</h2>
              <p>Puntos del proceso que necesitan seguimiento.</p>
            </div>
          </header>
          <div id="bi_alertas" class="bi-alerts"></div>
        </article>
      </section>

      <section class="bi-grid bi-grid--rankings">
        <article class="bi-panel">
          <header class="bi-panel__header">
            <div>
              <span class="bi-eyebrow">COMERCIAL</span>
              <h2>Principales clientes</h2>
              <p>Ranking por venta reconocida dentro del período.</p>
            </div>
          </header>
          <div id="bi_top_clientes" class="bi-ranking"></div>
        </article>

        <article class="bi-panel">
          <header class="bi-panel__header">
            <div>
              <span class="bi-eyebrow">OPERACIÓN</span>
              <h2>Rutas con mayor valor</h2>
              <p>Trayectos ordenados por volumen económico.</p>
            </div>
          </header>
          <div id="bi_top_rutas" class="bi-ranking"></div>
        </article>
      </section>

      <section class="bi-panel bi-detail-panel">
        <header class="bi-panel__header bi-detail-header">
          <div>
            <span class="bi-eyebrow">TRAZABILIDAD</span>
            <h2>Detalle por servicio</h2>
            <p>Consulta el estado y la rentabilidad de cada orden.</p>
          </div>
          <div class="bi-detail-filters">
            <label>
              <span class="sr-only">Buscar</span>
              <input
                id="bi_buscar"
                type="search"
                placeholder="Buscar orden, cliente o ruta"
                oninput="renderDetalleBI()"
              >
            </label>
            <label>
              <span class="sr-only">Filtrar estado</span>
              <select id="bi_estado_detalle" onchange="renderDetalleBI()">
                <option value="TODOS">Todos los estados</option>
                <option value="FACTURADA">Facturadas</option>
                <option value="LISTA_FACTURAR">Listas para facturar</option>
                <option value="POR_PRELIQUIDAR">Por preliquidar</option>
                <option value="EN_OPERACION">En operación</option>
                <option value="SIN_OPERACION">Sin operación</option>
                <option value="MARGEN_NEGATIVO">Margen negativo</option>
              </select>
            </label>
          </div>
        </header>
        <div class="bi-table-wrap">
          <table class="bi-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Orden</th>
                <th>Cliente</th>
                <th>Servicio / Ruta</th>
                <th>Etapa</th>
                <th>Venta</th>
                <th>Costo</th>
                <th>Utilidad</th>
                <th>Margen</th>
              </tr>
            </thead>
            <tbody id="bi_detalle_body">
              <tr><td colspan="9" class="bi-empty">Cargando detalle...</td></tr>
            </tbody>
          </table>
        </div>
        <footer class="bi-detail-footer">
          <span id="bi_detalle_total">0 servicios</span>
          <small>Los importes financieros se presentan sin IGV.</small>
        </footer>
      </section>
    </section>
  `;

  cambiarPeriodoBI(false);
  cargarDatosBI();
}


function cambiarPeriodoBI(recargar = true) {
  const periodo = document.getElementById("bi_periodo")?.value || "365";
  const desde = document.getElementById("bi_desde");
  const hasta = document.getElementById("bi_hasta");
  const personalizado = periodo === "PERSONALIZADO";

  if (desde) desde.disabled = !personalizado;
  if (hasta) hasta.disabled = !personalizado;

  if (!personalizado) {
    if (hasta) hasta.value = fechaInputHoy();
    if (desde) {
      desde.value = periodo === "TODO"
        ? "2000-01-01"
        : fechaInputDesdeBI(Number(periodo));
    }
  }

  if (recargar) cargarDatosBI();
}


function monedaCompactaBI(valor) {
  return new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Number(valor || 0));
}


function porcentajeBI(valor) {
  return `${Number(valor || 0).toFixed(1)}%`;
}


function etiquetaEstadoBI(valor) {
  return String(valor || "Sin estado")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/(^|\s)\S/g, (letra) => letra.toUpperCase());
}


function renderKpisBI() {
  const contenedor = document.getElementById("bi_kpis");
  if (!contenedor || !reporteBICache) return;
  const kpis = reporteBICache.kpis || {};
  const tarjetas = [
    {
      clase: "bi-kpi--orange",
      etiqueta: "Facturación neta",
      valor: moneda(kpis.facturado_subtotal),
      ayuda: `${kpis.facturas || 0} comprobantes emitidos`,
    },
    {
      clase: "bi-kpi--green",
      etiqueta: "Utilidad final",
      valor: moneda(kpis.utilidad_final),
      ayuda: `Venta final ${monedaCompactaBI(kpis.venta_final)}`,
    },
    {
      clase: kpis.margen_porcentaje < 0 ? "bi-kpi--red" : "bi-kpi--blue",
      etiqueta: "Margen operativo",
      valor: porcentajeBI(kpis.margen_porcentaje),
      ayuda: `Costo final ${monedaCompactaBI(kpis.costo_final)}`,
    },
    {
      clase: "bi-kpi--violet",
      etiqueta: "Conversión comercial",
      valor: porcentajeBI(kpis.conversion_porcentaje),
      ayuda: `${kpis.cotizaciones_aceptadas || 0} de ${kpis.cotizaciones || 0} cotizaciones`,
    },
    {
      clase: "bi-kpi--navy",
      etiqueta: "Servicios finalizados",
      valor: String(kpis.operaciones_finalizadas || 0),
      ayuda: `Ciclo promedio ${Number(kpis.tiempo_promedio_dias || 0).toFixed(1)} días`,
    },
    {
      clase: "bi-kpi--slate",
      etiqueta: "Ticket promedio",
      valor: moneda(kpis.ticket_promedio),
      ayuda: `${kpis.incidencias || 0} incidencias registradas`,
    },
  ];

  contenedor.innerHTML = tarjetas.map((tarjeta) => `
    <article class="bi-kpi ${tarjeta.clase}">
      <div class="bi-kpi__top">
        <span>${esc(tarjeta.etiqueta)}</span>
        <i aria-hidden="true"></i>
      </div>
      <strong>${esc(tarjeta.valor)}</strong>
      <small>${esc(tarjeta.ayuda)}</small>
    </article>
  `).join("");
}


function renderSerieMensualBI() {
  const contenedor = document.getElementById("bi_serie_mensual");
  if (!contenedor || !reporteBICache) return;
  const serie = reporteBICache.serie_mensual || [];

  if (!serie.length) {
    contenedor.innerHTML = `<div class="bi-empty">No hay meses disponibles.</div>`;
    return;
  }

  const maximo = Math.max(
    1,
    ...serie.flatMap((item) => [
      Math.abs(Number(item.facturado || 0)),
      Math.abs(Number(item.utilidad || 0)),
    ])
  );

  contenedor.innerHTML = `
    <div class="bi-monthly-chart__plot" role="img" aria-label="Facturación y utilidad por mes">
      ${serie.map((item) => {
        const alturaFacturado = item.facturado
          ? Math.max(5, Math.round(Math.abs(item.facturado) / maximo * 100))
          : 2;
        const alturaUtilidad = item.utilidad
          ? Math.max(5, Math.round(Math.abs(item.utilidad) / maximo * 100))
          : 2;
        return `
          <div class="bi-month" title="${esc(item.etiqueta)} · Facturado ${esc(moneda(item.facturado))} · Utilidad ${esc(moneda(item.utilidad))}">
            <div class="bi-month__value">${esc(monedaCompactaBI(item.facturado))}</div>
            <div class="bi-month__bars">
              <i class="bi-month__bar bi-month__bar--facturado" style="height:${alturaFacturado}%"></i>
              <i class="bi-month__bar bi-month__bar--utilidad ${item.utilidad < 0 ? "is-negative" : ""}" style="height:${alturaUtilidad}%"></i>
            </div>
            <span>${esc(item.etiqueta)}</span>
          </div>
        `;
      }).join("")}
    </div>
  `;
}


function renderEmbudoBI() {
  const contenedor = document.getElementById("bi_embudo");
  if (!contenedor || !reporteBICache) return;
  const embudo = reporteBICache.embudo || [];
  const maximo = Math.max(1, Number(embudo[0]?.valor || 0));

  contenedor.innerHTML = embudo.map((item, indice) => {
    const ancho = item.valor
      ? Math.max(12, Math.round(Number(item.valor) / maximo * 100))
      : 3;
    const conversion = indice && embudo[indice - 1]?.valor
      ? Math.round(Number(item.valor) / Number(embudo[indice - 1].valor) * 100)
      : 100;
    return `
      <div class="bi-funnel__row">
        <div class="bi-funnel__label">
          <span>${esc(item.etiqueta)}</span>
          <b>${Number(item.valor || 0)}</b>
        </div>
        <div class="bi-funnel__track">
          <i style="width:${ancho}%"></i>
        </div>
        <small>${indice ? `${conversion}% de la etapa anterior` : "Base del período"}</small>
      </div>
    `;
  }).join("");
}


function renderEstadosBI() {
  const contenedor = document.getElementById("bi_estados");
  if (!contenedor || !reporteBICache) return;
  const tipo = document.getElementById("bi_tipo_estado")?.value || "cotizaciones";
  const estados = reporteBICache.estados?.[tipo] || [];
  const total = estados.reduce((suma, item) => suma + Number(item.valor || 0), 0);
  const colores = ["#f97316", "#2563eb", "#16a36a", "#8b5cf6", "#94a3b8"];
  let avance = 0;
  const segmentos = estados.map((item, indice) => {
    const inicio = total ? avance / total * 100 : 0;
    avance += Number(item.valor || 0);
    const fin = total ? avance / total * 100 : 0;
    return `${colores[indice % colores.length]} ${inicio}% ${fin}%`;
  });
  const fondo = segmentos.length
    ? `conic-gradient(${segmentos.join(",")})`
    : "#e8edf3";

  contenedor.innerHTML = `
    <div class="bi-donut" style="background:${fondo}" role="img" aria-label="${total} registros distribuidos por estado">
      <div><strong>${total}</strong><span>Total</span></div>
    </div>
    <div class="bi-state-list">
      ${estados.length ? estados.map((item, indice) => `
        <div>
          <i style="background:${colores[indice % colores.length]}"></i>
          <span>${esc(etiquetaEstadoBI(item.estado))}</span>
          <strong>${Number(item.valor || 0)}</strong>
          <small>${total ? porcentajeBI(item.valor / total * 100) : "0.0%"}</small>
        </div>
      `).join("") : `<div class="bi-empty">Sin registros para este período.</div>`}
    </div>
  `;
}


function renderAlertasBI() {
  const contenedor = document.getElementById("bi_alertas");
  if (!contenedor || !reporteBICache) return;
  const alertas = reporteBICache.alertas || [];

  contenedor.innerHTML = alertas.map((alerta) => `
    <article class="bi-alert bi-alert--${esc(String(alerta.nivel || "OK").toLowerCase())}">
      <div class="bi-alert__value">${Number(alerta.valor || 0)}</div>
      <div>
        <strong>${esc(alerta.etiqueta)}</strong>
        <p>${esc(alerta.descripcion)}</p>
      </div>
      <span>${alerta.nivel === "OK" ? "Al día" : esc(etiquetaEstadoBI(alerta.nivel))}</span>
    </article>
  `).join("");
}


function renderRankingBI(contenedorId, items, etiquetaPrincipal) {
  const contenedor = document.getElementById(contenedorId);
  if (!contenedor) return;
  const maximo = Math.max(1, ...(items || []).map((item) => Number(item.venta || 0)));

  if (!items?.length) {
    contenedor.innerHTML = `<div class="bi-empty">No hay datos para construir este ranking.</div>`;
    return;
  }

  contenedor.innerHTML = items.map((item, indice) => `
    <article class="bi-ranking__item">
      <span class="bi-ranking__position">${String(indice + 1).padStart(2, "0")}</span>
      <div class="bi-ranking__content">
        <div>
          <strong>${esc(item.nombre)}</strong>
          <small>${Number(item.servicios || 0)} ${esc(etiquetaPrincipal)}</small>
        </div>
        <div class="bi-ranking__amount">
          <b>${esc(moneda(item.venta))}</b>
          <small>${porcentajeBI(item.margen_porcentaje)} margen</small>
        </div>
        <span class="bi-ranking__track"><i style="width:${Math.max(3, item.venta / maximo * 100)}%"></i></span>
      </div>
    </article>
  `).join("");
}


function etapaDetalleBI(fila) {
  if (fila.factura && fila.factura !== "SIN_FACTURA") return "FACTURADA";
  if (fila.estado_preliquidacion === "APROBADA") return "LISTA_FACTURAR";
  if (fila.estado_operacion === "FINALIZADA") return "POR_PRELIQUIDAR";
  if (!["SIN_OPERACION", "FINALIZADA"].includes(fila.estado_operacion)) {
    return "EN_OPERACION";
  }
  return "SIN_OPERACION";
}


function detalleFiltradoBI() {
  const filas = reporteBICache?.detalle || [];
  const busqueda = document.getElementById("bi_buscar")?.value
    ?.trim()
    .toLowerCase() || "";
  const estado = document.getElementById("bi_estado_detalle")?.value || "TODOS";

  return filas.filter((fila) => {
    const coincideBusqueda = !busqueda || [
      fila.orden,
      fila.cotizacion,
      fila.cliente,
      fila.servicio,
      fila.ruta,
      fila.factura,
    ].some((valor) => String(valor || "").toLowerCase().includes(busqueda));
    const coincideEstado = estado === "TODOS"
      || (estado === "MARGEN_NEGATIVO" && Number(fila.utilidad) < 0)
      || etapaDetalleBI(fila) === estado;
    return coincideBusqueda && coincideEstado;
  });
}


function renderDetalleBI() {
  const cuerpo = document.getElementById("bi_detalle_body");
  const total = document.getElementById("bi_detalle_total");
  if (!cuerpo || !reporteBICache) return;
  const filas = detalleFiltradoBI();

  if (total) {
    total.textContent = `${filas.length} ${filas.length === 1 ? "servicio" : "servicios"}`;
  }

  if (!filas.length) {
    cuerpo.innerHTML = `
      <tr><td colspan="9" class="bi-empty">No hay servicios que coincidan con los filtros.</td></tr>
    `;
    return;
  }

  cuerpo.innerHTML = filas.slice(0, 100).map((fila) => {
    const etapa = etapaDetalleBI(fila);
    const margenNegativo = Number(fila.utilidad) < 0;
    return `
      <tr>
        <td>${fechaCortaBI(fila.fecha)}</td>
        <td>
          <strong>${esc(fila.orden)}</strong>
          <small>${esc(fila.cotizacion)}</small>
        </td>
        <td>${esc(fila.cliente)}</td>
        <td>
          <strong>${esc(etiquetaEstadoBI(fila.servicio))}</strong>
          <small>${esc(fila.ruta)}</small>
        </td>
        <td>
          <span class="bi-stage bi-stage--${etapa.toLowerCase()}">
            ${esc(etiquetaEstadoBI(etapa))}
          </span>
        </td>
        <td>${moneda(fila.venta)}</td>
        <td>${moneda(fila.costo)}</td>
        <td class="${margenNegativo ? "bi-money-negative" : "bi-money-positive"}">
          ${moneda(fila.utilidad)}
        </td>
        <td class="${margenNegativo ? "bi-money-negative" : ""}">
          ${porcentajeBI(fila.margen_porcentaje)}
        </td>
      </tr>
    `;
  }).join("");
}


function pintarReporteBI() {
  if (!reporteBICache) return;
  renderKpisBI();
  renderSerieMensualBI();
  renderEmbudoBI();
  renderEstadosBI();
  renderAlertasBI();
  renderRankingBI("bi_top_clientes", reporteBICache.top_clientes, "servicios");
  renderRankingBI("bi_top_rutas", reporteBICache.top_rutas, "servicios");
  renderDetalleBI();
}


async function cargarDatosBI() {
  const estado = document.getElementById("bi_estado_carga");
  const boton = document.getElementById("btn-actualizar-bi");
  const exportar = document.getElementById("btn-exportar-bi");
  const desde = document.getElementById("bi_desde")?.value;
  const hasta = document.getElementById("bi_hasta")?.value;

  if (!desde || !hasta || desde > hasta) {
    if (estado) {
      estado.className = "bi-load-state bi-load-state--error";
      estado.textContent = "Selecciona un rango de fechas válido.";
    }
    return;
  }

  if (estado) {
    estado.className = "bi-load-state bi-load-state--loading";
    estado.textContent = "Actualizando indicadores...";
  }
  if (boton) {
    boton.disabled = true;
    boton.textContent = "Actualizando...";
  }
  if (exportar) exportar.disabled = true;

  try {
    reporteBICache = await api(
      `/api/bi/resumen?desde=${encodeURIComponent(desde)}&hasta=${encodeURIComponent(hasta)}`
    );
    pintarReporteBI();
    if (estado) {
      const hora = new Intl.DateTimeFormat("es-PE", {
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(reporteBICache.generado_en));
      estado.className = "bi-load-state bi-load-state--ready";
      estado.textContent = `Datos actualizados a las ${hora} · ${reporteBICache.detalle?.length || 0} servicios analizados`;
    }
    if (exportar) exportar.disabled = false;
  } catch (error) {
    reporteBICache = null;
    if (estado) {
      estado.className = "bi-load-state bi-load-state--error";
      estado.textContent = `No fue posible cargar el reporte: ${error.message}`;
    }
    const cuerpo = document.getElementById("bi_detalle_body");
    if (cuerpo) {
      cuerpo.innerHTML = `
        <tr><td colspan="9" class="bi-empty bi-empty--error">${esc(error.message)}</td></tr>
      `;
    }
  } finally {
    if (boton) {
      boton.disabled = false;
      boton.textContent = "Actualizar";
    }
  }
}


function escaparCsvBI(valor) {
  const original = String(valor ?? "");
  const seguro = typeof valor !== "number" && /^[=+\-@]/.test(original)
    ? `'${original}`
    : original;
  return `"${seguro.replaceAll('"', '""')}"`;
}


function exportarDetalleBI() {
  if (!reporteBICache) return;
  const filas = detalleFiltradoBI();
  const encabezados = [
    "Fecha", "Orden", "Cotización", "Cliente", "Servicio", "Ruta",
    "Estado cotización", "Estado operación", "Estado preliquidación",
    "Factura", "Venta", "Costo", "Utilidad", "Margen %", "Incidencias",
  ];
  const contenido = [
    encabezados.map(escaparCsvBI).join(";"),
    ...filas.map((fila) => [
      fila.fecha ? String(fila.fecha).slice(0, 10) : "",
      fila.orden,
      fila.cotizacion,
      fila.cliente,
      fila.servicio,
      fila.ruta,
      fila.estado_cotizacion,
      fila.estado_operacion,
      fila.estado_preliquidacion,
      fila.factura,
      fila.venta,
      fila.costo,
      fila.utilidad,
      fila.margen_porcentaje,
      fila.incidencias,
    ].map(escaparCsvBI).join(";")),
  ].join("\n");
  const archivo = new Blob(["\uFEFF" + contenido], {
    type: "text/csv;charset=utf-8",
  });
  const enlace = document.createElement("a");
  const desde = reporteBICache.periodo?.desde || "inicio";
  const hasta = reporteBICache.periodo?.hasta || "hoy";
  enlace.href = URL.createObjectURL(archivo);
  enlace.download = `loginworld-bi-${desde}-${hasta}.csv`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(enlace.href);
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
