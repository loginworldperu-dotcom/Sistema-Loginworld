// =========================================================
// SERVICIOS · CARGOS Y EVIDENCIA DEL EXPEDIENTE
// ---------------------------------------------------------
// Cargos: copias firmadas de guías y facturas (registro opcional).
// Evidencia: fotos de seguimiento operativo, sin límite de cantidad,
// con título por foto e indicador del espacio que ocupan.
// =========================================================

const ARCHIVOS_MAX_BYTES = 10 * 1024 * 1024;
const ARCHIVOS_TIPOS_CARGO = Object.freeze(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
const ARCHIVOS_TIPOS_FOTO = Object.freeze(["image/jpeg", "image/png", "image/webp"]);
const archivosMiniaturas = new Map();
let archivosObservador = null;
let archivosSubida = null;
let archivosRetiro = null;
let archivosVisor = null;
let archivosEnviando = false;
let archivosServicioActual = null;

function tamanoArchivoServicio(bytes) {
  const valor = Number(bytes || 0);
  if (valor >= 1024 * 1024 * 1024) return `${(valor / 1024 / 1024 / 1024).toFixed(2)} GB`;
  if (valor >= 1024 * 1024) return `${(valor / 1024 / 1024).toFixed(1)} MB`;
  if (valor > 0) return `${Math.max(1, Math.round(valor / 1024))} KB`;
  return "0 KB";
}

// El servidor solo envía pesos y espacio usado al rol DEVELOPER.
function puedeVerPesoArchivos() {
  return Boolean(archivosServicioActual?.archivos?.ver_peso);
}

function servicioDelExpediente() {
  return document.getElementById("servicio-expediente")?.dataset.registro || "";
}

function avisoArchivosNoDisponibles(s) {
  return seccionVaciaExpediente("No fue posible cargar esta sección", s.archivosError || "Intente actualizar el expediente.");
}

function avisoServicioInactivo(s) {
  return s.archivos?.activo
    ? ""
    : '<p class="archivos-nota">El servicio está archivado o en papelera. Restáurelo para adjuntar archivos.</p>';
}

// ---------- Pestaña Cargos ----------

function seccionCargosExpediente(s) {
  archivosServicioActual = s;
  if (!s.archivos) return avisoArchivosNoDisponibles(s);
  const sec = s.archivos.cargos;
  const boton = sec.puede_subir
    ? `<button type="button" class="button-refresh" onclick="abrirSubidaArchivos('CARGO')">Subir cargo</button>`
    : "";
  const grupo = (tipo, titulo, vacio) => {
    const registros = sec.registros.filter(d => d.tipo_cargo === tipo);
    const vigentes = registros.filter(d => !d.retirado);
    const retirados = registros.filter(d => d.retirado);
    return `
      <section class="archivos-grupo" aria-label="${esc(titulo)}">
        <h4>${esc(titulo)} <span class="servicios-tab-contador">${vigentes.length}</span></h4>
        ${vigentes.length ? `<div class="archivos-cargos-lista">${vigentes.map(tarjetaCargo).join("")}</div>` : `<p class="archivos-vacio">${esc(vacio)}</p>`}
        ${retirados.length ? `<details class="archivos-retirados"><summary>${retirados.length} retirado${retirados.length === 1 ? "" : "s"}</summary><div class="archivos-cargos-lista">${retirados.map(tarjetaCargo).join("")}</div></details>` : ""}
      </section>`;
  };
  return `
    <section class="archivos-apartado" aria-labelledby="archivos-cargos-titulo">
      <header class="archivos-cabecera">
        <div><span class="credito-eyebrow">CARGOS FIRMADOS <span class="archivos-opcional">Opcional</span></span>
          <h3 id="archivos-cargos-titulo">Guías y facturas firmadas</h3>
          <p>Archivos o fotos de las guías y facturas con la firma de recepción. Registrarlos no es obligatorio.</p></div>
        ${boton}
      </header>
      ${avisoServicioInactivo(s)}
      ${grupo("GUIA", "Guías firmadas", "Aún no se adjuntaron guías firmadas.")}
      ${grupo("FACTURA", "Facturas firmadas", "Aún no se adjuntaron facturas firmadas.")}
    </section>`;
}

function tarjetaCargo(doc) {
  const vista = doc.es_imagen
    ? `<button type="button" class="archivos-cargo-vista" onclick="abrirVisorArchivo('${esc(doc.id)}')" aria-label="Ver ${esc(doc.nombre)}"><img data-archivo-id="${esc(doc.id)}" alt=""></button>`
    : `<span class="archivos-cargo-vista archivos-cargo-vista--pdf" aria-hidden="true">PDF</span>`;
  return `
    <article class="archivos-cargo${doc.retirado ? " archivos-cargo--retirado" : ""}">
      ${vista}
      <div class="archivos-cargo-datos">
        <span class="archivos-cargo-tipo">${esc(doc.tipo_nombre)}</span>
        <strong>${esc(doc.referencia || "Sin número de documento")}</strong>
        <small>${esc(doc.nombre)}${doc.tamano !== undefined ? ` · ${esc(tamanoArchivoServicio(doc.tamano))}` : ""}</small>
        ${doc.observaciones ? `<small>${esc(doc.observaciones)}</small>` : ""}
        ${doc.retirado ? `<small class="archivos-retiro-motivo"><strong>Retirado:</strong> ${esc(doc.retiro?.motivo || "")}</small>` : ""}
        <small class="archivos-registro">${esc([doc.registrado_por ? `Subido por ${doc.registrado_por}` : "", doc.registrado_en ? fechaExpediente(doc.registrado_en, true) : ""].filter(Boolean).join(" · "))}</small>
      </div>
      <div class="servicios-doc-acciones">
        ${doc.es_imagen
          ? `<button type="button" class="button-refresh" onclick="abrirVisorArchivo('${esc(doc.id)}')">Ver</button>`
          : `<button type="button" class="button-refresh" onclick="abrirPdfAutenticado('/api/archivos-servicio/${esc(doc.id)}/contenido')">Ver PDF</button>`}
        <button type="button" class="button-refresh" onclick="descargarArchivoServicio('${esc(doc.id)}')">Descargar</button>
        ${doc.puede_retirar ? `<button type="button" class="button-refresh archivos-boton-retirar" onclick="abrirRetiroArchivo('${esc(doc.id)}')">Retirar</button>` : ""}
      </div>
    </article>`;
}

// ---------- Pestaña Evidencia ----------

function seccionEvidenciaExpediente(s) {
  archivosServicioActual = s;
  if (!s.archivos) return avisoArchivosNoDisponibles(s);
  const sec = s.archivos.evidencia;
  const vigentes = sec.registros.filter(d => !d.retirado);
  const retirados = sec.registros.filter(d => d.retirado);
  const boton = sec.puede_subir
    ? `<button type="button" class="button-refresh" onclick="abrirSubidaArchivos('EVIDENCIA')">Agregar fotos</button>`
    : "";
  return `
    <section class="archivos-apartado" aria-labelledby="archivos-evidencia-titulo">
      <header class="archivos-cabecera">
        <div><span class="credito-eyebrow">CONTROL OPERATIVO</span>
          <h3 id="archivos-evidencia-titulo">Evidencia fotográfica</h3>
          <p>Fotos de seguimiento del servicio. Puede agregar todas las que necesite y ponerle un título a cada una.</p></div>
        ${boton}
      </header>
      ${avisoServicioInactivo(s)}
      ${sec.espacio ? indicadorEspacioEvidencia(sec.espacio) : ""}
      ${vigentes.length
        ? `<div class="archivos-galeria">${vigentes.map(tarjetaFoto).join("")}</div>`
        : '<p class="archivos-vacio">Aún no se agregaron fotos de evidencia para este servicio.</p>'}
      ${retirados.length ? `<details class="archivos-retirados"><summary>${retirados.length} foto${retirados.length === 1 ? "" : "s"} retirada${retirados.length === 1 ? "" : "s"}</summary><div class="archivos-galeria">${retirados.map(tarjetaFoto).join("")}</div></details>` : ""}
    </section>`;
}

function indicadorEspacioEvidencia(espacio) {
  const servicio = Number(espacio?.bytes || 0);
  const sistema = Math.max(servicio, Number(espacio?.bytes_sistema || 0));
  const porcentaje = sistema ? Math.min(100, (servicio / sistema) * 100) : 0;
  const promedio = espacio?.fotos ? servicio / espacio.fotos : 0;
  return `
    <div class="archivos-espacio" role="group" aria-label="Espacio usado por la evidencia">
      <div class="archivos-espacio-cifras">
        <div><span>Espacio usado en este servicio</span><strong>${esc(tamanoArchivoServicio(servicio))}</strong></div>
        <div><span>Fotos</span><strong>${esc(espacio?.fotos || 0)}</strong></div>
        <div><span>Promedio por foto</span><strong>${esc(promedio ? tamanoArchivoServicio(promedio) : "—")}</strong></div>
        <div><span>Evidencia de todos los servicios</span><strong>${esc(tamanoArchivoServicio(sistema))}</strong></div>
      </div>
      <div class="archivos-espacio-barra" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${porcentaje.toFixed(1)}" aria-label="Participación de este servicio en el total de evidencia">
        <span style="width:${porcentaje.toFixed(2)}%"></span>
      </div>
      <small>Este servicio ocupa el ${esc(porcentaje.toLocaleString("es-PE", { maximumFractionDigits: 1 }))}% de toda la evidencia guardada. Máximo ${esc(tamanoArchivoServicio(espacio?.max_por_foto || ARCHIVOS_MAX_BYTES))} por foto.${espacio?.bytes_retirados ? ` Las fotos retiradas conservan ${esc(tamanoArchivoServicio(espacio.bytes_retirados))} en el registro.` : ""}</small>
    </div>`;
}

function tarjetaFoto(doc) {
  return `
    <figure class="archivos-foto${doc.retirado ? " archivos-foto--retirada" : ""}">
      <button type="button" class="archivos-foto-vista" onclick="abrirVisorArchivo('${esc(doc.id)}')" aria-label="Ampliar ${esc(doc.titulo || "foto sin título")}">
        <img data-archivo-id="${esc(doc.id)}" alt="${esc(doc.titulo || "Foto de evidencia")}">
      </button>
      <figcaption>
        <strong class="${doc.titulo ? "" : "archivos-sin-titulo"}">${esc(doc.titulo || "Sin título")}</strong>
        <small>${esc([doc.registrado_en ? fechaExpediente(doc.registrado_en, true) : "", doc.tamano !== undefined ? tamanoArchivoServicio(doc.tamano) : ""].filter(Boolean).join(" · "))}</small>
        ${doc.retirado ? `<small class="archivos-retiro-motivo"><strong>Retirada:</strong> ${esc(doc.retiro?.motivo || "")}</small>` : ""}
      </figcaption>
    </figure>`;
}

// ---------- Miniaturas (se cargan con la sesión, al hacerse visibles) ----------

async function urlArchivoServicio(id) {
  if (archivosMiniaturas.has(id)) return archivosMiniaturas.get(id);
  const promesa = fetch(`/api/archivos-servicio/${id}/contenido`, {
    headers: { Authorization: `Bearer ${sessionStorage.getItem("loginworld_token")}` },
  }).then(async respuesta => {
    if (!respuesta.ok) throw new Error("No fue posible cargar la foto.");
    return URL.createObjectURL(await respuesta.blob());
  });
  archivosMiniaturas.set(id, promesa);
  promesa.catch(() => archivosMiniaturas.delete(id));
  return promesa;
}

function cargarMiniatura(img) {
  if (img.dataset.cargada) return;
  img.dataset.cargada = "1";
  urlArchivoServicio(img.dataset.archivoId)
    .then(url => { if (img.isConnected) img.src = url; })
    .catch(() => { img.closest(".archivos-foto-vista, .archivos-cargo-vista")?.classList.add("archivos-vista--error"); });
}

function activarMiniaturasArchivos(contenedor) {
  const imagenes = contenedor?.querySelectorAll("img[data-archivo-id]") || [];
  if (!imagenes.length) return;
  if (!("IntersectionObserver" in window)) { imagenes.forEach(cargarMiniatura); return; }
  archivosObservador?.disconnect();
  archivosObservador = new IntersectionObserver(entradas => {
    for (const entrada of entradas) {
      if (!entrada.isIntersecting) continue;
      archivosObservador.unobserve(entrada.target);
      cargarMiniatura(entrada.target);
    }
  }, { rootMargin: "200px" });
  imagenes.forEach(img => archivosObservador.observe(img));
}

async function descargarArchivoServicio(id) {
  try {
    const respuesta = await fetch(`/api/archivos-servicio/${id}/contenido?descargar=1`, {
      headers: { Authorization: `Bearer ${sessionStorage.getItem("loginworld_token")}` },
    });
    if (!respuesta.ok) {
      const contenido = await respuesta.json().catch(() => ({}));
      throw new Error(contenido.mensaje || "No fue posible descargar el archivo.");
    }
    const disposicion = respuesta.headers.get("Content-Disposition") || "";
    const nombre = decodeURIComponent((disposicion.match(/filename\*=UTF-8''([^;]+)/i) || disposicion.match(/filename="?([^";]+)"?/i) || [])[1] || "archivo");
    const url = URL.createObjectURL(await respuesta.blob());
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = nombre;
    enlace.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (error) { alert(`❌ ${error.message}`); }
}

// ---------- Diálogos ----------

function asegurarDialogosArchivos() {
  if (document.getElementById("archivos-subida")) return;
  document.body.insertAdjacentHTML("beforeend", `
    <dialog id="archivos-subida" class="servicios-dialog archivos-dialog" aria-labelledby="archivos-subida-titulo">
      <form onsubmit="event.preventDefault(); guardarArchivosServicio()" novalidate>
        <span class="credito-eyebrow" id="archivos-subida-eyebrow"></span>
        <h2 id="archivos-subida-titulo"></h2>
        <p id="archivos-subida-servicio"></p>
        <div class="archivos-campos">
          <label class="archivos-solo-cargo">Tipo de cargo
            <select id="archivos-tipo-cargo"><option value="GUIA">Guía firmada</option><option value="FACTURA">Factura firmada</option></select></label>
          <label class="archivos-solo-cargo">N° de guía o factura (opcional)
            <input id="archivos-referencia" maxlength="40" autocomplete="off" list="archivos-referencias" placeholder="V001-123">
            <datalist id="archivos-referencias"></datalist></label>
          <label class="archivos-campo-completo"><span id="archivos-entrada-etiqueta"></span>
            <input id="archivos-entrada" type="file" multiple onchange="prepararArchivosSeleccionados(this.files)">
            <small id="archivos-entrada-ayuda"></small></label>
          <label class="archivos-campo-completo archivos-solo-cargo">Observaciones (opcional)
            <textarea id="archivos-observaciones" rows="2" maxlength="500"></textarea></label>
        </div>
        <ul id="archivos-seleccion" class="archivos-seleccion"></ul>
        <p id="archivos-subida-estado" class="archivos-estado" role="status"></p>
        <p id="archivos-subida-error" class="archivos-error" role="alert"></p>
        <div class="servicios-dialog-acciones">
          <button type="button" class="button-refresh" onclick="cerrarDialogoArchivos('archivos-subida')">Volver</button>
          <button type="submit" class="button-refresh" id="archivos-subida-guardar"></button>
        </div>
      </form>
    </dialog>
    <dialog id="archivos-retiro" class="servicios-dialog" aria-labelledby="archivos-retiro-titulo">
      <form onsubmit="event.preventDefault(); confirmarRetiroArchivo()">
        <span class="credito-eyebrow">EXPEDIENTE DEL SERVICIO</span>
        <h2 id="archivos-retiro-titulo">Retirar archivo</h2>
        <p>El archivo dejará de figurar en el expediente. Se conserva en el registro junto con el motivo.</p>
        <label for="archivos-retiro-motivo">Motivo</label>
        <textarea id="archivos-retiro-motivo" required minlength="5" maxlength="500" rows="3" placeholder="Por ejemplo: foto duplicada o de otro servicio"></textarea>
        <p id="archivos-retiro-error" class="archivos-error" role="alert"></p>
        <div class="servicios-dialog-acciones">
          <button type="button" class="button-refresh" onclick="cerrarDialogoArchivos('archivos-retiro')">Volver</button>
          <button type="submit" class="button-refresh" id="archivos-retiro-confirmar">Retirar</button>
        </div>
      </form>
    </dialog>
    <dialog id="archivos-visor" class="archivos-visor" aria-labelledby="archivos-visor-titulo" onclick="if (event.target === this) cerrarDialogoArchivos('archivos-visor')">
      <div class="archivos-visor-contenido">
        <header>
          <div><span class="credito-eyebrow" id="archivos-visor-eyebrow"></span><h2 id="archivos-visor-titulo"></h2></div>
          <button type="button" class="servicios-expediente-cerrar" aria-label="Cerrar" onclick="cerrarDialogoArchivos('archivos-visor')">×</button>
        </header>
        <div class="archivos-visor-imagen"><img id="archivos-visor-img" alt=""></div>
        <form id="archivos-visor-titulo-form" class="archivos-visor-editar" onsubmit="event.preventDefault(); guardarTituloArchivo()">
          <label for="archivos-visor-titulo-input">Título de la foto</label>
          <div><input id="archivos-visor-titulo-input" maxlength="120" autocomplete="off" placeholder="Por ejemplo: Contenedor sellado en almacén">
          <button type="submit" class="button-refresh" id="archivos-visor-titulo-guardar">Guardar título</button></div>
        </form>
        <p id="archivos-visor-datos" class="archivos-registro"></p>
        <p id="archivos-visor-error" class="archivos-error" role="alert"></p>
        <div class="servicios-doc-acciones" id="archivos-visor-acciones"></div>
      </div>
    </dialog>`);
}

function cerrarDialogoArchivos(id) {
  if (archivosEnviando) return;
  document.getElementById(id)?.close();
}

function referenciasSugeridasServicio(s) {
  const numeros = [
    ...(s.secciones?.guias_transportista?.registros || []).map(g => g.numero),
    ...(s.secciones?.facturas?.registros || []).map(f => f.numero),
    ...(s.secciones?.documentos_sunat?.guias?.registros || []).filter(d => !d.retirado).map(d => d.numero),
    ...(s.secciones?.documentos_sunat?.facturas?.registros || []).filter(d => !d.retirado).map(d => d.numero),
    ...(s.documentos?.facturas || []).map(f => f.numero),
  ];
  return [...new Set(numeros.filter(Boolean))];
}

async function abrirSubidaArchivos(categoria) {
  asegurarDialogosArchivos();
  const id = servicioDelExpediente();
  if (!id) return;
  const s = archivosServicioActual?.id === id ? archivosServicioActual : (serviciosCache.get(id) || {});
  const esCargo = categoria === "CARGO";
  archivosSubida = { servicioId: id, categoria, archivos: [] };
  document.getElementById("archivos-subida-eyebrow").textContent = esCargo ? "CARGOS FIRMADOS" : "EVIDENCIA OPERATIVA";
  document.getElementById("archivos-subida-titulo").textContent = esCargo ? "Subir cargo" : "Agregar fotos de evidencia";
  document.getElementById("archivos-subida-servicio").textContent = `Se vinculará al servicio ${s.orden || s.cotizacion || ""}${s.cliente ? ` · ${s.cliente}` : ""}`;
  document.querySelectorAll("#archivos-subida .archivos-solo-cargo").forEach(campo => { campo.hidden = !esCargo; });
  const entrada = document.getElementById("archivos-entrada");
  entrada.value = "";
  entrada.accept = esCargo ? ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" : ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";
  document.getElementById("archivos-entrada-etiqueta").textContent = esCargo ? "Archivo o foto del cargo" : "Fotos";
  document.getElementById("archivos-entrada-ayuda").textContent = esCargo
    ? "PDF, JPG, PNG o WEBP · máx. 10 MB por archivo · puede elegir varios"
    : "JPG, PNG o WEBP · máx. 10 MB por foto · puede elegir varias a la vez";
  document.getElementById("archivos-referencias").innerHTML = referenciasSugeridasServicio(s).map(n => `<option value="${esc(n)}"></option>`).join("");
  for (const campo of ["archivos-referencia", "archivos-observaciones"]) document.getElementById(campo).value = "";
  document.getElementById("archivos-tipo-cargo").value = "GUIA";
  document.getElementById("archivos-subida-estado").textContent = "";
  document.getElementById("archivos-subida-error").textContent = "";
  renderSeleccionArchivos();
  document.getElementById("archivos-subida").showModal();
}

function prepararArchivosSeleccionados(lista) {
  if (!archivosSubida) return;
  const permitidos = archivosSubida.categoria === "CARGO" ? ARCHIVOS_TIPOS_CARGO : ARCHIVOS_TIPOS_FOTO;
  for (const archivo of [...(lista || [])]) {
    const error = !permitidos.includes(archivo.type)
      ? (archivosSubida.categoria === "CARGO" ? "Formato no admitido (use PDF, JPG, PNG o WEBP)." : "Formato no admitido (use JPG, PNG o WEBP).")
      : archivo.size > ARCHIVOS_MAX_BYTES ? "Supera los 10 MB." : "";
    archivosSubida.archivos.push({
      archivo,
      titulo: "",
      error,
      vista: !error && archivo.type.startsWith("image/") ? URL.createObjectURL(archivo) : "",
      estado: "",
    });
  }
  document.getElementById("archivos-entrada").value = "";
  renderSeleccionArchivos();
}

function quitarArchivoSeleccionado(indice) {
  if (archivosEnviando || !archivosSubida) return;
  const [quitado] = archivosSubida.archivos.splice(indice, 1);
  if (quitado?.vista) URL.revokeObjectURL(quitado.vista);
  renderSeleccionArchivos();
}

function renderSeleccionArchivos() {
  const lista = document.getElementById("archivos-seleccion");
  const boton = document.getElementById("archivos-subida-guardar");
  if (!lista || !archivosSubida) return;
  const esFoto = archivosSubida.categoria === "EVIDENCIA";
  const verPeso = puedeVerPesoArchivos();
  const validos = archivosSubida.archivos.filter(a => !a.error && a.estado !== "ok");
  lista.innerHTML = archivosSubida.archivos.map((a, i) => `
    <li class="${a.error ? "archivos-seleccion--error" : ""}${a.estado === "ok" ? " archivos-seleccion--ok" : ""}">
      ${a.vista ? `<img src="${a.vista}" alt="">` : '<span class="archivos-seleccion-pdf" aria-hidden="true">PDF</span>'}
      <div>
        <strong>${esc(a.archivo.name)}</strong>
        <small>${esc([verPeso ? tamanoArchivoServicio(a.archivo.size) : "", a.error || (a.estado === "ok" ? "Subida" : a.estado)].filter(Boolean).join(" · "))}</small>
        ${esFoto && !a.error && a.estado !== "ok" ? `<input type="text" maxlength="120" placeholder="Título (opcional)" aria-label="Título de ${esc(a.archivo.name)}" value="${esc(a.titulo)}" oninput="archivosSubida.archivos[${i}].titulo = this.value">` : ""}
      </div>
      ${a.estado !== "ok" ? `<button type="button" class="archivos-seleccion-quitar" aria-label="Quitar ${esc(a.archivo.name)}" onclick="quitarArchivoSeleccionado(${i})">×</button>` : ""}
    </li>`).join("");
  const total = validos.reduce((suma, a) => suma + a.archivo.size, 0);
  boton.textContent = validos.length
    ? `${esFoto ? "Subir" : "Adjuntar"} ${validos.length} ${esFoto ? (validos.length === 1 ? "foto" : "fotos") : (validos.length === 1 ? "archivo" : "archivos")}${verPeso ? ` · ${tamanoArchivoServicio(total)}` : ""}`
    : esFoto ? "Subir fotos" : "Adjuntar cargo";
  boton.disabled = !validos.length || archivosEnviando;
}

function leerArchivoBase64(archivo) {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(String(lector.result).split(",")[1] || "");
    lector.onerror = () => rechazar(new Error("No fue posible leer el archivo."));
    lector.readAsDataURL(archivo);
  });
}

// Sube un archivo por solicitud para no superar el límite por envío y
// para que un error en una foto no impida guardar las demás.
async function guardarArchivosServicio() {
  if (!archivosSubida || archivosEnviando) return;
  const pendientes = archivosSubida.archivos.filter(a => !a.error && a.estado !== "ok");
  const error = document.getElementById("archivos-subida-error");
  const estado = document.getElementById("archivos-subida-estado");
  error.textContent = "";
  if (!pendientes.length) { error.textContent = "Seleccione al menos un archivo."; return; }
  const esCargo = archivosSubida.categoria === "CARGO";
  const comunes = esCargo ? {
    tipo_cargo: document.getElementById("archivos-tipo-cargo").value,
    referencia: document.getElementById("archivos-referencia").value.trim(),
    observaciones: document.getElementById("archivos-observaciones").value.trim(),
  } : {};
  archivosEnviando = true;
  renderSeleccionArchivos();
  let subidos = 0;
  const fallidos = [];
  for (const [indice, item] of pendientes.entries()) {
    estado.textContent = `Subiendo ${indice + 1} de ${pendientes.length}…`;
    item.estado = "Subiendo…";
    renderSeleccionArchivos();
    try {
      await api(`/api/servicios/${archivosSubida.servicioId}/archivos`, {
        method: "POST",
        body: JSON.stringify({
          categoria: archivosSubida.categoria,
          ...comunes,
          titulo: esCargo ? "" : item.titulo.trim(),
          archivo: { nombre: item.archivo.name, base64: await leerArchivoBase64(item.archivo) },
        }),
      });
      item.estado = "ok";
      subidos += 1;
    } catch (fallo) {
      item.estado = fallo.message;
      fallidos.push(item.archivo.name);
    }
    renderSeleccionArchivos();
  }
  archivosEnviando = false;
  renderSeleccionArchivos();
  const servicioId = archivosSubida.servicioId;
  if (!fallidos.length) {
    archivosSubida.archivos.forEach(a => a.vista && URL.revokeObjectURL(a.vista));
    document.getElementById("archivos-subida").close();
    archivosSubida = null;
  } else {
    estado.textContent = subidos ? `${subidos} subido${subidos === 1 ? "" : "s"} correctamente.` : "";
    error.textContent = `No se pudieron subir ${fallidos.length}: revise el detalle de cada archivo.`;
  }
  if (subidos) await verExpedienteServicio(servicioId, esCargo ? "cargos" : "evidencia");
}

// ---------- Visor de fotos y título ----------

function buscarArchivoExpediente(id) {
  const archivos = archivosServicioActual?.archivos;
  return [...(archivos?.cargos?.registros || []), ...(archivos?.evidencia?.registros || [])].find(d => d.id === id);
}

async function abrirVisorArchivo(id) {
  asegurarDialogosArchivos();
  const doc = buscarArchivoExpediente(id);
  if (!doc) return;
  archivosVisor = doc;
  const esFoto = doc.categoria === "EVIDENCIA";
  document.getElementById("archivos-visor-eyebrow").textContent = esFoto ? "EVIDENCIA OPERATIVA" : doc.tipo_nombre.toUpperCase();
  document.getElementById("archivos-visor-titulo").textContent = esFoto ? (doc.titulo || "Sin título") : (doc.referencia || doc.nombre);
  const formulario = document.getElementById("archivos-visor-titulo-form");
  formulario.hidden = !doc.puede_editar_titulo;
  document.getElementById("archivos-visor-titulo-input").value = doc.titulo || "";
  document.getElementById("archivos-visor-datos").textContent = [
    doc.registrado_por ? `Subida por ${doc.registrado_por}` : "",
    doc.registrado_en ? fechaExpediente(doc.registrado_en, true) : "",
    doc.nombre,
    doc.tamano !== undefined ? tamanoArchivoServicio(doc.tamano) : "",
  ].filter(Boolean).join(" · ");
  document.getElementById("archivos-visor-error").textContent = "";
  document.getElementById("archivos-visor-acciones").innerHTML = `
    <button type="button" class="button-refresh" onclick="descargarArchivoServicio('${esc(doc.id)}')">Descargar</button>
    ${doc.puede_retirar ? `<button type="button" class="button-refresh archivos-boton-retirar" onclick="abrirRetiroArchivo('${esc(doc.id)}')">Retirar</button>` : ""}`;
  const img = document.getElementById("archivos-visor-img");
  img.removeAttribute("src");
  img.alt = doc.titulo || doc.nombre;
  document.getElementById("archivos-visor").showModal();
  try {
    const url = await urlArchivoServicio(doc.id);
    if (archivosVisor?.id === doc.id) img.src = url;
  } catch (error) { document.getElementById("archivos-visor-error").textContent = error.message; }
}

async function guardarTituloArchivo() {
  if (!archivosVisor || archivosEnviando) return;
  const boton = document.getElementById("archivos-visor-titulo-guardar");
  const titulo = document.getElementById("archivos-visor-titulo-input").value.trim();
  archivosEnviando = true;
  boton.disabled = true;
  try {
    await api(`/api/archivos-servicio/${archivosVisor.id}/titulo`, { method: "PATCH", body: JSON.stringify({ titulo }) });
    archivosEnviando = false;
    document.getElementById("archivos-visor").close();
    await verExpedienteServicio(servicioDelExpediente(), "evidencia");
  } catch (error) {
    document.getElementById("archivos-visor-error").textContent = error.message;
  } finally {
    archivosEnviando = false;
    boton.disabled = false;
  }
}

// ---------- Retiro ----------

function abrirRetiroArchivo(id) {
  asegurarDialogosArchivos();
  const doc = buscarArchivoExpediente(id);
  if (!doc) return;
  archivosRetiro = doc;
  document.getElementById("archivos-retiro-titulo").textContent = doc.categoria === "EVIDENCIA"
    ? `Retirar foto${doc.titulo ? ` · ${doc.titulo}` : ""}`
    : `Retirar ${doc.tipo_nombre.toLowerCase()}${doc.referencia ? ` · ${doc.referencia}` : ""}`;
  document.getElementById("archivos-retiro-motivo").value = "";
  document.getElementById("archivos-retiro-error").textContent = "";
  document.getElementById("archivos-retiro-confirmar").disabled = false;
  document.getElementById("archivos-retiro").showModal();
}

async function confirmarRetiroArchivo() {
  if (!archivosRetiro || archivosEnviando) return;
  const motivo = document.getElementById("archivos-retiro-motivo").value.trim();
  const error = document.getElementById("archivos-retiro-error");
  if (motivo.length < 5) { error.textContent = "El motivo debe tener entre 5 y 500 caracteres."; return; }
  const boton = document.getElementById("archivos-retiro-confirmar");
  archivosEnviando = true;
  boton.disabled = true;
  try {
    await api(`/api/archivos-servicio/${archivosRetiro.id}/retirar`, { method: "POST", body: JSON.stringify({ motivo }) });
    archivosEnviando = false;
    document.getElementById("archivos-retiro").close();
    document.getElementById("archivos-visor")?.close();
    await verExpedienteServicio(servicioDelExpediente(), archivosRetiro.categoria === "EVIDENCIA" ? "evidencia" : "cargos");
  } catch (fallo) {
    error.textContent = fallo.message;
  } finally {
    archivosEnviando = false;
    boton.disabled = false;
  }
}
