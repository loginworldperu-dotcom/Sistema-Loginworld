const crypto = require("node:crypto");

const ESTADOS_ENVIABLES_NUBEFACT = ["SIMULADA", "BORRADOR", "ERROR"];
const ESTADOS_FINALES_NUBEFACT = ["ACEPTADA", "OBSERVADA", "RECHAZADA", "ANULADA", "CANCELADA"];

function texto(valor) {
  return String(valor ?? "").trim();
}

function crearIntentoNubefact({ config, payload, fecha = new Date() }) {
  return {
    modo: config.modo,
    operacion: texto(payload?.operacion),
    documento: [payload?.serie, payload?.numero].filter((valor) => valor !== undefined).join("-"),
    hash_payload: crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex"),
    estado: "ENVIANDO",
    iniciado_en: fecha,
  };
}

function aplicarResultadoNubefact(destino, resultado, config, fecha = new Date()) {
  destino.modo = config.modo;
  destino.codigo = texto(resultado.codigo);
  destino.descripcion = texto(resultado.descripcion);
  destino.observaciones = Array.isArray(resultado.observaciones)
    ? resultado.observaciones.map(texto).filter(Boolean)
    : [];
  if (texto(resultado.enlace)) destino.enlace = texto(resultado.enlace);
  destino.enlaces ||= {};
  for (const tipo of ["pdf", "xml", "cdr"]) {
    const enlace = texto(resultado.enlaces?.[tipo]);
    if (enlace) destino.enlaces[tipo] = enlace;
  }
  if (texto(resultado.cadenaQr)) destino.cadena_qr = texto(resultado.cadenaQr);
  destino.respondido_en = fecha;
  destino.archivos = destino.archivos || {};
  if (texto(resultado.archivos?.pdfZipBase64)) {
    destino.archivos.pdf_zip_base64 = texto(resultado.archivos.pdfZipBase64);
  }
  if (texto(resultado.archivos?.xmlZipBase64)) {
    destino.archivos.xml_zip_base64 = texto(resultado.archivos.xmlZipBase64);
  }
  if (texto(resultado.archivos?.cdrZipBase64)) {
    destino.archivos.cdr_zip_base64 = texto(resultado.archivos.cdrZipBase64);
  }

  const ultimo = destino.intentos?.[destino.intentos.length - 1];
  if (ultimo) {
    ultimo.estado = resultado.estado;
    ultimo.codigo = destino.codigo;
    ultimo.descripcion = destino.descripcion;
    ultimo.respondido_en = fecha;
  }
  return destino;
}

function aplicarConsultaNubefact(documento, resultado, config) {
  const nubefact = documento.nubefact;
  if (ESTADOS_FINALES_NUBEFACT.includes(documento.estado) &&
      ["ENVIANDO", "ERROR"].includes(resultado.estado)) {
    return {
      estado: documento.estado,
      codigo: nubefact.codigo,
      descripcion: nubefact.descripcion,
      observaciones: nubefact.observaciones,
      enlace: nubefact.enlace,
      enlaces: nubefact.enlaces,
    };
  }
  documento.estado = resultado.estado;
  aplicarResultadoNubefact(nubefact, resultado, config);
  return { ...resultado, enlace: nubefact.enlace, enlaces: nubefact.enlaces };
}

function aplicarErrorNubefact(destino, error) {
  const estado = error?.resultadoDefinitivo ? "ERROR" : "INCIERTO";
  destino.codigo = texto(error?.codigo) || "NUBEFACT_ENVIO_FALLIDO";
  destino.descripcion = error?.resultadoDefinitivo
    ? texto(error?.message)
    : `No se pudo confirmar la respuesta de Nubefact: ${texto(error?.message)}. Consulte el estado antes de reintentar.`;
  const ultimo = destino.intentos?.[destino.intentos.length - 1];
  if (ultimo) {
    ultimo.estado = estado;
    ultimo.codigo = destino.codigo;
    ultimo.descripcion = destino.descripcion;
  }
  return estado;
}

function resultadoPublicoNubefact(resultado, modo) {
  return {
    estado: resultado.estado,
    codigo: texto(resultado.codigo),
    descripcion: texto(resultado.descripcion),
    observaciones: resultado.observaciones || [],
    enlace: texto(resultado.enlace),
    enlaces: {
      pdf: texto(resultado.enlaces?.pdf),
      xml: texto(resultado.enlaces?.xml),
      cdr: texto(resultado.enlaces?.cdr),
    },
    modo,
  };
}

function resolverArtefactoNubefact(nubefact, tipo, numero) {
  const definiciones = {
    pdf: { campo: "pdf_zip_base64", enlace: "pdf", sufijo: "PDF", extension: "zip" },
    xml: { campo: "xml_zip_base64", enlace: "xml", sufijo: "XML", extension: "zip" },
    cdr: { campo: "cdr_zip_base64", enlace: "cdr", sufijo: "CDR", extension: "zip" },
  };
  const definicion = definiciones[tipo];
  if (!definicion) return null;
  const base64 = texto(nubefact?.archivos?.[definicion.campo]);
  if (base64 && /^[A-Za-z0-9+/]*={0,2}$/.test(base64)) {
    const buffer = Buffer.from(base64, "base64");
    if (buffer.length && buffer.toString("base64") === base64) {
      return {
        buffer,
        contentType: "application/zip",
        nombre: `${texto(numero) || "documento"}-${definicion.sufijo}.${definicion.extension}`,
      };
    }
  }
  const enlace = texto(nubefact?.enlaces?.[definicion.enlace]);
  if (!enlace) return null;
  try {
    const url = new URL(enlace);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return { enlace: url.toString() };
  } catch {
    return null;
  }
}

module.exports = {
  ESTADOS_ENVIABLES_NUBEFACT,
  aplicarConsultaNubefact,
  aplicarErrorNubefact,
  aplicarResultadoNubefact,
  crearIntentoNubefact,
  resolverArtefactoNubefact,
  resultadoPublicoNubefact,
};
