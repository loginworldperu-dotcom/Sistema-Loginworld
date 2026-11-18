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

async function cargarClientesSolicitanteFormulario(
  valorSeleccionado = ""
) {
  const selector =
    document.getElementById("sol_cliente");

  if (!selector) return;

  try {
    const clientes = await api(
      "/api/entidades?tipo=CLIENTE"
    );

    const valorFinal =
      valorSeleccionado || selector.value;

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
            <button
              type="button"
              class="btn-editar"
              title="Editar solicitante"
              onclick="editarSolicitante('${esc(solicitante._id)}')"
            >
              ✏️
            </button>
            <button
              type="button"
              class="btn-eliminar"
              title="Eliminar solicitante"
              onclick="eliminarSolicitante('${esc(solicitante._id)}')"
            >
              🗑
            </button>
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
  try {
    const solicitante = await api(
      `/api/solicitantes/${id}`
    );

    mostrarModulo("entidades");
    solicitanteEditandoId = solicitante._id;

    const clienteId =
      solicitante.cliente?._id ||
      solicitante.cliente ||
      "";

    await cargarClientesSolicitanteFormulario(clienteId);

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

function accionesEntidad(entidad) {
  return tienePermiso("ENTIDADES_ELIMINAR")
    ? `<button class="maestro-listado__btn-action maestro-listado__btn-action--delete" onclick="eliminarEntidad('${esc(entidad._id)}')">Eliminar</button>`
    : "—";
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

function renderProveedoresEntidades(proveedores) {
  const tbody = document.getElementById("tabla-proveedores-body");
  if (!tbody) return;

  tbody.innerHTML = proveedores.length
    ? proveedores.map((entidad) => {
        const clasificacion = (entidad.tipo || [])
          .filter((tipo) => ["PROVEEDOR", "SUBPROVEEDOR"].includes(tipo))
          .map((tipo) => `<span class="maestro-listado__badge maestro-listado__badge--${tipo.toLowerCase()}">${esc(tipo)}</span>`)
          .join(" ");
        return `<tr class="maestro-listado__row">
          <td data-label="Documento"><strong>${esc(entidad.documento)}</strong></td>
          <td data-label="Razón social">${esc(entidad.razon_social)}</td>
          <td data-label="Clasificación">${clasificacion}</td>
          <td data-label="Dirección">${esc(entidad.direccion_fiscal || "---")}</td>
          <td data-label="Acciones">${accionesEntidad(entidad)}</td>
        </tr>`;
      }).join("")
    : '<tr><td colspan="5" class="table-empty">No hay proveedores registrados.</td></tr>';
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
    const mensaje = `<tr><td colspan="5" class="table-empty">${esc(error.message)}</td></tr>`;
    if (clientesTbody) clientesTbody.innerHTML = mensaje;
    if (proveedoresTbody) proveedoresTbody.innerHTML = mensaje;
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

    const empresa = await api(`/api/sunat/ruc/${encodeURIComponent(doc)}`);

    // Evita completar el formulario con una respuesta anterior si el usuario
    // cambió el RUC mientras la consulta estaba en curso.
    if (campoRuc?.value.trim() !== doc) return;

    const razonSocial = document.getElementById("ent_nombre");
    const direccion = document.getElementById("ent_direccion");

    if (razonSocial) razonSocial.value = empresa.razon_social || "";
    if (direccion) direccion.value = empresa.direccion_fiscal || "";
    campoRuc.dataset.rucConsultado = doc;

    const detalle = [
      empresa.estado,
      empresa.condicion,
      empresa.actualizado_al ? `actualizado al ${empresa.actualizado_al}` : "",
    ].filter(Boolean).join(" · ");

    const estadoActivo = !empresa.estado ||
      String(empresa.estado).toUpperCase() === "ACTIVO";
    const condicionHabida = !empresa.condicion ||
      String(empresa.condicion).toUpperCase() === "HABIDO";

    if (estado) {
      estado.className = estadoActivo && condicionHabida
        ? "consulta-sunat-estado consulta-sunat-estado--exito"
        : "consulta-sunat-estado consulta-sunat-estado--advertencia";
      estado.textContent = detalle
        ? `Datos encontrados: ${detalle}.`
        : "Datos encontrados correctamente.";
    }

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


        tabla.innerHTML = "";


        trabajadores.forEach(trabajador => {


            tabla.innerHTML += `

                <tr>

                    <td>
                        ${trabajador.nombres_completos}
                    </td>


                    <td>
                        ${trabajador.dni}
                    </td>


                    <td>
                        ${trabajador.cargo}
                    </td>


                    <td>
                        ${trabajador.correo}
                    </td>


                    <td>
                        ${trabajador.telefono}
                    </td>


                   <td class="acciones-tabla">

    <button
        class="btn-editar"
        onclick="editarTrabajador('${trabajador._id}')"
    >
        ✏️
    </button>


    <button
        class="btn-eliminar"
        onclick="eliminarTrabajador('${trabajador._id}')"
    >
        🗑
    </button>

</td>


                </tr>

            `;


        });


    } catch(error) {

        console.error(
            "Error cargando trabajadores:",
            error
        );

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

    try {

        const trabajador = await api(
            `/api/trabajadores/${id}`
        );

        if (!trabajador || !trabajador._id) {
            throw new Error(
                "Trabajador no encontrado"
            );
        }

        mostrarModulo("entidades");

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

