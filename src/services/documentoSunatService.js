// ================================================================
// DOCUMENTOS EMITIDOS EN SUNAT (carga de archivos)
// ----------------------------------------------------------------
// Guías de remisión y facturas emitidas fuera del sistema (portal SOL
// de SUNAT u otro emisor) que se adjuntan al servicio de su cotización.
// Las funciones de este archivo son puras: validan los datos y archivos
// recibidos y devuelven el contenido listo para guardar.
// ================================================================

const crypto = require("node:crypto");
const { DOMParser } = require("@xmldom/xmldom");
const { validarRuc } = require("./sunatService");
const { PERMISOS, ROLES, tienePermiso } = require("./authService");

const TIPOS = Object.freeze({
  FACTURA: "FACTURA",
  GRE_TRANSPORTISTA: "GRE_TRANSPORTISTA",
  GRE_REMITENTE: "GRE_REMITENTE",
});
const TIPOS_GUIA = Object.freeze([TIPOS.GRE_TRANSPORTISTA, TIPOS.GRE_REMITENTE]);
const NOMBRES_TIPO = Object.freeze({
  FACTURA: "Factura",
  GRE_TRANSPORTISTA: "Guía de remisión transportista",
  GRE_REMITENTE: "Guía de remisión remitente",
});
const MONEDAS = Object.freeze(["PEN", "USD"]);
const MAX_PDF = 5 * 1024 * 1024;
const MAX_XML = 2 * 1024 * 1024;
// Mismo criterio de visibilidad que la pestaña de guías del expediente.
const ROLES_GUIAS = Object.freeze([ROLES.ADMIN, ROLES.DEVELOPER, ROLES.JEFE_OPERACIONES]);

// Factura: F (emisor electrónico propio) o E (portal SOL).
// Guía: T (remitente), V (transportista) o E (portal SOL, p. ej. EG01).
const SERIE_VALIDA = Object.freeze({
  FACTURA: /^[FE][A-Z0-9]{3}$/,
  GRE_TRANSPORTISTA: /^[VTE][A-Z0-9]{3}$/,
  GRE_REMITENTE: /^[TVE][A-Z0-9]{3}$/,
});
// Catálogo 01 de SUNAT para validar el XML con el tipo seleccionado.
const CODIGO_XML = Object.freeze({ FACTURA: "01", GRE_REMITENTE: "09", GRE_TRANSPORTISTA: "31" });

function fallo(status, mensaje) {
  return Object.assign(new Error(mensaje), { status });
}

function texto(valor) {
  if (typeof valor === "number") return String(valor);
  return typeof valor === "string" ? valor.trim() : "";
}

function hoyLima(ahora = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

function esGuia(tipo) {
  return TIPOS_GUIA.includes(tipo);
}

function rolDe(usuario) {
  return String(usuario?.rol || "").toUpperCase();
}

function puedeVer(usuario, tipo) {
  if (esGuia(tipo)) return ROLES_GUIAS.includes(rolDe(usuario)) && tienePermiso(rolDe(usuario), PERMISOS.GUIAS_VER);
  return tienePermiso(rolDe(usuario), PERMISOS.FACTURACION_VER);
}

function puedeGestionar(usuario, tipo) {
  if (esGuia(tipo)) return ROLES_GUIAS.includes(rolDe(usuario)) && tienePermiso(rolDe(usuario), PERMISOS.GUIAS_GESTIONAR);
  return tienePermiso(rolDe(usuario), PERMISOS.FACTURACION_GESTIONAR);
}

function normalizarCorrelativo(valor) {
  const limpio = texto(valor);
  if (!/^\d{1,8}$/.test(limpio) || Number(limpio) < 1) return "";
  return String(Number(limpio));
}

// Acepta "F001-123", "F001-00000123" o "f001 - 123".
function separarNumero(valor) {
  const coincidencia = texto(valor).toUpperCase().match(/^([A-Z0-9]{4})\s*-\s*(\d{1,8})$/);
  if (!coincidencia) return null;
  const correlativo = normalizarCorrelativo(coincidencia[2]);
  return correlativo ? { serie: coincidencia[1], correlativo, numero: `${coincidencia[1]}-${correlativo}` } : null;
}

function nombreSeguro(nombre, respaldo, extension) {
  const base = String(nombre || respaldo).split(/[\\/]/).pop()
    .replace(/[\x00-\x1f\x7f"<>:|?*]/g, "_").slice(0, 110).replace(/\.[^.]*$/, "") || respaldo;
  return `${base}.${extension}`;
}

function decodificarBase64(archivo, maximo, etiqueta) {
  if (!archivo || typeof archivo.base64 !== "string" || !/^[A-Za-z0-9+/]*={0,2}$/.test(archivo.base64)
    || archivo.base64.length > Math.ceil(maximo / 3) * 4 + 4) {
    throw fallo(400, `El archivo ${etiqueta} no es válido o supera el tamaño permitido.`);
  }
  const datos = Buffer.from(archivo.base64, "base64");
  if (!datos.length || datos.length > maximo || datos.toString("base64") !== archivo.base64) {
    throw fallo(400, `El archivo ${etiqueta} no es válido o supera el tamaño permitido.`);
  }
  return datos;
}

function validarPdf(archivo) {
  if (!archivo) throw fallo(400, "Adjunte el PDF del documento emitido en SUNAT.");
  const datos = decodificarBase64(archivo, MAX_PDF, "PDF");
  if (datos.subarray(0, 5).toString("latin1") !== "%PDF-") throw fallo(400, "El archivo principal debe ser un PDF.");
  return {
    archivo_pdf: datos,
    pdf_nombre: nombreSeguro(archivo.nombre, "documento", "pdf"),
    pdf_tamano: datos.length,
    pdf_sha256: crypto.createHash("sha256").update(datos).digest("hex"),
  };
}

function hijo(nodo, nombre) {
  if (!nodo) return null;
  for (let actual = nodo.firstChild; actual; actual = actual.nextSibling) {
    if (actual.nodeType === 1 && actual.localName === nombre) return actual;
  }
  return null;
}

function ruta(nodo, ...nombres) {
  return nombres.reduce((actual, nombre) => hijo(actual, nombre), nodo);
}

function contenido(nodo) {
  return texto(nodo?.textContent);
}

// Lee los datos básicos de un XML UBL 2.1 (factura o GRE) de SUNAT.
function leerXmlSunat(xml) {
  const limpio = String(xml || "").replace(/^﻿/, "").trim();
  if (!limpio.startsWith("<")) throw fallo(400, "El XML adjunto no es válido.");
  if (/<!DOCTYPE|<!ENTITY/i.test(limpio)) throw fallo(400, "El XML adjunto contiene declaraciones no permitidas.");
  let documento;
  try {
    const errores = [];
    documento = new DOMParser({ onError: (nivel, mensaje) => { if (nivel !== "warning") errores.push(mensaje); } })
      .parseFromString(limpio, "text/xml");
    if (errores.length) throw new Error(errores[0]);
  } catch {
    throw fallo(400, "El XML adjunto no se pudo leer. Descárguelo nuevamente desde SUNAT.");
  }
  const raiz = documento?.documentElement;
  if (!raiz || !["Invoice", "DespatchAdvice"].includes(raiz.localName)) {
    throw fallo(400, "El XML debe ser una factura (Invoice) o una guía de remisión (DespatchAdvice) en formato UBL.");
  }
  const esFactura = raiz.localName === "Invoice";
  const proveedor = esFactura ? "AccountingSupplierParty" : "DespatchSupplierParty";
  const total = esFactura ? contenido(ruta(raiz, "LegalMonetaryTotal", "PayableAmount")) : "";
  const montoNodo = esFactura ? ruta(raiz, "LegalMonetaryTotal", "PayableAmount") : null;
  return {
    raiz: raiz.localName,
    codigo: contenido(hijo(raiz, esFactura ? "InvoiceTypeCode" : "DespatchAdviceTypeCode")),
    numero: separarNumero(contenido(hijo(raiz, "ID")))?.numero || "",
    fecha_emision: contenido(hijo(raiz, "IssueDate")),
    emisor_ruc: contenido(ruta(raiz, proveedor, "Party", "PartyIdentification", "ID"))
      || contenido(ruta(raiz, proveedor, "CustomerAssignedAccountID")),
    emisor_razon_social: contenido(ruta(raiz, proveedor, "Party", "PartyLegalEntity", "RegistrationName")),
    moneda: texto(montoNodo?.getAttribute?.("currencyID")) || contenido(hijo(raiz, "DocumentCurrencyCode")),
    total: total === "" ? null : Number(total),
  };
}

function validarXml(archivo, datos) {
  if (!archivo) return { xml_verificado: false };
  const contenidoXml = decodificarBase64(archivo, MAX_XML, "XML");
  const xml = leerXmlSunat(contenidoXml.toString("utf8"));
  const diferencias = [];
  if (xml.codigo && xml.codigo !== CODIGO_XML[datos.tipo]) diferencias.push(`el XML corresponde a otro tipo de documento (código ${xml.codigo})`);
  if (xml.numero !== datos.numero) diferencias.push(`el número del XML es ${xml.numero || "desconocido"}`);
  if (xml.emisor_ruc && xml.emisor_ruc !== datos.emisor.ruc) diferencias.push(`el RUC emisor del XML es ${xml.emisor_ruc}`);
  if (xml.fecha_emision && xml.fecha_emision !== datos.fecha_emision) diferencias.push(`la fecha de emisión del XML es ${xml.fecha_emision}`);
  if (datos.tipo === TIPOS.FACTURA && xml.total !== null && Math.abs(xml.total - datos.total) > 0.009) diferencias.push(`el total del XML es ${xml.total.toFixed(2)}`);
  if (datos.tipo === TIPOS.FACTURA && xml.moneda && xml.moneda !== datos.moneda) diferencias.push(`la moneda del XML es ${xml.moneda}`);
  if (diferencias.length) throw fallo(400, `El XML no coincide con los datos ingresados: ${diferencias.join("; ")}.`);
  return {
    archivo_xml: contenidoXml,
    xml_nombre: nombreSeguro(archivo.nombre, datos.numero, "xml"),
    xml_tamano: contenidoXml.length,
    xml_sha256: crypto.createHash("sha256").update(contenidoXml).digest("hex"),
    xml_verificado: true,
    emisor_razon_social_xml: xml.emisor_razon_social,
  };
}

function validarFechaEmision(valor, ahora = new Date()) {
  const fecha = texto(valor);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw fallo(400, "La fecha de emisión debe tener el formato AAAA-MM-DD.");
  const fechaDate = new Date(`${fecha}T12:00:00Z`);
  if (Number.isNaN(fechaDate.getTime()) || fechaDate.toISOString().slice(0, 10) !== fecha) throw fallo(400, "La fecha de emisión no es válida.");
  if (fecha > hoyLima(ahora)) throw fallo(400, "La fecha de emisión no puede estar en el futuro.");
  if (fecha < "2010-01-01") throw fallo(400, "La fecha de emisión no es válida.");
  return fecha;
}

// Devuelve los campos del documento listos para crear el registro.
function construirDocumentoSunat(entrada = {}, ahora = new Date()) {
  const tipo = texto(entrada.tipo).toUpperCase();
  if (!Object.values(TIPOS).includes(tipo)) throw fallo(400, "Seleccione si el documento es factura, guía remitente o guía transportista.");

  const serie = texto(entrada.serie).toUpperCase();
  if (!SERIE_VALIDA[tipo].test(serie)) {
    throw fallo(400, tipo === TIPOS.FACTURA
      ? "La serie de la factura debe tener 4 caracteres y empezar con F o E (por ejemplo, E001)."
      : "La serie de la guía debe tener 4 caracteres y empezar con T, V o E (por ejemplo, EG01 o V001).");
  }
  const correlativo = normalizarCorrelativo(entrada.correlativo);
  if (!correlativo) throw fallo(400, "El correlativo debe ser un número de 1 a 8 dígitos.");

  const ruc = texto(entrada.emisor_ruc);
  if (!validarRuc(ruc)) throw fallo(400, "El RUC del emisor no es válido.");
  const razonSocial = texto(entrada.emisor_razon_social).slice(0, 200);

  const datos = {
    tipo,
    serie,
    correlativo,
    numero: `${serie}-${correlativo}`,
    fecha_emision: validarFechaEmision(entrada.fecha_emision, ahora),
    emisor: { ruc, razon_social: razonSocial },
    observaciones: texto(entrada.observaciones).slice(0, 500),
  };

  if (tipo === TIPOS.FACTURA) {
    const moneda = texto(entrada.moneda || "PEN").toUpperCase();
    if (!MONEDAS.includes(moneda)) throw fallo(400, "La moneda debe ser PEN o USD.");
    const total = Number(entrada.total);
    if (!Number.isFinite(total) || total <= 0 || total > 99_999_999.99) throw fallo(400, "Indique el importe total de la factura.");
    datos.moneda = moneda;
    datos.total = Math.round(total * 100) / 100;
  }

  const pdf = validarPdf(entrada.pdf);
  const { emisor_razon_social_xml: razonXml, ...xml } = validarXml(entrada.xml, datos);
  if (!datos.emisor.razon_social && razonXml) datos.emisor.razon_social = razonXml.slice(0, 200);
  return { ...datos, ...pdf, ...xml };
}

function validarMotivo(motivo) {
  const limpio = texto(motivo);
  if (limpio.length < 5 || limpio.length > 500) throw fallo(400, "Indique un motivo de entre 5 y 500 caracteres.");
  return limpio;
}

// Forma pública del registro (sin archivos binarios).
function documentoParaExpediente(doc, usuario) {
  return {
    id: String(doc._id),
    tipo: doc.tipo,
    tipo_nombre: NOMBRES_TIPO[doc.tipo] || doc.tipo,
    numero: doc.numero,
    fecha_emision: doc.fecha_emision,
    emisor: { ruc: doc.emisor?.ruc || "", razon_social: doc.emisor?.razon_social || "" },
    moneda: doc.moneda || "",
    total: doc.tipo === TIPOS.FACTURA ? Number(doc.total || 0) : null,
    observaciones: doc.observaciones || "",
    pdf: { nombre: doc.pdf_nombre || "", tamano: Number(doc.pdf_tamano || 0) },
    xml: doc.xml_nombre ? { nombre: doc.xml_nombre, tamano: Number(doc.xml_tamano || 0), verificado: Boolean(doc.xml_verificado) } : null,
    registrado_por: doc.registrado_por && typeof doc.registrado_por === "object" ? doc.registrado_por.nombre || doc.registrado_por.email || "" : "",
    registrado_en: doc.createdAt || null,
    retirado: Boolean(doc.retirado),
    retiro: doc.retirado ? { fecha: doc.retiro?.fecha || null, motivo: doc.retiro?.motivo || "" } : null,
    puede_retirar: !doc.retirado && puedeGestionar(usuario, doc.tipo),
  };
}

module.exports = {
  TIPOS,
  TIPOS_GUIA,
  NOMBRES_TIPO,
  MAX_PDF,
  MAX_XML,
  construirDocumentoSunat,
  documentoParaExpediente,
  esGuia,
  leerXmlSunat,
  puedeGestionar,
  puedeVer,
  separarNumero,
  validarMotivo,
};
