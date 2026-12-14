function textoEstadoCotizacion(
  estado = ""
) {

  const nombres = {

    EN_NEGOCIACION:
      "En negociación",

    ACEPTADA:
      "Aceptada",

    RECHAZADA:
      "Rechazada",

  };


  return (

    nombres[estado] ||

    estado.replaceAll(
      "_",
      " "
    )

  );

}


function textoPagadorFleteCotizacion(valor = "") {
  const nombres = {
    REMITENTE: "Remitente",
    SUBCONTRATADOR: "Subcontratador",
    TERCEROS: "Terceros",
  };

  return nombres[valor] || "Sin definir";
}



async function cargarTablaCotizaciones() {


  const tbody =
    document.getElementById(
      "tabla-cotizaciones-body"
    );


  if (!tbody) {

    return;

  }



  tbody.innerHTML = `

    <tr>

      <td
        colspan="9"
        class="table-empty"
      >

        Cargando cotizaciones...

      </td>

    </tr>
  `;



  try {


    /*
    -------------------------------------------------------------
    PEDIMOS TODAS LAS COTIZACIONES
    -------------------------------------------------------------
    */

    const cotizaciones =
      await api(
        "/api/cotizaciones"
      );



    /*
    -------------------------------------------------------------
    SIN REGISTROS
    -------------------------------------------------------------
    */

    if (!cotizaciones.length) {

      tbody.innerHTML = `

        <tr>

          <td
            colspan="9"
            class="table-empty"
          >

            Todavía no existen
            cotizaciones registradas.

          </td>

        </tr>
      `;


      return;

    }



    /*
    -------------------------------------------------------------
    CONSTRUIMOS TABLA
    -------------------------------------------------------------
    */

    tbody.innerHTML =

      cotizaciones
        .map(
          (cotizacion) => `


            <tr>


              <td>
                <strong>
                  ${esc(
                    cotizacion.numero_orden_servicio ||
                    "---"
                  )}
                </strong>
              </td>


              <td>

                <strong>

                  ${esc(
                    cotizacion
                      .numero_cotizacion ||
                    "---"
                  )}

                </strong>

              </td>



              <td>

                ${esc(
                  cotizacion
                    .cliente
                    ?.razon_social ||
                  "---"
                )}

              </td>



              <td>

                ${esc(
                  cotizacion
                    .servicio
                    ?.tipo_servicio ||
                  "---"
                )}

              </td>



              <td>

                ${moneda(
  cotizacion.valores?.cliente?.total_neto ??
  cotizacion.valores?.cliente?.total
)}

              </td>



              <td>

                <strong>

                  ${moneda(
                    cotizacion
                      .valores
                      ?.margen_monto
                  )}

                </strong>


                <br>


                <small>

                  ${
                    Number(

                      cotizacion
                        .valores
                        ?.margen_porcentaje ||
                      0

                    ).toFixed(2)
                  }%

                </small>

              </td>



              <td>

                <span
                  class="
                    quote-status
                    quote-status--${esc(
                      String(
                        cotizacion.estado ||
                        ""
                      ).toLowerCase()
                    )}
                  "
                >

                  ${esc(
                    textoEstadoCotizacion(
                      cotizacion.estado
                    )
                  )}

                </span>

              </td>



              <td>

                ${fechaCorta(
                  cotizacion.createdAt
                )}

              </td>



             <td>

  <button type="button" class="servicios-menu-trigger" aria-label="Acciones de ${esc(cotizacion.numero_orden_servicio)}"
    aria-controls="servicio-menu-${esc(cotizacion._id)}" aria-expanded="false" onclick="abrirMenuServicio(event, '${esc(cotizacion._id)}')">…</button>
  <div id="servicio-menu-${esc(cotizacion._id)}" class="servicio-menu" popover="auto" role="group" aria-label="Acciones de la cotización"
    ontoggle="sincronizarMenuServicio(event, '${esc(cotizacion._id)}')">
    <button type="button" onclick="cerrarMenusServicios(); verCotizacion('${esc(cotizacion._id)}')">Ver cotización</button>
    ${tienePermiso("COTIZACIONES_GESTIONAR") ? `<button type="button" onclick="cerrarMenusServicios(); editarCotizacion('${esc(cotizacion._id)}')">Editar cotización</button>` : ""}
    <button type="button" onclick="abrirServicioDesdeCotizacion('${esc(cotizacion._id)}')">Gestionar servicio</button>
  </div>

</td>


            </tr>


          `
        )
        .join("");


  } catch (error) {


    tbody.innerHTML = `

      <tr>

        <td
          colspan="9"
          class="table-empty"
        >

          ${esc(
            error.message
          )}

        </td>

      </tr>
    `;


  }

}



async function verCotizacion(id) {


  try {


    /*
    -------------------------------------------------------------
    CONSULTAMOS UNA SOLA COTIZACIÓN
    -------------------------------------------------------------
    */

    const cotizacion =
      await api(
        `/api/cotizaciones/${id}`
      );



    const cliente =

      cotizacion
        .cliente
        ?.razon_social ||

      "Sin cliente";



    const numero =

      cotizacion
        .numero_cotizacion ||

      "Cotización";

    const ordenServicio =
      cotizacion.numero_orden_servicio ||
      "Sin orden de servicio";



    const estado =

      textoEstadoCotizacion(
        cotizacion.estado
      );

    //FECHAS AGREGADAS 

const fechaEmision =
  cotizacion.fechas?.emision
    ? fechaCorta(
        cotizacion.fechas.emision
      )
    : "---";


const fechaLimite =
  cotizacion.fechas?.limite_confirmacion
    ? fechaCorta(
        cotizacion.fechas.limite_confirmacion
      )
    : "---";


const fechaServicio =
  cotizacion.fechas?.carga
    ? fechaCorta(
        cotizacion.fechas.carga
      )
    : "---";

//Fin de parte modificada//

    /*
    -------------------------------------------------------------
    POR AHORA MOSTRAMOS UN RESUMEN

    Más adelante cambiaremos esto por un MODAL o una pantalla
    de edición de la cotización.
    -------------------------------------------------------------
    */

    alert(

      `Orden de servicio: ${ordenServicio}\n` +
      `Cotización: ${numero}\n\n` +

      `Cliente: ${cliente}\n` +

      `Proveedor: ${cotizacion.proveedor_sugerido?.razon_social || "Pendiente"}\n` +

      `Pago proveedor: ${cotizacion.pago_proveedor === "CREDITO" ? "Crédito" : cotizacion.pago_proveedor === "CONTADO" ? "Contado" : "Pendiente"}\n` +

      `Pagador de flete: ${textoPagadorFleteCotizacion(cotizacion.pagador_flete)}\n` +

      `Estado: ${estado}\n` +

      `\nFecha de emisión: ${fechaEmision}\n` +
      `Límite de confirmación: ${fechaLimite}\n` +

      `Total venta: ${moneda(
  cotizacion.valores?.cliente?.total_neto ??
  cotizacion.valores?.cliente?.total
)}\n` +

      `Margen preliminar: ${
        moneda(
          cotizacion
            .valores
            ?.margen_monto
        )
      }\n` +

      `Detracción: ${moneda(
        cotizacion.valores?.detraccion_cliente
      )}\n` +

      `Comisión: ${moneda(
        cotizacion.valores?.comision_venta
      )}\n` +

      `Utilidad neta: ${moneda(
        cotizacion.valores?.margen_monto
      )}\n`



    );


  } catch (error) {


    alert(

      "❌ " +
      error.message

    );


  }

}

//Esta parte fue modificada//
// Eliminación de registros del historial de cotizaciones.



//EDITAR COTIZACIONES//

async function editarCotizacion(id) {

  try {

    const cotizacion =
      await api(`/api/cotizaciones/${id}`);


    cotizacionEditandoId = id;


    // ============================================================
    // CLIENTE Y PROVEEDOR
    // ============================================================

    const clienteId =
      cotizacion.cliente?._id ||
      cotizacion.cliente ||
      "";

    const proveedorId =
      cotizacion.proveedor_sugerido?._id ||
      cotizacion.proveedor_sugerido ||
      "";


    const cliente =
      document.getElementById("cot_cliente");

    const proveedor =
      document.getElementById("cot_proveedor");


    if (cliente) {
      cliente.value = clienteId;
    }

    if (proveedor) {
      proveedor.value = proveedorId;
    }


    // ============================================================
    // DATOS GENERALES
    // ============================================================

    document.getElementById(
      "cot_orden_servicio"
    ).value =
      cotizacion.numero_orden_servicio || "";

    document.getElementById("cot_inicio").value = cotizacion.ruta?.punto_inicio || "";
    document.getElementById("cot_final").value = cotizacion.ruta?.punto_final || "";
    document.getElementById("cot_devolucion").value = cotizacion.ruta?.punto_devolucion || "";

    const condicionPago = condicionPagoRegistrada(cotizacion);
    cargarPagoProveedorCotizacion(cotizacion);
    const selectorCondicionPago =
      document.getElementById("cot_condicion_pago");

    if (selectorCondicionPago) {
      selectorCondicionPago.value = condicionPago;
    }

    document.getElementById(
      "cot_credito"
    ).value = condicionPago === "CREDITO"
      ? Number(cotizacion.dias_credito || 0)
      : "";

    actualizarCondicionPagoCotizacion();


    const pagadorFlete =
      document.getElementById("cot_pagador_flete");

    if (pagadorFlete) {
      pagadorFlete.value = cotizacion.pagador_flete || "";
    }


    document.getElementById(
      "cot_solicitante"
    ).value =
      cotizacion.solicitante?.nombre || "";


    reconocerSolicitanteCotizacion(
      cotizacion.solicitante?.referencia || "",
      cotizacion.solicitante?.nombre || "",
      cotizacion.solicitante?.dni || ""
    );


    document.getElementById(
      "cot_solicitante_dni"
    ).value =
      cotizacion.solicitante?.dni || "";

    actualizarDniSolicitanteCotizacion();


    document.getElementById(
      "cot_solicitante_tel"
    ).value =
      cotizacion.solicitante?.telefono || "";


    document.getElementById(
      "cot_solicitante_email"
    ).value =
      cotizacion.solicitante?.email || "";


        //Esta parte fue modificada//

const inputLimiteConfirmacion =
  document.getElementById(
    "cot_fecha_limite_confirmacion"
  );


if (inputLimiteConfirmacion) {

  inputLimiteConfirmacion.value =
    cotizacion.fechas?.limite_confirmacion
      ? new Date(
          cotizacion.fechas.limite_confirmacion
        )
          .toISOString()
          .slice(0, 10)
      : "";

}

//Fin de parte modificada//


//Esta parte fue modificada//

const inputFechaEmision =
  document.getElementById(
    "cot_fecha_emision"
  );


if (inputFechaEmision) {

  // Fecha calendario de Lima (en UTC una cotización de la noche cae al día siguiente).
  inputFechaEmision.value =
    cotizacion.fechas?.emision
      ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" })
          .format(new Date(cotizacion.fechas.emision))
      : "";

}

//Fin de parte modificada//

    // ============================================================
    // SERVICIO
    // ============================================================

    document.getElementById(
      "cot_tipo_servicio"
    ).value = "Transporte";


    document.getElementById(
      "cot_tipo_carga"
    ).value =
      cotizacion.servicio?.tipo_carga ||
      "";


    const camposEspecificosServicio = {
      cot_modalidad:
        cotizacion.servicio?.modalidad || "",
    };


    Object.entries(camposEspecificosServicio).forEach(
      ([idCampo, valor]) => {
        const campo = document.getElementById(idCampo);
        if (campo) campo.value = valor;
      }
    );


    document.getElementById(
      "cot_desc_carga"
    ).value =
      cotizacion.servicio?.descripcion_carga ||
      "";

    inicializarDetalleCargaSuelta(
      detalleCargaSueltaDesdeCotizacion(cotizacion.servicio)
    );

    inicializarUnidadesCotizacion(cotizacion.servicio || {});


    actualizarCamposTipoCarga();


    // ============================================================
    // VALORES CLIENTE
    // ============================================================

    document.getElementById(
      "cot_cli_subtotal"
    ).value =
      Number(
        cotizacion.valores
          ?.cliente
          ?.subtotal_base ??
        cotizacion.valores
          ?.cliente
          ?.subtotal ?? 0
      );

    const percnoteGuardado = cotizacion.valores?.percnote || {};
    const percnoteActivoCampo = document.getElementById("cot_percnote_activo");
    const percnoteMontoCampo = document.getElementById("cot_percnote_monto");
    if (percnoteActivoCampo) percnoteActivoCampo.checked = percnoteGuardado.activo === true;
    if (percnoteMontoCampo) percnoteMontoCampo.value = Number(percnoteGuardado.monto || 0);
    actualizarVisibilidadPercnoteCotizacion();


    document.getElementById(
      "cot_cli_igv_pct"
    ).value = 18;


    // ============================================================
    // VALORES PROVEEDOR
    // ============================================================

    document.getElementById(
      "cot_prov_subtotal"
    ).value =
      Number(
        cotizacion.valores
          ?.proveedor
          ?.subtotal || 0
      );


    document.getElementById(
      "cot_prov_igv_pct"
    ).value = 18;


    document.getElementById(
      "cot_detraccion_cliente"
    ).value =
      Number(
        cotizacion.valores
          ?.detraccion_cliente || 0
      );


    // Este campo no está presente en la versión actual del formulario.
    // La validación evita que el modo edición se interrumpa por ese motivo.
    const detraccionProveedor =
      document.getElementById(
        "cot_detraccion_proveedor"
      );

    if (detraccionProveedor) {
      detraccionProveedor.value =
        Number(
          cotizacion.valores
            ?.detraccion_proveedor || 0
        );
    }


    document.getElementById(
      "cot_comision"
    ).value =
      Number(
        cotizacion.valores
          ?.comision_venta || 0
      );


    // ============================================================
    // ESTADO
    // ============================================================

    document.getElementById(
      "cot_estado"
    ).value =
      cotizacion.estado ||
      "EN_NEGOCIACION";


    // ============================================================
    // OBSERVACIONES
    // ============================================================

    document.getElementById(
      "cot_observaciones"
    ).value =
      cotizacion.observaciones ||
      "";


    // Volvemos a calcular los valores visibles.
    calcularVistaCotizacion();


    // Cambiamos el texto del botón Guardar.
    const botonGuardar =
      document.querySelector(
        '#form-cotizacion button[type="submit"]'
      );


    if (botonGuardar) {

      botonGuardar.textContent =
        "ACTUALIZAR COTIZACIÓN";

    }


    // Llevamos al usuario hacia arriba.
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });


  } catch (error) {

    alert(
      "❌ No se pudo cargar la cotización:\n" +
      error.message
    );

  }

}

//Fin de parte modificada//






