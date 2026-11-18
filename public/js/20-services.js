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
      <header class="servicios-header">
        <div><span class="credito-eyebrow">GESTIÓN DE SERVICIOS</span><h1>Servicios</h1>
        <p>Un expediente por cotización, desde la solicitud hasta sus documentos.</p></div>
        <button type="button" class="button-refresh" onclick="cargarServicios(serviciosPagina)">Actualizar</button>
      </header>
      <section class="servicios-panel">
        <div class="servicios-vistas" role="group" aria-label="Vista de servicios">
          <button type="button" data-vista="activos" aria-pressed="true" onclick="cambiarVistaServicios('activos')">Activos</button>
          <button type="button" data-vista="archivados" aria-pressed="false" onclick="cambiarVistaServicios('archivados')">Archivados</button>
          ${tienePermiso("COTIZACIONES_ELIMINAR") ? '<button type="button" data-vista="papelera" aria-pressed="false" onclick="cambiarVistaServicios(\'papelera\')">Papelera</button>' : ""}
        </div>
        <form class="servicios-busqueda" onsubmit="event.preventDefault(); cargarServicios(1)">
          <label for="servicios-buscar">Buscar servicio</label>
          <div><input id="servicios-buscar" type="search" maxlength="100" placeholder="Orden, cliente, BL, BK, guía o factura del cliente">
          <button type="submit" class="button-refresh">Buscar</button></div>
        </form>
        <p id="servicios-ayuda" class="servicios-ayuda">Las acciones disponibles están en el menú … de cada fila.</p>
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
      <section id="servicio-expediente" class="servicios-panel" aria-live="polite" hidden></section>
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
  document.getElementById("servicio-expediente").hidden = true;
  tabla.innerHTML = '<tr><td colspan="5" class="servicios-vacio">Cargando servicios...</td></tr>';
  document.getElementById("servicios-anterior").disabled = true;
  document.getElementById("servicios-siguiente").disabled = true;
  document.getElementById("servicios-ayuda").textContent = serviciosVista === "papelera"
    ? "Las cotizaciones eliminadas se conservan aquí y se pueden restaurar desde … ."
    : serviciosVista === "archivados" ? "Los expedientes archivados conservan sus operaciones y documentos. Puedes restaurarlos desde … ."
      : "Las acciones disponibles están en el menú … de cada fila.";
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
      const pendientes = Array.isArray(s.pendientes_cotizacion) ? s.pendientes_cotizacion : [];
      return `<tr class="${pendientes.length ? "servicios-fila--pendiente" : ""}"><td><strong>${esc(s.orden || "Sin orden")}</strong><small>${esc(s.cotizacion)}</small><small>${esc(s.tipo_servicio)}</small>${pendientes.length ? `<span class="servicios-dato-pendiente">Dato pendiente · ${esc(pendientes.join(" / "))}</span>` : ""}</td>
        <td>${esc(s.cliente)}${s.ruta ? `<small class="servicios-ruta">${esc(s.ruta)}</small>` : ""}</td>
        <td><span class="servicios-estado">${esc(nombreEstadoServicio(s.estado_comercial))}</span><small>${esc(s.operacion ? nombreEstadoServicio(s.operacion.estado) : "Sin operación")}</small></td>
        <td class="servicios-documentos">${guias ? `<span>${guias} guía${guias === 1 ? "" : "s"}</span>` : ""}
          ${s.documentos.preliquidaciones.length ? `<span>${s.documentos.preliquidaciones.length} preliq.</span>` : ""}
          ${s.documentos.facturas.length ? `<span>${s.documentos.facturas.length} factura${s.documentos.facturas.length === 1 ? "" : "s"}</span>` : ""}
          ${!guias && !s.documentos.preliquidaciones.length && !s.documentos.facturas.length ? '<small>Sin documentos</small>' : ""}</td>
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

async function verExpedienteServicio(id) {
  cerrarMenusServicios();
  const area = document.getElementById("servicio-expediente");
  if (!area) return;
  area.dataset.registro = id;
  area.hidden = false;
  area.textContent = "Cargando expediente...";
  try {
    const s = await api(`/api/servicios/${id}`);
    if (!area.isConnected || area.dataset.registro !== id) return;
    const bloque = s.eliminada ? "En papelera" : s.archivada ? "Archivado" : "Activo";
    const documentos = [
      ...s.documentos.guias.flatMap(g => [g.remitente ? `Guía remitente: ${g.remitente}` : "", g.transportista ? `Guía transportista: ${g.transportista} · ${nombreEstadoServicio(g.estado)}` : ""].filter(Boolean)),
      ...s.documentos.preliquidaciones.map(p => `Preliquidación · ${nombreEstadoServicio(p.estado)}`),
      ...s.documentos.facturas.map(f => `Factura${f.numero ? ` ${f.numero}` : ""} · ${nombreEstadoServicio(f.estado)}`),
    ];
    area.innerHTML = `<div class="servicios-expediente-titulo"><div><span class="credito-eyebrow">EXPEDIENTE · ${esc(bloque)}</span><h2>${esc(s.orden || s.cotizacion)}</h2></div>
      <button type="button" class="button-refresh" onclick="document.getElementById('servicio-expediente').hidden = true">Cerrar</button></div>
      <dl class="servicios-datos"><div><dt>Cotización</dt><dd>${esc(s.cotizacion)}</dd></div><div><dt>Cliente</dt><dd>${esc(s.cliente)}</dd></div>
      <div><dt>Servicio</dt><dd>${esc(s.tipo_servicio)}</dd></div><div><dt>Ruta</dt><dd>${esc(s.ruta || "Sin ruta registrada")}</dd></div>
      <div><dt>Estado comercial</dt><dd>${esc(nombreEstadoServicio(s.estado_comercial))}</dd></div><div><dt>Operación</dt><dd>${esc(s.operacion ? nombreEstadoServicio(s.operacion.estado) : "Sin operación")}</dd></div></dl>
      ${detalleOperacionServicio(s.operacion_detalle)}
      <h3>Documentos relacionados</h3>${documentos.length ? `<ul>${documentos.map(d => `<li>${esc(d)}</li>`).join("")}</ul>` : '<p>No hay documentos registrados.</p>'}
      ${(s.eliminada ? s.papelera?.motivo : s.archivo?.motivo) ? `<p class="servicios-ayuda"><strong>Motivo:</strong> ${esc(s.eliminada ? s.papelera.motivo : s.archivo.motivo)}</p>` : ""}`;
    area.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (error) { if (area.isConnected && area.dataset.registro === id) area.textContent = error.message; }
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
