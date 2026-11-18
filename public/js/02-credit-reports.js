let modoReporteCobros = false;
let reporteCreditoSolicitud = 0;
function renderCobros(area) { return renderReporteVentasCredito(area, { cobros: true }); }
function renderReporteVentasCredito(area, opciones = {}) {
  modoReporteCobros = opciones.cobros === true;
  cambiarTitulo(modoReporteCobros ? "Cobros de clientes" : "Reportes de venta a crédito");

  area.innerHTML = `
    <section class="credito-page">
      <header class="module-title-simple">
        <h1>${modoReporteCobros ? "Cobros de clientes" : "Cuentas por cobrar"}</h1>
      </header>

      <div class="credito-kpis" aria-label="Resumen de cartera">
        <article class="credito-kpi credito-kpi--principal">
          <span>Saldo por cobrar</span>
          <strong id="credito_kpi_total">S/ 0.00</strong>
          <small id="credito_kpi_cuentas">0 cuentas abiertas</small>
        </article>
        <article class="credito-kpi credito-kpi--vigente">
          <span>Cartera vigente</span>
          <strong id="credito_kpi_vigente">S/ 0.00</strong>
          <small>Incluye próximos vencimientos</small>
        </article>
        <article class="credito-kpi credito-kpi--proxima">
          <span>Vence en 7 días</span>
          <strong id="credito_kpi_por_vencer">S/ 0.00</strong>
          <small>Prioridad de seguimiento</small>
        </article>
        <article class="credito-kpi credito-kpi--vencida">
          <span>Cartera vencida</span>
          <strong id="credito_kpi_vencido">S/ 0.00</strong>
          <small id="credito_kpi_vencidas">0 cuentas vencidas</small>
        </article>
      </div>

      <section class="credito-cartera">
        <header class="credito-cartera__header">
          <div>
            <span class="credito-eyebrow">DETALLE DE CARTERA</span>
            <h2>${modoReporteCobros ? "Facturas y saldos" : "Servicios vendidos a crédito"}</h2>
          </div>
          <span id="credito_resultados" class="credito-resultados">Cargando...</span>
        </header>

        <div class="credito-filtros">
          <label class="credito-busqueda">
            <span>Buscar cuenta</span>
            <input
              id="credito_buscar"
              type="search"
              placeholder="Cliente, RUC, orden o comprobante..."
              oninput="filtrarReporteCredito()"
            >
          </label>
          <label class="credito-filtro-estado">
            <span>Estado</span>
            <select id="credito_estado" onchange="filtrarReporteCredito()">
              <option value="ABIERTAS">Cuentas pendientes</option>
              <option value="">Todas las cuentas</option>
              <option value="PARCIAL">Con saldo pendiente y cobros registrados</option>
              <option value="PAGADA">Pagadas</option>
              <option value="VENCIDA">Vencidas</option>
              <option value="VENCE_HOY">Vencen hoy</option>
              <option value="POR_VENCER">Por vencer</option>
              <option value="VIGENTE">Vigentes</option>
            </select>
          </label>
        </div>

        <div class="credito-tabla-wrap">
          <table class="credito-tabla">
          <thead>
            <tr>
              <th>Cliente</th>
              <th>Servicio</th>
              <th>Comprobante</th>
              <th>Emisión</th>
              <th>Fecha de vencimiento</th>
              <th>Condición</th>
              <th>Total</th>
              <th>Aplicado</th>
              <th>Saldo</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody id="credito_tabla_body">
            <tr>
              <td colspan="11" class="credito-tabla__estado">
                Cargando cuentas por cobrar...
              </td>
            </tr>
          </tbody>
        </table>
        </div>

        <p class="credito-nota">
          El saldo descuenta los pagos del cliente y los depósitos de detracción registrados. Anular un registro corrige el saldo y conserva su historial.
        </p>
      </section>
      ${tienePermiso("COBROS_VER") ? detalleCobrosHtml() : ""}
    </section>
  `;

  return cargarReporteCredito();
}

function textoBusquedaCredito(valor) {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function detalleVencimientoCredito(cuenta) {
  if (cuenta.estado === "PAGADA") return "Sin saldo pendiente";
  const dias = Number(cuenta.dias_para_vencer);
  if (cuenta.estado === "VENCIDA") {
    return `${Math.abs(dias)} ${Math.abs(dias) === 1 ? "día vencida" : "días vencida"}`;
  }
  if (cuenta.estado === "VENCE_HOY") return "Vence hoy";
  if (["POR_VENCER", "VIGENTE"].includes(cuenta.estado) && Number.isFinite(dias)) {
    return `Vence en ${dias} ${dias === 1 ? "día" : "días"}`;
  }
  return "Sin fecha definida";
}

function claseEstadoCredito(estado) {
  return {
    VENCIDA: "vencida",
    VENCE_HOY: "hoy",
    POR_VENCER: "proxima",
    VIGENTE: "vigente",
    PAGADA: "pagada",
  }[estado] || "sin-fecha";
}

function pintarResumenCredito() {
  const resumen = reporteCreditoCache.resumen || {};
  const valores = {
    credito_kpi_total: moneda(resumen.saldo_total),
    credito_kpi_vigente: moneda(resumen.saldo_vigente),
    credito_kpi_por_vencer: moneda(resumen.saldo_por_vencer),
    credito_kpi_vencido: moneda(resumen.saldo_vencido),
    credito_kpi_cuentas: `${Number(resumen.cuentas || 0)} ${Number(resumen.cuentas || 0) === 1 ? "cuenta abierta" : "cuentas abiertas"}`,
    credito_kpi_vencidas: `${Number(resumen.cuentas_vencidas || 0)} ${Number(resumen.cuentas_vencidas || 0) === 1 ? "cuenta vencida" : "cuentas vencidas"}`,
  };

  Object.entries(valores).forEach(([id, valor]) => {
    const nodo = document.getElementById(id);
    if (nodo) nodo.textContent = valor;
  });
}

function cuentasCreditoFiltradas() {
  const busqueda = textoBusquedaCredito(
    document.getElementById("credito_buscar")?.value
  );
  const estado = document.getElementById("credito_estado")?.value || "";

  return (reporteCreditoCache.cuentas || []).filter((cuenta) => {
    if (estado === "ABIERTAS" && cuenta.saldo <= 0) return false;
    if (estado === "PARCIAL" && cuenta.estado_cobro !== "PARCIAL") return false;
    if (estado && !["ABIERTAS", "PARCIAL"].includes(estado) && cuenta.estado !== estado) return false;
    if (!busqueda) return true;

    return textoBusquedaCredito([
      cuenta.cliente,
      cuenta.ruc,
      cuenta.orden_servicio,
      cuenta.cotizacion,
      cuenta.factura,
      cuenta.servicio,
    ].join(" ")).includes(busqueda);
  });
}

function renderTablaReporteCredito(cuentas = cuentasCreditoFiltradas()) {
  const cuerpo = document.getElementById("credito_tabla_body");
  const resultados = document.getElementById("credito_resultados");
  if (!cuerpo) return;

  if (resultados) {
    resultados.textContent = `${cuentas.length} de ${(reporteCreditoCache.cuentas || []).length} cuentas`;
  }

  if (!cuentas.length) {
    cuerpo.innerHTML = `
      <tr>
        <td colspan="11" class="credito-tabla__estado">
          <strong>No hay cuentas por cobrar para mostrar</strong>
          <small>Cambia los filtros o revisa las facturas aceptadas.</small>
        </td>
      </tr>
    `;
    return;
  }

  cuerpo.innerHTML = cuentas.map((cuenta) => `
    <tr>
      <td data-label="Cliente">
        <strong>${esc(cuenta.cliente)}</strong>
        <small>${esc(cuenta.ruc || "Sin RUC")}</small>
      </td>
      <td data-label="Servicio">
        <strong>${esc(cuenta.orden_servicio || "Sin orden")}</strong>
        <small>${esc(cuenta.servicio || cuenta.cotizacion || "Servicio")}</small>
      </td>
      <td data-label="Comprobante"><strong>${esc(cuenta.factura)}</strong></td>
      <td data-label="Emisión">${fechaCorta(cuenta.fecha_emision)}</td>
      <td data-label="Vencimiento">
        <strong>${fechaCorta(cuenta.fecha_vencimiento)}</strong>
        <small>${esc(detalleVencimientoCredito(cuenta))}</small>
      </td>
      <td data-label="Condición">${cuenta.forma_pago === "CONTADO" ? "Contado" : `${Number(cuenta.dias_credito || 0)} días`}</td>
      <td data-label="Total">${moneda(cuenta.total)}</td>
      <td data-label="Aplicado">${moneda(cuenta.cobrado)}<small>${cuenta.estado_cobro === "PARCIAL" ? "Saldo pendiente" : cuenta.estado_cobro === "PAGADA" ? "Pagada" : "Sin cobros"}</small></td>
      <td data-label="Saldo"><strong class="credito-saldo">${moneda(cuenta.saldo)}</strong></td>
      <td data-label="Estado">
        <span class="credito-estado credito-estado--${claseEstadoCredito(cuenta.estado)}">
          ${esc(cuenta.estado_etiqueta)}
        </span>
      </td>
      <td data-label="Acciones">${menuCuentaCobro(cuenta)}</td>
    </tr>
  `).join("");
}

function filtrarReporteCredito() {
  renderTablaReporteCredito();
}

async function cargarReporteCredito() {
  const cuerpo = document.getElementById("credito_tabla_body");
  if (!cuerpo) return;
  const solicitud = ++reporteCreditoSolicitud;
  if (cuerpo) {
    cuerpo.innerHTML = '<tr><td colspan="11" class="credito-tabla__estado">Actualizando cartera...</td></tr>';
  }

  try {
    const reporte = await api(modoReporteCobros ? "/api/cobros/cuentas" : "/api/reportes/ventas-credito");
    if (!cuerpo.isConnected || solicitud !== reporteCreditoSolicitud) return;
    reporteCreditoCache = {
      resumen: reporte?.resumen || {},
      cuentas: Array.isArray(reporte?.cuentas) ? reporte.cuentas : [],
    };
    pintarResumenCredito();
    renderTablaReporteCredito();
  } catch (error) {
    if (!cuerpo.isConnected || solicitud !== reporteCreditoSolicitud) return;
    reporteCreditoCache = { resumen: {}, cuentas: [] };
    pintarResumenCredito();
    if (cuerpo) {
      cuerpo.innerHTML = `
        <tr>
          <td colspan="11" class="credito-tabla__estado credito-tabla__estado--error">
            ${esc(error.message)}
          </td>
        </tr>
      `;
    }
    const resultados = document.getElementById("credito_resultados");
    if (resultados) resultados.textContent = "No se pudo cargar";
  }
}

function escaparCsvCredito(valor) {
  return `"${String(valor ?? "").replaceAll('"', '""')}"`;
}

function exportarReporteCredito() {
  const cuentas = cuentasCreditoFiltradas();
  if (!cuentas.length) {
    alert("No hay cuentas por cobrar para exportar.");
    return;
  }

  const encabezados = [
    "Cliente", "RUC", "Orden de servicio", "Cotización", "Comprobante",
    "Emisión", "Vencimiento", "Días de crédito", "Total", "Aplicado", "Saldo", "Estado",
  ];
  const filas = cuentas.map((cuenta) => [
    cuenta.cliente,
    cuenta.ruc,
    cuenta.orden_servicio,
    cuenta.cotizacion,
    cuenta.factura,
    fechaCorta(cuenta.fecha_emision),
    fechaCorta(cuenta.fecha_vencimiento),
    cuenta.dias_credito,
    Number(cuenta.total || 0).toFixed(2),
    Number(cuenta.cobrado || 0).toFixed(2),
    Number(cuenta.saldo || 0).toFixed(2),
    cuenta.estado_etiqueta,
  ]);
  const contenido = [encabezados, ...filas]
    .map((fila) => fila.map(escaparCsvCredito).join(","))
    .join("\r\n");
  const archivo = new Blob(["\uFEFF", contenido], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = `cuentas-por-cobrar-${new Date().toISOString().slice(0, 10)}.csv`;
  enlace.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}


