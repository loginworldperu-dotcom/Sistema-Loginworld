// ================================================================
// DOCUMENTOS MANUALES (factura y GRE Transportista)
// ----------------------------------------------------------------
// Construye los datos de una factura o una GRE Transportista ingresados
// a mano, sin operación ni preliquidación vinculada. Las funciones son
// puras: validan la entrada y devuelven los subdocumentos con la misma
// forma que usan el PDF, el XML SUNAT y el mapeo Nubefact.
// ================================================================

const {
  calcularDetraccion,
  calcularTotales,
  fechaVencimiento,
  redondearMoneda,
} = require("./facturacionService");
const {
  normalizarNumeroGuia,
  numeroGuiaRemitenteValido,
  redondearPeso,
} = require("./guiaRemisionService");
const { validarRuc } = require("./sunatService");
const { esUbigeoValido } = require("./ubigeoService");

const ORIGEN_MANUAL = "MANUAL";
const MOTIVOS_TRASLADO = [
  "IMPORTACION",
  "EXPORTACION",
  "VENTA",
  "COMPRA",
  "TRASLADO_ENTRE_ESTABLECIMIENTOS",
  "OTROS",
];
const PAGADORES_FLETE = ["REMITENTE", "SUBCONTRATADOR", "TERCERO"];

function texto(valor) {
  if (typeof valor === "number") return String(valor);
  return typeof valor === "string" ? valor.trim() : "";
}

function mayus(valor) {
  return texto(valor).toUpperCase();
}

function numero(valor) {
  const convertido = Number(valor);
  return Number.isFinite(convertido) ? convertido : NaN;
}

function errorValidacion(faltantes) {
  const error = new Error(
    `Revise los siguientes datos: ${faltantes.join("; ")}.`
  );
  error.status = 400;
  error.faltantes = faltantes;
  return error;
}

function documentoIdentidadValido(valor) {
  const documento = texto(valor);
  return /^\d{8}$/.test(documento) || validarRuc(documento);
}

// Fecha local de Lima (UTC-05:00). Acepta AAAA-MM-DD o AAAA-MM-DDTHH:mm.
function fechaLima(valor) {
  const entrada = texto(valor);
  const partes = entrada.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  if (!partes) return null;
  const fecha = new Date(Date.UTC(
    Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]),
    Number(partes[4] || 12) + 5, Number(partes[5] || 0), Number(partes[6] || 0)
  ));
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function diaLima(fecha) {
  return new Date(fecha.getTime() - 5 * 3600 * 1000).toISOString().slice(0, 10);
}

// ----------------------------------------------------------------
// FACTURA MANUAL
// ----------------------------------------------------------------

function construirFacturaManual(entrada = {}) {
  const faltantes = [];
  const cliente = entrada.cliente || {};
  const servicio = entrada.servicio || {};
  const referencias = entrada.referencias || {};
  const detraccionEntrada = entrada.detraccion || {};

  const ruc = texto(cliente.ruc);
  if (!validarRuc(ruc)) faltantes.push("RUC del cliente válido (11 dígitos)");
  const razonSocial = texto(cliente.razon_social);
  if (razonSocial.length < 3 || razonSocial.length > 100) faltantes.push("razón social del cliente (3 a 100 caracteres)");
  const direccionFiscal = texto(cliente.direccion_fiscal);
  if (!direccionFiscal) faltantes.push("dirección fiscal del cliente");

  const fechaTexto = texto(entrada.fecha_emision);
  const fechaEmision = /^\d{4}-\d{2}-\d{2}$/.test(fechaTexto)
    ? new Date(`${fechaTexto}T12:00:00.000Z`)
    : null;
  if (!fechaEmision || Number.isNaN(fechaEmision.getTime())) {
    faltantes.push("fecha de emisión");
  }

  const formaPago = mayus(entrada.forma_pago) === "CREDITO" ? "CREDITO" : "CONTADO";
  const diasCredito = formaPago === "CREDITO"
    ? Math.trunc(numero(entrada.dias_credito))
    : 0;
  if (formaPago === "CREDITO" && !(diasCredito > 0 && diasCredito <= 365)) {
    faltantes.push("días de crédito entre 1 y 365");
  }

  const cantidad = numero(servicio.cantidad);
  if (!(cantidad > 0)) faltantes.push("cantidad mayor a cero");
  const valorUnitario = numero(servicio.valor_unitario);
  if (!(valorUnitario > 0)) faltantes.push("valor unitario mayor a cero");
  const descripcion = texto(servicio.descripcion).replace(/\s+/g, " ").toUpperCase();
  if (descripcion.length < 3 || descripcion.length > 250) {
    faltantes.push("descripción del servicio (3 a 250 caracteres)");
  }
  const unidadMedida = mayus(servicio.unidad_medida) || "SERVICIO";

  const guiaRemitente = normalizarNumeroGuia(referencias.guia_remision_remitente);
  const guiaTransportista = normalizarNumeroGuia(referencias.guia_remision_transportista);
  if (guiaRemitente && !numeroGuiaRemitenteValido(guiaRemitente)) {
    faltantes.push("número de guía remitente con formato SERIE-CORRELATIVO");
  }
  if (guiaTransportista && !numeroGuiaRemitenteValido(guiaTransportista)) {
    faltantes.push("número de guía transportista con formato SERIE-CORRELATIVO");
  }

  const refs = {
    numero_orden_servicio: mayus(referencias.numero_orden_servicio),
    numero_cotizacion: mayus(referencias.numero_cotizacion),
    tipo_servicio: mayus(referencias.tipo_servicio),
    origen: mayus(referencias.origen),
    destino: mayus(referencias.destino),
    punto_partida_ubigeo: texto(referencias.punto_partida_ubigeo),
    punto_partida_direccion: mayus(referencias.punto_partida_direccion),
    punto_llegada_ubigeo: texto(referencias.punto_llegada_ubigeo),
    punto_llegada_direccion: mayus(referencias.punto_llegada_direccion),
    contenedor_numero: mayus(referencias.contenedor_numero),
    guia_remision_remitente: guiaRemitente,
    guia_remision_transportista: guiaTransportista,
    registro_mtc: mayus(referencias.registro_mtc),
  };

  // El subtotal se calcula con el valor unitario ya redondeado, para que
  // cantidad × valor unitario cuadre exactamente en el XML y en Nubefact.
  const subtotal = redondearMoneda(
    (cantidad > 0 ? cantidad : 0) * redondearMoneda(valorUnitario > 0 ? valorUnitario : 0)
  );
  const totales = calcularTotales(subtotal, 18);

  const cargaEfectiva = Math.max(0, numero(detraccionEntrada.valor_referencial_carga_efectiva) || 0);
  const cargaNominal = Math.max(0, numero(detraccionEntrada.valor_referencial_carga_util_nominal) || 0);
  const valorReferencial = Math.max(cargaEfectiva, cargaNominal);
  const aplica = Boolean(detraccionEntrada.aplica);
  const detraccion = calcularDetraccion({
    total: totales.total,
    valorReferencial,
    aplica,
  });
  detraccion.valor_referencial_servicio = valorReferencial;
  detraccion.valor_referencial_carga_efectiva = cargaEfectiva;
  detraccion.valor_referencial_carga_util_nominal = cargaNominal;
  detraccion.detalle_viaje = texto(detraccionEntrada.detalle_viaje) ||
    `Transporte de carga: ${refs.origen || "origen registrado"} a ${refs.destino || "destino registrado"}`;

  if (aplica) {
    if (!refs.punto_partida_direccion) faltantes.push("dirección del punto de partida (detracción)");
    if (!esUbigeoValido(refs.punto_partida_ubigeo)) faltantes.push("ubigeo de partida válido (detracción)");
    if (!refs.punto_llegada_direccion) faltantes.push("dirección del punto de llegada (detracción)");
    if (!esUbigeoValido(refs.punto_llegada_ubigeo)) faltantes.push("ubigeo de llegada válido (detracción)");
    if (!(cargaEfectiva > 0)) faltantes.push("valor referencial de carga efectiva (detracción)");
    if (!(cargaNominal > 0)) faltantes.push("valor referencial de carga útil nominal (detracción)");
    if (detraccion.base_calculo <= 400) {
      faltantes.push("la detracción solo aplica si el total o el valor referencial supera S/ 400");
    }
  }

  if (faltantes.length) throw errorValidacion(faltantes);

  return {
    cliente: {
      referencia: /^[a-f\d]{24}$/i.test(texto(cliente.referencia)) ? texto(cliente.referencia) : null,
      ruc,
      razon_social: razonSocial.toUpperCase(),
      direccion_fiscal: direccionFiscal.toUpperCase(),
    },
    comprobante: {
      fecha_emision: fechaEmision,
      fecha_vencimiento: fechaVencimiento(fechaEmision, diasCredito),
      moneda: "PEN",
      forma_pago: formaPago,
      dias_credito: diasCredito,
      observacion: texto(entrada.observacion).slice(0, 500),
    },
    servicio: {
      cantidad,
      unidad_medida: unidadMedida,
      descripcion,
      valor_unitario: redondearMoneda(valorUnitario),
    },
    referencias: refs,
    totales,
    detraccion,
  };
}

// ----------------------------------------------------------------
// GRE TRANSPORTISTA MANUAL
// ----------------------------------------------------------------

function entidad(valor = {}) {
  return {
    ruc: texto(valor.ruc),
    razon_social: mayus(valor.razon_social),
    direccion: mayus(valor.direccion),
  };
}

function construirGuiaManual(entrada = {}, { emisor = {} } = {}) {
  const faltantes = [];

  const fechaEmision = fechaLima(entrada.fecha_emision);
  if (!fechaEmision) faltantes.push("fecha de emisión");
  // Opcionales: al enviar a Nubefact se completan con la fecha real de envío.
  const fechaInicio = fechaLima(entrada.fecha_inicio_traslado);
  const fechaEntrega = fechaLima(entrada.fecha_entrega_transportista) || fechaInicio;

  const remitente = entidad(entrada.remitente);
  if (!documentoIdentidadValido(remitente.ruc)) faltantes.push("RUC o DNI válido del remitente");
  if (!remitente.razon_social) faltantes.push("razón social del remitente");
  if (!remitente.direccion) faltantes.push("dirección del remitente");

  const destinatario = entidad(entrada.destinatario);
  if (!documentoIdentidadValido(destinatario.ruc)) faltantes.push("RUC o DNI válido del destinatario");
  if (!destinatario.razon_social) faltantes.push("razón social del destinatario");

  const motivo = MOTIVOS_TRASLADO.includes(mayus(entrada.motivo_traslado))
    ? mayus(entrada.motivo_traslado)
    : "OTROS";

  const partida = {
    direccion: mayus(entrada.punto_partida),
    ubigeo: texto(entrada.punto_partida_ubigeo),
    local: texto(entrada.punto_partida_codigo_local) || "0000",
  };
  const llegada = {
    direccion: mayus(entrada.punto_llegada),
    ubigeo: texto(entrada.punto_llegada_ubigeo),
    local: texto(entrada.punto_llegada_codigo_local) || "0000",
  };
  if (!partida.direccion) faltantes.push("dirección del punto de partida");
  if (!esUbigeoValido(partida.ubigeo)) faltantes.push("ubigeo de partida válido");
  if (!llegada.direccion) faltantes.push("dirección del punto de llegada");
  if (!esUbigeoValido(llegada.ubigeo)) faltantes.push("ubigeo de llegada válido");
  if (!/^\d{4}$/.test(partida.local) || !/^\d{4}$/.test(llegada.local)) {
    faltantes.push("código de establecimiento de 4 dígitos");
  }

  const guiaRemitente = normalizarNumeroGuia(entrada.guia_remitente_numero);
  if (guiaRemitente && !numeroGuiaRemitenteValido(guiaRemitente)) {
    faltantes.push("número de GRE Remitente con formato SERIE-CORRELATIVO (ej. EG07-4517)");
  }

  const cargaEntrada = entrada.carga || {};
  const carga = {
    descripcion: mayus(cargaEntrada.descripcion),
    cantidad: numero(cargaEntrada.cantidad),
    unidad_medida: mayus(cargaEntrada.unidad_medida) || "UNIDAD",
    peso_bruto: redondearPeso(cargaEntrada.peso_bruto),
    unidad_peso: mayus(cargaEntrada.unidad_peso) === "TNE" ? "TNE" : "KGM",
    contenedor_numero: mayus(cargaEntrada.contenedor_numero),
    precinto_numero: mayus(cargaEntrada.precinto_numero),
  };
  if (carga.descripcion.length < 3) faltantes.push("descripción de la carga");
  if (!(carga.cantidad > 0)) faltantes.push("cantidad de bienes mayor a cero");
  if (!(carga.peso_bruto > 0)) faltantes.push("peso bruto mayor a cero");

  const trasladoEntrada = entrada.traslado || {};
  const pagadorFlete = mayus(trasladoEntrada.pagador_flete);
  const traslado = {
    transbordo_programado: Boolean(trasladoEntrada.transbordo_programado),
    retorno_vehiculo_vacio: Boolean(trasladoEntrada.retorno_vehiculo_vacio),
    retorno_envases_vacios: Boolean(trasladoEntrada.retorno_envases_vacios),
    transporte_subcontratado: Boolean(trasladoEntrada.transporte_subcontratado),
    pagador_flete: pagadorFlete,
  };
  if (!PAGADORES_FLETE.includes(pagadorFlete)) {
    faltantes.push("pagador del flete (remitente, subcontratador o tercero)");
  }

  const subcontratador = {
    ruc: texto(entrada.subcontratador?.ruc),
    razon_social: mayus(entrada.subcontratador?.razon_social),
  };
  if (traslado.transporte_subcontratado || pagadorFlete === "SUBCONTRATADOR") {
    if (!validarRuc(subcontratador.ruc) || !subcontratador.razon_social ||
      subcontratador.ruc === texto(emisor.ruc)) {
      faltantes.push("RUC y razón social válidos del subcontratador, distintos del transportista");
    }
  } else {
    subcontratador.ruc = "";
    subcontratador.razon_social = "";
  }
  if (pagadorFlete === "SUBCONTRATADOR" && !traslado.transporte_subcontratado) {
    faltantes.push("marque transporte subcontratado si el subcontratador paga el flete");
  }

  const pagador = {
    ruc: texto(entrada.pagador?.ruc),
    razon_social: mayus(entrada.pagador?.razon_social),
  };
  if (pagadorFlete === "TERCERO") {
    if (!documentoIdentidadValido(pagador.ruc)) faltantes.push("DNI o RUC válido del tercero pagador");
    if (!pagador.razon_social) faltantes.push("nombre o razón social del tercero pagador");
  } else {
    pagador.ruc = "";
    pagador.razon_social = "";
  }

  const vehiculoEntrada = entrada.vehiculo || {};
  const placa = (valor) => mayus(valor).replace(/[\s-]/g, "");
  const vehiculo = {
    placa_principal: placa(vehiculoEntrada.placa_principal),
    placa_secundaria: placa(vehiculoEntrada.placa_secundaria),
    tipo: mayus(vehiculoEntrada.tipo),
    marca: mayus(vehiculoEntrada.marca),
    modelo: mayus(vehiculoEntrada.modelo),
    registro_mtc: mayus(vehiculoEntrada.registro_mtc).replace(/[^A-Z0-9]/g, ""),
  };
  if (!/^[A-Z0-9]{6,8}$/.test(vehiculo.placa_principal)) faltantes.push("placa principal (6 a 8 caracteres, sin guiones)");
  if (vehiculo.placa_secundaria && !/^[A-Z0-9]{6,8}$/.test(vehiculo.placa_secundaria)) {
    faltantes.push("placa secundaria (6 a 8 caracteres, sin guiones)");
  }
  if (!vehiculo.registro_mtc) faltantes.push("registro MTC");

  const conductorEntrada = entrada.conductor || {};
  const conductor = {
    nombres: mayus(conductorEntrada.nombres),
    apellidos: mayus(conductorEntrada.apellidos),
    documento: texto(conductorEntrada.documento),
    licencia: mayus(conductorEntrada.licencia),
  };
  conductor.nombre = [conductor.nombres, conductor.apellidos].filter(Boolean).join(" ");
  if (!conductor.nombres) faltantes.push("nombres del conductor");
  if (!conductor.apellidos) faltantes.push("apellidos del conductor");
  if (!documentoIdentidadValido(conductor.documento)) faltantes.push("DNI del conductor");
  if (!/^[A-Z0-9]{9,10}$/.test(conductor.licencia)) faltantes.push("licencia del conductor (9 a 10 caracteres)");

  if (faltantes.length) throw errorValidacion(faltantes);

  const documentoTipo = mayus(entrada.documento_relacionado_tipo);
  const documentoNumero = mayus(entrada.documento_relacionado_numero);
  const numeroOrden = mayus(entrada.numero_orden_servicio);
  const observaciones = texto(entrada.observaciones).slice(0, 1000);

  return {
    numero_orden_servicio: numeroOrden,
    remitente: {
      estado: "REGISTRADA",
      numero: guiaRemitente,
      fecha_emision: fechaEmision,
      motivo_traslado: motivo,
      modalidad_traslado: "PUBLICO",
      punto_partida: partida.direccion,
      punto_partida_ubigeo: partida.ubigeo,
      punto_partida_codigo_local: partida.local,
      punto_llegada: llegada.direccion,
      punto_llegada_ubigeo: llegada.ubigeo,
      punto_llegada_codigo_local: llegada.local,
      emisor: remitente,
      destinatario,
      documento_relacionado_tipo: documentoNumero ? documentoTipo : "",
      documento_relacionado_numero: documentoNumero,
      carga,
      observaciones: "",
    },
    transportista: {
      estado: "BORRADOR",
      fecha_emision: fechaEmision,
      fecha_inicio_traslado: fechaInicio,
      fecha_entrega_transportista: fechaEntrega,
      punto_partida: partida.direccion,
      punto_partida_ubigeo: partida.ubigeo,
      punto_partida_codigo_local: partida.local,
      punto_llegada: llegada.direccion,
      punto_llegada_ubigeo: llegada.ubigeo,
      punto_llegada_codigo_local: llegada.local,
      emisor: {
        ruc: texto(emisor.ruc),
        razon_social: texto(emisor.razon_social),
        direccion: texto(emisor.direccion),
      },
      remitente,
      destinatario,
      subcontratador,
      pagador,
      guia_remitente_numero: guiaRemitente,
      carga,
      traslado,
      vehiculo,
      conductor,
      numero_orden_servicio: numeroOrden,
      observaciones,
      observacion_adicional: "",
    },
  };
}

module.exports = {
  MOTIVOS_TRASLADO,
  ORIGEN_MANUAL,
  construirFacturaManual,
  construirGuiaManual,
};
