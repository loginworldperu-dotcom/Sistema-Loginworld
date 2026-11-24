async function editarOperacion(id) {

  try {

    const operacion =
      await api(
        `/api/operaciones/${id}`
      );


    operacionEditandoId = id;


    // Primero cargamos nuevamente
    // los combos.
    await cargarDatosInicialesOperacion();


    const cotizacionId =
      operacion.cotizacion?._id ||
      operacion.cotizacion ||
      "";

    const cotizacionVinculada =
      cotizacionesOperacionCache.find(
        (item) => item._id === cotizacionId
      ) || operacion.cotizacion || {};

    const ordenServicio =
      document.getElementById("op_orden_servicio");

    const numeroCotizacion =
      document.getElementById("op_numero_cotizacion");

    const proveedor =
      document.getElementById(
        "op_proveedor"
      );


    if (ordenServicio) {
      ordenServicio.value =
        cotizacionVinculada.numero_orden_servicio ||
        operacion.datos_cotizados?.numero_orden_servicio ||
        "";

      // No permitimos cambiar la orden vinculada
      // de una operación existente.
      ordenServicio.disabled = true;
    }

    if (numeroCotizacion) {
      numeroCotizacion.value =
        cotizacionVinculada.numero_cotizacion ||
        operacion.datos_cotizados?.numero_cotizacion ||
        "";
    }


    if (proveedor) {

      proveedor.value =
        operacion.proveedor?._id ||
        operacion.proveedor ||
        "";

    }


    precargarDatosCotizadosOperacion();

    cargarAsignacionesOperacion(
      Array.isArray(operacion.asignaciones_unidades) && operacion.asignaciones_unidades.length
        ? operacion.asignaciones_unidades
        : asignacionesDesdeCotizacionOperacion(
            cotizacionVinculada,
            operacion.proveedor?._id || operacion.proveedor || ""
          )
    );

    cargarBloqueCamposOperacion(
      CAMPOS_DATOS_COTIZADOS_OPERACION,
      "datos_cotizados",
      operacion.datos_cotizados || {},
      true
    );


    document.getElementById(
      "op_sub_proveedor_ruc"
    ).value =
      operacion.sub_proveedor_ruc_contratado || "";

    const subproveedorVinculado = subproveedoresCache.find(
      (item) => item.documento === operacion.sub_proveedor_ruc_contratado
    );
    document.getElementById("op_subproveedor_busqueda").value =
      subproveedorVinculado?.razon_social ||
      operacion.sub_proveedor_nombre_contratado ||
      operacion.sub_proveedor_ruc_contratado ||
      "";


    document.getElementById(
      "op_estado"
    ).value =
      operacion.estado ||
      "POR_REVISAR";


    document.getElementById(
      "op_inicio"
    ).value =
      fechaHoraParaInput(operacion.fechas?.inicio);


    document.getElementById(
      "op_fin"
    ).value =
      fechaHoraParaInput(
        operacion.fechas?.fin
      );

    ["inicio", "final", "devolucion"].forEach((punto) => {
      const campo = document.getElementById(`op_trayecto_${punto}`);
      if (campo) {
        campo.value = operacion.trayecto?.[`punto_${punto}`] ||
          cotizacionVinculada.ruta?.[`punto_${punto}`] ||
          "";
      }
    });


    document.getElementById(
      "op_horas_extra"
    ).value =
      Number(
        operacion.horas_extra ||
        0
      );


    document.getElementById(
      "op_conductor_nombre"
    ).value =
      operacion.conductor?.nombre ||
      "";

    document.getElementById("op_conductor_nombres").value = operacion.conductor?.nombres || "";
    document.getElementById("op_conductor_apellidos").value = operacion.conductor?.apellidos || "";


    document.getElementById(
      "op_conductor_documento"
    ).value =
      operacion.conductor?.documento ||
      "";


    document.getElementById(
      "op_conductor_licencia"
    ).value =
      operacion.conductor?.licencia ||
      "";


    document.getElementById(
      "op_conductor_telefono"
    ).value =
      operacion.conductor?.telefono ||
      "";

    document.getElementById("op_conductor_busqueda").value =
      operacion.conductor?.nombre || "";


    document.getElementById(
      "op_unidad_placa"
    ).value =
      operacion.unidad?.placa ||
      "";


    document.getElementById(
      "op_unidad_tipo"
    ).value =
      operacion.unidad?.tipo ||
      "";


    document.getElementById(
      "op_unidad_marca_modelo"
    ).value =
      operacion.unidad
        ?.marca_modelo ||
      "";


    document.getElementById(
      "op_unidad_carreta_placa"
    ).value =
      operacion.unidad?.carreta_placa || "";


    document.getElementById(
      "op_unidad_marca"
    ).value =
      operacion.unidad?.marca || "";


    document.getElementById(
      "op_unidad_color"
    ).value =
      operacion.unidad?.color || "";


    document.getElementById(
      "op_unidad_modelo"
    ).value =
      operacion.unidad?.modelo || "";


    document.getElementById(
      "op_unidad_mtc_registro"
    ).value =
      operacion.unidad?.mtc_registro || "";


    document.getElementById(
      "op_unidad_gps_monitoreo"
    ).checked =
      Boolean(operacion.unidad?.gps_monitoreo);

    document.getElementById("op_unidad_busqueda").value =
      operacion.unidad?.placa || "";


    cargarBloqueCamposOperacion(
      camposTrazabilidadOperacion(),
      "trazabilidad",
      operacion.trazabilidad || {}
    );
    seleccionarEtapaTrazabilidadOperacion(etapaTrazabilidadGuardada(operacion.trazabilidad));
    mostrarResumenHorasTrazabilidad(operacion.trazabilidad || {});


    cargarBloqueCamposOperacion(
      CAMPOS_DOCUMENTOS_OPERACION,
      "documentos",
      operacion.documentos || {}
    );


    document.getElementById(
      "op_observaciones"
    ).value =
      operacion.observaciones ||
      "";


    cargarIncidenciasEnFormulario(
      operacion.incidencias ||
      []
    );


    const botonGuardar =
      document.getElementById(
        "btn-guardar-operacion"
      );


    const botonCancelar =
      document.getElementById(
        "btn-cancelar-edicion-operacion"
      );


    if (botonGuardar) {

      botonGuardar.textContent =
        "ACTUALIZAR OPERACIÓN";

    }


    if (botonCancelar) {

      botonCancelar.style.display =
        "inline-flex";

    }


    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });


  } catch (error) {

    alert(
      "❌ " +
      error.message
    );

  }

}

//Fin de parte modificada//

//Esta parte fue modificada//

function cargarIncidenciasEnFormulario(
  incidencias = []
) {

  const contenedor =
    document.getElementById(
      "contenedor-incidencias"
    );


  if (!contenedor) {
    return;
  }


  contenedor.innerHTML = "";


  incidencias.forEach(
    (incidencia) => {

      contenedor.insertAdjacentHTML(
        "beforeend",
        `

          <div
            class="
              maestro-form__table-row
              fila-incidencia
            "
          >

            <label class="operacion-incidencia__campo">
              <span>Fecha y hora</span>
              <input
                type="datetime-local"
                class="
                  op-incidencia-fecha
                  maestro-form__input
                "
                value="${esc(
                  fechaHoraParaInput(
                    incidencia.fecha
                  )
                )}"
              >
            </label>


            <label class="operacion-incidencia__campo">
              <span>Tipo de incidencia</span>
              <select
                class="
                  op-incidencia-tipo
                  maestro-form__select
                "
              >

              ${[
                "DEMORA",
                "AVERIA",
                "ACCIDENTE",
                "CLIENTE",
                "PROVEEDOR",
                "OTRO",
              ]
                .map(
                  (tipo) => `

                    <option
                      value="${tipo}"
                      ${
                        incidencia.tipo ===
                        tipo
                          ? "selected"
                          : ""
                      }
                    >
                      ${tipo}
                    </option>

                  `
                )
                .join("")}

              </select>
            </label>


            <label class="operacion-incidencia__descripcion">
              <span>Descripción de la incidencia</span>
              <textarea
                class="op-incidencia-descripcion maestro-form__input"
                maxlength="1000"
                rows="3"
                placeholder="Describe lo ocurrido, sus efectos y las acciones tomadas"
              >${esc(incidencia.descripcion || "")}</textarea>
            </label>


            <button
              type="button"
              class="
                maestro-listado__btn-action
                maestro-listado__btn-action--delete
              "
              onclick="
                this
                  .closest(
                    '.fila-incidencia'
                  )
                  .remove()
              "
            >
              Quitar
            </button>

          </div>

        `
      );

    }
  );

}

//Fin de parte modificada//

//Esta parte fue modificada//

async function guardarOperacion(
  event,
  { mantenerFormulario = false, silencioso = false } = {}
) {

  event.preventDefault();


  if (!usuarioActual?.id) {

    alert(
      "La sesión no contiene un usuario válido."
    );

    return;
  }


  const datos =
    construirDatosOperacion();


  if (!datos.cotizacion) {
    alertarCampo("op_orden_servicio", "Selecciona un número de orden de servicio.");

    return;
  }


  if (!datos.proveedor) {
    alertarCampo("op_orden_servicio", "Cotizaciones debe registrar el proveedor antes de iniciar Operaciones.");

    return;
  }

  if (!datos.fechas.inicio) {
    alertarCampo("op_inicio", "Registra la fecha y hora de inicio del servicio.");
    return;
  }

  const indiceSinProveedor = (datos.asignaciones_unidades || []).findIndex(
    (item) => !item.proveedor
  );

  if (indiceSinProveedor >= 0) {
    const fila = document.querySelectorAll(
      "#op_asignaciones_unidades .operacion-asignacion"
    )[indiceSinProveedor];
    alertarCampo(
      fila?.querySelector('[data-campo="proveedor"]') || "op_orden_servicio",
      `Selecciona el proveedor de la fila ${indiceSinProveedor + 1} de contenedores/unidades.`
    );
    return;
  }

  if (
    datos.sub_proveedor_nombre_contratado &&
    !datos.sub_proveedor_ruc_contratado
  ) {
    alertarCampo(
      "op_subproveedor_busqueda",
      "Selecciona el subproveedor de la lista o ingresa su RUC completo."
    );
    return;
  }


  if (
    datos.sub_proveedor_ruc_contratado &&
    !/^\d{11}$/.test(
      datos.sub_proveedor_ruc_contratado
    )
  ) {
    alertarCampo(
      "op_subproveedor_busqueda",
      "El RUC del subproveedor debe contener 11 dígitos."
    );
    return;
  }


  // Validamos coherencia entre
  // fecha inicial y final.
  if (
    datos.fechas.inicio &&
    datos.fechas.fin &&
    new Date(
      datos.fechas.fin
    ) <
    new Date(
      datos.fechas.inicio
    )
  ) 
  
  {
    alertarCampo(
      "op_fin",
      "La fecha de fin no puede ser anterior a la fecha de inicio."
    );

    return;
  }


  try {

    let resultado;


    if (operacionEditandoId) {

      resultado =
        await api(
          `/api/operaciones/${operacionEditandoId}`,
          {
            method: "PUT",

            body:
              JSON.stringify(
                datos
              ),
          }
        );

    } else {

      resultado =
        await api(
          "/api/operaciones",
          {
            method: "POST",

            body:
              JSON.stringify(
                datos
              ),
          }
        );

    }


    if (!silencioso) alert("✅ " + (resultado.mensaje || "Operación guardada correctamente"));

    if (mantenerFormulario) {
      operacionEditandoId = resultado.operacion?._id || operacionEditandoId;
      const orden = document.getElementById("op_orden_servicio");
      if (orden) orden.disabled = true;
      const botonGuardar = document.getElementById("btn-guardar-operacion");
      if (botonGuardar) botonGuardar.textContent = "ACTUALIZAR OPERACIÓN";
      const botonCancelar = document.getElementById("btn-cancelar-edicion-operacion");
      if (botonCancelar) botonCancelar.style.display = "";
      mostrarResumenHorasTrazabilidad(resultado.operacion?.trazabilidad || datos.trazabilidad);
    } else {
      limpiarFormularioOperacion();
      await cargarDatosInicialesOperacion();
    }

    await cargarTablaOperaciones();
    if (typeof cargarAlertasOperaciones === "function") {
      await cargarAlertasOperaciones();
    }
    return resultado;


  } catch (error) {

    alert(
      "❌ " +
      error.message
    );
    return null;

  }

}

async function registrarHorasTrazabilidadOperacion(clave) {
  const grupo = GRUPOS_TRAZABILIDAD_OPERACION.find((item) => item.clave === clave);
  if (!grupo) return;
  const horas = grupo.campos.filter((campo) => campo.tipo === "time");
  if (!horas.some((campo) => document.getElementById(idCampoOperacion("trazabilidad", campo.nombre))?.value)) {
    alert("Ingrese al menos una hora antes de registrar esta etapa.");
    return;
  }
  const boton = document.getElementById(`op_registrar_horas_${clave}`);
  if (boton) {
    boton.disabled = true;
    boton.textContent = "REGISTRANDO…";
  }
  try {
    const resultado = await guardarOperacion({ preventDefault() {} }, { mantenerFormulario: true, silencioso: true });
    if (resultado) {
      cerrarEtapaTrazabilidadOperacion();
      alert("✅ Horas registradas correctamente.");
    }
  } finally {
    if (boton) {
      boton.disabled = false;
      boton.textContent = "REGISTRAR HORAS";
    }
  }
}

//Fin de parte modificada//

//Esta parte fue modificada//

function limpiarFormularioOperacion() {

  operacionEditandoId = null;
  cerrarEtapaTrazabilidadOperacion();


  const form =
    document.getElementById(
      "form-operacion"
    );


  form?.reset();
  seleccionarEtapaTrazabilidadOperacion("VACIO_RECOJO");
  mostrarResumenHorasTrazabilidad({});


  const ordenServicio =
    document.getElementById(
      "op_orden_servicio"
    );


  if (ordenServicio) {
    ordenServicio.disabled = false;
  }

  cargarAsignacionesOperacion([]);


  const incidencias =
    document.getElementById(
      "contenedor-incidencias"
    );


  if (incidencias) {
    incidencias.innerHTML = "";
    agregarIncidenciaOperacion();
  }


  const horas =
    document.getElementById(
      "op_horas_extra"
    );


  if (horas) {
    horas.value = 0;
  }


  const estado =
    document.getElementById(
      "op_estado"
    );


  if (estado) {
    estado.value =
      "POR_REVISAR";
  }


  const botonGuardar =
    document.getElementById(
      "btn-guardar-operacion"
    );


  if (botonGuardar) {

    botonGuardar.textContent =
      "GUARDAR OPERACIÓN";

  }


  const botonCancelar =
    document.getElementById(
      "btn-cancelar-edicion-operacion"
    );


  if (botonCancelar) {

    botonCancelar.style.display =
      "none";

  }

}


async function cancelarEdicionOperacion() {

  limpiarFormularioOperacion();

  await cargarDatosInicialesOperacion();

}

//Fin de parte modificada//

//Esta parte fue modificada//

async function finalizarOperacion(id) {

  const confirmar =
    confirm(
      "¿Desea finalizar esta operación?\n\n" +
      "Una vez finalizada quedará disponible para la Fase 3 — Preliquidación y ya no podrá modificarse desde Operaciones."
    );


  if (!confirmar) {
    return;
  }


  try {

    const resultado =
      await api(
        `/api/operaciones/${id}/finalizar`,
        {
          method: "PUT",
        }
      );


    alert(
      "✅ " +
      (
        resultado.mensaje ||
        "Operación finalizada correctamente."
      )
    );


    if (
      operacionEditandoId === id
    ) {

      limpiarFormularioOperacion();

    }


    await cargarDatosInicialesOperacion();

    await cargarTablaOperaciones();


  } catch (error) {

    alert(
      "❌ No se pudo finalizar la operación:\n" +
      error.message
    );

  }

}

//Fin de parte modificada//

function agregarIncidenciaOperacion() {

  const contenedor =
    document.getElementById(
      "contenedor-incidencias"
    );

  if (!contenedor) {
    return;
  }


  contenedor.insertAdjacentHTML(
    "beforeend",
    `
      <div
        class="maestro-form__table-row fila-incidencia"
      >

        <label class="operacion-incidencia__campo">
          <span>Fecha y hora</span>
          <input
            type="datetime-local"
            class="op-incidencia-fecha maestro-form__input"
          >
        </label>

        <label class="operacion-incidencia__campo">
          <span>Tipo de incidencia</span>
          <select
            class="op-incidencia-tipo maestro-form__select"
          >
            <option value="DEMORA">
              Demora
            </option>

            <option value="AVERIA">
              Avería
            </option>

            <option value="ACCIDENTE">
              Accidente
            </option>

            <option value="CLIENTE">
              Cliente
            </option>

            <option value="PROVEEDOR">
              Proveedor
            </option>

            <option value="OTRO">
              Otro
            </option>
          </select>
        </label>


        <label class="operacion-incidencia__descripcion">
          <span>Descripción de la incidencia</span>
          <textarea
            class="op-incidencia-descripcion maestro-form__input"
            maxlength="1000"
            rows="3"
            placeholder="Describe lo ocurrido, sus efectos y las acciones tomadas"
          ></textarea>
        </label>


        <button
          type="button"
          class="maestro-listado__btn-action maestro-listado__btn-action--delete"
          onclick="this.closest('.fila-incidencia').remove()"
        >
          Quitar
        </button>

      </div>
    `
  );
}


function obtenerIncidenciasOperacion() {

  return Array.from(
    document.querySelectorAll(
      ".fila-incidencia"
    )
  )
    .map((fila) => ({

      fecha:
        fila.querySelector(
          ".op-incidencia-fecha"
        )?.value || null,

      tipo:
        fila.querySelector(
          ".op-incidencia-tipo"
        )?.value || "OTRO",

      descripcion:
        fila.querySelector(
          ".op-incidencia-descripcion"
        )?.value.trim() || "",

    }))
    .filter(
      (incidencia) =>
        incidencia.descripcion
    );
}

//Fin de parte modificada//


//Esta parte se trata del registro de incidencia-Horas extras//

function construirDatosOperacion() {

  return {

    cotizacion:
      document.getElementById(
        "op_orden_servicio"
      )?.value || "",

    proveedor:
      document.getElementById(
        "op_proveedor"
      )?.value || "",

    responsable:
      usuarioActual?.id,

    asignaciones_unidades:
      obtenerAsignacionesOperacion(),

    sub_proveedor_ruc_contratado:
      document.getElementById(
        "op_sub_proveedor_ruc"
      )?.value.trim() || "",

    sub_proveedor_nombre_contratado: (() => {
      const ruc = document.getElementById("op_sub_proveedor_ruc")?.value || "";
      const seleccionado = subproveedoresCache.find(
        (item) => item.documento === ruc
      );
      return seleccionado?.razon_social ||
        document.getElementById("op_subproveedor_busqueda")?.value.trim() ||
        "";
    })(),

    conductor: {

      nombre:
        document.getElementById(
          "op_conductor_nombre"
        )?.value.trim() || "",

      nombres: document.getElementById("op_conductor_nombres")?.value.trim() || "",
      apellidos: document.getElementById("op_conductor_apellidos")?.value.trim() || "",

      documento:
        document.getElementById(
          "op_conductor_documento"
        )?.value.trim() || "",

      licencia:
        document.getElementById(
          "op_conductor_licencia"
        )?.value.trim() || "",

      telefono:
        document.getElementById(
          "op_conductor_telefono"
        )?.value.trim() || "",
    },

    unidad: {

      placa:
        document.getElementById(
          "op_unidad_placa"
        )?.value.trim() || "",

      carreta_placa:
        document.getElementById(
          "op_unidad_carreta_placa"
        )?.value.trim() || "",

      tipo:
        document.getElementById(
          "op_unidad_tipo"
        )?.value.trim() || "",

      marca:
        document.getElementById(
          "op_unidad_marca"
        )?.value.trim() || "",

      color:
        document.getElementById(
          "op_unidad_color"
        )?.value.trim() || "",

      modelo:
        document.getElementById(
          "op_unidad_modelo"
        )?.value.trim() || "",

      marca_modelo:
        document.getElementById(
          "op_unidad_marca_modelo"
        )?.value.trim() || "",

      mtc_registro:
        document.getElementById(
          "op_unidad_mtc_registro"
        )?.value.trim() || "",

      gps_monitoreo:
        Boolean(
          document.getElementById(
            "op_unidad_gps_monitoreo"
          )?.checked
        ),
    },

    trayecto: {
      punto_inicio: document.getElementById("op_trayecto_inicio")?.value.trim() || "",
      punto_final: document.getElementById("op_trayecto_final")?.value.trim() || "",
      punto_devolucion: document.getElementById("op_trayecto_devolucion")?.value.trim() || "",
    },

    fechas: {

      inicio:
        document.getElementById(
          "op_inicio"
        )?.value || null,

      fin:
        document.getElementById(
          "op_fin"
        )?.value || null,
    },

    trazabilidad: {
      ...construirBloqueCamposOperacion(
        camposTrazabilidadOperacion(),
        "trazabilidad"
      ),
      etapa_activa: document.getElementById("op_trazabilidad_etapa_activa")?.value || "VACIO_RECOJO",
    },

    horas_extra:
      leerNumeroInput(
        "op_horas_extra"
      ),

    incidencias:
      obtenerIncidenciasOperacion(),

    observaciones:
      document.getElementById(
        "op_observaciones"
      )?.value.trim() || "",

    documentos:
      construirBloqueCamposOperacion(
        CAMPOS_DOCUMENTOS_OPERACION,
        "documentos"
      ),

    estado:
      document.getElementById(
        "op_estado"
      )?.value || "POR_REVISAR",
  };
}


