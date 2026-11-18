const crypto = require("node:crypto");
const AdmZip = require("adm-zip");
const { DOMParser } = require("@xmldom/xmldom");

const TIEMPO_MAXIMO_MS = 30_000;
const tokenCache = new Map();

async function fetchConTiempo(fetchImpl, url, opciones = {}) {
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), TIEMPO_MAXIMO_MS);
  try {
    return await fetchImpl(url, { ...opciones, signal: controlador.signal });
  } catch (error) {
    if (error?.name === "AbortError") {
      const timeout = new Error("La comunicación con SUNAT excedió el tiempo de espera.");
      timeout.codigo = "SUNAT_TIMEOUT";
      throw timeout;
    }
    throw error;
  } finally {
    clearTimeout(temporizador);
  }
}

function textoNodo(xml, nombre) {
  const patron = new RegExp(`<(?:(?:\\w+):)?${nombre}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:(?:\\w+):)?${nombre}>`, "i");
  const coincidencia = String(xml || "").match(patron);
  return coincidencia?.[1]
    ?.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .trim() || "";
}

function textosNodo(xml, nombre) {
  const patron = new RegExp(`<(?:(?:\\w+):)?${nombre}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:(?:\\w+):)?${nombre}>`, "gi");
  return [...String(xml || "").matchAll(patron)]
    .map((coincidencia) => coincidencia[1].replace(/<[^>]+>/g, "").trim())
    .filter(Boolean);
}

function nombreDocumento(ruc, tipo, numero) {
  return `${ruc}-${tipo}-${numero}`;
}

function validarXmlFirmado(xml, tipo) {
  const firmaCompleta = /<(?:[\w.-]+:)?SignatureValue(?:\s[^>]*)?>[^<\s][\s\S]*?<\/(?:[\w.-]+:)?SignatureValue>/i.test(String(xml || "")) &&
    /<(?:[\w.-]+:)?DigestValue(?:\s[^>]*)?>[^<\s][\s\S]*?<\/(?:[\w.-]+:)?DigestValue>/i.test(String(xml || "")) &&
    /<(?:[\w.-]+:)?X509Certificate(?:\s[^>]*)?>[^<\s][\s\S]*?<\/(?:[\w.-]+:)?X509Certificate>/i.test(String(xml || ""));
  if (firmaCompleta) return;
  const error = new Error(`No se enviará ${tipo}: el XML no contiene una firma digital completa (SignatureValue, DigestValue y certificado X509).`);
  error.status = 400;
  error.codigo = "SUNAT_XML_NO_FIRMADO";
  error.resultadoDefinitivo = true;
  throw error;
}

function comprimirXml(nombreXml, xml) {
  const zip = new AdmZip();
  zip.addFile(nombreXml, Buffer.from(xml, "utf8"));
  return zip.toBuffer();
}

function leerCdr(bufferZip, documentoEsperado = "") {
  const zip = new AdmZip(bufferZip);
  const entrada = zip.getEntries().find((item) => /\.xml$/i.test(item.entryName));
  if (!entrada) throw new Error("La CDR de SUNAT no contiene un XML de respuesta.");
  const xml = entrada.getData().toString("utf8");
  const erroresXml = [];
  const documento = new DOMParser({ onError: (_nivel, mensaje) => erroresXml.push(mensaje) })
    .parseFromString(xml, "application/xml");
  const raiz = documento.documentElement;
  if (erroresXml.length || !raiz || raiz.localName !== "ApplicationResponse") {
    throw new Error("La CDR no contiene un XML ApplicationResponse válido.");
  }
  const valorPorNombreLocal = (nombre) => {
    const nodos = documento.getElementsByTagName("*");
    for (let i = 0; i < nodos.length; i += 1) {
      if (nodos[i].localName === nombre) return String(nodos[i].textContent || "").trim();
    }
    return "";
  };
  const codigo = valorPorNombreLocal("ResponseCode");
  const descripcion = valorPorNombreLocal("Description");
  const referencia = valorPorNombreLocal("ReferenceID");
  const observaciones = [...documento.getElementsByTagName("*")]
    .filter((nodo) => nodo.localName === "Note")
    .map((nodo) => String(nodo.textContent || "").trim())
    .filter(Boolean);
  if (!/^\d{1,4}$/.test(codigo)) throw new Error("La CDR no contiene un código de respuesta SUNAT válido.");
  if (documentoEsperado && referencia !== documentoEsperado) {
    throw new Error(`La CDR corresponde a "${referencia || "sin referencia"}" y no al documento enviado "${documentoEsperado}".`);
  }
  return {
    codigo,
    descripcion,
    observaciones,
    estado: codigo === "0"
      ? (observaciones.length ? "OBSERVADA" : "ACEPTADA")
      : "RECHAZADA",
  };
}

async function respuestaJson(respuesta) {
  const texto = await respuesta.text();
  let contenido = {};
  try { contenido = texto ? JSON.parse(texto) : {}; } catch { contenido = { msg: texto }; }
  if (!respuesta.ok) {
    const detalle = Array.isArray(contenido.errors)
      ? contenido.errors.map((item) => `${item.codError || ""} ${item.desError || ""}`.trim()).join("; ")
      : "";
    const error = new Error(detalle || contenido.msg || `SUNAT respondió HTTP ${respuesta.status}.`);
    error.status = respuesta.status >= 500 ? 502 : 400;
    error.codigo = contenido.cod || "SUNAT_HTTP_ERROR";
    error.resultadoDefinitivo = respuesta.status < 500;
    throw error;
  }
  return contenido;
}

async function enviarFactura({ xml, numero, config, fetchImpl = global.fetch }) {
  validarXmlFirmado(xml, "la factura");
  const base = nombreDocumento(config.emisor.ruc, "01", numero);
  const nombreXml = `${base}.xml`;
  const nombreZip = `${base}.zip`;
  const zip = comprimirXml(nombreXml, xml);
  const enBeta = config.modo === "beta";
  const usuario = `${config.emisor.ruc}${enBeta ? "MODDATOS" : config.sol.usuario}`;
  const clave = enBeta ? "moddatos" : config.sol.clave;
  const escapar = (valor) => String(valor).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const sobre = `<?xml version="1.0" encoding="UTF-8"?><soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ser="http://service.sunat.gob.pe" xmlns:wsse="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd"><soapenv:Header><wsse:Security><wsse:UsernameToken><wsse:Username>${escapar(usuario)}</wsse:Username><wsse:Password>${escapar(clave)}</wsse:Password></wsse:UsernameToken></wsse:Security></soapenv:Header><soapenv:Body><ser:sendBill><fileName>${nombreZip}</fileName><contentFile>${zip.toString("base64")}</contentFile></ser:sendBill></soapenv:Body></soapenv:Envelope>`;
  const respuesta = await fetchConTiempo(fetchImpl, config.factura.endpoint, {
    method: "POST",
    headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: "urn:sendBill" },
    body: sobre,
  });
  const cuerpo = await respuesta.text();
  const falla = textoNodo(cuerpo, "faultstring") || textoNodo(cuerpo, "message");
  const aplicacion = textoNodo(cuerpo, "applicationResponse");
  if (!respuesta.ok || falla || !aplicacion) {
    const error = new Error(falla || `SUNAT no devolvió una CDR válida (HTTP ${respuesta.status}).`);
    error.status = respuesta.status >= 500 ? 502 : 400;
    error.codigo = textoNodo(cuerpo, "faultcode") || "SUNAT_SOAP_ERROR";
    error.resultadoDefinitivo = respuesta.status < 500 && (!respuesta.ok || Boolean(falla));
    throw error;
  }
  const cdrZip = Buffer.from(aplicacion, "base64");
  return {
    ...leerCdr(cdrZip, numero),
    nombreXml,
    xmlBase64: Buffer.from(xml, "utf8").toString("base64"),
    hashXml: crypto.createHash("sha256").update(xml).digest("hex"),
    resumenFirma: textoNodo(xml, "DigestValue"),
    valorFirma: textoNodo(xml, "SignatureValue"),
    cdrZipBase64: cdrZip.toString("base64"),
  };
}

function claveTokenGre(config) {
  return [config.emisor.ruc, config.sol.usuario, config.gre.clientId, config.gre.tokenEndpoint].join("|");
}

async function obtenerTokenGre(config, fetchImpl = global.fetch, { renovar = false } = {}) {
  const cacheKey = claveTokenGre(config);
  const tokenCacheado = tokenCache.get(cacheKey);
  if (!renovar && tokenCacheado && tokenCacheado.expiraEn > Date.now() + 60_000) return tokenCacheado.valor;
  const endpoint = config.gre.tokenEndpoint.replace("{client_id}", encodeURIComponent(config.gre.clientId));
  const cuerpo = new URLSearchParams({
    grant_type: "password",
    scope: "https://api-cpe.sunat.gob.pe",
    client_id: config.gre.clientId,
    client_secret: config.gre.clientSecret,
    username: `${config.emisor.ruc}${config.sol.usuario}`,
    password: config.sol.clave,
  });
  const respuesta = await fetchConTiempo(fetchImpl, endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: cuerpo,
  });
  const datos = await respuestaJson(respuesta);
  if (!datos.access_token) throw new Error("SUNAT no devolvió el token para emitir la GRE.");
  tokenCache.set(cacheKey, {
    valor: datos.access_token,
    expiraEn: Date.now() + Math.max(60, Number(datos.expires_in || 3600)) * 1000,
  });
  return datos.access_token;
}

async function fetchGreAutenticado(url, opciones, config, fetchImpl) {
  let token = await obtenerTokenGre(config, fetchImpl);
  let respuesta = await fetchConTiempo(fetchImpl, url, {
    ...opciones,
    headers: { ...(opciones.headers || {}), Authorization: `Bearer ${token}` },
  });
  if (respuesta.status === 401) {
    tokenCache.delete(claveTokenGre(config));
    token = await obtenerTokenGre(config, fetchImpl, { renovar: true });
    respuesta = await fetchConTiempo(fetchImpl, url, {
      ...opciones,
      headers: { ...(opciones.headers || {}), Authorization: `Bearer ${token}` },
    });
  }
  return respuesta;
}

async function enviarGre({ xml, numero, config, fetchImpl = global.fetch }) {
  if (config.modo !== "produccion") {
    const error = new Error("El envío de Nueva GRE por la API REST configurada solo se habilita en producción. Valide el XML localmente con SFS mientras el sistema esté en beta.");
    error.status = 409;
    error.codigo = "SUNAT_GRE_SIN_BETA";
    throw error;
  }
  validarXmlFirmado(xml, "la GRE");
  const base = nombreDocumento(config.emisor.ruc, "31", numero);
  const nombreXml = `${base}.xml`;
  const nombreZip = `${base}.zip`;
  const zip = comprimirXml(nombreXml, xml);
  const respuesta = await fetchGreAutenticado(`${config.gre.apiBase}/comprobantes/${encodeURIComponent(base)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      archivo: {
        nomArchivo: nombreZip,
        arcGreZip: zip.toString("base64"),
        hashZip: crypto.createHash("sha256").update(zip).digest("hex"),
      },
    }),
  }, config, fetchImpl);
  const datos = await respuestaJson(respuesta);
  const ticket = datos.numTicket || datos.ticket || datos.numeroTicket;
  if (!ticket) throw new Error("SUNAT recibió la GRE pero no devolvió un número de ticket.");
  return {
    estado: "ENVIANDO",
    ticket: String(ticket),
    nombreXml,
    xmlBase64: Buffer.from(xml, "utf8").toString("base64"),
    hashXml: crypto.createHash("sha256").update(xml).digest("hex"),
    resumenFirma: textoNodo(xml, "DigestValue"),
    valorFirma: textoNodo(xml, "SignatureValue"),
  };
}

async function consultarGre({ ticket, numero = "", config, fetchImpl = global.fetch }) {
  if (config.modo !== "produccion") {
    const error = new Error("La consulta de tickets de Nueva GRE por la API REST configurada solo se habilita en producción.");
    error.status = 409;
    error.codigo = "SUNAT_GRE_SIN_BETA";
    throw error;
  }
  const respuesta = await fetchGreAutenticado(`${config.gre.apiBase}/comprobantes/envios/${encodeURIComponent(ticket)}`, {
    headers: { Accept: "application/json" },
  }, config, fetchImpl);
  const datos = await respuestaJson(respuesta);
  const codigo = String(datos.codRespuesta ?? datos.codigo ?? "");
  const cdrBase64 = datos.arcCdr || datos.archivoCdr || datos.cdrZip;
  if (cdrBase64) {
    const cdrZip = Buffer.from(cdrBase64, "base64");
    return { ...leerCdr(cdrZip, numero), cdrZipBase64: cdrZip.toString("base64") };
  }
  if (["98", "EN_PROCESO"].includes(codigo.toUpperCase())) {
    return { estado: "ENVIANDO", codigo, descripcion: datos.desRespuesta || "SUNAT continúa procesando la GRE.", observaciones: [] };
  }
  return {
    estado: "ERROR",
    codigo: String(datos.error?.numError || codigo || "SIN_CDR"),
    descripcion: datos.error?.desError || datos.desRespuesta || datos.msg || "SUNAT no devolvió la CDR de la GRE.",
    observaciones: [],
  };
}

module.exports = {
  comprimirXml,
  consultarGre,
  enviarFactura,
  enviarGre,
  leerCdr,
  nombreDocumento,
  obtenerTokenGre,
  textoNodo,
};
