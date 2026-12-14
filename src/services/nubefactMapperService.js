const { esUbigeoValido } = require("./ubigeoService");
const { validarRuc } = require("./sunatService");

const TIPO_COMPROBANTE_FACTURA = 1;
const TIPO_COMPROBANTE_GRE_TRANSPORTISTA = 8;
const TRANSACCION_VENTA_INTERNA = 1;
const TRANSACCION_TRANSPORTE_CARGA_CON_DETRACCION = 33;
const TIPO_DETRACCION_TRANSPORTE_CARGA = 25;
const MEDIO_PAGO_DETRACCION_DEPOSITO_CUENTA = 1;

function errorMapeo(mensaje) {
  const error = new Error(mensaje);
  error.status = 400;
  error.codigo = "NUBEFACT_MAPEO_INVALIDO";
  return error;
}

function texto(valor) {
  return String(valor ?? "").trim();
}

function dinero(valor) {
  return Math.round((Number(valor || 0) + Number.EPSILON) * 100) / 100;
}

function numeroPositivo(valor, campo) {
  const numero = Number(valor);
  if (!(numero > 0) || !Number.isFinite(numero)) {
    throw errorMapeo(`${campo} debe ser un número mayor que cero.`);
  }
  return numero;
}

function exigirTexto(valor, campo, maximo) {
  const normalizado = texto(valor);
  if (!normalizado) throw errorMapeo(`${campo} es obligatorio para Nubefact.`);
  if (maximo && normalizado.length > maximo) {
    throw errorMapeo(`${campo} excede el máximo de ${maximo} caracteres admitido por Nubefact.`);
  }
  if (/[\r\n\t]/.test(normalizado)) {
    throw errorMapeo(`${campo} no puede contener saltos de línea ni tabulaciones.`);
  }
  return normalizado;
}

function textoOpcional(valor, campo, maximo) {
  const normalizado = texto(valor);
  if (!normalizado) return "";
  return exigirTexto(normalizado, campo, maximo);
}

function separarSerieNumero(valor, { prefijo, campo }) {
  const coincidencia = texto(valor).toUpperCase().match(/^([A-Z0-9]{4})-(\d{1,8})$/);
  if (!coincidencia || (prefijo && !coincidencia[1].startsWith(prefijo))) {
    throw errorMapeo(`${campo} debe tener el formato ${prefijo || "X"}XXX-correlativo.`);
  }
  const numero = Number(coincidencia[2]);
  if (!Number.isSafeInteger(numero) || numero < 1) {
    throw errorMapeo(`${campo} contiene un correlativo inválido.`);
  }
  return { serie: coincidencia[1], numero };
}

function fechaLima(valor, campo) {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) throw errorMapeo(`${campo} no es una fecha válida.`);
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Lima",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(fecha);
  const obtener = (tipo) => partes.find((parte) => parte.type === tipo)?.value;
  return `${obtener("day")}-${obtener("month")}-${obtener("year")}`;
}

function tipoDocumentoIdentidad(numero, campo) {
  const documento = texto(numero);
  if (/^\d{11}$/.test(documento) && validarRuc(documento)) return 6;
  if (/^\d{8}$/.test(documento)) return 1;
  throw errorMapeo(`${campo} debe ser un DNI de 8 dígitos o un RUC válido.`);
}

function unidadNubefact(valor, { servicio = false } = {}) {
  if (servicio) return "ZZ";
  const normalizada = texto(valor).toUpperCase();
  const unidades = {
    UNIDAD: "NIU",
    UNIDADES: "NIU",
    NIU: "NIU",
    KG: "KGM",
    KILOGRAMO: "KGM",
    KILOGRAMOS: "KGM",
    KGM: "KGM",
    TONELADA: "TNE",
    TONELADAS: "TNE",
    TNE: "TNE",
  };
  const unidad = unidades[normalizada] || normalizada;
  if (!/^[A-Z0-9]{2,5}$/.test(unidad)) {
    throw errorMapeo(`La unidad de medida "${normalizada || "vacía"}" no es válida para Nubefact.`);
  }
  return unidad;
}

function unidadItemGreNubefact(valor) {
  const normalizada = texto(valor).toUpperCase();
  if (["ZZ", "SERVICIO", "SERVICIOS"].includes(normalizada)) return "ZZ";
  if ([
    "", "UNIDAD", "UNIDADES", "NIU", "KG", "KGM", "KILOGRAMO",
    "KILOGRAMOS", "TONELADA", "TONELADAS", "TNE",
  ].includes(normalizada)) return "NIU";
  return unidadNubefact(normalizada);
}

function guiaRelacionada(numero, tipo) {
  if (!texto(numero)) return null;
  const documento = separarSerieNumero(numero, {
    campo: "La guía relacionada",
  });
  return {
    guia_tipo: tipo,
    guia_serie_numero: `${documento.serie}-${documento.numero}`,
  };
}

function documentoRelacionado(numero, tipo) {
  if (!texto(numero)) return null;
  const documento = separarSerieNumero(numero, {
    campo: "El documento relacionado",
  });
  return { tipo, serie: documento.serie, numero: documento.numero };
}

function validarTotalesFactura(factura) {
  const subtotal = dinero(factura.totales?.subtotal);
  const igv = dinero(factura.totales?.igv);
  const total = dinero(factura.totales?.total);
  const porcentaje = Number(factura.totales?.igv_porcentaje ?? 18);
  if (!(subtotal > 0) || !(igv >= 0) || !(total > 0)) {
    throw errorMapeo("Los totales de la factura deben ser positivos y válidos.");
  }
  if (porcentaje !== 18) {
    throw errorMapeo("El alcance actual de LoginWorld solo admite IGV de 18%.");
  }
  if (Math.abs(total - subtotal - igv) > 0.02 || Math.abs(igv - subtotal * 0.18) > 0.02) {
    throw errorMapeo("El subtotal, IGV y total de la factura no son consistentes.");
  }
  return { subtotal, igv, total, porcentaje };
}

function camposDetraccion(factura) {
  if (!factura.detraccion?.aplica) return {};
  const detraccion = factura.detraccion;
  if (texto(detraccion.codigo_bien_servicio || "027") !== "027") {
    throw errorMapeo("Nubefact requiere el código de detracción 027 para transporte de carga.");
  }
  if (Number(detraccion.porcentaje) !== 4) {
    throw errorMapeo("La detracción de transporte de carga debe usar la tasa de 4%.");
  }
  if (!esUbigeoValido(factura.referencias?.punto_partida_ubigeo)) {
    throw errorMapeo("El ubigeo de origen de la factura no existe en el catálogo local.");
  }
  if (!esUbigeoValido(factura.referencias?.punto_llegada_ubigeo)) {
    throw errorMapeo("El ubigeo de destino de la factura no existe en el catálogo local.");
  }
  return {
    detraccion: true,
    detraccion_tipo: TIPO_DETRACCION_TRANSPORTE_CARGA,
    detraccion_total: numeroPositivo(detraccion.monto, "El monto de detracción"),
    detraccion_porcentaje: 4,
    medio_de_pago_detraccion: MEDIO_PAGO_DETRACCION_DEPOSITO_CUENTA,
    ubigeo_origen: texto(factura.referencias.punto_partida_ubigeo),
    direccion_origen: exigirTexto(
      factura.referencias.punto_partida_direccion,
      "La dirección de origen",
      100
    ),
    ubigeo_destino: texto(factura.referencias.punto_llegada_ubigeo),
    direccion_destino: exigirTexto(
      factura.referencias.punto_llegada_direccion,
      "La dirección de destino",
      100
    ),
    detalle_viaje: exigirTexto(detraccion.detalle_viaje, "El detalle del viaje", 100),
    val_ref_serv_trans: numeroPositivo(
      detraccion.valor_referencial_servicio ?? detraccion.valor_referencial,
      "El valor referencial del servicio"
    ),
    val_ref_carga_efec: numeroPositivo(
      detraccion.valor_referencial_carga_efectiva,
      "El valor referencial de carga efectiva"
    ),
    val_ref_carga_util: numeroPositivo(
      detraccion.valor_referencial_carga_util_nominal,
      "El valor referencial de carga útil"
    ),
  };
}

function mapearFacturaNubefact(factura, opciones = {}) {
  const documento = separarSerieNumero(factura.numero, {
    prefijo: "F",
    campo: "El número de factura",
  });
  const totales = validarTotalesFactura(factura);
  const cantidad = numeroPositivo(factura.servicio?.cantidad, "La cantidad del servicio");
  const valorUnitario = numeroPositivo(
    factura.servicio?.valor_unitario,
    "El valor unitario del servicio"
  );
  if (Math.abs(cantidad * valorUnitario - totales.subtotal) > 0.02) {
    throw errorMapeo("La cantidad y el valor unitario no coinciden con el subtotal.");
  }
  const clienteDocumento = exigirTexto(factura.cliente?.ruc, "El documento del cliente", 15);
  const fechaEmision = fechaLima(factura.comprobante?.fecha_emision, "La fecha de emisión");
  const esCredito = texto(factura.comprobante?.forma_pago).toUpperCase() === "CREDITO";
  const detraccion = camposDetraccion(factura);
  const guias = [
    guiaRelacionada(factura.referencias?.guia_remision_remitente, 1),
    guiaRelacionada(factura.referencias?.guia_remision_transportista, 2),
  ].filter(Boolean);
  const saldoCredito = dinero(totales.total - Number(factura.detraccion?.aplica ? factura.detraccion.monto : 0));

  const payload = {
    operacion: "generar_comprobante",
    tipo_de_comprobante: TIPO_COMPROBANTE_FACTURA,
    serie: documento.serie,
    numero: documento.numero,
    sunat_transaction: factura.detraccion?.aplica
      ? TRANSACCION_TRANSPORTE_CARGA_CON_DETRACCION
      : TRANSACCION_VENTA_INTERNA,
    cliente_tipo_de_documento: tipoDocumentoIdentidad(clienteDocumento, "El documento del cliente"),
    cliente_numero_de_documento: clienteDocumento,
    cliente_denominacion: exigirTexto(factura.cliente?.razon_social, "La razón social del cliente", 100),
    cliente_direccion: exigirTexto(factura.cliente?.direccion_fiscal, "La dirección del cliente", 100),
    cliente_email: "",
    cliente_email_1: "",
    cliente_email_2: "",
    fecha_de_emision: fechaEmision,
    fecha_de_vencimiento: factura.comprobante?.fecha_vencimiento
      ? fechaLima(factura.comprobante.fecha_vencimiento, "La fecha de vencimiento")
      : "",
    moneda: 1,
    tipo_de_cambio: "",
    porcentaje_de_igv: totales.porcentaje,
    descuento_global: "",
    total_descuento: "",
    total_anticipo: "",
    total_gravada: totales.subtotal,
    total_inafecta: "",
    total_exonerada: "",
    total_igv: totales.igv,
    total_gratuita: "",
    total_otros_cargos: "",
    total: totales.total,
    detraccion: false,
    observaciones: textoOpcional(factura.comprobante?.observacion, "Las observaciones", 1000),
    enviar_automaticamente_a_la_sunat: opciones.enviarSunat !== false,
    enviar_automaticamente_al_cliente: Boolean(opciones.enviarCliente),
    codigo_unico: exigirTexto(factura.numero, "El código único", 20),
    condiciones_de_pago: esCredito
      ? `CREDITO ${Math.max(0, Number(factura.comprobante?.dias_credito || 0))} DIAS`
      : "CONTADO",
    medio_de_pago: "",
    orden_compra_servicio: textoOpcional(
      factura.referencias?.numero_orden_servicio,
      "La orden de servicio",
      20
    ),
    formato_de_pdf: opciones.formatoPdf || "A4",
    items: [
      {
        unidad_de_medida: unidadNubefact(factura.servicio?.unidad_medida, { servicio: true }),
        codigo: textoOpcional(factura.referencias?.numero_orden_servicio, "El código del servicio", 250) || "SERVICIO",
        descripcion: exigirTexto(factura.servicio?.descripcion, "La descripción del servicio", 250),
        cantidad,
        valor_unitario: valorUnitario,
        precio_unitario: dinero(totales.total / cantidad),
        descuento: "",
        subtotal: totales.subtotal,
        tipo_de_igv: 1,
        igv: totales.igv,
        total: totales.total,
        anticipo_regularizacion: false,
        anticipo_documento_serie: "",
        anticipo_documento_numero: "",
      },
    ],
  };

  Object.assign(payload, detraccion);
  if (guias.length) payload.guias = guias;
  if (esCredito) {
    if (!factura.comprobante?.fecha_vencimiento) {
      throw errorMapeo("La factura a crédito necesita fecha de vencimiento.");
    }
    payload.venta_al_credito = [{
      cuota: 1,
      fecha_de_pago: fechaLima(factura.comprobante.fecha_vencimiento, "La fecha de pago"),
      importe: saldoCredito,
    }];
  }
  return payload;
}

function nombresConductor(conductor) {
  const nombres = texto(conductor?.nombres);
  const apellidos = texto(conductor?.apellidos);
  if (!nombres || !apellidos) {
    throw errorMapeo("La GRE necesita nombres y apellidos separados del conductor.");
  }
  return { nombres, apellidos };
}

function placaNubefact(valor, campo) {
  const placa = exigirTexto(valor, campo, 8).toUpperCase().replaceAll("-", "").replaceAll(" ", "");
  if (!/^[A-Z0-9]{6,8}$/.test(placa) || /^0+$/.test(placa)) {
    throw errorMapeo(`${campo} debe tener entre 6 y 8 caracteres alfanuméricos, sin guiones.`);
  }
  return placa;
}

function indicadorPagador(valor) {
  const mapa = { REMITENTE: "01", SUBCONTRATADOR: "02", TERCERO: "03" };
  const indicador = mapa[texto(valor).toUpperCase()];
  if (!indicador) {
    throw errorMapeo("El pagador del flete debe ser REMITENTE, SUBCONTRATADOR o TERCERO.");
  }
  return indicador;
}

function indicadorEnvio(traslado) {
  if (traslado?.transbordo_programado) {
    throw errorMapeo("El manual de Nubefact no expone un indicador para transbordo programado en la GRE Transportista.");
  }
  const pagador = indicadorPagador(traslado?.pagador_flete);
  const especiales = [];
  if (traslado?.retorno_envases_vacios) especiales.push("04");
  if (traslado?.retorno_vehiculo_vacio) especiales.push("05");
  if (traslado?.transporte_subcontratado && pagador !== "02") especiales.push("06");
  if (especiales.length > 1) {
    throw errorMapeo("Nubefact admite un solo sunat_envio_indicador; no combine retornos o transporte subcontratado en la misma GRE.");
  }
  if (especiales.length && pagador !== "01") {
    throw errorMapeo("Nubefact admite un solo sunat_envio_indicador; el retorno o transporte subcontratado no puede combinarse con un pagador distinto del remitente.");
  }
  return especiales[0] || pagador;
}

function mapearGreTransportistaNubefact(guia, opciones = {}) {
  const gre = guia?.transportista || {};
  const documento = separarSerieNumero(gre.numero, {
    prefijo: "V",
    campo: "El número de GRE Transportista",
  });
  const indicador = indicadorEnvio(gre.traslado);
  const conductor = nombresConductor(gre.conductor);
  const remitenteDocumento = exigirTexto(gre.remitente?.ruc, "El documento del remitente", 15);
  const destinatarioDocumento = exigirTexto(gre.destinatario?.ruc, "El documento del destinatario", 15);
  if (!esUbigeoValido(gre.punto_partida_ubigeo)) {
    throw errorMapeo("El ubigeo del punto de partida no existe en el catálogo local.");
  }
  if (!esUbigeoValido(gre.punto_llegada_ubigeo)) {
    throw errorMapeo("El ubigeo del punto de llegada no existe en el catálogo local.");
  }
  const cantidad = numeroPositivo(gre.carga?.cantidad, "La cantidad de la carga");
  const relacionado = documentoRelacionado(gre.guia_remitente_numero, "09");
  const payload = {
    operacion: "generar_guia",
    tipo_de_comprobante: TIPO_COMPROBANTE_GRE_TRANSPORTISTA,
    serie: documento.serie,
    numero: documento.numero,
    cliente_tipo_de_documento: tipoDocumentoIdentidad(remitenteDocumento, "El documento del remitente"),
    cliente_numero_de_documento: remitenteDocumento,
    cliente_denominacion: exigirTexto(gre.remitente?.razon_social, "La razón social del remitente", 100),
    cliente_direccion: exigirTexto(gre.remitente?.direccion, "La dirección del remitente", 100),
    cliente_email: "",
    cliente_email_1: "",
    cliente_email_2: "",
    fecha_de_emision: fechaLima(gre.fecha_emision, "La fecha de emisión de la GRE"),
    observaciones: textoOpcional(gre.observaciones, "Las observaciones de la GRE", 1000),
    peso_bruto_total: numeroPositivo(gre.carga?.peso_bruto, "El peso bruto total"),
    peso_bruto_unidad_de_medida: unidadNubefact(gre.carga?.unidad_peso || "KGM"),
    fecha_de_inicio_de_traslado: fechaLima(
      gre.fecha_inicio_traslado || gre.fecha_emision,
      "La fecha de inicio del traslado"
    ),
    fecha_de_entrega_al_transportista: fechaLima(
      gre.fecha_entrega_transportista || gre.fecha_inicio_traslado || gre.fecha_emision,
      "La fecha de entrega al transportista"
    ),
    transportista_placa_numero: placaNubefact(gre.vehiculo?.placa_principal, "La placa principal"),
    conductor_documento_tipo: tipoDocumentoIdentidad(gre.conductor?.documento, "El documento del conductor"),
    conductor_documento_numero: exigirTexto(gre.conductor?.documento, "El documento del conductor", 15),
    conductor_denominacion: exigirTexto(gre.conductor?.nombre, "El nombre completo del conductor", 100),
    conductor_nombre: exigirTexto(conductor.nombres, "Los nombres del conductor", 250),
    conductor_apellidos: exigirTexto(conductor.apellidos, "Los apellidos del conductor", 250),
    conductor_numero_licencia: exigirTexto(gre.conductor?.licencia, "La licencia del conductor", 10).toUpperCase(),
    destinatario_documento_tipo: tipoDocumentoIdentidad(destinatarioDocumento, "El documento del destinatario"),
    destinatario_documento_numero: destinatarioDocumento,
    destinatario_denominacion: exigirTexto(gre.destinatario?.razon_social, "La razón social del destinatario", 100),
    mtc: exigirTexto(gre.vehiculo?.registro_mtc, "El registro MTC", 20).toUpperCase().replace(/[^A-Z0-9]/g, ""),
    sunat_envio_indicador: indicador,
    punto_de_partida_ubigeo: texto(gre.punto_partida_ubigeo),
    punto_de_partida_direccion: exigirTexto(gre.punto_partida, "La dirección de partida", 150),
    punto_de_partida_codigo_establecimiento_sunat: texto(gre.punto_partida_codigo_local || "0000"),
    punto_de_llegada_ubigeo: texto(gre.punto_llegada_ubigeo),
    punto_de_llegada_direccion: exigirTexto(gre.punto_llegada, "La dirección de llegada", 150),
    punto_de_llegada_codigo_establecimiento_sunat: texto(gre.punto_llegada_codigo_local || "0000"),
    enviar_automaticamente_al_cliente: Boolean(opciones.enviarCliente),
    formato_de_pdf: opciones.formatoPdf || "A4",
    items: [
      {
        // El peso se informa arriba en KGM/TNE. La línea representa el bien
        // transportado y Nubefact usa NIU salvo unidades creadas en la cuenta.
        unidad_de_medida: unidadItemGreNubefact(gre.carga?.unidad_medida),
        codigo: textoOpcional(gre.carga?.contenedor_numero, "El código de la carga", 250) || "001",
        descripcion: exigirTexto(gre.carga?.descripcion, "La descripción de la carga", 250),
        cantidad,
      },
    ],
  };

  if (relacionado) payload.documento_relacionado = [relacionado];
  if (texto(gre.vehiculo?.placa_secundaria)) {
    payload.vehiculos_secundarios = [{
      placa_numero: placaNubefact(gre.vehiculo.placa_secundaria, "La placa secundaria"),
    }];
  }
  if (indicador === "02") {
    payload.subcontratador_documento_tipo = 6;
    payload.subcontratador_documento_numero = exigirTexto(
      gre.subcontratador?.ruc,
      "El RUC del subcontratador",
      11
    );
    if (!validarRuc(payload.subcontratador_documento_numero)) {
      throw errorMapeo("El RUC del subcontratador no es válido.");
    }
    payload.subcontratador_denominacion = exigirTexto(
      gre.subcontratador?.razon_social,
      "La razón social del subcontratador",
      250
    );
  } else if (gre.traslado?.transporte_subcontratado && indicador !== "06") {
    throw errorMapeo(
      "Nubefact documenta los datos del subcontratador únicamente cuando este paga el flete; confirme este caso con soporte antes de emitir."
    );
  }
  if (indicador === "03") {
    const pagadorDocumento = exigirTexto(gre.pagador?.ruc, "El documento del tercero pagador", 15);
    payload.pagador_servicio_documento_tipo_identidad = tipoDocumentoIdentidad(
      pagadorDocumento,
      "El documento del tercero pagador"
    );
    payload.pagador_servicio_documento_numero_identidad = pagadorDocumento;
    payload.pagador_servicio_denominacion = exigirTexto(
      gre.pagador?.razon_social,
      "La denominación del tercero pagador",
      250
    );
  }
  return payload;
}

function mapearConsultaFacturaNubefact(numero) {
  const documento = separarSerieNumero(numero, {
    prefijo: "F",
    campo: "El número de factura",
  });
  return {
    operacion: "consultar_comprobante",
    tipo_de_comprobante: TIPO_COMPROBANTE_FACTURA,
    serie: documento.serie,
    numero: documento.numero,
  };
}

function mapearConsultaGreTransportistaNubefact(numero) {
  const documento = separarSerieNumero(numero, {
    prefijo: "V",
    campo: "El número de GRE Transportista",
  });
  return {
    operacion: "consultar_guia",
    tipo_de_comprobante: TIPO_COMPROBANTE_GRE_TRANSPORTISTA,
    serie: documento.serie,
    numero: documento.numero,
  };
}

module.exports = {
  mapearConsultaFacturaNubefact,
  mapearConsultaGreTransportistaNubefact,
  mapearFacturaNubefact,
  mapearGreTransportistaNubefact,
};
