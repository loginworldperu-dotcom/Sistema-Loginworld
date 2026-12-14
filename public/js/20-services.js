let serviciosVista = "activos";
let serviciosPagina = 1;
let serviciosPaginas = 1;
let serviciosCache = new Map();
let serviciosSolicitud = 0;
let serviciosAccion = null;

async function abrirServicioDesdeCotizacion(id) {
  cerrarMenusServicios();
  try {
    const servicio = await api(`/api/servicios/${id}`);
    mostrarModulo("servicios");
    document.getElementById("servicios-buscar").value = servicio.orden || servicio.cotizacion || "";
    await cargarServicios(1);
    await verExpedienteServicio(id);
  } catch (error) { alert(error.message); }
}

function renderServicios(area) {
  cambiarTitulo("Servicios");
  serviciosVista = "activos";
  serviciosCache = new Map();
  area.innerHTML = `
    <section class="servicios-page">
      <section class="servicios-panel">
        <div class="servicios-vistas" role="group" aria-label="Vista de servicios">
          <button type="button" data-vista="activos" aria-pressed="true" onclick="cambiarVistaServicios('activos')">Activos</button>
          <button type="button" data-vista="archivados" aria-pressed="false" onclick="cambiarVistaServicios('archivados')">Archivados</button>
          ${tienePermiso("COTIZACIONES_ELIMINAR") ? '<button type="button" data-vista="papelera" aria-pressed="false" onclick="cambiarVistaServicios(\'papelera\')">Papelera</button>' : ""}
        </div>
        <form class="servicios-busqueda" onsubmit="event.preventDefault(); cargarServicios(1)">
          <label for="servicios-buscar">Buscar servicio</label>
          <div><input id="servicios-buscar" type="search" maxlength="100" placeholder="Orden, cliente, BL, BK, guía o factura del cliente">
          <button type="submit" class="button-refresh">Buscar</button>
          <button type="button" class="button-refresh" onclick="cargarServicios(serviciosPagina)">Actualizar</button></div>
        </form>
        <div class="servicios-tabla-wrap"><table class="servicios-tabla">
          <thead><tr><th>Servicio / cotización</th><th>Cliente</th><th>Avance</th><th>Documentos</th><th class="servicios-acciones-col">Acciones</th></tr></thead>
          <tbody id="servicios-tabla-body"></tbody>
        </table></div>
        <div class="servicios-paginacion">
          <span id="servicios-total" aria-live="polite"></span>
          <div><button id="servicios-anterior" type="button" class="button-refresh" onclick="cargarServicios(serviciosPagina - 1)">Anterior</button>
          <span id="servicios-pagina"></span>
          <button id="servicios-siguiente" type="button" class="button-refresh" onclick="cargarServicios(serviciosPagina + 1)">Siguiente</button></div>
        </div>
      </section>
      <dialog id="servicio-expediente" class="servicios-expediente-dialog" aria-labelledby="servicio-expediente-titulo" onclick="if (event.target === this) cerrarExpedienteServicio()" onclose="this.dataset.registro = ''">
        <div class="servicios-expediente-contenido" aria-live="polite"></div>
      </dialog>
      <dialog id="servicio-confirmacion" class="servicios-dialog" aria-labelledby="servicio-accion-titulo">
        <form onsubmit="event.preventDefault(); confirmarAccionServicio()">
          <span class="credito-eyebrow">GESTIÓN DEL EXPEDIENTE</span><h2 id="servicio-accion-titulo"></h2>
          <p id="servicio-accion-explicacion"></p>
          <label for="servicio-accion-motivo">Motivo</label>
          <textarea id="servicio-accion-motivo" required minlength="5" maxlength="500" rows="3" placeholder="Indica por qué realizas esta acción"></textarea>
          <p id="servicio-accion-error" role="alert"></p>
          <div class="servicios-dialog-acciones"><button type="button" class="button-refresh" onclick="document.getElementById('servicio-confirmacion').close()">Volver</button>
          <button id="servicio-accion-confirmar" type="submit" class="button-refresh"></button></div>
        </form>
      </dialog>
      <p id="servicios-aviso" class="servicios-aviso" role="status" hidden></p>
    </section>`;
  cargarServicios(1);
}

function nombreEstadoServicio(estado) {
  const nombres = { EN_NEGOCIACION: "En negociación", ACEPTADA: "Aceptada", RECHAZADA: "Rechazada", POR_REVISAR: "Por revisar", EN_CURSO: "En curso", FINALIZADA: "Finalizada", BORRADOR: "Borrador", PENDIENTE: "Pendiente", OBSERVADA: "Observada", APROBADA: "Aprobada", ENVIANDO: "Enviando", ERROR: "Error", INCIERTO: "Por verificar" };
  return nombres[estado] || String(estado || "Sin registro").replaceAll("_", " ");
}

function menuAccionesServicio(servicio) {
  const id = esc(servicio.id);
  const gestionar = tienePermiso("COTIZACIONES_ELIMINAR");
  return `<button type="button" class="servicios-menu-trigger" aria-label="Acciones de ${esc(servicio.orden || servicio.cotizacion)}" aria-expanded="false" aria-controls="servicio-menu-${id}" onclick="abrirMenuServicio(event, '${id}')">…</button>
    <div id="servicio-menu-${id}" popover="auto" class="servicio-menu" role="group" aria-label="Acciones del servicio" ontoggle="sincronizarMenuServicio(event, '${id}')">
      <button type="button" onclick="verExpedienteServicio('${id}')">Ver expediente</button>
      ${servicio.acciones.archivar ? `<button type="button" onclick="prepararAccionServicio('${id}', 'archivar')">Archivar</button>` : ""}
      ${gestionar && !servicio.archivada && !servicio.eliminada ? `<button type="button" class="servicios-accion-peligro" ${servicio.acciones.eliminar ? `onclick="prepararAccionServicio('${id}', 'eliminar')"` : `disabled title="${esc(servicio.motivo_bloqueo_eliminar)}"`}>Eliminar</button>
        ${!servicio.acciones.eliminar ? '<small>Para conservar los documentos relacionados, utiliza Archivar.</small>' : ""}` : ""}
      ${servicio.acciones.restaurar ? `<button type="button" onclick="prepararAccionServicio('${id}', '${servicio.eliminada ? 'recuperar' : 'desarchivar'}')">Restaurar</button>` : ""}
    </div>`;
}

function sincronizarMenuServicio(event, id) {
  const boton = document.querySelector(`[aria-controls="servicio-menu-${id}"]`);
  boton?.setAttribute("aria-expanded", String(event.newState === "open"));
}

function cerrarMenusServicios() {
  document.querySelectorAll(".servicio-menu:popover-open").forEach(menu => menu.hidePopover());
}

function abrirMenuServicio(event, id) {
  const menu = document.getElementById(`servicio-menu-${id}`);
  if (menu.matches(":popover-open")) return menu.hidePopover();
  cerrarMenusServicios();
  const rect = event.currentTarget.getBoundingClientRect();
  menu.showPopover();
  const ancho = menu.getBoundingClientRect().width;
  const alto = menu.getBoundingClientRect().height;
  menu.style.left = `${Math.max(8, Math.min(window.innerWidth - ancho - 8, rect.right - ancho))}px`;
  menu.style.top = `${Math.max(8, rect.bottom + alto + 8 > window.innerHeight ? rect.top - alto - 4 : rect.bottom + 4)}px`;
  menu.querySelector("button:not(:disabled)")?.focus();
}

function cambiarVistaServicios(vista) {
  serviciosVista = vista;
  document.querySelectorAll("[data-vista]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.vista === vista)));
  cargarServicios(1);
}

async function cargarServicios(pagina = 1) {
  const tabla = document.getElementById("servicios-tabla-body");
  if (!tabla) return;
  const solicitud = ++serviciosSolicitud;
  cerrarMenusServicios();
  cerrarExpedienteServicio();
  tabla.innerHTML = '<tr><td colspan="5" class="servicios-vacio">Cargando servicios...</td></tr>';
  document.getElementById("servicios-anterior").disabled = true;
  document.getElementById("servicios-siguiente").disabled = true;
  try {
    const params = new URLSearchParams({ vista: serviciosVista, pagina: String(pagina), q: document.getElementById("servicios-buscar").value.trim() });
    const respuesta = await api(`/api/servicios?${params}`);
    if (!tabla.isConnected || solicitud !== serviciosSolicitud) return;
    serviciosPagina = respuesta.pagina;
    serviciosPaginas = respuesta.paginas;
    serviciosCache = new Map(respuesta.servicios.map(s => [s.id, s]));
    if (!respuesta.servicios.length && pagina > respuesta.paginas) return cargarServicios(respuesta.paginas);
    tabla.innerHTML = respuesta.servicios.length ? respuesta.servicios.map(s => {
      const guias = s.documentos.guias.reduce((n, g) => n + Boolean(g.remitente) + Boolean(g.transportista), 0);
      const sunat = Number(s.documentos.sunat?.guias || 0) + Number(s.documentos.sunat?.facturas || 0);
      const pendientes = Array.isArray(s.pendientes_cotizacion) ? s.pendientes_cotizacion : [];
      return `<tr class="${pendientes.length ? "servicios-fila--pendiente" : ""}"><td><strong>${esc(s.orden || "Sin orden")}</strong><small>${esc(s.cotizacion)}</small><small>${esc(s.tipo_servicio)}</small>${pendientes.length ? `<span class="servicios-dato-pendiente">Dato pendiente · ${esc(pendientes.join(" / "))}</span>` : ""}</td>
        <td>${esc(s.cliente)}${s.ruta ? `<small class="servicios-ruta">${esc(s.ruta)}</small>` : ""}</td>
        <td><span class="servicios-estado">${esc(nombreEstadoServicio(s.estado_comercial))}</span><small>${esc(s.operacion ? nombreEstadoServicio(s.operacion.estado) : "Sin operación")}</small></td>
        <td class="servicios-documentos">${guias ? `<span>${guias} guía${guias === 1 ? "" : "s"}</span>` : ""}
          ${s.documentos.preliquidaciones.length ? `<span>${s.documentos.preliquidaciones.length} preliq.</span>` : ""}
          ${s.documentos.facturas.length ? `<span>${s.documentos.facturas.length} factura${s.documentos.facturas.length === 1 ? "" : "s"}</span>` : ""}
          ${sunat ? `<span class="servicios-doc-sunat" title="Documentos emitidos en SUNAT y adjuntados">${sunat} SUNAT</span>` : ""}
          ${!guias && !sunat && !s.documentos.preliquidaciones.length && !s.documentos.facturas.length ? '<small>Sin documentos</small>' : ""}</td>
        <td class="servicios-acciones-col">${menuAccionesServicio(s)}</td></tr>`;
    }).join("") : '<tr><td colspan="5" class="servicios-vacio">No hay servicios en esta vista para la búsqueda indicada.</td></tr>';
    document.getElementById("servicios-total").textContent = `${respuesta.total} servicio${respuesta.total === 1 ? "" : "s"}`;
    document.getElementById("servicios-pagina").textContent = `${serviciosPagina} de ${serviciosPaginas}`;
    document.getElementById("servicios-anterior").disabled = serviciosPagina <= 1;
    document.getElementById("servicios-siguiente").disabled = serviciosPagina >= serviciosPaginas;
  } catch (error) {
    if (tabla.isConnected && solicitud === serviciosSolicitud) {
      tabla.innerHTML = `<tr><td colspan="5" class="servicios-vacio">${esc(error.message)}</td></tr>`;
      document.getElementById("servicios-total").textContent = "";
      document.getElementById("servicios-pagina").textContent = "";
    }
  }
}

const ETIQUETAS_OPERACION = Object.freeze({
  estado: "Estado operativo",
  proveedor: "Proveedor",
  proveedor_ruc: "RUC del proveedor",
  sub_proveedor_ruc_contratado: "RUC del subproveedor contratado",
  sub_proveedor_nombre_contratado: "Subproveedor contratado",
  responsable: "Responsable",
  responsable_email: "Correo del responsable",
  numero_orden_servicio: "Orden de servicio",
  numero_cotizacion: "Cotización",
  proveedor_nombre: "Proveedor cotizado",
  cliente_nombre: "Cliente",
  cliente_ruc: "RUC del cliente",
  cliente_contacto: "Contacto del cliente",
  cliente_celular: "Celular del cliente",
  servicio_empresa_nombre: "Empresa del servicio",
  tipo_carga: "Tipo de carga",
  tipo_servicio: "Tipo de servicio",
  carga_descripcion: "Descripción de carga",
  peso_total: "Peso total",
  documento: "DNI / documento",
  licencia: "Licencia",
  telefono: "Teléfono",
  placa: "Placa del tracto",
  carreta_placa: "Placa de carreta",
  mtc_registro: "Registro MTC",
  gps_monitoreo: "Monitoreo GPS",
  inicio: "Inicio de operación",
  fin: "Fin de operación",
  fecha_cierre: "Fecha de cierre",
  createdAt: "Registro creado",
  updatedAt: "Última actualización",
  horas_extra: "Horas extra",
  ruta_tipo: "Tipo de ruta",
  etapa_activa: "Etapa activa",
  factura_cliente: "Factura del cliente",
  documento_bl: "Documento BL",
  documento_bk: "Documento BK",
  contenedor_numero: "Número de contenedor",
  dua_numero: "Número DUA",
  dam_numero: "Número DAM",
  gr_remitente: "GR remitente",
  gr_transportista_proveedor: "GR transportista del proveedor",
  gr_transportista_logistc_world: "GR transportista LoginWorld",
  fecha_facturacion_logistc: "Fecha de facturación LoginWorld",
  nro_factura_logistc: "Factura LoginWorld",
  fecha_facturacion_proveedor: "Fecha de factura del proveedor",
  nro_factura_proveedor: "Factura del proveedor",
  monto_factura_proveedor_subtotal: "Subtotal de factura del proveedor",
  igv_factura_proveedor: "IGV de factura del proveedor",
  total_factura_proveedor: "Total de factura del proveedor",
  fecha_recepcion_docs_fisico: "Recepción de documentos físicos",
  estado_facturacion_completado: "Facturación completada",
  nro_detraccion: "Número de detracción",
  fecha_detraccion: "Fecha de detracción",
  monto_detraccion: "Monto de detracción",
  saldo_final_pagar_proveedor: "Saldo final al proveedor",
  fecha_estimada_pago_proveedor: "Fecha estimada de pago",
  estado_pago_final: "Estado final del pago",
});

function etiquetaOperacion(campo) {
  if (ETIQUETAS_OPERACION[campo]) return ETIQUETAS_OPERACION[campo];
  const reemplazos = {
    vacio: "vacío", puerto: "puerto", recojo: "recojo",
    cliente: "cliente", descarga: "descarga", devolucion: "devolución",
    punto: "punto", fecha: "fecha", h: "hora", cita: "cita",
    llegada: "llegada", ingreso: "ingreso", inicio: "inicio",
    termino: "término", carga: "carga", salida: "salida",
  };
  const texto = String(campo).split("_")
    .map((parte) => reemplazos[parte] || parte)
    .join(" ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function valorOperacion(campo, valor) {
  if (valor === null || valor === undefined || valor === "") return "Sin registrar";
  if (typeof valor === "boolean") return valor ? "Sí" : "No";
  if (Array.isArray(valor)) return valor.length ? valor.join(", ") : "Sin registrar";
  if (/fecha|createdAt|updatedAt|inicio|fin/i.test(campo)) {
    const fecha = new Date(valor);
    if (!Number.isNaN(fecha.getTime())) {
      return fecha.toLocaleString("es-PE", { dateStyle: "medium", timeStyle: "short" });
    }
  }
  return String(valor);
}

function bloqueDatosOperacion(titulo, datos = {}) {
  const filas = Object.entries(datos).map(([campo, valor]) => `
    <div><dt>${esc(etiquetaOperacion(campo))}</dt><dd>${esc(valorOperacion(campo, valor))}</dd></div>
  `).join("");
  return `<section class="servicios-operacion-bloque"><h3>${esc(titulo)}</h3>
    <dl class="servicios-datos servicios-datos--operacion">${filas || '<div><dd>Sin datos registrados.</dd></div>'}</dl></section>`;
}

function detalleOperacionServicio(operacion) {
  if (!operacion) {
    return '<section class="servicios-operacion"><h3>Datos de la operación</h3><p>No existe una operación registrada para esta cotización.</p></section>';
  }

  const proveedor = operacion.proveedor || {};
  const responsable = operacion.responsable || {};
  const general = {
    estado: nombreEstadoServicio(operacion.estado),
    proveedor: proveedor.razon_social || "",
    proveedor_ruc: proveedor.documento || "",
    sub_proveedor_nombre_contratado: operacion.sub_proveedor_nombre_contratado,
    sub_proveedor_ruc_contratado: operacion.sub_proveedor_ruc_contratado,
    responsable: responsable.nombre || "",
    responsable_email: responsable.email || "",
    horas_extra: operacion.horas_extra,
    fecha_cierre: operacion.fecha_cierre,
    createdAt: operacion.createdAt,
    updatedAt: operacion.updatedAt,
  };
  const incidencias = (operacion.incidencias || []).length
    ? `<div class="servicios-incidencias">${operacion.incidencias.map((incidencia) => `
        <article><strong>${esc(incidencia.tipo || "OTRO")}</strong><time>${esc(valorOperacion("fecha", incidencia.fecha))}</time><p>${esc(incidencia.descripcion || "Sin descripción")}</p></article>
      `).join("")}</div>`
    : '<p>Sin incidencias registradas.</p>';

  return `<section class="servicios-operacion">
    <div class="servicios-operacion-titulo"><span class="credito-eyebrow">DATOS COMPLETOS DE LA OPERACIÓN</span><h2>${esc(nombreEstadoServicio(operacion.estado))}</h2></div>
    ${bloqueDatosOperacion("Control de la operación", general)}
    ${bloqueDatosOperacion("Datos heredados de la cotización", operacion.datos_cotizados)}
    ${bloqueDatosOperacion("Conductor", operacion.conductor)}
    ${bloqueDatosOperacion("Unidad", operacion.unidad)}
    ${bloqueDatosOperacion("Trayecto", operacion.trayecto)}
    ${bloqueDatosOperacion("Fechas", operacion.fechas)}
    ${bloqueDatosOperacion("Trazabilidad y horas de Tracking", operacion.trazabilidad)}
    ${bloqueDatosOperacion("Documentos operativos", operacion.documentos)}
    ${bloqueDatosOperacion("Facturación registrada en Operaciones", operacion.facturacion)}
    <section class="servicios-operacion-bloque"><h3>Incidencias</h3>${incidencias}</section>
    <section class="servicios-operacion-bloque"><h3>Observaciones</h3><p>${esc(operacion.observaciones || "Sin observaciones registradas.")}</p></section>
  </section>`;
}

// =========================================================
// EXPEDIENTE EN VENTANA SUPERPUESTA, DIVIDIDO POR SECCIONES
// =========================================================

const SECCIONES_EXPEDIENTE = Object.freeze([
  { id: "resumen", nombre: "Resumen" },
  { id: "cotizacion", nombre: "Cotización" },
  { id: "guia", nombre: "Guía de transportista" },
  { id: "factura", nombre: "Factura" },
  { id: "operacion", nombre: "Operación" },
  { id: "cargos", nombre: "Cargos" },
  { id: "evidencia", nombre: "Evidencia" },
]);

const NOMBRES_CATALOGO_EXPEDIENTE = Object.freeze({
  CARGA_SUELTA: "Carga suelta", CONTENEDOR: "Contenedor", CONTADO: "Contado", CREDITO: "Crédito",
  REMITENTE: "Remitente", SUBCONTRATADOR: "Subcontratador", TERCEROS: "Terceros",
  "20_FT": "20 pies", "40_FT": "40 pies", DRY_STANDARD: "Dry estándar", HIGH_CUBE: "High cube",
  OPEN_TOP: "Open top", FLAT_RACK: "Flat rack", REFRIGERADO: "Refrigerado",
  IMO_CONTROLADO: "IMO controlado", IQBF_SOLO: "IQBF", IMO_IQBF: "IMO + IQBF", IMO: "IMO", CARGA_GENERAL: "Carga general",
  SIMULADA: "Simulada", ANULADA: "Anulada", CANCELADA: "Cancelada", SIN_EMITIR: "Sin emitir",
});

function textoCatalogoExpediente(valor) {
  if (!valor) return "";
  return NOMBRES_CATALOGO_EXPEDIENTE[valor] || nombreEstadoServicio(valor);
}

function fechaExpediente(valor, conHora = false) {
  if (!valor) return "";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return String(valor);
  return fecha.toLocaleString("es-PE", conHora ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" });
}

// Recibe pares [etiqueta, valor]; omite los vacíos salvo que todos lo estén.
function listaDatosExpediente(pares, columnas = 3) {
  const filas = pares.filter(([, valor]) => valor !== "" && valor !== null && valor !== undefined)
    .map(([etiqueta, valor]) => `<div><dt>${esc(etiqueta)}</dt><dd>${esc(valor)}</dd></div>`).join("");
  return filas
    ? `<dl class="servicios-datos servicios-datos--operacion servicios-datos--col${columnas}">${filas}</dl>`
    : '<p class="servicios-expediente-vacio">Sin datos registrados.</p>';
}

function bloqueExpediente(titulo, contenido, extra = "") {
  return `<section class="servicios-operacion-bloque"><div class="servicios-bloque-cabecera"><h3>${esc(titulo)}</h3>${extra}</div>${contenido}</section>`;
}

function claseEstadoDocumento(estado) {
  if (["ACEPTADA", "APROBADA", "FINALIZADA"].includes(estado)) return "servicios-chip--ok";
  if (["RECHAZADA", "ERROR", "ANULADA", "CANCELADA"].includes(estado)) return "servicios-chip--error";
  if (["OBSERVADA", "INCIERTO", "ENVIANDO", "EN_NEGOCIACION"].includes(estado)) return "servicios-chip--alerta";
  return "";
}

function chipEstadoExpediente(estado) {
  return `<span class="servicios-chip ${claseEstadoDocumento(estado)}">${esc(textoCatalogoExpediente(estado) || "Sin registro")}</span>`;
}

function seccionVaciaExpediente(titulo, texto) {
  return `<div class="servicios-expediente-estado-vacio"><strong>${esc(titulo)}</strong><p>${esc(texto)}</p></div>`;
}

function seccionResumenExpediente(s) {
  const sec = s.secciones || {};
  const cot = sec.cotizacion;
  const guias = sec.guias_transportista || { total: 0, registros: [] };
  const facturas = sec.facturas || { total: 0, registros: [] };
  const tarjeta = (seccion, titulo, valor, detalle, estado) => `
    <button type="button" class="servicios-resumen-tarjeta" onclick="mostrarSeccionExpediente('${seccion}')">
      <span>${esc(titulo)}</span><strong>${esc(valor)}</strong>${estado ? chipEstadoExpediente(estado) : ""}<small>${esc(detalle)}</small>
    </button>`;
  const guia = guias.registros[0];
  const factura = facturas.registros[0];
  const sunatGuia = (sec.documentos_sunat?.guias?.registros || []).find(d => !d.retirado);
  const sunatFactura = (sec.documentos_sunat?.facturas?.registros || []).find(d => !d.retirado);
  const docGuia = s.documentos.guias.find(g => g.transportista);
  const docFactura = s.documentos.facturas[0];
  const verGuia = Boolean(guias.permitido);
  return `
    <div class="servicios-resumen-grid${verGuia ? "" : " servicios-resumen-grid--dos"}">
      ${tarjeta("cotizacion", "Cotización", s.cotizacion, cot?.valores ? `Total ${moneda(cot.valores.cliente.total)}` : s.tipo_servicio, s.estado_comercial)}
      ${verGuia ? tarjeta("guia", "Guía de transportista", guia?.numero || docGuia?.transportista || sunatGuia?.numero || (guias.total ? "Por emitir" : "Sin guía"), guias.total > 1 ? `${guias.total} guías registradas` : guia?.fecha_emision ? `Emitida ${fechaExpediente(guia.fecha_emision)}` : sunatGuia ? "Emitida en SUNAT" : "Ver detalle", guia?.estado || docGuia?.estado || "") : ""}
      ${tarjeta("factura", "Factura", factura?.numero || docFactura?.numero || sunatFactura?.numero || (facturas.total ? "Registrada" : "Sin factura"), factura ? `Total ${moneda(factura.totales.total)}` : sunatFactura ? "Emitida en SUNAT" : "Ver detalle", factura?.estado || docFactura?.estado || "")}
    </div>
    ${bloqueExpediente("Datos generales", listaDatosExpediente([
      ["Orden de servicio", s.orden || "Sin orden"],
      ["Cotización", s.cotizacion],
      ["Cliente", s.cliente],
      ["Servicio", s.tipo_servicio],
      ["Ruta", s.ruta || "Sin ruta registrada"],
      ["Estado comercial", nombreEstadoServicio(s.estado_comercial)],
      ["Operación", s.operacion ? nombreEstadoServicio(s.operacion.estado) : "Sin operación"],
      ["Preliquidaciones", s.documentos.preliquidaciones.length ? s.documentos.preliquidaciones.map(p => nombreEstadoServicio(p.estado)).join(", ") : "Sin preliquidación"],
    ]))}
    ${(s.eliminada ? s.papelera?.motivo : s.archivo?.motivo) ? `<p class="servicios-ayuda"><strong>Motivo:</strong> ${esc(s.eliminada ? s.papelera.motivo : s.archivo.motivo)}</p>` : ""}`;
}

function seccionCotizacionExpediente(c, s = {}) {
  if (!c) return seccionVaciaExpediente("Cotización no disponible", "No fue posible cargar el detalle de la cotización.");
  const sv = c.servicio;
  const carga = [
    ...sv.contenedores.map(x => `${x.cantidad} × ${textoCatalogoExpediente(x.tamano)} ${textoCatalogoExpediente(x.modelo)}`),
    ...sv.unidades_carga.map(x => `${x.cantidad} × ${x.tipo_unidad || "Unidad"}`),
    ...sv.detalle_carga_suelta.map(x => `${x.cantidad} × ${textoCatalogoExpediente(x.tipo)}${x.peso_total_kg ? ` (${x.peso_total_kg} kg)` : ""}`),
  ];
  const v = c.valores;
  const valores = v ? bloqueExpediente("Valores cotizados", `
    <div class="servicios-montos">
      <div><span>Subtotal cliente</span><strong>${esc(moneda(v.cliente.subtotal))}</strong></div>
      <div><span>IGV</span><strong>${esc(moneda(v.cliente.igv))}</strong></div>
      <div class="servicios-montos-total"><span>Total cliente</span><strong>${esc(moneda(v.cliente.total))}</strong></div>
      ${v.proveedor ? `<div><span>Costo proveedor (total)</span><strong>${esc(moneda(v.proveedor.total))}</strong></div>
      <div><span>Margen</span><strong>${esc(moneda(v.margen_monto))} · ${esc(Number(v.margen_porcentaje || 0).toFixed(2))}%</strong></div>` : ""}
    </div>`) : "";
  return `
    ${bloqueExpediente("Datos comerciales", listaDatosExpediente([
      ["Número de cotización", c.numero_cotizacion],
      ["Orden de servicio", c.numero_orden_servicio],
      ["Cliente", [c.cliente.razon_social, c.cliente.documento].filter(Boolean).join(" · ")],
      ["Vendedor", c.vendedor],
      ["Proveedor sugerido", c.proveedor_sugerido],
      ["Condición de pago", c.condicion_pago ? `${textoCatalogoExpediente(c.condicion_pago)}${c.condicion_pago === "CREDITO" ? ` · ${c.dias_credito} días` : ""}` : ""],
      ["Pagador del flete", textoCatalogoExpediente(c.pagador_flete)],
      ["Emisión", fechaExpediente(c.fechas.emision)],
      ["Fecha de carga", fechaExpediente(c.fechas.carga, true)],
      ["Límite de confirmación", fechaExpediente(c.fechas.limite_confirmacion, true)],
    ]), `${botonCondicionPagoExpediente(s)}${chipEstadoExpediente(c.estado)}`)}
    ${bloqueExpediente("Solicitante", listaDatosExpediente([
      ["Nombre", c.solicitante.nombre], ["Teléfono", c.solicitante.telefono], ["Correo", c.solicitante.email],
    ]))}
    ${bloqueExpediente("Servicio y carga", listaDatosExpediente([
      ["Tipo de servicio", sv.tipo_servicio],
      ["Tipo de transporte", sv.tipo_transporte],
      ["Tipo de carga", textoCatalogoExpediente(sv.tipo_carga)],
      ["Modalidad", textoCatalogoExpediente(sv.modalidad)],
      ["Descripción", sv.descripcion_carga],
      ["Peso", sv.peso ? `${sv.peso} ${sv.unidad_medida || ""}`.trim() : ""],
      ["Medidas", sv.medidas],
      ["Volumen total", sv.volumen_total_m3 ? `${sv.volumen_total_m3} m³` : ""],
      ["Detalle de unidades", carga.join(" / ")],
    ]))}
    ${bloqueExpediente("Ruta", listaDatosExpediente([
      ["Punto de inicio", c.ruta.punto_inicio], ["Hora de inicio", c.ruta.hora_inicio],
      ["Punto final", c.ruta.punto_final], ["Punto de devolución", c.ruta.punto_devolucion],
    ]))}
    ${valores}
    ${c.observaciones ? bloqueExpediente("Observaciones", `<p>${esc(c.observaciones)}</p>`) : ""}`;
}

function accionesDocumentoExpediente(tipo, doc) {
  const base = tipo === "guia" ? "/api/guias-remision" : "/api/facturas";
  const nubefact = tipo === "guia" ? "abrirArtefactoGuiaNubefact" : "abrirArtefactoFacturaNubefact";
  if (!doc.numero) return "";
  return `<div class="servicios-doc-acciones">
    <button type="button" class="button-refresh" onclick="abrirPdfAutenticado('${base}/${esc(doc.id)}/pdf')">Ver PDF</button>
    <button type="button" class="button-refresh" onclick="abrirPdfAutenticado('${base}/${esc(doc.id)}/pdf?descargar=1', true)">Descargar</button>
    ${doc.respuesta?.tiene_archivos_nubefact && typeof window[nubefact] === "function" ? `<button type="button" class="button-refresh" onclick="${nubefact}('${esc(doc.id)}','pdf')">PDF Nubefact</button>` : ""}
  </div>`;
}

function respuestaFiscalExpediente(r) {
  if (!r || (!r.codigo && !r.descripcion)) return "";
  return `<p class="servicios-respuesta-fiscal"><strong>${esc(r.canal === "NUBEFACT" ? "Respuesta Nubefact" : "Respuesta SUNAT")}${r.codigo ? ` · ${esc(r.codigo)}` : ""}</strong>${r.descripcion ? ` ${esc(r.descripcion)}` : ""}</p>`;
}

function seccionGuiaExpediente(s) {
  const sec = s.secciones?.guias_transportista;
  if (!sec || !sec.permitido) return "";
  const sunat = typeof apartadoDocumentosSunat === "function" ? apartadoDocumentosSunat(s, "guias") : "";
  if (!sec.registros.length) return seccionVaciaExpediente("Sin guía de transportista del sistema", "Este servicio todavía no tiene una guía de remisión transportista emitida desde LoginWorld.") + sunat;
  return sec.registros.map((g, i) => `
    <article class="servicios-documento">
      <header><div><span class="credito-eyebrow">GUÍA DE REMISIÓN TRANSPORTISTA${sec.registros.length > 1 ? ` · ${i + 1} DE ${sec.registros.length}` : ""}</span>
        <h3>${esc(g.numero || "Por emitir")}</h3></div>${chipEstadoExpediente(g.estado)}</header>
      ${accionesDocumentoExpediente("guia", g)}
      ${respuestaFiscalExpediente(g.respuesta)}
      ${bloqueExpediente("Emisión y traslado", listaDatosExpediente([
        ["Fecha de emisión", fechaExpediente(g.fecha_emision, true)],
        ["Inicio de traslado", fechaExpediente(g.fecha_inicio_traslado, true)],
        ["Entrega al transportista", fechaExpediente(g.fecha_entrega_transportista, true)],
        ["Guía remitente relacionada", g.guia_remitente],
        ["Punto de partida", g.punto_partida],
        ["Punto de llegada", g.punto_llegada],
      ]))}
      ${bloqueExpediente("Participantes", listaDatosExpediente([
        ["Remitente", [g.remitente.razon_social, g.remitente.ruc].filter(Boolean).join(" · ")],
        ["Destinatario", [g.destinatario.razon_social, g.destinatario.ruc].filter(Boolean).join(" · ")],
        ["Pagador del flete", [g.pagador.razon_social, g.pagador.ruc].filter(Boolean).join(" · ")],
      ]))}
      ${bloqueExpediente("Vehículo y conductor", listaDatosExpediente([
        ["Placa principal", g.vehiculo.placa_principal], ["Placa secundaria", g.vehiculo.placa_secundaria],
        ["Registro MTC", g.vehiculo.registro_mtc], ["Conductor", g.conductor.nombre],
        ["Documento", g.conductor.documento], ["Licencia", g.conductor.licencia],
      ]))}
      ${bloqueExpediente("Carga transportada", listaDatosExpediente([
        ["Descripción", g.carga.descripcion],
        ["Cantidad", g.carga.cantidad ? `${g.carga.cantidad} ${g.carga.unidad_medida}`.trim() : ""],
        ["Peso bruto", g.carga.peso_bruto ? `${g.carga.peso_bruto} ${g.carga.unidad_peso}`.trim() : ""],
        ["Contenedor", g.carga.contenedor_numero], ["Precinto", g.carga.precinto_numero],
      ]))}
      ${g.observaciones ? bloqueExpediente("Observaciones", `<p>${esc(g.observaciones)}</p>`) : ""}
    </article>`).join("") + sunat;
}

function seccionFacturaExpediente(s) {
  const sec = s.secciones?.facturas;
  if (!sec || !sec.permitido) {
    return seccionVaciaExpediente("Detalle restringido", s.documentos.facturas.length
      ? `El servicio tiene ${s.documentos.facturas.length} factura${s.documentos.facturas.length > 1 ? "s" : ""} (${s.documentos.facturas.map(f => nombreEstadoServicio(f.estado)).join(", ")}). Tu rol no tiene acceso al detalle de facturación.`
      : "Tu rol no tiene acceso al detalle de facturación.");
  }
  const sunat = typeof apartadoDocumentosSunat === "function" ? apartadoDocumentosSunat(s, "facturas") : "";
  if (!sec.registros.length) return seccionVaciaExpediente("Sin factura del sistema", "Este servicio todavía no tiene una factura emitida desde LoginWorld. Se genera desde una preliquidación aprobada.") + sunat;
  return sec.registros.map((f, i) => `
    <article class="servicios-documento">
      <header><div><span class="credito-eyebrow">FACTURA ELECTRÓNICA${sec.registros.length > 1 ? ` · ${i + 1} DE ${sec.registros.length}` : ""}</span>
        <h3>${esc(f.numero)}</h3></div>${chipEstadoExpediente(f.estado)}</header>
      ${accionesDocumentoExpediente("factura", f)}
      ${respuestaFiscalExpediente(f.respuesta)}
      <div class="servicios-montos">
        <div><span>Subtotal</span><strong>${esc(moneda(f.totales.subtotal))}</strong></div>
        <div><span>IGV</span><strong>${esc(moneda(f.totales.igv))}</strong></div>
        <div class="servicios-montos-total"><span>Total</span><strong>${esc(moneda(f.totales.total))}</strong></div>
        ${f.detraccion.aplica ? `<div><span>Detracción ${esc(f.detraccion.porcentaje)}%</span><strong>${esc(moneda(f.detraccion.monto))}</strong></div>` : ""}
      </div>
      ${bloqueExpediente("Comprobante", listaDatosExpediente([
        ["Cliente", [f.cliente.razon_social, f.cliente.ruc].filter(Boolean).join(" · ")],
        ["Fecha de emisión", fechaExpediente(f.fecha_emision)],
        ["Vencimiento", fechaExpediente(f.fecha_vencimiento)],
        ["Forma de pago", f.forma_pago ? `${textoCatalogoExpediente(f.forma_pago)}${f.forma_pago === "CREDITO" ? ` · ${f.dias_credito} días` : ""}` : ""],
        ["Moneda", f.moneda],
        ["Origen", f.origen === "MANUAL" ? "Registro manual" : "Desde preliquidación"],
      ]))}
      ${bloqueExpediente("Detalle y referencias", listaDatosExpediente([
        ["Descripción del servicio", f.descripcion],
        ["GR transportista", f.referencias.guia_remision_transportista],
        ["GR remitente", f.referencias.guia_remision_remitente],
        ["Contenedor", f.referencias.contenedor_numero],
      ], 2))}
    </article>`).join("") + sunat;
}

function contadorSeccionExpediente(s, seccion) {
  const sunat = s.secciones?.documentos_sunat || {};
  if (seccion === "guia") return (s.secciones?.guias_transportista?.total ?? s.documentos.guias.filter(g => g.transportista).length) + Number(sunat.guias?.total || 0);
  if (seccion === "factura") return (s.secciones?.facturas?.total ?? s.documentos.facturas.length) + Number(sunat.facturas?.total || 0);
  if (seccion === "cargos" || seccion === "evidencia") return s.archivos ? Number(s.archivos[seccion]?.total || 0) : null;
  return null;
}

function mostrarSeccionExpediente(seccion) {
  const dialogo = document.getElementById("servicio-expediente");
  if (!dialogo) return;
  dialogo.querySelectorAll("[role=tab]").forEach(tab => {
    const activa = tab.dataset.seccion === seccion;
    tab.setAttribute("aria-selected", String(activa));
    tab.tabIndex = activa ? 0 : -1;
    if (activa) tab.scrollIntoView({ block: "nearest", inline: "nearest" });
  });
  dialogo.querySelectorAll("[role=tabpanel]").forEach(panel => { panel.hidden = panel.dataset.seccion !== seccion; });
  dialogo.querySelector(".servicios-expediente-cuerpo")?.scrollTo({ top: 0 });
}

function navegarPestanasExpediente(event) {
  const tabs = [...event.currentTarget.querySelectorAll("[role=tab]")];
  const actual = tabs.indexOf(document.activeElement);
  if (actual < 0) return;
  const destino = { ArrowRight: actual + 1, ArrowLeft: actual - 1, Home: 0, End: tabs.length - 1 }[event.key];
  if (destino === undefined) return;
  event.preventDefault();
  const tab = tabs[(destino + tabs.length) % tabs.length];
  tab.focus();
  mostrarSeccionExpediente(tab.dataset.seccion);
}

function cerrarExpedienteServicio() {
  const dialogo = document.getElementById("servicio-expediente");
  if (dialogo?.open) dialogo.close();
}

async function verExpedienteServicio(id, seccionInicial = "resumen") {
  cerrarMenusServicios();
  const dialogo = document.getElementById("servicio-expediente");
  if (!dialogo) return;
  const area = dialogo.querySelector(".servicios-expediente-contenido");
  dialogo.dataset.registro = id;
  area.innerHTML = '<div class="servicios-expediente-cargando"><span aria-hidden="true"></span>Cargando expediente...</div>';
  if (!dialogo.open) dialogo.showModal();
  try {
    // Cargos y evidencia se consultan aparte; si fallan, el resto del expediente igual se muestra.
    const [s, archivos] = await Promise.all([
      api(`/api/servicios/${id}`),
      api(`/api/servicios/${id}/archivos`).catch(error => ({ error: error.message })),
    ]);
    s.archivos = archivos?.error ? null : archivos;
    s.archivosError = archivos?.error || "";
    if (!dialogo.isConnected || !dialogo.open || dialogo.dataset.registro !== id) return;
    const bloque = s.eliminada ? "En papelera" : s.archivada ? "Archivado" : "Activo";
    const paneles = {
      resumen: seccionResumenExpediente(s),
      cotizacion: seccionCotizacionExpediente(s.secciones?.cotizacion, s),
      guia: seccionGuiaExpediente(s),
      factura: seccionFacturaExpediente(s),
      operacion: detalleOperacionServicio(s.operacion_detalle),
      cargos: seccionCargosExpediente(s),
      evidencia: seccionEvidenciaExpediente(s),
    };
    // La guía de transportista solo se muestra a los roles que el servidor autoriza.
    const secciones = SECCIONES_EXPEDIENTE.filter(sec => sec.id !== "guia" || s.secciones?.guias_transportista?.permitido);
    area.innerHTML = `
      <header class="servicios-expediente-titulo">
        <div><span class="credito-eyebrow">EXPEDIENTE · ${esc(bloque)}</span>
          <h2 id="servicio-expediente-titulo">${esc(s.orden || s.cotizacion)}</h2>
          <p>${esc(s.cliente)}${s.ruta ? ` · ${esc(s.ruta)}` : ""}</p></div>
        <button type="button" class="servicios-expediente-cerrar" aria-label="Cerrar expediente" onclick="cerrarExpedienteServicio()">×</button>
      </header>
      <nav class="servicios-expediente-tabs" role="tablist" aria-label="Secciones del expediente" onkeydown="navegarPestanasExpediente(event)">
        ${secciones.map(sec => {
          const total = contadorSeccionExpediente(s, sec.id);
          return `<button type="button" role="tab" id="servicio-tab-${sec.id}" aria-controls="servicio-panel-${sec.id}" data-seccion="${sec.id}" aria-selected="false" tabindex="-1" onclick="mostrarSeccionExpediente('${sec.id}')">${esc(sec.nombre)}${total !== null ? `<span class="servicios-tab-contador">${total}</span>` : ""}</button>`;
        }).join("")}
      </nav>
      <div class="servicios-expediente-cuerpo">
        ${secciones.map(sec => `<section role="tabpanel" id="servicio-panel-${sec.id}" aria-labelledby="servicio-tab-${sec.id}" data-seccion="${sec.id}" tabindex="0" hidden>${paneles[sec.id]}</section>`).join("")}
      </div>`;
    mostrarSeccionExpediente(secciones.some(sec => sec.id === seccionInicial) ? seccionInicial : "resumen");
    activarMiniaturasArchivos(area);
  } catch (error) {
    if (dialogo.isConnected && dialogo.dataset.registro === id) {
      area.innerHTML = `<header class="servicios-expediente-titulo"><div><span class="credito-eyebrow">EXPEDIENTE</span><h2 id="servicio-expediente-titulo">No disponible</h2></div>
        <button type="button" class="servicios-expediente-cerrar" aria-label="Cerrar expediente" onclick="cerrarExpedienteServicio()">×</button></header>
        <div class="servicios-expediente-cuerpo"><p role="alert">${esc(error.message)}</p></div>`;
    }
  }
}

function prepararAccionServicio(id, accion) {
  cerrarMenusServicios();
  const s = serviciosCache.get(id);
  if (!s) return;
  serviciosAccion = { id, accion };
  const nombres = { archivar: "Archivar servicio", eliminar: "Eliminar cotización", desarchivar: "Restaurar servicio", recuperar: "Restaurar cotización" };
  const explicaciones = {
    archivar: "Se moverá a Archivados. La operación, guías, preliquidaciones y facturas conservarán sus datos y estados. Los documentos financieros seguirán disponibles.",
    eliminar: "Se enviará a la Papelera y desaparecerá de los listados activos. Podrás restaurarla. Esta acción solo está disponible si no tiene operaciones ni documentos relacionados.",
    desarchivar: "Volverá al listado activo con su expediente y sus estados actuales.",
    recuperar: "Saldrá de la Papelera y volverá al listado activo con sus datos originales.",
  };
  document.getElementById("servicio-accion-titulo").textContent = `${nombres[accion]} · ${s.orden || s.cotizacion}`;
  document.getElementById("servicio-accion-explicacion").textContent = explicaciones[accion];
  document.getElementById("servicio-accion-motivo").value = "";
  document.getElementById("servicio-accion-error").textContent = "";
  document.getElementById("servicio-accion-confirmar").textContent = nombres[accion];
  document.getElementById("servicio-accion-confirmar").disabled = false;
  document.getElementById("servicio-confirmacion").showModal();
}

async function confirmarAccionServicio() {
  const dialogo = document.getElementById("servicio-confirmacion");
  const boton = document.getElementById("servicio-accion-confirmar");
  const motivo = document.getElementById("servicio-accion-motivo").value.trim();
  if (motivo.length < 5) { document.getElementById("servicio-accion-error").textContent = "El motivo debe tener entre 5 y 500 caracteres."; return; }
  boton.disabled = true;
  const accion = { ...serviciosAccion };
  try {
    const resultado = await api(`/api/servicios/${accion.id}/${accion.accion}`, { method: "POST", body: JSON.stringify({ motivo }) });
    if (!dialogo.isConnected) return;
    dialogo.close();
    const aviso = document.getElementById("servicios-aviso");
    aviso.textContent = resultado.mensaje;
    aviso.hidden = false;
    await cargarServicios(serviciosPagina);
  } catch (error) { if (dialogo.isConnected) document.getElementById("servicio-accion-error").textContent = error.message; }
  finally { if (boton.isConnected) boton.disabled = false; }
}
