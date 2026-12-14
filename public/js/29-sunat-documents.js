// =========================================================
// SERVICIOS · GUÍAS Y FACTURAS EMITIDAS EN SUNAT
// ---------------------------------------------------------
// Apartados del expediente para adjuntar el PDF (y opcionalmente el XML)
// de comprobantes emitidos fuera del sistema, vinculados a la cotización.
// =========================================================

const SUNAT_TIPOS = Object.freeze({
  FACTURA: "Factura",
  GRE_TRANSPORTISTA: "Guía de remisión transportista",
  GRE_REMITENTE: "Guía de remisión remitente",
});
const SUNAT_MAX_PDF = 5 * 1024 * 1024;
const SUNAT_MAX_XML = 2 * 1024 * 1024;
let sunatSubida = null;
let sunatRetiro = null;
let sunatEnviando = false;

function apartadoDocumentosSunat(s, clave) {
  const sec = s.secciones?.documentos_sunat?.[clave];
  if (!sec || !sec.permitido) return "";
  const esGuia = clave === "guias";
  const activo = !s.archivada && !s.eliminada;
  const boton = sec.puede_subir && activo
    ? `<button type="button" class="button-refresh" onclick="abrirSubidaSunat('${esc(s.id)}','${clave}')">${esGuia ? "Subir guía de SUNAT" : "Subir factura de SUNAT"}</button>`
    : "";
  const aviso = sec.puede_subir && !activo
    ? '<p class="sunat-apartado-nota">Restaure el servicio para adjuntar documentos.</p>'
    : "";
  const vigentes = sec.registros.filter(d => !d.retirado);
  const retirados = sec.registros.filter(d => d.retirado);
  const tarjetas = vigentes.length
    ? vigentes.map(tarjetaDocumentoSunat).join("")
    : `<p class="sunat-apartado-vacio">${esGuia
      ? "Aún no se adjuntaron guías emitidas en SUNAT para este servicio."
      : "Aún no se adjuntaron facturas emitidas en SUNAT para este servicio."}</p>`;
  const historial = retirados.length
    ? `<details class="sunat-retirados"><summary>${retirados.length} documento${retirados.length === 1 ? "" : "s"} retirado${retirados.length === 1 ? "" : "s"}</summary>${retirados.map(tarjetaDocumentoSunat).join("")}</details>`
    : "";
  return `
    <section class="sunat-apartado" aria-labelledby="sunat-apartado-${clave}">
      <header class="sunat-apartado-cabecera">
        <div><span class="credito-eyebrow">EMITIDAS EN SUNAT</span>
          <h3 id="sunat-apartado-${clave}">${esGuia ? "Guías de remisión adjuntadas" : "Facturas adjuntadas"}</h3>
          <p>${esGuia ? "Guías emitidas en el portal SOL u otro emisor, vinculadas a esta cotización." : "Facturas emitidas en el portal SOL u otro emisor, vinculadas a esta cotización."}</p></div>
        ${boton}
      </header>
      ${aviso}
      <div class="sunat-apartado-lista">${tarjetas}</div>
      ${historial}
    </section>`;
}

function tamanoArchivoSunat(bytes) {
  if (!bytes) return "";
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function importeSunat(doc) {
  if (doc.total === null || doc.total === undefined) return "";
  if (doc.moneda === "USD") return `US$ ${Number(doc.total).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return moneda(doc.total);
}

function tarjetaDocumentoSunat(doc) {
  const fecha = doc.fecha_emision ? fechaExpediente(`${doc.fecha_emision}T12:00:00`) : "";
  return `
    <article class="sunat-documento${doc.retirado ? " sunat-documento--retirado" : ""}">
      <div class="sunat-documento-principal">
        <span class="sunat-documento-tipo">${esc(doc.tipo_nombre)}</span>
        <strong>${esc(doc.numero)}</strong>
        <small>${esc([fecha, doc.emisor.razon_social || doc.emisor.ruc].filter(Boolean).join(" · "))}</small>
        ${doc.observaciones ? `<small class="sunat-documento-obs">${esc(doc.observaciones)}</small>` : ""}
        ${doc.retirado ? `<small class="sunat-documento-obs"><strong>Retirado:</strong> ${esc(doc.retiro?.motivo || "")}</small>` : ""}
      </div>
      <div class="sunat-documento-meta">
        ${doc.total !== null ? `<strong class="sunat-documento-total">${esc(importeSunat(doc))}</strong>` : ""}
        <span class="servicios-chip ${doc.xml?.verificado ? "servicios-chip--ok" : ""}">${doc.xml ? "XML verificado" : "Solo PDF"}</span>
      </div>
      <div class="servicios-doc-acciones">
        <button type="button" class="button-refresh" onclick="abrirPdfAutenticado('/api/documentos-sunat/${esc(doc.id)}/archivo/pdf')">Ver PDF</button>
        <button type="button" class="button-refresh" onclick="descargarArchivoSunat('${esc(doc.id)}','pdf')">Descargar PDF</button>
        ${doc.xml ? `<button type="button" class="button-refresh" onclick="descargarArchivoSunat('${esc(doc.id)}','xml')">Descargar XML</button>` : ""}
        ${doc.puede_retirar ? `<button type="button" class="button-refresh sunat-boton-retirar" onclick="abrirRetiroSunat('${esc(doc.id)}','${esc(doc.numero)}')">Retirar</button>` : ""}
      </div>
      <p class="sunat-documento-registro">${esc([doc.registrado_por ? `Subido por ${doc.registrado_por}` : "", doc.registrado_en ? fechaExpediente(doc.registrado_en, true) : "", doc.pdf?.tamano ? `PDF ${tamanoArchivoSunat(doc.pdf.tamano)}` : ""].filter(Boolean).join(" · "))}</p>
    </article>`;
}

async function descargarArchivoSunat(id, formato) {
  try {
    const respuesta = await fetch(`/api/documentos-sunat/${id}/archivo/${formato}?descargar=1`, {
      headers: { Authorization: `Bearer ${sessionStorage.getItem("loginworld_token")}` },
    });
    if (!respuesta.ok) {
      const contenido = await respuesta.json().catch(() => ({}));
      throw new Error(contenido.mensaje || "No fue posible descargar el archivo.");
    }
    const disposicion = respuesta.headers.get("Content-Disposition") || "";
    const nombre = decodeURIComponent((disposicion.match(/filename\*=UTF-8''([^;]+)/i) || disposicion.match(/filename="?([^";]+)"?/i) || [])[1] || `documento.${formato}`);
    const url = URL.createObjectURL(await respuesta.blob());
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = nombre;
    enlace.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (error) { alert(`❌ ${error.message}`); }
}

// ---------- Diálogo de subida ----------

function asegurarDialogosSunat() {
  if (document.getElementById("sunat-subida")) return;
  document.body.insertAdjacentHTML("beforeend", `
    <dialog id="sunat-subida" class="servicios-dialog sunat-dialog" aria-labelledby="sunat-subida-titulo">
      <form onsubmit="event.preventDefault(); guardarDocumentoSunat()" novalidate>
        <span class="credito-eyebrow">DOCUMENTO EMITIDO EN SUNAT</span>
        <h2 id="sunat-subida-titulo"></h2>
        <p id="sunat-subida-servicio"></p>
        <div class="sunat-campos">
          <label class="sunat-campo-completo" id="sunat-tipo-campo">Tipo de documento
            <select id="sunat-tipo" onchange="actualizarCamposSunat()"></select></label>
          <label class="sunat-campo-completo">XML de SUNAT (opcional)
            <input id="sunat-xml" type="file" accept=".xml,text/xml,application/xml" onchange="leerXmlSunatFormulario(this.files[0])">
            <small>Si lo adjuntas, completamos los datos y verificamos que coincidan · máx. 2 MB</small></label>
          <label class="sunat-campo-completo">PDF del comprobante
            <input id="sunat-pdf" type="file" accept=".pdf,application/pdf" required>
            <small>Obligatorio · máx. 5 MB</small></label>
          <label>Serie<input id="sunat-serie" maxlength="4" autocomplete="off" required placeholder="E001"></label>
          <label>Correlativo<input id="sunat-correlativo" inputmode="numeric" maxlength="8" autocomplete="off" required placeholder="123"></label>
          <label>Fecha de emisión<input id="sunat-fecha" type="date" required></label>
          <label>RUC del emisor<input id="sunat-ruc" inputmode="numeric" maxlength="11" autocomplete="off" required></label>
          <label class="sunat-campo-completo">Razón social del emisor (opcional)<input id="sunat-razon" maxlength="200" autocomplete="off"></label>
          <label class="sunat-solo-factura">Moneda<select id="sunat-moneda"><option value="PEN">Soles (PEN)</option><option value="USD">Dólares (USD)</option></select></label>
          <label class="sunat-solo-factura">Importe total<input id="sunat-total" type="number" min="0.01" step="0.01" inputmode="decimal"></label>
          <label class="sunat-campo-completo">Observaciones (opcional)<textarea id="sunat-observaciones" rows="2" maxlength="500"></textarea></label>
        </div>
        <p id="sunat-xml-estado" class="sunat-xml-estado" role="status"></p>
        <p id="sunat-subida-error" class="sunat-error" role="alert"></p>
        <div class="servicios-dialog-acciones">
          <button type="button" class="button-refresh" id="sunat-subida-volver" onclick="cerrarDialogoSunat('sunat-subida')">Volver</button>
          <button type="submit" class="button-refresh" id="sunat-subida-guardar">Adjuntar documento</button>
        </div>
      </form>
    </dialog>
    <dialog id="sunat-retiro" class="servicios-dialog" aria-labelledby="sunat-retiro-titulo">
      <form onsubmit="event.preventDefault(); confirmarRetiroSunat()">
        <span class="credito-eyebrow">DOCUMENTO EMITIDO EN SUNAT</span>
        <h2 id="sunat-retiro-titulo"></h2>
        <p>El documento dejará de figurar en el expediente. El archivo y el registro se conservan en el historial de auditoría. Esto no anula el comprobante ante SUNAT.</p>
        <label for="sunat-retiro-motivo">Motivo</label>
        <textarea id="sunat-retiro-motivo" required minlength="5" maxlength="500" rows="3" placeholder="Por ejemplo: se adjuntó al servicio equivocado"></textarea>
        <p id="sunat-retiro-error" class="sunat-error" role="alert"></p>
        <div class="servicios-dialog-acciones">
          <button type="button" class="button-refresh" onclick="cerrarDialogoSunat('sunat-retiro')">Volver</button>
          <button type="submit" class="button-refresh" id="sunat-retiro-confirmar">Retirar documento</button>
        </div>
      </form>
    </dialog>`);
}

function cerrarDialogoSunat(id) {
  if (sunatEnviando) return;
  document.getElementById(id)?.close();
}

async function abrirSubidaSunat(servicioId, clave) {
  asegurarDialogosSunat();
  const s = serviciosCache.get(servicioId) || {};
  sunatSubida = { servicioId, clave };
  const esGuia = clave === "guias";
  const tipos = esGuia ? ["GRE_TRANSPORTISTA", "GRE_REMITENTE"] : ["FACTURA"];
  document.getElementById("sunat-subida-titulo").textContent = esGuia ? "Subir guía de remisión" : "Subir factura";
  document.getElementById("sunat-subida-servicio").textContent = `Se vinculará al servicio ${s.orden || s.cotizacion || ""}${s.cliente ? ` · ${s.cliente}` : ""}`;
  document.getElementById("sunat-tipo").innerHTML = tipos.map(t => `<option value="${t}">${esc(SUNAT_TIPOS[t])}</option>`).join("");
  document.getElementById("sunat-tipo-campo").hidden = tipos.length === 1;
  for (const id of ["sunat-xml", "sunat-pdf", "sunat-serie", "sunat-correlativo", "sunat-razon", "sunat-total", "sunat-observaciones"]) document.getElementById(id).value = "";
  document.getElementById("sunat-moneda").value = "PEN";
  const fecha = document.getElementById("sunat-fecha");
  fecha.value = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date());
  fecha.max = fecha.value;
  document.getElementById("sunat-xml-estado").textContent = "";
  document.getElementById("sunat-subida-error").textContent = "";
  document.getElementById("sunat-subida-guardar").disabled = false;
  actualizarCamposSunat();
  document.getElementById("sunat-subida").showModal();
  // El RUC de la empresa se propone por defecto; se puede cambiar (p. ej. guía remitente del cliente).
  const ruc = document.getElementById("sunat-ruc");
  ruc.value = "";
  try {
    const emisor = await api("/api/documentos-manuales/emisor");
    if (!ruc.value) ruc.value = emisor.ruc || "";
    const razon = document.getElementById("sunat-razon");
    if (!razon.value) razon.value = emisor.razon_social || "";
  } catch { /* El usuario puede escribir el RUC manualmente. */ }
}

function actualizarCamposSunat() {
  const esFactura = document.getElementById("sunat-tipo").value === "FACTURA";
  document.querySelectorAll("#sunat-subida .sunat-solo-factura").forEach(campo => { campo.hidden = !esFactura; });
  document.getElementById("sunat-serie").placeholder = esFactura ? "E001" : document.getElementById("sunat-tipo").value === "GRE_TRANSPORTISTA" ? "V001" : "EG01";
}

function textoNodoSunat(raiz, ...ruta) {
  let actual = raiz;
  for (const nombre of ruta) {
    actual = actual && [...actual.children].find(hijo => hijo.localName === nombre);
  }
  return actual?.textContent?.trim() || "";
}

// Lee el XML en el navegador solo para completar el formulario;
// el servidor vuelve a verificarlo antes de guardar.
async function leerXmlSunatFormulario(archivo) {
  const estado = document.getElementById("sunat-xml-estado");
  estado.textContent = "";
  estado.classList.remove("sunat-xml-estado--error");
  if (!archivo) return;
  try {
    if (archivo.size > SUNAT_MAX_XML) throw new Error("El XML debe pesar como máximo 2 MB.");
    const xml = new DOMParser().parseFromString(await archivo.text(), "application/xml");
    const raiz = xml.documentElement;
    if (xml.querySelector("parsererror") || !["Invoice", "DespatchAdvice"].includes(raiz?.localName)) {
      throw new Error("El archivo no parece una factura o guía UBL de SUNAT.");
    }
    const esFactura = raiz.localName === "Invoice";
    const codigo = textoNodoSunat(raiz, esFactura ? "InvoiceTypeCode" : "DespatchAdviceTypeCode");
    const tipo = esFactura ? "FACTURA" : codigo === "31" ? "GRE_TRANSPORTISTA" : "GRE_REMITENTE";
    const selector = document.getElementById("sunat-tipo");
    if (![...selector.options].some(o => o.value === tipo)) {
      throw new Error(esFactura ? "Este XML es una factura. Súbelo desde la pestaña Factura." : "Este XML es una guía de remisión. Súbelo desde la pestaña Guía de transportista.");
    }
    selector.value = tipo;
    actualizarCamposSunat();
    const [serie, correlativo] = textoNodoSunat(raiz, "ID").split("-");
    if (serie) document.getElementById("sunat-serie").value = serie.toUpperCase();
    if (correlativo) document.getElementById("sunat-correlativo").value = String(Number(correlativo) || correlativo);
    const fecha = textoNodoSunat(raiz, "IssueDate");
    if (fecha) document.getElementById("sunat-fecha").value = fecha;
    const proveedor = esFactura ? "AccountingSupplierParty" : "DespatchSupplierParty";
    const ruc = textoNodoSunat(raiz, proveedor, "Party", "PartyIdentification", "ID");
    if (ruc) document.getElementById("sunat-ruc").value = ruc;
    const razon = textoNodoSunat(raiz, proveedor, "Party", "PartyLegalEntity", "RegistrationName");
    if (razon) document.getElementById("sunat-razon").value = razon;
    if (esFactura) {
      const total = textoNodoSunat(raiz, "LegalMonetaryTotal", "PayableAmount");
      if (total) document.getElementById("sunat-total").value = Number(total).toFixed(2);
      const monedaXml = textoNodoSunat(raiz, "DocumentCurrencyCode");
      if (["PEN", "USD"].includes(monedaXml)) document.getElementById("sunat-moneda").value = monedaXml;
    }
    estado.textContent = `Datos completados desde el XML ${textoNodoSunat(raiz, "ID")}. Revísalos y adjunta el PDF.`;
  } catch (error) {
    estado.textContent = error.message;
    estado.classList.add("sunat-xml-estado--error");
  }
}

function leerArchivoBase64Sunat(archivo, maximo, etiqueta) {
  if (!archivo) return Promise.resolve(undefined);
  if (archivo.size > maximo) return Promise.reject(new Error(`El ${etiqueta} debe pesar como máximo ${maximo / 1024 / 1024} MB.`));
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve({ nombre: archivo.name, base64: String(lector.result).split(",")[1] || "" });
    lector.onerror = () => reject(new Error(`No se pudo leer el ${etiqueta}. Vuelve a seleccionarlo.`));
    lector.readAsDataURL(archivo);
  });
}

async function guardarDocumentoSunat() {
  if (!sunatSubida || sunatEnviando) return;
  const error = document.getElementById("sunat-subida-error");
  const boton = document.getElementById("sunat-subida-guardar");
  const valor = id => document.getElementById(id).value.trim();
  error.textContent = "";
  const tipo = valor("sunat-tipo");
  const pdf = document.getElementById("sunat-pdf").files[0];
  const faltantes = [
    !pdf && "el PDF",
    !valor("sunat-serie") && "la serie",
    !valor("sunat-correlativo") && "el correlativo",
    !valor("sunat-fecha") && "la fecha de emisión",
    !/^\d{11}$/.test(valor("sunat-ruc")) && "el RUC del emisor (11 dígitos)",
    tipo === "FACTURA" && !(Number(valor("sunat-total")) > 0) && "el importe total",
  ].filter(Boolean);
  if (faltantes.length) { error.textContent = `Completa ${faltantes.join(", ")}.`; return; }

  const { servicioId, clave } = sunatSubida;
  sunatEnviando = true;
  boton.disabled = true;
  boton.textContent = "Adjuntando...";
  document.getElementById("sunat-subida-volver").disabled = true;
  try {
    const [archivoPdf, archivoXml] = await Promise.all([
      leerArchivoBase64Sunat(pdf, SUNAT_MAX_PDF, "PDF"),
      leerArchivoBase64Sunat(document.getElementById("sunat-xml").files[0], SUNAT_MAX_XML, "XML"),
    ]);
    const resultado = await api(`/api/servicios/${servicioId}/documentos-sunat`, {
      method: "POST",
      body: JSON.stringify({
        tipo,
        serie: valor("sunat-serie").toUpperCase(),
        correlativo: valor("sunat-correlativo"),
        fecha_emision: valor("sunat-fecha"),
        emisor_ruc: valor("sunat-ruc"),
        emisor_razon_social: valor("sunat-razon"),
        moneda: tipo === "FACTURA" ? valor("sunat-moneda") : undefined,
        total: tipo === "FACTURA" ? Number(valor("sunat-total")) : undefined,
        observaciones: valor("sunat-observaciones"),
        pdf: archivoPdf,
        xml: archivoXml,
      }),
    });
    sunatEnviando = false;
    document.getElementById("sunat-subida").close();
    avisoServiciosSunat(resultado.mensaje);
    await verExpedienteServicio(servicioId, clave === "guias" ? "guia" : "factura");
  } catch (fallo) {
    error.textContent = fallo.message;
  } finally {
    sunatEnviando = false;
    boton.disabled = false;
    boton.textContent = "Adjuntar documento";
    document.getElementById("sunat-subida-volver").disabled = false;
  }
}

// ---------- Retiro ----------

function abrirRetiroSunat(id, numero) {
  asegurarDialogosSunat();
  const dialogo = document.getElementById("servicio-expediente");
  sunatRetiro = { id, servicioId: dialogo?.dataset.registro || "", seccion: dialogo?.querySelector("[role=tab][aria-selected=true]")?.dataset.seccion || "resumen" };
  document.getElementById("sunat-retiro-titulo").textContent = `Retirar ${numero}`;
  document.getElementById("sunat-retiro-motivo").value = "";
  document.getElementById("sunat-retiro-error").textContent = "";
  document.getElementById("sunat-retiro-confirmar").disabled = false;
  document.getElementById("sunat-retiro").showModal();
}

async function confirmarRetiroSunat() {
  if (!sunatRetiro || sunatEnviando) return;
  const motivo = document.getElementById("sunat-retiro-motivo").value.trim();
  const error = document.getElementById("sunat-retiro-error");
  if (motivo.length < 5) { error.textContent = "El motivo debe tener entre 5 y 500 caracteres."; return; }
  const boton = document.getElementById("sunat-retiro-confirmar");
  boton.disabled = true;
  sunatEnviando = true;
  const accion = { ...sunatRetiro };
  try {
    const resultado = await api(`/api/documentos-sunat/${accion.id}/retirar`, { method: "POST", body: JSON.stringify({ motivo }) });
    sunatEnviando = false;
    document.getElementById("sunat-retiro").close();
    avisoServiciosSunat(resultado.mensaje);
    if (accion.servicioId) await verExpedienteServicio(accion.servicioId, accion.seccion);
  } catch (fallo) {
    error.textContent = fallo.message;
  } finally {
    sunatEnviando = false;
    boton.disabled = false;
  }
}

function avisoServiciosSunat(mensaje) {
  const aviso = document.getElementById("servicios-aviso");
  if (!aviso || !mensaje) return;
  aviso.textContent = mensaje;
  aviso.hidden = false;
}
