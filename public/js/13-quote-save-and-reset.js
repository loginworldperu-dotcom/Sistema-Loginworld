async function guardarCotizacion(event) {

  event.preventDefault();


  if (!usuarioActual?.id) {

    alert(
      "La sesión no contiene un usuario válido. Vuelva a iniciar sesión."
    );

    return;
  }


  const datos =
    construirDatosCotizacion();

  const fechaEmision =
    document.getElementById(
      "cot_fecha_emision"
    )?.value;


  const fechaLimite =
    datos.fechas?.limite_confirmacion;


  // ============================================================
  // VALIDAR FECHA LÍMITE CONTRA FECHA DE EMISIÓN
  // ============================================================

  if (
    fechaEmision &&
    fechaLimite
  ) {

    const emision =
      new Date(
        `${fechaEmision}T00:00:00`
      );

    const limite =
      new Date(
        `${fechaLimite}T00:00:00`
      );


    if (limite < emision) {
      alertarCampo(
        "cot_fecha_limite_confirmacion",
        "La fecha límite de confirmación no puede ser anterior a la fecha de emisión."
      );

      return;

    }

  }


const fechaLimiteConfirmacion =
  datos.fechas?.limite_confirmacion;


// Con la fecha de emisión editable (datos antiguos) no se exige que la fecha
// límite sea posterior a hoy; sí se mantiene que no sea anterior a la emisión.
if (fechaLimiteConfirmacion && !EMISION_COTIZACION_EDITABLE) {

  const hoy = new Date();

  hoy.setHours(
    0,
    0,
    0,
    0
  );


  const limite =
    new Date(
      `${fechaLimiteConfirmacion}T00:00:00`
    );


  if (limite < hoy) {
    alertarCampo(
      "cot_fecha_limite_confirmacion",
      "La fecha límite de confirmación no puede ser anterior a la fecha de emisión de la cotización."
    );

    return;

  }

}

//Fin de parte modificada//

  if (!datos.cliente) {
    alertarCampo("cot_cliente", "Selecciona un cliente antes de guardar la cotización.");

    return;
  }

  if (
    datos.condicion_pago === "CREDITO" &&
    (!Number.isInteger(datos.dias_credito) || datos.dias_credito < 1)
  ) {
    alertarCampo("cot_credito", "Ingresa una cantidad válida de días de crédito.");
    return;
  }

  if (!datos.solicitante?.referencia) {
    alertarCampo(
      "cot_solicitante",
      "Selecciona un solicitante registrado para la razón social del cliente."
    );
    return;
  }

//Esta parte fue modificada//

if (!datos.servicio?.modalidad) {
  alertarCampo("cot_modalidad", "Selecciona una modalidad.");
  return;

}


if (!datos.servicio?.tipo_carga) {
  alertarCampo(
    "cot_tipo_carga",
    "Selecciona el tipo de carga: carga suelta o contenedor."
  );

  return;

}


if (
  datos.servicio.tipo_carga === "CONTENEDOR"

) {



}

// Contenedores (CONTENEDOR) o unidades de carga/vehículos (CARGA_SUELTA).
const errorUnidades = validarUnidadesCotizacion(datos.servicio);

if (errorUnidades) {
  const fila = filasUnidades(errorUnidades.idLista)[errorUnidades.indice];
  alertarCampo(
    fila?.querySelector(`[data-campo="${errorUnidades.campo}"]`) || "cot_tipo_carga",
    errorUnidades.mensaje
  );
  return;
}


if (
  datos.servicio.tipo_carga === "CARGA_SUELTA"
) {
  const errorCargaSuelta = validarDetalleCargaSuelta(
    datos.servicio.detalle_carga_suelta
  );

  if (errorCargaSuelta) {
    const coincidenciaFila = errorCargaSuelta.match(/fila (\d+)/i);
    const indiceFila = Math.max(0, Number(coincidenciaFila?.[1] || 1) - 1);
    const fila = document.querySelectorAll("#cot_carga_suelta_items .carga-suelta-item")[indiceFila];
    const selectorCampo = errorCargaSuelta.includes("tipo de carga")
      ? '[data-campo="tipo"]'
      : errorCargaSuelta.includes("Especifique")
        ? '[data-campo="tipo_otro"]'
        : errorCargaSuelta.includes("cantidad")
          ? '[data-campo="cantidad"]'
          : errorCargaSuelta.includes("peso")
            ? '[data-campo="peso_unitario"]'
            : '[data-campo="largo"], [data-campo="ancho"], [data-campo="alto"]';
    alertarCampo(fila?.querySelector(selectorCampo) || "cot_tipo_carga", errorCargaSuelta);
    return;
  }

}

//Fin de parte modificada//




  try {

    let resultado;


    // ============================================================
    // EDITAR COTIZACIÓN EXISTENTE
    // ============================================================

    if (cotizacionEditandoId) {

      resultado =
        await api(
          `/api/cotizaciones/${cotizacionEditandoId}`,
          {
            method: "PUT",
            body: JSON.stringify(datos),
          }
        );

    }

    // ============================================================
    // CREAR COTIZACIÓN NUEVA
    // ============================================================

    else {

      resultado =
        await api(
          "/api/cotizaciones",
          {
            method: "POST",
            body: JSON.stringify(datos),
          }
        );

    }


    const cotizacion =
      resultado.cotizacion;

    const eraNueva = !cotizacionEditandoId;


    alert(
      `✅ ${
        resultado.mensaje ||
        (
          cotizacionEditandoId
            ? "Cotización actualizada correctamente"
            : "Cotización registrada correctamente"
        )
      }\n` +
      `Orden de servicio: ${cotizacion?.numero_orden_servicio || "---"}\n` +
      `Cotización: ${cotizacion?.numero_cotizacion || "---"}`
    );


    limpiarFormularioCotizacion();

    // Al terminar de crear una cotización volvemos al Inicio para continuar
    // con la siguiente fase (Operaciones).
    if (eraNueva && typeof mostrarModulo === "function") {
      mostrarModulo("inicio");
      return;
    }

    await cargarTablaCotizaciones();


  } catch (error) {

    alert(
      "❌ " +
      error.message
    );

  }

}

//Fin de parte modificada//



function limpiarFormularioCotizacion() {

  const form =
    document.getElementById(
      "form-cotizacion"
    );


    cotizacionEditandoId = null;

  if (!form) {

    return;

  }


  /*
  -------------------------------------------------------------
  RESET GENERAL
  -------------------------------------------------------------
  */

  form.reset();
  cargarPagoProveedorCotizacion();

  // El buscador de solicitantes mantiene campos auxiliares que no siempre
  // se limpian visualmente con reset(). Los restablecemos de forma explícita.
  limpiarSolicitanteCotizacion();

//Esta parte fue modificada//
establecerFechaEmisionCotizacion();
//Fin de parte modificada//
  /*
  -------------------------------------------------------------
  REESTABLECEMOS VALORES POR DEFECTO
  -------------------------------------------------------------
  */

  const igvCliente =
    document.getElementById(
      "cot_cli_igv_pct"
    );


  const igvProveedor =
    document.getElementById(
      "cot_prov_igv_pct"
    );


  const credito =
    document.getElementById(
      "cot_credito"
    );



  if (igvCliente) {

    igvCliente.value =
      18;

  }


  if (igvProveedor) {

    igvProveedor.value =
      18;

  }


  if (credito) {

    credito.value =
      "";

  }

  actualizarCondicionPagoCotizacion();
  actualizarVisibilidadPercnoteCotizacion();






  //Esta parte fue modificada//

const estado =
  document.getElementById(
    "cot_estado"
  );

if (estado) {
  estado.value =
    "EN_NEGOCIACION";
}

inicializarDetalleCargaSuelta();
inicializarUnidadesCotizacion();
actualizarCamposTipoCarga();

const botonGuardar =
  document.querySelector(
    '#form-cotizacion button[type="submit"]'
  );

if (botonGuardar) {
  botonGuardar.textContent =
    "GUARDAR COTIZACIÓN";
}

calcularVistaCotizacion();

}

