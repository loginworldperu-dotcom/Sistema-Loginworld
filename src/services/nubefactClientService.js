const {
  exigirConfiguracionNubefact,
} = require("./nubefactConfigService");
const {
  mapearConsultaFacturaNubefact,
  mapearConsultaGreTransportistaNubefact,
  mapearFacturaNubefact,
  mapearGreTransportistaNubefact,
} = require("./nubefactMapperService");

function texto(valor) {
  return String(valor ?? "").trim();
}

function errorNubefact(mensaje, { status = 502, codigo = "NUBEFACT_ERROR", definitivo = false } = {}) {
  const error = new Error(mensaje);
  error.status = status;
  error.codigo = codigo;
  error.resultadoDefinitivo = definitivo;
  return error;
}

function mensajesDeError(datos) {
  const errores = datos?.errors ?? datos?.errores;
  if (Array.isArray(errores)) {
    return errores.map((item) => {
      if (typeof item === "string") return item;
      return texto(item?.mensaje || item?.message || item?.detail || JSON.stringify(item));
    }).filter(Boolean).join("; ");
  }
  if (errores && typeof errores === "object") {
    return Object.values(errores).flat().map(texto).filter(Boolean).join("; ");
  }
  return texto(errores || datos?.error || datos?.mensaje || datos?.message);
}

async function leerRespuesta(respuesta) {
  const cuerpo = await respuesta.text();
  if (!cuerpo) return {};
  try {
    return JSON.parse(cuerpo);
  } catch {
    throw errorNubefact("Nubefact devolvió una respuesta que no es JSON.", {
      codigo: "NUBEFACT_RESPUESTA_INVALIDA",
      definitivo: respuesta.status >= 400 && respuesta.status < 500,
    });
  }
}

async function solicitarNubefact(payload, opciones = {}) {
  const config = opciones.config || exigirConfiguracionNubefact();
  const fetchImpl = opciones.fetchImpl || global.fetch;
  if (typeof fetchImpl !== "function") {
    throw errorNubefact("El servidor no dispone de un cliente HTTP compatible.", {
      codigo: "NUBEFACT_FETCH_NO_DISPONIBLE",
    });
  }
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), config.timeoutMs);
  let respuesta;
  try {
    respuesta = await fetchImpl(config.ruta, {
      method: "POST",
      headers: {
        Authorization: config.token,
        "Content-Type": "application/json; charset=utf-8",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal: controlador.signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw errorNubefact("La comunicación con Nubefact excedió el tiempo de espera.", {
        codigo: "NUBEFACT_TIMEOUT",
      });
    }
    throw errorNubefact(`No se pudo conectar con Nubefact: ${error.message}`, {
      codigo: "NUBEFACT_CONEXION_FALLIDA",
    });
  } finally {
    clearTimeout(temporizador);
  }

  const datos = await leerRespuesta(respuesta);
  const detalle = mensajesDeError(datos);
  if (!respuesta.ok || detalle) {
    const esCliente = respuesta.status >= 400 && respuesta.status < 500;
    throw errorNubefact(detalle || `Nubefact respondió HTTP ${respuesta.status}.`, {
      status: esCliente ? 400 : 502,
      codigo: texto(datos?.codigo || datos?.code) || `NUBEFACT_HTTP_${respuesta.status}`,
      definitivo: esCliente,
    });
  }
  return datos;
}

function observacionesRespuesta(datos) {
  const notas = datos?.sunat_note;
  if (Array.isArray(notas)) return notas.map(texto).filter(Boolean);
  return texto(notas) ? [texto(notas)] : [];
}

function estadoTributarioExterno(datos) {
  const estadoComprobanteSunat = texto(
    datos?.estadoCp ?? datos?.estado_cp ?? datos?.estado_del_comprobante
  ).trim();
  const valor = [
    datos?.estado,
    datos?.status,
    datos?.estado_sunat,
    datos?.sunat_status,
    datos?.situacion,
    datos?.condicion,
  ].map(texto).filter(Boolean).join(" ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
  const activo = (campo) => [true, 1, "1", "TRUE", "SI", "SÍ"].includes(
    typeof campo === "string" ? campo.trim().toUpperCase() : campo
  );

  if (estadoComprobanteSunat === "2") return "ANULADA";

  if (
    activo(datos?.cancelada) ||
    activo(datos?.cancelado) ||
    activo(datos?.cancelada_por_sunat) ||
    activo(datos?.cancelado_por_sunat) ||
    /\bCANCELAD[AO]\b/.test(valor)
  ) return "CANCELADA";

  if (
    activo(datos?.anulada) ||
    activo(datos?.anulado) ||
    activo(datos?.anulada_por_sunat) ||
    activo(datos?.anulado_por_sunat) ||
    /\bANULAD[AO]\b|\bDAD[AO] DE BAJA\b|\bDE BAJA\b/.test(valor)
  ) return "ANULADA";

  return "";
}

function clasificarRespuestaNubefact(datos, operacion) {
  const codigo = texto(datos?.sunat_responsecode);
  const descripcion = texto(datos?.sunat_description || datos?.nota_importante);
  const soapError = texto(datos?.sunat_soap_error);
  // Nubefact devuelve el rechazo GRE 3433 dentro del detalle SOAP como un hash de Ruby.
  const rechazoRemitenteInexistente = ["generar_guia", "consultar_guia"].includes(operacion) &&
    datos?.aceptada_por_sunat !== true && (!codigo || codigo === "3433") &&
    /\bnumError["']?\s*(?:=>|:)\s*["']?3433(?=["'\s,}\]]|$)/.test(soapError);
  const observaciones = observacionesRespuesta(datos);
  const estadoFinal = estadoTributarioExterno(datos);
  let estado = estadoFinal || "ENVIANDO";
  if (!estadoFinal && rechazoRemitenteInexistente) estado = "RECHAZADA";
  else if (!estadoFinal && soapError) estado = "ERROR";
  else if (!estadoFinal && datos?.aceptada_por_sunat === true) {
    estado = observaciones.length ? "OBSERVADA" : "ACEPTADA";
  } else if (!estadoFinal && codigo && codigo !== "0") estado = "RECHAZADA";

  return {
    estado,
    codigo: codigo || (rechazoRemitenteInexistente && !estadoFinal ? "3433" : "") || (soapError ? "SOAP_ERROR" : ""),
    descripcion: soapError || descripcion || (estadoFinal
      ? `Estado confirmado por SUNAT: ${estadoFinal}.`
      : "Nubefact continúa procesando el documento."),
    observaciones,
    enlace: texto(datos?.enlace),
    enlaces: {
      pdf: texto(datos?.enlace_del_pdf),
      xml: texto(datos?.enlace_del_xml),
      cdr: texto(datos?.enlace_del_cdr),
    },
    archivos: {
      pdfZipBase64: texto(datos?.pdf_zip_base64),
      xmlZipBase64: texto(datos?.xml_zip_base64),
      cdrZipBase64: texto(datos?.cdr_zip_base64),
    },
    cadenaQr: texto(datos?.cadena_para_codigo_qr),
  };
}

async function ejecutarOperacion(payload, opciones = {}) {
  const respuesta = await solicitarNubefact(payload, opciones);
  return {
    payload,
    respuesta,
    resultado: clasificarRespuestaNubefact(respuesta, payload.operacion),
  };
}

function emitirFacturaNubefact(factura, opciones = {}) {
  const payload = mapearFacturaNubefact(factura, opciones.mapeo);
  return ejecutarOperacion(payload, opciones);
}

function consultarFacturaNubefact(numero, opciones = {}) {
  return ejecutarOperacion(mapearConsultaFacturaNubefact(numero), opciones);
}

function emitirGreTransportistaNubefact(guia, opciones = {}) {
  const payload = mapearGreTransportistaNubefact(guia, opciones.mapeo);
  return ejecutarOperacion(payload, opciones);
}

function consultarGreTransportistaNubefact(numero, opciones = {}) {
  return ejecutarOperacion(mapearConsultaGreTransportistaNubefact(numero), opciones);
}

module.exports = {
  clasificarRespuestaNubefact,
  consultarFacturaNubefact,
  consultarGreTransportistaNubefact,
  emitirFacturaNubefact,
  emitirGreTransportistaNubefact,
  solicitarNubefact,
};
