let auditoriaSiguiente = null;
let auditoriaCursores = [];
let archivoSiguiente = null;
let archivoCursores = [];

function renderAuditoria(area) {
  cambiarTitulo("Historial y auditoría");
  auditoriaCursores = [];
  archivoCursores = [];
  area.innerHTML = `
    <section class="historial-page">
      <header class="historial-header">
        <span class="credito-eyebrow">CONTROL INTERNO</span>
        <h1>Historial y auditoría</h1>
        <p>Consulta quién cambió los registros y recupera cotizaciones archivadas.</p>
      </header>
      <section class="historial-panel" aria-labelledby="historial-eventos-titulo">
        <h2 id="historial-eventos-titulo">Cambios registrados</h2>
        <p>Incluye cotizaciones, operaciones, guías, preliquidaciones, facturas y cobros desde la implementación de este historial.</p>
        <form id="auditoria-filtros" class="historial-filtros" onsubmit="event.preventDefault(); auditoriaCursores = []; cargarAuditoria()">
          <label>Módulo<select id="auditoria-modulo">
            <option value="">Todos</option><option value="COTIZACIONES">Cotizaciones</option>
            <option value="OPERACIONES">Operaciones</option><option value="GUIAS">Guías</option>
            <option value="PRELIQUIDACIONES">Preliquidaciones</option><option value="FACTURAS">Facturas</option><option value="COBROS">Cobros</option><option value="CUENTAS_PROVEEDORES">Cuentas de proveedores</option><option value="PAGOS_PROVEEDORES">Pagos a proveedores</option>
          </select></label>
          <label>Identificador del registro<input id="auditoria-registro" placeholder="Opcional: ID de 24 caracteres" pattern="[a-fA-F0-9]{24}"></label>
          <button type="submit" class="button-refresh">Consultar</button>
        </form>
        <div class="historial-tabla"><table>
          <thead><tr><th>Fecha (Lima)</th><th>Usuario</th><th>Módulo</th><th>Registro</th><th>Acción</th><th>Detalle</th></tr></thead>
          <tbody id="auditoria-tabla"></tbody>
        </table></div>
        <div class="historial-paginacion">
          <button id="auditoria-anterior" type="button" class="button-refresh" onclick="paginaAuditoria(false)">Anterior</button>
          <span id="auditoria-pagina" aria-live="polite"></span>
          <button id="auditoria-siguiente" type="button" class="button-refresh" onclick="paginaAuditoria(true)">Siguiente</button>
        </div>
        <div id="auditoria-detalle" aria-live="polite"></div>
      </section>
      <section class="historial-panel" aria-labelledby="historial-archivos-titulo">
        <h2 id="historial-archivos-titulo">Cotizaciones archivadas</h2>
        <p>Conservan sus datos. Al restaurarlas vuelven al historial activo de cotizaciones.</p>
        <div class="historial-tabla"><table>
          <thead><tr><th>Cotización</th><th>Cliente</th><th>Fecha de archivo (Lima)</th><th>Motivo</th><th>Acción</th></tr></thead>
          <tbody id="archivo-tabla"></tbody>
        </table></div>
        <div class="historial-paginacion">
          <button id="archivo-anterior" type="button" class="button-refresh" onclick="paginaArchivo(false)">Anterior</button>
          <span id="archivo-pagina" aria-live="polite"></span>
          <button id="archivo-siguiente" type="button" class="button-refresh" onclick="paginaArchivo(true)">Siguiente</button>
        </div>
      </section>
    </section>`;
  cargarAuditoria();
  cargarCotizacionesArchivadas();
}

function fechaAuditoria(fecha) {
  if (!fecha) return "—";
  return new Date(fecha).toLocaleString("es-PE", { timeZone: "America/Lima", dateStyle: "short", timeStyle: "medium" });
}

async function cargarAuditoria() {
  const tabla = document.getElementById("auditoria-tabla");
  if (!tabla) return;
  const detalle = document.getElementById("auditoria-detalle");
  detalle.innerHTML = "";
  tabla.innerHTML = '<tr><td colspan="6">Cargando cambios...</td></tr>';
  document.getElementById("auditoria-anterior").disabled = true;
  document.getElementById("auditoria-siguiente").disabled = true;
  try {
    const params = new URLSearchParams();
    const modulo = document.getElementById("auditoria-modulo").value;
    const registro = document.getElementById("auditoria-registro").value.trim();
    if (modulo) params.set("modulo", modulo);
    if (registro) params.set("registro", registro);
    if (auditoriaCursores.length) params.set("antes", auditoriaCursores.at(-1));
    const respuesta = await api(`/api/auditoria?${params}`);
    if (!tabla.isConnected) return;
    auditoriaSiguiente = respuesta.siguiente;
    tabla.innerHTML = respuesta.eventos.length ? respuesta.eventos.map(evento => `
      <tr><td>${esc(fechaAuditoria(evento.fecha))}</td>
      <td>${esc(evento.usuario?.nombre || "Sistema")}<small>${esc(evento.usuario?.rol || "SISTEMA")}</small></td>
      <td>${esc(evento.modulo)}</td><td>${esc(evento.referencia)}</td><td>${esc(nombreAccionAuditoria(evento.accion))}</td>
      <td><button type="button" class="button-refresh" onclick="verEventoAuditoria('${esc(evento._id)}')">Ver cambios</button></td></tr>
    `).join("") : '<tr><td colspan="6">No hay cambios para esta consulta.</td></tr>';
    document.getElementById("auditoria-anterior").disabled = !auditoriaCursores.length;
    document.getElementById("auditoria-siguiente").disabled = !auditoriaSiguiente;
    document.getElementById("auditoria-pagina").textContent = `Página ${auditoriaCursores.length + 1}`;
  } catch (error) {
    if (tabla.isConnected) {
      tabla.innerHTML = `<tr><td colspan="6">${esc(error.message)}</td></tr>`;
      document.getElementById("auditoria-anterior").disabled = !auditoriaCursores.length;
    }
  }
}

function paginaAuditoria(siguiente) {
  if (siguiente && auditoriaSiguiente) auditoriaCursores.push(auditoriaSiguiente);
  else if (!siguiente) auditoriaCursores.pop();
  cargarAuditoria();
}

async function verEventoAuditoria(id) {
  const area = document.getElementById("auditoria-detalle");
  if (!area) return;
  area.innerHTML = "Cargando detalle...";
  try {
    const evento = await api(`/api/auditoria/${id}`);
    if (!area.isConnected) return;
    const valor = contenido => contenido === null || contenido === undefined ? "Sin valor" :
      typeof contenido === "object" ? JSON.stringify(contenido, null, 2) : String(contenido);
    area.innerHTML = `<h3>${esc(nombreAccionAuditoria(evento.accion))} · ${esc(evento.referencia)}</h3>
      <p>Registro: <code>${esc(evento.registro)}</code></p>
      ${evento.motivo ? `<p><strong>Motivo:</strong> ${esc(evento.motivo)}</p>` : ""}
      <div class="historial-tabla"><table><thead><tr><th>Campo</th><th>Valor anterior</th><th>Valor nuevo</th></tr></thead>
      <tbody>${evento.cambios.map(cambio => `<tr><td>${esc(cambio.campo)}</td><td><pre>${esc(valor(cambio.anterior))}</pre></td><td><pre>${esc(valor(cambio.nuevo))}</pre></td></tr>`).join("")}</tbody></table></div>`;
    area.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (error) { if (area.isConnected) area.textContent = error.message; }
}

async function cargarCotizacionesArchivadas() {
  const tabla = document.getElementById("archivo-tabla");
  if (!tabla) return;
  tabla.innerHTML = '<tr><td colspan="5">Cargando archivos...</td></tr>';
  document.getElementById("archivo-anterior").disabled = true;
  document.getElementById("archivo-siguiente").disabled = true;
  try {
    const params = new URLSearchParams();
    if (archivoCursores.length) params.set("antes", archivoCursores.at(-1));
    const respuesta = await api(`/api/historial/cotizaciones-archivadas?${params}`);
    if (!tabla.isConnected) return;
    archivoSiguiente = respuesta.siguiente;
    tabla.innerHTML = respuesta.cotizaciones.length ? respuesta.cotizaciones.map(cot => `
      <tr><td>${esc(cot.numero_cotizacion)}<small>${esc(cot.numero_orden_servicio)}</small></td>
      <td>${esc(cot.cliente?.razon_social || "—")}</td><td>${esc(fechaAuditoria(cot.archivo?.fecha))}</td><td>${esc(cot.archivo?.motivo)}</td>
      <td>${tienePermiso("COTIZACIONES_ELIMINAR") ? `<button type="button" class="button-refresh" onclick="restaurarCotizacion('${esc(cot._id)}', this)">Restaurar</button>` : "—"}</td></tr>
    `).join("") : '<tr><td colspan="5">No hay cotizaciones archivadas.</td></tr>';
    document.getElementById("archivo-anterior").disabled = !archivoCursores.length;
    document.getElementById("archivo-siguiente").disabled = !archivoSiguiente;
    document.getElementById("archivo-pagina").textContent = `Página ${archivoCursores.length + 1}`;
  } catch (error) {
    if (tabla.isConnected) {
      tabla.innerHTML = `<tr><td colspan="5">${esc(error.message)}</td></tr>`;
      document.getElementById("archivo-anterior").disabled = !archivoCursores.length;
    }
  }
}

function paginaArchivo(siguiente) {
  if (siguiente && archivoSiguiente) archivoCursores.push(archivoSiguiente);
  else if (!siguiente) archivoCursores.pop();
  cargarCotizacionesArchivadas();
}

async function restaurarCotizacion(id, boton) {
  const motivo = prompt("Motivo de restauración (5 a 500 caracteres):");
  if (motivo === null) return;
  if (motivo.trim().length < 5 || motivo.trim().length > 500) return alert("Indique un motivo de entre 5 y 500 caracteres.");
  boton.disabled = true;
  try {
    const resultado = await api(`/api/cotizaciones/${id}/restaurar`, {
      method: "POST", body: JSON.stringify({ motivo: motivo.trim() }),
    });
    alert(resultado.mensaje);
    await cargarCotizacionesArchivadas();
    auditoriaCursores = [];
    await cargarAuditoria();
  } catch (error) { alert(error.message); }
  finally { if (boton.isConnected) boton.disabled = false; }
}

function nombreAccionAuditoria(accion) { return { REGISTRAR_COBRO: "Registrar cobro", REVERTIR_COBRO: "Anular registro de cobro", REGISTRAR_CUENTA_PROVEEDOR: "Registrar cuenta por pagar", CORREGIR_CUENTA_PROVEEDOR: "Corregir comprobante del proveedor", REGISTRAR_PAGO_PROVEEDOR: "Registrar pago al proveedor", ANULAR_PAGO_PROVEEDOR: "Anular registro de pago" }[accion] || accion; }
