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
  const puedeGestionar = tienePermiso("CONDUCTORES_GESTIONAR");
  const puedeEditar = puedeGestionar && puedeVerModulo("entidades");

  cuerpo.innerHTML = conductores.length
    ? conductores.map((conductor) => `
        <tr>
          <td>${esc(conductor.proveedor?.razon_social || "Sin asignar")}</td>
          <td>${esc(conductor.nombre || "---")}</td>
          <td>${esc(conductor.documento || "---")}</td>
          <td>${esc(conductor.licencia || "---")}</td>
          <td>${esc(conductor.telefono || "---")}</td>
          <td>
            ${puedeEditar ? `<button type="button" class="maestro-listado__btn-action" onclick="editarConductorMaestro('${esc(conductor._id)}')">Editar</button>` : ""}
            ${puedeGestionar ? `<button type="button" class="maestro-listado__btn-action maestro-listado__btn-action--delete" onclick="eliminarConductorMaestro('${esc(conductor._id)}')">Eliminar</button>` : "—"}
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
    nombres: document.getElementById("con_nombres")?.value.trim() || "",
    apellidos: document.getElementById("con_apellidos")?.value.trim() || "",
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

  const carga = mostrarModulo("entidades");
  const formulario = document.getElementById("form-conductor-maestro");
  if (!formulario) return;
  conductorEditandoId = id;
  document.getElementById("con_nombre").value = conductor.nombre || "";
  document.getElementById("con_nombres").value = conductor.nombres || "";
  document.getElementById("con_apellidos").value = conductor.apellidos || "";
  document.getElementById("con_documento").value = conductor.documento || "";
  document.getElementById("con_licencia").value = conductor.licencia || "";
  document.getElementById("con_telefono").value = conductor.telefono || "";
  document.getElementById("btn-guardar-conductor").textContent = "ACTUALIZAR CONDUCTOR";
  document.getElementById("btn-cancelar-conductor").hidden = false;
  await carga;
  if (!formulario.isConnected || conductorEditandoId !== id) return;
  document.getElementById("con_proveedor").value =
    conductor.proveedor?._id || conductor.proveedor || "";
  formulario.scrollIntoView({ behavior: "smooth", block: "start" });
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
  const puedeGestionar = tienePermiso("UNIDADES_GESTIONAR");
  const puedeEditar = puedeGestionar && puedeVerModulo("entidades");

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
            ${puedeEditar ? `<button type="button" class="maestro-listado__btn-action" onclick="editarUnidadMaestro('${esc(unidad._id)}')">Editar</button>` : ""}
            ${puedeGestionar ? `<button type="button" class="maestro-listado__btn-action maestro-listado__btn-action--delete" onclick="eliminarUnidadMaestro('${esc(unidad._id)}')">Eliminar</button>` : "—"}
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

  const carga = mostrarModulo("entidades");
  const formulario = document.getElementById("form-unidad-maestro");
  if (!formulario) return;
  unidadEditandoId = id;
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
  await carga;
  if (!formulario.isConnected || unidadEditandoId !== id) return;
  document.getElementById("uni_proveedor").value =
    unidad.proveedor?._id || unidad.proveedor || "";
  formulario.scrollIntoView({ behavior: "smooth", block: "start" });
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



