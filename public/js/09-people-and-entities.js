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

        await api(
            idEdicion
                ? `/api/trabajadores/${idEdicion}`
                : "/api/trabajadores",
            {
                method:
                    idEdicion ? "PUT" : "POST",

                body:
                    JSON.stringify(trabajador)
            }
        );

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

async function cargarClientesSolicitanteFormulario() {
  const selector =
    document.getElementById("sol_cliente");

  if (!selector) return;

  try {
    const clientes = await api(
      "/api/entidades?tipo=CLIENTE"
    );

    const valorFinal = selector.value;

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

  const puedeGestionar = tienePermiso("SOLICITANTES_GESTIONAR");
  const puedeEditar = puedeGestionar && puedeVerModulo("entidades");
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
            ${puedeEditar ? `<button
              type="button"
              class="maestro-listado__btn-action"
              title="Editar solicitante"
              onclick="editarSolicitante('${esc(solicitante._id)}')"
            >Editar</button>` : ""}
            ${puedeGestionar ? `<button
              type="button"
              class="maestro-listado__btn-action maestro-listado__btn-action--delete"
              title="Eliminar solicitante"
              onclick="eliminarSolicitante('${esc(solicitante._id)}')"
            >Eliminar</button>` : "—"}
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
  const tabla = document.getElementById("tabla-solicitantes");
  try {
    const solicitante = await api(
      `/api/solicitantes/${id}`
    );

    if (!tabla?.isConnected) return;
    const carga = mostrarModulo("entidades");
    const formulario = document.getElementById("form-solicitante");
    if (!formulario) return;
    solicitanteEditandoId = solicitante._id;

    const clienteId =
      solicitante.cliente?._id ||
      solicitante.cliente ||
      "";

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

    await carga;
    if (!formulario.isConnected) return;
    document.getElementById("sol_cliente").value = clienteId;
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

// Ventas solo puede editar las entidades que registró (el servidor lo exige).
function puedeEditarEntidad(entidad) {
  if (!tienePermiso("ENTIDADES_CREAR")) return false;
  if (usuarioActual?.rol !== "VENDEDOR") return true;
  return String(entidad.creado_por || "") === String(usuarioActual?.id || "");
}

function accionesEntidad(entidad) {
  const botones = [
    puedeEditarEntidad(entidad)
      ? `<button type="button" class="maestro-listado__btn-action" onclick="abrirEdicionEntidad('${esc(entidad._id)}')">Editar</button>`
      : "",
    tienePermiso("ENTIDADES_ELIMINAR")
      ? `<button type="button" class="maestro-listado__btn-action maestro-listado__btn-action--delete" onclick="eliminarEntidad('${esc(entidad._id)}')">Eliminar</button>`
      : "",
  ].filter(Boolean);

  return botones.length
    ? `<div class="maestro-listado__acciones">${botones.join("")}</div>`
    : "—";
}


// EDICIÓN DE ENTIDADES (diálogo)

function obtenerDialogoEdicionEntidad() {
  let dialogo = document.getElementById("dialogo-editar-entidad");
  if (dialogo) return dialogo;

  dialogo = document.createElement("dialog");
  dialogo.id = "dialogo-editar-entidad";
  dialogo.className = "entidad-editor";
  dialogo.setAttribute("aria-labelledby", "edit_ent_titulo");
  dialogo.innerHTML = `
    <form class="entidad-editor__form" onsubmit="guardarEdicionEntidad(event)">
      <header class="entidad-editor__header">
        <div>
          <span class="eyebrow">EDITAR REGISTRO</span>
          <h3 id="edit_ent_titulo" class="entidad-editor__titulo">Entidad</h3>
        </div>
        <button type="button" class="entidad-editor__cerrar" aria-label="Cerrar" onclick="cerrarEdicionEntidad()">×</button>
      </header>

      <div class="entidad-editor__cuerpo">
        <label class="maestro-filtros__campo">
          <span class="maestro-filtros__label">RUC</span>
          <input id="edit_ent_doc" class="maestro-filtros__control" maxlength="11" minlength="11"
            inputmode="numeric" pattern="\\d{11}" required
            oninput="this.value = this.value.replace(/[^0-9]/g, '')">
        </label>
        <label class="maestro-filtros__campo">
          <span class="maestro-filtros__label">Fecha de inicio de actividades</span>
          <input id="edit_ent_fecha_inicio" type="date" class="maestro-filtros__control">
        </label>
        <label class="maestro-filtros__campo entidad-editor__ancho">
          <span class="maestro-filtros__label">Razón social</span>
          <input id="edit_ent_nombre" class="maestro-filtros__control" required>
        </label>
        <label class="maestro-filtros__campo entidad-editor__ancho">
          <span class="maestro-filtros__label">Dirección fiscal</span>
          <input id="edit_ent_direccion" class="maestro-filtros__control">
        </label>
        <label class="maestro-filtros__campo entidad-editor__ancho">
          <span class="maestro-filtros__label">Actividad(es) económica(s)</span>
          <textarea id="edit_ent_actividades" class="maestro-filtros__control entidad-editor__textarea" rows="3"
            placeholder="Principal - TRANSPORTE DE CARGA POR CARRETERA"></textarea>
        </label>

        <fieldset class="entidad-editor__tipos entidad-editor__ancho">
          <legend class="maestro-filtros__label">Tipo de entidad</legend>
          <label><input type="checkbox" name="edit_ent_tipo" value="CLIENTE" onchange="actualizarCondicionEdicionEntidad()"> Cliente</label>
          <label><input type="checkbox" name="edit_ent_tipo" value="PROVEEDOR"> Proveedor</label>
          <label data-solo-no-vendedor><input type="checkbox" name="edit_ent_tipo" value="SUBPROVEEDOR"> Subproveedor</label>
        </fieldset>

        <label class="maestro-filtros__campo" data-solo-cliente>
          <span class="maestro-filtros__label">Condición de pago</span>
          <select id="edit_ent_condicion" class="maestro-filtros__control" onchange="actualizarCondicionEdicionEntidad()">
            <option value="CONTADO">Contado</option>
            <option value="CREDITO">Crédito</option>
          </select>
        </label>
        <label class="maestro-filtros__campo" data-solo-credito>
          <span class="maestro-filtros__label">Días de crédito</span>
          <input id="edit_ent_credito" type="number" min="1" step="1" class="maestro-filtros__control">
        </label>
        <label class="maestro-filtros__campo entidad-editor__ancho">
          <span class="maestro-filtros__label">Cuenta de detracción</span>
          <input id="edit_ent_detraccion" class="maestro-filtros__control">
        </label>
      </div>

      <footer class="entidad-editor__pie">
        <button type="button" class="maestro-listado__btn-refresh" onclick="cerrarEdicionEntidad()">Cancelar</button>
        <button type="submit" id="edit_ent_guardar" class="entidad-editor__guardar">Guardar cambios</button>
      </footer>
    </form>`;

  // Cerrar al hacer clic fuera del panel.
  dialogo.addEventListener("click", (evento) => {
    if (evento.target === dialogo) cerrarEdicionEntidad();
  });
  document.body.appendChild(dialogo);
  return dialogo;
}

function actualizarCondicionEdicionEntidad() {
  const dialogo = document.getElementById("dialogo-editar-entidad");
  if (!dialogo) return;

  const esCliente = dialogo.querySelector('input[name="edit_ent_tipo"][value="CLIENTE"]').checked;
  const esCredito = document.getElementById("edit_ent_condicion").value === "CREDITO";
  dialogo.querySelector("[data-solo-cliente]").hidden = !esCliente;
  dialogo.querySelector("[data-solo-credito]").hidden = !(esCliente && esCredito);
  document.getElementById("edit_ent_credito").required = esCliente && esCredito;
}

function abrirEdicionEntidad(id) {
  const entidad = [...proveedoresCache, ...entidadesCache].find((item) => item._id === id);
  if (!entidad) return alert("❌ No se encontró el registro. Actualice la tabla e intente nuevamente.");

  const dialogo = obtenerDialogoEdicionEntidad();
  dialogo.dataset.entidadId = id;

  const asignar = (campo, valor) => {
    document.getElementById(campo).value = valor ?? "";
  };
  asignar("edit_ent_doc", entidad.documento);
  asignar("edit_ent_nombre", entidad.razon_social);
  asignar("edit_ent_direccion", entidad.direccion_fiscal);
  asignar("edit_ent_fecha_inicio", String(entidad.fecha_inicio_actividades || "").slice(0, 10));
  asignar("edit_ent_actividades", entidad.actividades_economicas);
  asignar("edit_ent_condicion", entidad.condicion_pago || (Number(entidad.dias_credito) > 0 ? "CREDITO" : "CONTADO"));
  asignar("edit_ent_credito", Number(entidad.dias_credito) > 0 ? entidad.dias_credito : "");
  asignar("edit_ent_detraccion", entidad.cuenta_detraccion);

  const tipos = entidad.tipo || [];
  dialogo.querySelectorAll('input[name="edit_ent_tipo"]').forEach((casilla) => {
    casilla.checked = tipos.includes(casilla.value);
  });
  dialogo.querySelector("[data-solo-no-vendedor]").hidden =
    usuarioActual?.rol === "VENDEDOR" && !tipos.includes("SUBPROVEEDOR");

  document.getElementById("edit_ent_titulo").textContent = entidad.razon_social || "Entidad";
  actualizarCondicionEdicionEntidad();
  dialogo.showModal();
  document.getElementById("edit_ent_fecha_inicio").focus();
}

function cerrarEdicionEntidad() {
  document.getElementById("dialogo-editar-entidad")?.close();
}

async function guardarEdicionEntidad(event) {
  event.preventDefault();

  const dialogo = document.getElementById("dialogo-editar-entidad");
  const id = dialogo?.dataset.entidadId;
  if (!id) return;

  const tipos = [...dialogo.querySelectorAll('input[name="edit_ent_tipo"]:checked')]
    .map((casilla) => casilla.value);
  if (!tipos.length) {
    return alertarCampo(
      dialogo.querySelector('input[name="edit_ent_tipo"]'),
      "Selecciona si la entidad es cliente, proveedor o subproveedor."
    );
  }

  const esCliente = tipos.includes("CLIENTE");
  const condicion = esCliente ? document.getElementById("edit_ent_condicion").value : "CONTADO";

  const datos = {
    documento: document.getElementById("edit_ent_doc").value.trim(),
    razon_social: document.getElementById("edit_ent_nombre").value.trim(),
    direccion_fiscal: document.getElementById("edit_ent_direccion").value.trim(),
    fecha_inicio_actividades: document.getElementById("edit_ent_fecha_inicio").value,
    actividades_economicas: document.getElementById("edit_ent_actividades").value.trim(),
    tipo: tipos,
    condicion_pago: condicion,
    dias_credito: condicion === "CREDITO" ? Number(document.getElementById("edit_ent_credito").value || 0) : 0,
    cuenta_detraccion: document.getElementById("edit_ent_detraccion").value.trim(),
  };

  const boton = document.getElementById("edit_ent_guardar");
  boton.disabled = true;
  boton.textContent = "Guardando…";

  try {
    await api(`/api/entidades/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(datos),
    });
    cerrarEdicionEntidad();
    await cargarTablaEntidades();
    alert("✅ Cambios guardados correctamente");
  } catch (error) {
    alert(`❌ ${error.message}`);
  } finally {
    boton.disabled = false;
    boton.textContent = "Guardar cambios";
  }
}

function renderClientesEntidades(clientes) {
  const tbody = document.getElementById("tabla-clientes-body");
  if (!tbody) return;

  tbody.innerHTML = clientes.length
    ? clientes.map((entidad) => {
        const condicion = entidad.condicion_pago ||
          (Number(entidad.dias_credito || 0) > 0 ? "CREDITO" : "CONTADO");
        const detallePago = condicion === "CREDITO"
          ? `Crédito · ${Number(entidad.dias_credito || 0)} días`
          : "Contado";
        return `<tr class="maestro-listado__row">
          <td data-label="Documento"><strong>${esc(entidad.documento)}</strong></td>
          <td data-label="Razón social">${esc(entidad.razon_social)}</td>
          <td data-label="Condición de pago">${detallePago}</td>
          <td data-label="Dirección">${esc(entidad.direccion_fiscal || "---")}</td>
          <td data-label="Acciones">${accionesEntidad(entidad)}</td>
        </tr>`;
      }).join("")
    : '<tr><td colspan="5" class="table-empty">No hay clientes registrados.</td></tr>';
}

// PROVEEDORES: listado con búsqueda, filtros y orden en el navegador.

let proveedoresCache = [];

const SIN_ACTIVIDAD = "__SIN_ACTIVIDAD__";

function normalizarBusqueda(valor) {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

// Actividad principal sin el prefijo "Principal - " (primera línea guardada).
function actividadPrincipal(entidad) {
  const primera = String(entidad.actividades_economicas || "").split("\n")[0].trim();
  return primera.replace(/^principal\s*-\s*/i, "");
}

function formatearFechaInicio(valor) {
  if (!valor) return "";
  const iso = String(valor).slice(0, 10);
  const partes = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : "";
}

function poblarFiltroActividades(proveedores) {
  const select = document.getElementById("prov_filtro_actividad");
  if (!select) return;

  const seleccion = select.value;
  const actividades = [...new Set(proveedores.map(actividadPrincipal).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "es"));
  const haySinActividad = proveedores.some((entidad) => !actividadPrincipal(entidad));

  select.innerHTML = [
    '<option value="">Todas</option>',
    ...actividades.map((actividad) =>
      `<option value="${esc(actividad)}">${esc(actividad)}</option>`
    ),
    haySinActividad ? `<option value="${SIN_ACTIVIDAD}">Sin actividad registrada</option>` : "",
  ].join("");

  // Conserva el filtro elegido si la opción sigue existiendo tras actualizar.
  if ([...select.options].some((opcion) => opcion.value === seleccion)) {
    select.value = seleccion;
  }
}

function ordenarProveedores(lista, orden) {
  const razon = (entidad) => String(entidad.razon_social || "");
  const creado = (entidad) => new Date(entidad.createdAt || 0).getTime();
  // Sin fecha de inicio siempre al final, en ambos sentidos.
  const inicio = (entidad) => entidad.fecha_inicio_actividades
    ? new Date(entidad.fecha_inicio_actividades).getTime()
    : null;
  const porInicio = (sentido) => (a, b) => {
    const fa = inicio(a);
    const fb = inicio(b);
    if (fa === null && fb === null) return razon(a).localeCompare(razon(b), "es");
    if (fa === null) return 1;
    if (fb === null) return -1;
    return (fa - fb) * sentido;
  };

  const comparadores = {
    razon_asc: (a, b) => razon(a).localeCompare(razon(b), "es"),
    razon_desc: (a, b) => razon(b).localeCompare(razon(a), "es"),
    recientes: (a, b) => creado(b) - creado(a),
    antiguos: (a, b) => creado(a) - creado(b),
    inicio_asc: porInicio(1),
    inicio_desc: porInicio(-1),
  };

  return [...lista].sort(comparadores[orden] || comparadores.razon_asc);
}

function aplicarFiltrosProveedores() {
  const texto = normalizarBusqueda(document.getElementById("prov_filtro_texto")?.value);
  const actividad = document.getElementById("prov_filtro_actividad")?.value || "";
  const tipo = document.getElementById("prov_filtro_tipo")?.value || "";
  const orden = document.getElementById("prov_filtro_orden")?.value || "razon_asc";

  const filtrados = proveedoresCache.filter((entidad) => {
    if (tipo && !(entidad.tipo || []).includes(tipo)) return false;

    const principal = actividadPrincipal(entidad);
    if (actividad === SIN_ACTIVIDAD && principal) return false;
    if (actividad && actividad !== SIN_ACTIVIDAD && principal !== actividad) return false;

    if (!texto) return true;
    return normalizarBusqueda([
      entidad.documento,
      entidad.razon_social,
      entidad.direccion_fiscal,
      entidad.actividades_economicas,
    ].join(" ")).includes(texto);
  });

  const conteo = document.getElementById("prov_filtro_conteo");
  if (conteo) {
    const total = proveedoresCache.length;
    conteo.textContent = filtrados.length === total
      ? `${total} ${total === 1 ? "proveedor" : "proveedores"}`
      : `${filtrados.length} de ${total} proveedores`;
  }

  renderFilasProveedores(ordenarProveedores(filtrados, orden));
}

function limpiarFiltrosProveedores() {
  const valores = {
    prov_filtro_texto: "",
    prov_filtro_actividad: "",
    prov_filtro_tipo: "",
    prov_filtro_orden: "razon_asc",
  };
  Object.entries(valores).forEach(([id, valor]) => {
    const campo = document.getElementById(id);
    if (campo) campo.value = valor;
  });
  aplicarFiltrosProveedores();
}

function renderFilasProveedores(proveedores) {
  const tbody = document.getElementById("tabla-proveedores-body");
  if (!tbody) return;

  if (!proveedores.length) {
    tbody.innerHTML = proveedoresCache.length
      ? '<tr><td colspan="6" class="table-empty">Ningún proveedor coincide con los filtros.</td></tr>'
      : '<tr><td colspan="6" class="table-empty">No hay proveedores registrados.</td></tr>';
    return;
  }

  tbody.innerHTML = proveedores.map((entidad) => {
    const clasificacion = (entidad.tipo || [])
      .filter((tipo) => ["PROVEEDOR", "SUBPROVEEDOR"].includes(tipo))
      .map((tipo) => `<span class="maestro-listado__badge maestro-listado__badge--${tipo.toLowerCase()}">${esc(tipo)}</span>`)
      .join(" ");
    const actividades = String(entidad.actividades_economicas || "").trim();
    const principal = actividadPrincipal(entidad);
    const secundarias = actividades.split("\n").slice(1).filter(Boolean).length;
    const fechaInicio = formatearFechaInicio(entidad.fecha_inicio_actividades);

    return `<tr class="maestro-listado__row">
      <td data-label="RUC"><strong>${esc(entidad.documento)}</strong></td>
      <td data-label="Proveedor">
        <span class="maestro-listado__principal">${esc(entidad.razon_social)}</span>
        <span class="maestro-listado__secundario">${esc(entidad.direccion_fiscal || "Sin dirección fiscal")}</span>
      </td>
      <td data-label="Actividad económica" title="${esc(actividades)}">
        ${principal
          ? `<span class="maestro-listado__actividad">${esc(principal)}</span>${secundarias ? `<span class="maestro-listado__secundario">+${secundarias} secundaria${secundarias === 1 ? "" : "s"}</span>` : ""}`
          : '<span class="maestro-listado__vacio">Sin registrar</span>'}
      </td>
      <td data-label="Inicio de actividades">${fechaInicio ? esc(fechaInicio) : '<span class="maestro-listado__vacio">—</span>'}</td>
      <td data-label="Clasificación">${clasificacion}</td>
      <td data-label="Acciones">${accionesEntidad(entidad)}</td>
    </tr>`;
  }).join("");
}

function renderProveedoresEntidades(proveedores) {
  proveedoresCache = proveedores;
  poblarFiltroActividades(proveedores);
  aplicarFiltrosProveedores();
}

async function cargarTablasEntidadesSeparadas() {
  const clientesTbody = document.getElementById("tabla-clientes-body");
  const proveedoresTbody = document.getElementById("tabla-proveedores-body");
  if (!clientesTbody && !proveedoresTbody) return;

  try {
    const [clientes, proveedores, subproveedores] = await Promise.all([
      clientesTbody ? api("/api/entidades?tipo=CLIENTE") : Promise.resolve([]),
      proveedoresTbody ? api("/api/entidades?tipo=PROVEEDOR") : Promise.resolve([]),
      proveedoresTbody ? api("/api/entidades?tipo=SUBPROVEEDOR") : Promise.resolve([]),
    ]);

    const mapa = new Map();
    [...proveedores, ...subproveedores].forEach((entidad) =>
      mapa.set(entidad._id, entidad)
    );
    entidadesCache = [...clientes, ...mapa.values()];
    renderClientesEntidades(clientes);
    renderProveedoresEntidades([...mapa.values()]);
  } catch (error) {
    const mensaje = (columnas) =>
      `<tr><td colspan="${columnas}" class="table-empty">${esc(error.message)}</td></tr>`;
    if (clientesTbody) clientesTbody.innerHTML = mensaje(5);
    if (proveedoresTbody) proveedoresTbody.innerHTML = mensaje(6);
  }
}

async function cargarTablaEntidades() {

  if (
    document.getElementById("tabla-clientes-body") ||
    document.getElementById("tabla-proveedores-body")
  ) {
    return cargarTablasEntidadesSeparadas();
  }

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
            colspan="6"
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


              <td data-label="Condición de pago">

                ${
                  (ent.tipo || []).includes("CLIENTE")
                    ? (ent.condicion_pago || (Number(ent.dias_credito || 0) > 0 ? "CREDITO" : "CONTADO")) === "CREDITO"
                      ? `Crédito · ${Number(ent.dias_credito || 0)} días`
                      : "Contado"
                    : "—"
                }

              </td>


              <td data-label="Dirección">

                ${esc(
                  ent.direccion_fiscal ||
                  "---"
                )}

              </td>


              <td data-label="Acciones">

                ${tienePermiso("ENTIDADES_ELIMINAR") ? `
                  <button
                    class="maestro-listado__btn-action maestro-listado__btn-action--delete"
                    onclick="eliminarEntidad('${ent._id}')"
                  >
                    Eliminar
                  </button>
                ` : "—"}

              </td>


            </tr>

          `
        )
        .join("");


  } catch (error) {

    tbody.innerHTML = `

      <tr>

        <td
          colspan="6"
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


function limpiarEstadoConsultaSunat() {
  const campoRuc = document.getElementById("ent_doc");
  const estado = document.getElementById("ent_sunat_estado");

  if (campoRuc) delete campoRuc.dataset.rucConsultado;
  if (estado) {
    estado.className = "consulta-sunat-estado";
    estado.textContent =
      "Ingrese el RUC y consulte los datos registrados en SUNAT.";
  }
}


function limpiarResultadoSunatSiCambio() {
  const campoRuc = document.getElementById("ent_doc");
  const rucConsultado = campoRuc?.dataset.rucConsultado || "";

  if (!rucConsultado || campoRuc?.value === rucConsultado) return;

  const razonSocial = document.getElementById("ent_nombre");
  const direccion = document.getElementById("ent_direccion");
  if (razonSocial) razonSocial.value = "";
  if (direccion) direccion.value = "";
  const fechaInicio = document.getElementById("ent_fecha_inicio");
  const actividades = document.getElementById("ent_actividades");
  if (fechaInicio) fechaInicio.value = "";
  if (actividades) actividades.value = "";
  limpiarEstadoConsultaSunat();
}


async function consultarSunat() {

  const campoRuc =
    document
      .getElementById(
        "ent_doc"
      );
  const doc = campoRuc?.value.trim() || "";
  const boton = document.getElementById("ent_buscar_sunat");
  const estado = document.getElementById("ent_sunat_estado");


  if (
    !/^\d{11}$/.test(doc)
  ) {
    return alertarCampo(
      campoRuc,
      "Ingresa un RUC de 11 dígitos."
    );

  }

  const textoBoton = boton?.textContent;

  try {
    if (boton) {
      boton.disabled = true;
      boton.textContent = "BUSCANDO…";
    }

    if (estado) {
      estado.className = "consulta-sunat-estado consulta-sunat-estado--cargando";
      estado.textContent = "Consultando información tributaria…";
    }

    const contribuyente = await api(`/api/sunat/ruc/${encodeURIComponent(doc)}`);

    // Evita completar el formulario con una respuesta anterior si el usuario
    // cambió el RUC mientras la consulta estaba en curso.
    if (campoRuc?.value.trim() !== doc) return;

    const razonSocial = document.getElementById("ent_nombre");
    const direccion = document.getElementById("ent_direccion");

    if (razonSocial) razonSocial.value = contribuyente.razon_social || "";
    if (direccion && contribuyente.direccion_fiscal) {
      direccion.value = contribuyente.direccion_fiscal;
    }
    const fechaInicio = document.getElementById("ent_fecha_inicio");
    const actividades = document.getElementById("ent_actividades");
    if (fechaInicio && contribuyente.fecha_inicio_actividades) {
      fechaInicio.value = contribuyente.fecha_inicio_actividades;
    }
    if (actividades && contribuyente.actividades_economicas) {
      actividades.value = contribuyente.actividades_economicas;
    }
    campoRuc.dataset.rucConsultado = doc;

    mostrarResultadoConsultaRuc(estado, contribuyente, direccion?.value);
    razonSocial?.focus();
  } catch (error) {
    if (estado) {
      estado.className = "consulta-sunat-estado consulta-sunat-estado--error";
      estado.textContent = error.message;
    }
    alert(`❌ ${error.message}`);
  } finally {
    if (boton) {
      boton.disabled = false;
      boton.textContent = textoBoton || "BUSCAR";
    }
  }

}

async function cargarTrabajadores() {

    const tabla = document.getElementById("tabla-trabajadores");

    if (!tabla) return;


    try {

        const trabajadores = await api("/api/trabajadores");

        const puedeGestionar = tienePermiso("TRABAJADORES_GESTIONAR");
        const puedeEditar = puedeGestionar && puedeVerModulo("entidades");

        tabla.innerHTML = "";


        trabajadores.forEach(trabajador => {


            tabla.innerHTML += `

                <tr>

                    <td>
                        ${esc(trabajador.nombres_completos)}
                    </td>


                    <td>
                        ${esc(trabajador.dni)}
                    </td>


                    <td>
                        ${esc(trabajador.cargo)}
                    </td>


                    <td>
                        ${esc(trabajador.correo)}
                    </td>


                    <td>
                        ${esc(trabajador.telefono)}
                    </td>


                   <td class="acciones-tabla">

    ${puedeEditar ? `<button
        type="button"
        class="maestro-listado__btn-action"
        title="Editar trabajador"
        onclick="editarTrabajador('${esc(trabajador._id)}')"
    >Editar</button>` : ""}


    ${puedeGestionar ? `<button
        type="button"
        class="maestro-listado__btn-action maestro-listado__btn-action--delete"
        title="Eliminar trabajador"
        onclick="eliminarTrabajador('${esc(trabajador._id)}')"
    >Eliminar</button>` : "—"}

</td>


                </tr>

            `;


        });

        if (!trabajadores.length) {
            tabla.innerHTML = `<tr><td colspan="6" class="table-empty">No hay trabajadores registrados.</td></tr>`;
        }


    } catch(error) {

        console.error(
            "Error cargando trabajadores:",
            error
        );

        tabla.innerHTML = `<tr><td colspan="6" class="table-empty">${esc(error.message)}</td></tr>`;

    }

}



async function eliminarTrabajador(id){

    const confirmar = confirm(
        "¿Deseas eliminar este trabajador?"
    );


    if(!confirmar) return;


    try{

        await api(
            `/api/trabajadores/${id}`,
            {
                method:"DELETE"
            }
        );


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

    const tabla = document.getElementById("tabla-trabajadores");
    try {

        const trabajador = await api(
            `/api/trabajadores/${id}`
        );

        if (!trabajador || !trabajador._id) {
            throw new Error(
                "Trabajador no encontrado"
            );
        }

        if (!tabla?.isConnected) return;
        mostrarModulo("entidades");
        if (!document.getElementById("form-trabajador")) return;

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

