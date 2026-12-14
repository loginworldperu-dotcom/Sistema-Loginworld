function normalizarTextoCotizacion(valor = "") {

  return String(valor)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();

}


function coincideSolicitanteCotizacionEnOrden(
  nombre,
  busqueda
) {

  const texto =
    normalizarTextoCotizacion(nombre);

  const terminos =
    normalizarTextoCotizacion(busqueda)
      .split(" ")
      .filter(Boolean);


  if (!terminos.length) {
    return true;
  }


  let posicion = 0;


  return terminos.every((termino) => {

    const coincidencia =
      texto.indexOf(
        termino,
        posicion
      );


    if (coincidencia === -1) {
      return false;
    }


    posicion =
      coincidencia + termino.length;

    return true;

  });

}


function obtenerSolicitantesCotizacionFiltrados(
  busqueda = ""
) {

  const clienteId =
    document.getElementById("cot_cliente")?.value || "";

  return solicitantesCotizacionCache
    .filter((solicitante) => {
      const solicitanteClienteId =
        solicitante.cliente?._id ||
        solicitante.cliente ||
        "";

      return (
        String(solicitanteClienteId) === String(clienteId) &&
        coincideSolicitanteCotizacionEnOrden(
          `${solicitante.nombre || ""} ${solicitante.dni || ""}`,
          busqueda
        )
      );
    })
    .slice(0, 12);

}


function cerrarOpcionesSolicitantesCotizacion() {

  const input =
    document.getElementById(
      "cot_solicitante"
    );

  const opciones =
    document.getElementById(
      "cot_solicitante_opciones"
    );


  if (opciones) {
    opciones.hidden = true;
    opciones.innerHTML = "";
  }


  if (input) {
    input.setAttribute(
      "aria-expanded",
      "false"
    );
  }


  solicitanteCotizacionActivoIndex = -1;

}


// El DNI del solicitante solo se muestra cuando está registrado.
function actualizarDniSolicitanteCotizacion() {
  const grupo = document.getElementById("cot_solicitante_dni_grupo");
  const dni = document.getElementById("cot_solicitante_dni");
  if (grupo) grupo.hidden = !String(dni?.value || "").trim();
}


function limpiarSolicitanteCotizacion() {
  [
    "cot_solicitante",
    "cot_solicitante_id",
    "cot_solicitante_dni",
    "cot_solicitante_tel",
    "cot_solicitante_email"
  ].forEach((id) => {
    const campo = document.getElementById(id);
    if (campo) campo.value = "";
  });

  actualizarDniSolicitanteCotizacion();
  cerrarOpcionesSolicitantesCotizacion();
}


function actualizarOpcionActivaSolicitanteCotizacion() {

  const contenedor =
    document.getElementById(
      "cot_solicitante_opciones"
    );


  if (!contenedor) {
    return;
  }


  const opciones = Array.from(
    contenedor.querySelectorAll(
      "[data-solicitante-id]"
    )
  );


  opciones.forEach(
    (opcion, indice) => {

      const activa =
        indice ===
        solicitanteCotizacionActivoIndex;

      opcion.classList.toggle(
        "cotizacion-trabajador-option--active",
        activa
      );

      opcion.setAttribute(
        "aria-selected",
        activa ? "true" : "false"
      );

      if (activa) {
        opcion.scrollIntoView({
          block: "nearest",
        });
      }

    }
  );

}


function renderizarOpcionesSolicitantesCotizacion(
  busqueda = ""
) {

  const input =
    document.getElementById(
      "cot_solicitante"
    );

  const contenedor =
    document.getElementById(
      "cot_solicitante_opciones"
    );


  if (!input || !contenedor) {
    return;
  }


  const solicitantes =
    obtenerSolicitantesCotizacionFiltrados(
      busqueda
    );

  const clienteId =
    document.getElementById("cot_cliente")?.value || "";


  solicitanteCotizacionActivoIndex = -1;


  if (!clienteId) {

    contenedor.innerHTML = `
      <div class="cotizacion-trabajador-empty">
        Seleccione primero la razón social del cliente.
      </div>
    `;

  } else if (!solicitantesCotizacionCache.length) {

    contenedor.innerHTML = `
      <div class="cotizacion-trabajador-empty">
        No hay solicitantes registrados para esta razón social.
      </div>
    `;

  } else if (!solicitantes.length) {

    contenedor.innerHTML = `
      <div class="cotizacion-trabajador-empty">
        No encontramos solicitantes con ese nombre o DNI.
      </div>
    `;

  } else {

    contenedor.innerHTML =
      solicitantes
        .map((solicitante) => {

          const nombre =
            solicitante.nombre ||
            "SOLICITANTE SIN NOMBRE";

          const detalle = [
            solicitante.dni
              ? `Código ${solicitante.dni}`
              : "",
            solicitante.telefono,
          ]
            .filter(Boolean)
            .join(" · ");

          const iniciales =
            nombre
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((parte) => parte[0])
              .join("");


          return `
            <button
              type="button"
              class="cotizacion-trabajador-option"
              role="option"
              aria-selected="false"
              data-solicitante-id="${esc(solicitante._id)}"
            >
              <span class="cotizacion-trabajador-option__avatar">
                ${esc(iniciales || "LW")}
              </span>
              <span class="cotizacion-trabajador-option__content">
                <b>${esc(nombre)}</b>
                <small>${esc(detalle || "Contacto registrado")}</small>
              </span>
            </button>
          `;

        })
        .join("");

  }


  contenedor.hidden = false;

  input.setAttribute(
    "aria-expanded",
    "true"
  );

}


function aplicarDatosSolicitanteCotizacion(solicitante) {
  const valores = {
    cot_solicitante: solicitante.nombre || "",
    cot_solicitante_id: solicitante._id || "",
    cot_solicitante_dni: solicitante.dni || "",
    cot_solicitante_tel: solicitante.telefono || "",
    cot_solicitante_email: solicitante.correo || ""
  };

  Object.entries(valores).forEach(([id, valor]) => {
    const campo = document.getElementById(id);
    if (campo) campo.value = valor;
  });

  actualizarDniSolicitanteCotizacion();
}


function seleccionarSolicitanteCotizacion(id) {

  const solicitante =
    solicitantesCotizacionCache.find(
      (item) =>
        String(item._id) === String(id)
    );


  if (!solicitante) {
    return;
  }


  aplicarDatosSolicitanteCotizacion(solicitante);

  cerrarOpcionesSolicitantesCotizacion();

}


function reconocerSolicitanteCotizacion(
  referencia = "",
  nombre = "",
  dni = ""
) {

  const inputId =
    document.getElementById(
      "cot_solicitante_id"
    );


  if (!inputId) {
    return;
  }


  const nombreNormalizado =
    normalizarTextoCotizacion(nombre);

  const solicitante =
    solicitantesCotizacionCache.find(
      (item) => {
        const clienteId =
          document.getElementById("cot_cliente")?.value || "";
        const solicitanteClienteId =
          item.cliente?._id || item.cliente || "";

        return (
          String(solicitanteClienteId) === String(clienteId) &&
          (
            String(item._id) === String(referencia) ||
        (
          normalizarTextoCotizacion(item.nombre) === nombreNormalizado &&
          (!dni || String(item.dni) === String(dni))
        )
          )
        );
      }
    );


  inputId.value =
    solicitante?._id || "";

}


function conectarBuscadorSolicitanteCotizacion() {

  const input =
    document.getElementById(
      "cot_solicitante"
    );

  const inputId =
    document.getElementById(
      "cot_solicitante_id"
    );

  const boton =
    document.getElementById(
      "btn-mostrar-solicitantes-cotizacion"
    );

  const opciones =
    document.getElementById(
      "cot_solicitante_opciones"
    );


  if (!input || !opciones) {
    return;
  }


  input.addEventListener(
    "focus",
    () => {
      renderizarOpcionesSolicitantesCotizacion(
        input.value
      );
    }
  );


  input.addEventListener(
    "input",
    () => {

      const seleccionado =
        solicitantesCotizacionCache.find(
          (item) =>
            String(item._id) ===
            String(inputId?.value || "")
        );

      const conservaSeleccion =
        seleccionado &&
        normalizarTextoCotizacion(input.value) ===
        normalizarTextoCotizacion(seleccionado.nombre);

      if (inputId && !conservaSeleccion) {
        inputId.value = "";
      }

      if (!conservaSeleccion) {
        [
          "cot_solicitante_dni",
          "cot_solicitante_tel",
          "cot_solicitante_email"
        ].forEach((id) => {
          const campo = document.getElementById(id);
          if (campo) campo.value = "";
        });
        actualizarDniSolicitanteCotizacion();
      }

      renderizarOpcionesSolicitantesCotizacion(
        input.value
      );

    }
  );


  input.addEventListener(
    "keydown",
    (event) => {

      let botones = Array.from(
        opciones.querySelectorAll(
          "[data-solicitante-id]"
        )
      );


      if (
        event.key === "ArrowDown" ||
        event.key === "ArrowUp"
      ) {

        event.preventDefault();


        if (opciones.hidden) {
          renderizarOpcionesSolicitantesCotizacion(
            input.value
          );

          botones = Array.from(
            opciones.querySelectorAll(
              "[data-solicitante-id]"
            )
          );
        }


        const total = botones.length;


        if (!total) {
          return;
        }


        const cambio =
          event.key === "ArrowDown"
            ? 1
            : -1;

        solicitanteCotizacionActivoIndex =
          (
            solicitanteCotizacionActivoIndex +
            cambio +
            total
          ) % total;

        actualizarOpcionActivaSolicitanteCotizacion();

        return;

      }


      if (event.key === "Enter") {

        const opcion =
          botones[
            solicitanteCotizacionActivoIndex
          ] ||
          (
            botones.length === 1
              ? botones[0]
              : null
          );


        if (opcion) {
          event.preventDefault();
          seleccionarSolicitanteCotizacion(
            opcion.dataset.solicitanteId
          );
        }

      }


      if (event.key === "Escape") {
        cerrarOpcionesSolicitantesCotizacion();
      }

    }
  );


  input.addEventListener(
    "blur",
    () => {
      setTimeout(
        cerrarOpcionesSolicitantesCotizacion,
        150
      );
    }
  );


  boton?.addEventListener(
    "mousedown",
    (event) => {
      event.preventDefault();
    }
  );


  boton?.addEventListener(
    "click",
    () => {

      if (opciones.hidden) {
        renderizarOpcionesSolicitantesCotizacion(
          input.value
        );
        input.focus();
      } else {
        cerrarOpcionesSolicitantesCotizacion();
      }

    }
  );


  opciones.addEventListener(
    "mousedown",
    (event) => {
      event.preventDefault();
    }
  );


  opciones.addEventListener(
    "click",
    (event) => {

      const opcion =
        event.target.closest(
          "[data-solicitante-id]"
        );


      if (!opcion) {
        return;
      }


      seleccionarSolicitanteCotizacion(
        opcion.dataset.solicitanteId
      );

    }
  );

}


async function cargarDatosCotizacion() {

  try {


    /*
    -------------------------------------------------------------
    Pedimos al backend:

    CLIENTES
    PROVEEDORES

    Ambos provienen del Maestro de Entidades.
    -------------------------------------------------------------
    */

    const [
      clientes,
      proveedores,
      solicitantes,
      puntosPartida,
      almacenes
    ] = await Promise.all([

      api(
        "/api/entidades?tipo=CLIENTE"
      ),

      api(
        "/api/entidades?tipo=PROVEEDOR"
      ),

      api(
        "/api/solicitantes"
      ),

      api(
        "/api/puntos-partida"
      ),
      api("/api/almacenes"),

    ]);



    /*
    -------------------------------------------------------------
    Una entidad puede ser:

    CLIENTE
    PROVEEDOR
    CLIENTE + PROVEEDOR

    Por eso usamos Map para que una misma entidad
    no quede duplicada en entidadesCache.
    -------------------------------------------------------------
    */

    const mapaEntidades =
      new Map();


    [
      ...clientes,
      ...proveedores

    ].forEach(
      (entidad) => {

        mapaEntidades.set(
          entidad._id,
          entidad
        );

      }
    );


    entidadesCache =
      Array.from(
        mapaEntidades.values()
      );


    solicitantesCotizacionCache =
      Array.isArray(solicitantes)
        ? [...solicitantes].sort(
            (a, b) =>
              String(
                a.nombre || ""
              ).localeCompare(
                String(
                  b.nombre || ""
                ),
                "es",
                { sensitivity: "base" }
              )
          )
        : [];

    puntosPartidaCache = Array.isArray(puntosPartida)
      ? puntosPartida
      : [];
    almacenesCache = Array.isArray(almacenes) ? almacenes : [];
    renderCatalogosTrayectoCotizacion();



    const selCliente =
      document.getElementById(
        "cot_cliente"
      );


    const selProveedor =
      document.getElementById(
        "cot_proveedor"
      );




    /*
    -------------------------------------------------------------
    LLENAMOS SELECT DE CLIENTES
    -------------------------------------------------------------
    */

    if (selCliente) {

      selCliente.innerHTML = `

        <option value="">
          Seleccione un cliente
        </option>


        ${
          clientes
            .map(
              (entidad) => `

                <option
                  value="${esc(entidad._id)}"
                >

                  ${esc(entidad.documento)}
                  ·
                  ${esc(entidad.razon_social)}

                </option>

              `
            )
            .join("")
        }

      `;

    }



    /*
    -------------------------------------------------------------
    LLENAMOS SELECT DE PROVEEDORES
    -------------------------------------------------------------
    */

    if (selProveedor) {

      selProveedor.innerHTML = `

        <option value="">
          Sin proveedor definido
        </option>


        ${
          proveedores
            .map(
              (entidad) => `

                <option
                  value="${esc(entidad._id)}"
                >

                  ${esc(entidad.documento)}
                  ·
                  ${esc(entidad.razon_social)}

                </option>

              `
            )
            .join("")
        }

      `;

    }



    /*
    -------------------------------------------------------------
    CARGAMOS HISTORIAL
    -------------------------------------------------------------
    */

    await cargarTablaCotizaciones();


  } catch (error) {


    alert(

      "❌ No se pudieron cargar los " +
      "clientes, proveedores y solicitantes para cotizar: " +
      error.message

    );


  }

}

function renderCatalogosTrayectoCotizacion() {
  const datalist = document.getElementById("cot_puntos_partida");
  if (datalist) {
    datalist.innerHTML = puntosPartidaCache
      .map((punto) => `<option value="${esc(punto.punto_partida || "")}"></option>`)
      .join("");
  }

  const opcionesAlmacen = `
    <option value="">Almacén guardado (opcional)</option>
    ${almacenesCache.map((almacen) => `
      <option value="${esc(almacen._id)}">${esc(almacen.nombre)} · ${esc(almacen.ubicacion)}</option>
    `).join("")}
  `;

  ["inicio", "final", "devolucion"].forEach((punto) => {
    const selector = document.getElementById(`cot_almacen_${punto}`);
    if (selector) selector.innerHTML = opcionesAlmacen;
  });
}

function seleccionarAlmacenCotizacion(punto) {
  const almacenId = document.getElementById(`cot_almacen_${punto}`)?.value;
  const almacen = almacenesCache.find((item) => String(item._id) === String(almacenId));
  const campo = document.getElementById(`cot_${punto}`);
  if (campo && almacen) campo.value = almacen.ubicacion || almacen.nombre || "";
}



function actualizarCondicionPagoCotizacion() {
  const condicion = document.getElementById("cot_condicion_pago");
  const grupoCredito = document.getElementById("cot_credito_grupo");
  const diasCredito = document.getElementById("cot_credito");
  const esCredito = condicion?.value === "CREDITO";

  // La condición de pago no se edita desde Cotizaciones: los días de crédito
  // se conservan (al editar una cotización antigua) pero no se muestran.
  if (grupoCredito) grupoCredito.hidden = true;

  if (diasCredito) {
    diasCredito.required = esCredito;
    if (!esCredito) diasCredito.value = "";
  }
}


function cargarPagoProveedorCotizacion(cotizacion = {}) {
  const selector = document.getElementById("cot_pago_proveedor");
  if (!selector) return;
  selector.value = ["CONTADO", "CREDITO"].includes(cotizacion.pago_proveedor)
    ? cotizacion.pago_proveedor
    : "";
}

function condicionPagoRegistrada(registro = {}) {
  return registro.condicion_pago ||
    (Number(registro.dias_credito || 0) > 0 ? "CREDITO" : "CONTADO");
}


function sincronizarClienteCotizacion() {

  const clienteId =
    document
      .getElementById(
        "cot_cliente"
      )
      ?.value;


  const cliente =
    entidadesCache.find(

      (entidad) =>
        entidad._id === clienteId

    );


  if (!cliente) {
    const condicionPago = document.getElementById("cot_condicion_pago");
    if (condicionPago) condicionPago.value = "CONTADO";
    const inputCredito =
      document.getElementById("cot_credito");
    if (inputCredito) inputCredito.value = "";
    actualizarCondicionPagoCotizacion();

    limpiarSolicitanteCotizacion();

    const inputSolicitante =
      document.getElementById("cot_solicitante");
    if (inputSolicitante) {
      inputSolicitante.placeholder =
        "Seleccione primero una razón social";
    }
    return;

  }



  /*
  -------------------------------------------------------------
  DÍAS DE CRÉDITO

  Ya existe en el maestro del cliente.

  Por eso lo copiamos automáticamente al formulario.
  -------------------------------------------------------------
  */

  const inputCredito =
    document.getElementById(
      "cot_credito"
    );


  // Toda cotización queda en Contado por defecto; ya no se copia la
  // condición de crédito registrada en la ficha del cliente.
  const condicionPago = document.getElementById("cot_condicion_pago");
  if (condicionPago) condicionPago.value = "CONTADO";
  if (inputCredito) inputCredito.value = "";

  actualizarCondicionPagoCotizacion();


  // Un cambio de razón social invalida cualquier contacto anterior.
  limpiarSolicitanteCotizacion();

  const inputSolicitante =
    document.getElementById("cot_solicitante");

  if (inputSolicitante) {
    inputSolicitante.placeholder =
      "Escriba el nombre o DNI del solicitante";
  }

}



function leerNumeroInput(
  id,
  porDefecto = 0
) {

  const valor =
    Number(
      document
        .getElementById(id)
        ?.value
    );


  return Number.isFinite(valor)
    ?
      valor
    :
      porDefecto;

}



//Esta parte fue modificada//

