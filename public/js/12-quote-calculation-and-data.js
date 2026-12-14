// Percnote: monto opcional en soles (entero) que se carga al cliente.
function leerPercnoteCotizacion() {
  const activo = document.getElementById("cot_percnote_activo")?.checked === true;
  const monto = activo
    ? Math.max(0, Math.round(leerNumeroInput("cot_percnote_monto")))
    : 0;
  return { activo, monto };
}

function actualizarVisibilidadPercnoteCotizacion() {
  const activo = document.getElementById("cot_percnote_activo")?.checked === true;
  const campos = document.getElementById("cot_percnote_campos");
  if (campos) campos.hidden = !activo;
}

function calcularVistaCotizacion() {

  const subtotalClienteBase =
    leerNumeroInput(
      "cot_cli_subtotal"
    );

  // Percnote opcional (soles) cargado al cliente antes del IGV.
  const subtotalCliente = subtotalClienteBase + leerPercnoteCotizacion().monto;

  const igvClientePct = 18;


  const subtotalProveedor =
    leerNumeroInput(
      "cot_prov_subtotal"
    );

  const igvProveedorPct = 18;

  const campoIgvCliente = document.getElementById("cot_cli_igv_pct");
  const campoIgvProveedor = document.getElementById("cot_prov_igv_pct");
  if (campoIgvCliente) campoIgvCliente.value = "18";
  if (campoIgvProveedor) campoIgvProveedor.value = "18";


  const comision =
    leerNumeroInput(
      "cot_comision"
    );


  // ============================================================
  // 1. CLIENTE + IGV
  // ============================================================

  const igvCliente =
    subtotalCliente *
    (igvClientePct / 100);


  const totalClienteBruto =
    subtotalCliente +
    igvCliente;


  // ============================================================
  // 2. DETRACCIÓN AUTOMÁTICA
  //
  // Si el total con IGV >= S/ 400:
  // aplicar 4%.
  //
  // El resultado se redondea al entero.
  // Ejemplo:
  // 70.8 -> 71
  // ============================================================

  const detraccionCliente =
    totalClienteBruto >= 400
      ? Math.round(
          totalClienteBruto * 0.04
        )
      : 0;


  // ============================================================
  // 3. TOTAL DE VENTA DESPUÉS DE DETRACCIÓN
  // ============================================================

  const totalVentaNeta =
    totalClienteBruto -
    detraccionCliente;


  // ============================================================
  // 4. PROVEEDOR + IGV
  // ============================================================

  const igvProveedor =
    subtotalProveedor *
    (igvProveedorPct / 100);


  const totalProveedor =
    subtotalProveedor +
    igvProveedor;


  // ============================================================
  // 5. UTILIDAD NETA
  //
  // Venta neta
  // - comisión
  // - total proveedor
  // ============================================================

  const utilidadNeta =
    totalVentaNeta -
    comision -
    totalProveedor;


  // ============================================================
  // RENTABILIDAD
  //
  // El documento no define esta fórmula.
  // Por ahora conservamos el criterio anterior del sistema:
  // utilidad / total cliente con IGV.
  // ============================================================

  const rentabilidad =
    totalClienteBruto > 0
      ? (
          utilidadNeta /
          totalClienteBruto
        ) * 100
      : 0;


  // ============================================================
  // ACTUALIZAR PANTALLA
  // ============================================================

  const detraccionNodo =
    document.getElementById(
      "cot_detraccion_cliente"
    );

  const totalClienteNodo =
    document.getElementById(
      "cot_cli_total"
    );

  const totalProveedorNodo =
    document.getElementById(
      "cot_prov_total"
    );

  const margenNodo =
    document.getElementById(
      "cot_margen"
    );

  const margenPctNodo =
    document.getElementById(
      "cot_margen_pct"
    );


  if (detraccionNodo) {

    detraccionNodo.value =
      detraccionCliente;

  }


  if (totalClienteNodo) {

    totalClienteNodo.textContent =
      moneda(totalVentaNeta);

  }


  if (totalProveedorNodo) {

    totalProveedorNodo.textContent =
      moneda(totalProveedor);

  }


  if (margenNodo) {

    margenNodo.textContent =
      moneda(utilidadNeta);

  }


  if (margenPctNodo) {

    margenPctNodo.textContent =
      `${rentabilidad.toFixed(2)}%`;

  }

}

//Fin de parte modificada//

//Esta parte fue modificada//

// TEMPORAL: permite escribir la fecha de emisión para registrar cotizaciones
// antiguas. Cambiar a false para volver a fijarla automáticamente en la
// fecha del día (solo lectura) y restablecer la validación de la fecha límite.
const EMISION_COTIZACION_EDITABLE = true;

function hoyCotizacionISO() {
  const hoy = new Date();
  return new Date(hoy.getTime() - hoy.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

function establecerFechaEmisionCotizacion() {

  const input =
    document.getElementById(
      "cot_fecha_emision"
    );


  if (!input) {
    return;
  }

  input.readOnly = !EMISION_COTIZACION_EDITABLE;
  if (EMISION_COTIZACION_EDITABLE) {
    input.max = hoyCotizacionISO();
    if (!document.getElementById("cot_fecha_emision_aviso")) {
      input.insertAdjacentHTML(
        "afterend",
        `<small id="cot_fecha_emision_aviso" class="field-help">Edición habilitada temporalmente para registrar cotizaciones anteriores.</small>`
      );
    }
  }


  // Si estamos editando una cotización,
  // no cambiamos su fecha original.
  if (cotizacionEditandoId) {
    return;
  }


  const hoy = new Date();

  const offset =
    hoy.getTimezoneOffset() *
    60000;


  input.value =
    new Date(
      hoy.getTime() - offset
    )
      .toISOString()
      .slice(0, 10);

}

//Fin de parte modificada//

function construirDatosCotizacion() {


  /*
  -------------------------------------------------------------
  Esta función toma TODOS los campos visibles del formulario
  y los convierte en el objeto que enviaremos al backend.
  -------------------------------------------------------------
  */


  const tipoCarga =
    document.getElementById("cot_tipo_carga")?.value.trim() || "";
  const detalleCargaSuelta =
    tipoCarga === "CARGA_SUELTA" ? obtenerDetalleCargaSuelta() : [];
  const resumenCargaSuelta = resumirDetalleCargaSuelta(detalleCargaSuelta);
  const contenedores =
    tipoCarga === "CONTENEDOR" ? obtenerContenedoresCotizacion() : [];
  const unidadesCarga =
    tipoCarga === "CARGA_SUELTA" ? obtenerUnidadesCargaCotizacion() : [];

  return {


    /*
    -------------------------------------------------------------
    USUARIO / VENDEDOR
    -------------------------------------------------------------
    */

    vendedor:
      usuarioActual?.id,



    /*
    -------------------------------------------------------------
    CLIENTE
    -------------------------------------------------------------
    */

    cliente:

      document
        .getElementById(
          "cot_cliente"
        )
        ?.value || "",



    /*
    -------------------------------------------------------------
    PROVEEDOR
    -------------------------------------------------------------
    */

    proveedor_sugerido:

      document
        .getElementById(
          "cot_proveedor"
        )
        ?.value || null,



    /*
    -------------------------------------------------------------
    CRÉDITO
    -------------------------------------------------------------
    */

    condicion_pago:
      document.getElementById("cot_condicion_pago")?.value || "CONTADO",

    dias_credito:
      document.getElementById("cot_condicion_pago")?.value === "CREDITO"
        ? leerNumeroInput("cot_credito")
        : 0,


    pago_proveedor:
      document.getElementById("cot_pago_proveedor")?.value || "",

    pagador_flete:
      document.getElementById("cot_pagador_flete")?.value || "",



    /*
    -------------------------------------------------------------
    SOLICITANTE
    -------------------------------------------------------------
    */

    solicitante: {


      referencia:

        document
          .getElementById(
            "cot_solicitante_id"
          )
          ?.value || "",


      nombre:

        document
          .getElementById(
            "cot_solicitante"
          )
          ?.value
          .trim() || "",


      dni:

        document
          .getElementById(
            "cot_solicitante_dni"
          )
          ?.value
          .trim() || "",


      telefono:

        document
          .getElementById(
            "cot_solicitante_tel"
          )
          ?.value
          .trim() || "",


      email:

        document
          .getElementById(
            "cot_solicitante_email"
          )
          ?.value
          .trim() || "",


    },



    /*
    -------------------------------------------------------------
    FECHA PREVISTA DEL SERVICIO
    -------------------------------------------------------------
    */

   //Esta parte fue modificada//

fechas: {

  // La programación del servicio se registra exclusivamente en Operaciones.
  carga: undefined,

  // Solo mientras la edición temporal esté habilitada. Mediodía de Lima evita
  // que la fecha cambie de día al convertirla a UTC.
  emision:
    EMISION_COTIZACION_EDITABLE &&
    document.getElementById("cot_fecha_emision")?.value
      ? `${document.getElementById("cot_fecha_emision").value}T12:00:00-05:00`
      : undefined,

  limite_confirmacion:
    document.getElementById(
      "cot_fecha_limite_confirmacion"
    )?.value || null,

},

//Fin de parte modificada//



    /*
    -------------------------------------------------------------
    INFORMACIÓN DEL SERVICIO
    -------------------------------------------------------------
    */

    servicio: {


      tipo_servicio: "Transporte",


      tipo_carga:
        tipoCarga,


      descripcion_carga:

        document
          .getElementById(
            "cot_desc_carga"
          )
          ?.value
          .trim() || "",


      peso:
        tipoCarga === "CARGA_SUELTA"
          ? resumenCargaSuelta.peso
          : 0,


      unidad_medida:
        tipoCarga === "CARGA_SUELTA"
          ? resumenCargaSuelta.unidad_medida
          : "",


      cantidad:
        tipoCarga === "CARGA_SUELTA"
          ? resumenCargaSuelta.cantidad
          : 1,


      medidas:
        tipoCarga === "CARGA_SUELTA"
          ? resumenCargaSuelta.medidas
          : "",

      detalle_carga_suelta:
        detalleCargaSuelta,

      volumen_total_m3:
        resumenCargaSuelta.volumen_total_m3,

      volumen_completo:
        resumenCargaSuelta.volumen_completo,
      




          ///////////////LLLL
          modalidad:
  document.getElementById("cot_modalidad")?.value || "",

contenedores:
  tipoCarga === "CONTENEDOR" ? contenedores : [],

unidades_carga:
  tipoCarga === "CARGA_SUELTA" ? unidadesCarga : [],

// Compatibilidad: la primera fila sigue disponible en los campos anteriores.
tamano_contenedor:
  tipoCarga === "CONTENEDOR" ? contenedores[0]?.tamano || "" : "",

modelo_contenedor:
  tipoCarga === "CONTENEDOR" ? contenedores[0]?.modelo || "" : "",

tipo_carga_suelta:
  tipoCarga === "CARGA_SUELTA"
    ? resumenCargaSuelta.tipo_carga_suelta
    : "",

tipo_carga_otro:
  tipoCarga === "CARGA_SUELTA"
    ? resumenCargaSuelta.tipo_carga_otro
    : "",


        },
    /*
    -------------------------------------------------------------
    PUNTO DE INICIO / PUNTO FINAL

    Como acordamos:

    NO:

    - zona
    - ruta predefinida
    - punto intermedio

    Por ahora solamente:

    INICIO -> FINAL
    -------------------------------------------------------------
    */

    ruta: {
      punto_inicio: document.getElementById("cot_inicio")?.value.trim() || "",
      punto_final: document.getElementById("cot_final")?.value.trim() || "",
      punto_devolucion: document.getElementById("cot_devolucion")?.value.trim() || "",
    },



    /*
    -------------------------------------------------------------
    VALORES FINANCIEROS
    -------------------------------------------------------------
    */

    valores: {


      /*
      -----------------------------------------------------------
      CLIENTE
      -----------------------------------------------------------
      */

      cliente: {


        // Subtotal ingresado (sin percnote). El servidor calcula el subtotal
        // final sumando el percnote, si está activo.
        subtotal_base:

          leerNumeroInput(
            "cot_cli_subtotal"
          ),

        subtotal:

          leerNumeroInput(
            "cot_cli_subtotal"
          ),


        igv_porcentaje: 18,


      },


      percnote:
        leerPercnoteCotizacion(),



      /*
      -----------------------------------------------------------
      PROVEEDOR
      -----------------------------------------------------------
      */

      proveedor: {


        subtotal:

          leerNumeroInput(
            "cot_prov_subtotal"
          ),


        igv_porcentaje: 18,


      },



      /*
      -----------------------------------------------------------
      DETRACCIONES

      Todavía son montos manuales.

      NO estamos automatizando ninguna regla tributaria.
      -----------------------------------------------------------
      */

      detraccion_cliente:

        leerNumeroInput(
          "cot_detraccion_cliente"
        ),

      detraccion_proveedor:
      0,

      /*
      -----------------------------------------------------------
      COMISIÓN
      -----------------------------------------------------------
      */

      comision_venta:

        leerNumeroInput(
          "cot_comision"
        ),


    },



    /*
    -------------------------------------------------------------
    ESTADO
    -------------------------------------------------------------
    */

    estado:

      document
        .getElementById(
          "cot_estado"
        )
        ?.value ||
      "EN_NEGOCIACION",



    /*
    -------------------------------------------------------------
    OBSERVACIONES
    -------------------------------------------------------------
    */

    observaciones:

      document
        .getElementById(
          "cot_observaciones"
        )
        ?.value
        .trim() || "",


  };

}



//Esta parte fue modificada//

