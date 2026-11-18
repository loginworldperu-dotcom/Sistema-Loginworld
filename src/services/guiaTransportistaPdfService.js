const fs = require("node:fs");
const path = require("node:path");
const PDFDocument = require("pdfkit");
const QRCode = require("qrcode");
const {
  cadenaQrFiscal,
  canalFiscal,
  codigoFiscal,
  esDocumentoFiscalProduccion,
} = require("./facturaFiscalService");

const AZUL = "#132238";
const AZUL_MEDIO = "#334A67";
const GRIS = "#5D6775";
const BORDE = "#D6DCE5";
const NARANJA = "#F36F21";
const SUAVE = "#F5F7FA";
const VERDE = "#15803D";

function texto(valor, predeterminado = "-") {
  const limpio = String(valor ?? "").trim();
  return limpio || predeterminado;
}

function fechaHora(valor) {
  if (!valor) return "-";
  return new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "America/Lima",
  }).format(new Date(valor));
}

function fecha(valor) {
  if (!valor) return "-";
  return new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Lima",
  }).format(new Date(valor));
}

function caja(doc, x, y, ancho, alto, opciones = {}) {
  doc
    .roundedRect(x, y, ancho, alto, opciones.radio ?? 5)
    .lineWidth(opciones.linea ?? 0.7)
    .fillAndStroke(opciones.fondo || "#FFFFFF", opciones.borde || BORDE);
}

function tituloSeccion(doc, numero, titulo, x, y, ancho) {
  doc.roundedRect(x, y, 19, 15, 4).fill(NARANJA);
  doc
    .font("Helvetica-Bold")
    .fontSize(6.5)
    .fillColor("#FFFFFF")
    .text(String(numero).padStart(2, "0"), x, y + 4, { width: 19, align: "center" });
  doc
    .font("Helvetica-Bold")
    .fontSize(7.5)
    .fillColor(AZUL)
    .text(titulo.toUpperCase(), x + 27, y + 4, { width: ancho - 27 });
}

function etiquetaValor(doc, etiqueta, valor, x, y, ancho, opciones = {}) {
  doc
    .font("Helvetica-Bold")
    .fontSize(opciones.etiquetaTamano || 5.8)
    .fillColor(GRIS)
    .text(etiqueta.toUpperCase(), x, y, {
      width: ancho,
      height: opciones.etiquetaAlto || 8,
      ellipsis: true,
    });
  doc
    .font(opciones.negrita ? "Helvetica-Bold" : "Helvetica")
    .fontSize(opciones.valorTamano || 7.2)
    .fillColor(opciones.valorColor || AZUL)
    .text(texto(valor, opciones.permitirVacio ? "" : "-"), x, y + 9, {
      width: ancho,
      height: opciones.valorAlto || 18,
      lineGap: 1,
      ellipsis: true,
    });
}

function persona(valor = {}) {
  const razonSocial = texto(valor.razon_social, "");
  const documento = texto(valor.ruc, "");
  if (!razonSocial && !documento) return "-";
  return [razonSocial, documento ? `RUC ${documento}` : ""].filter(Boolean).join(" - ");
}

function indicador(valor) {
  return valor ? "SÍ" : "NO";
}

function contenidoQrGuia(grt) {
  const [serie = "", correlativo = ""] = String(grt.numero || "").split("-");
  return [grt.emisor?.ruc, "31", serie, correlativo]
    .map((valor) => String(valor ?? ""))
    .join("|") + "|";
}

function estadoRepresentacion(grt) {
  const respondida = ["ACEPTADA", "OBSERVADA"].includes(grt.estado);
  const canal = canalFiscal(grt);
  const aceptadaSunat = esDocumentoFiscalProduccion(grt);
  const aceptadaBeta = respondida && canal.modo && canal.modo !== "produccion";
  if (aceptadaSunat) {
    return {
      aceptadaSunat,
      aceptadaBeta,
      leyenda: "GRE ELECTRÓNICA ACEPTADA POR SUNAT",
      detalle: `Representación impresa aceptada por SUNAT mediante ${canal.proveedor === "nubefact" ? "Nubefact" : "conexión directa"}. Estado: ${grt.estado}. Código CDR: ${texto(codigoFiscal(grt), "0")}.`,
      color: VERDE,
    };
  }
  if (aceptadaBeta) {
    return {
      aceptadaSunat,
      aceptadaBeta,
      leyenda: canal.proveedor === "nubefact" ? "ACEPTADA EN DEMO NUBEFACT - SIN VALIDEZ TRIBUTARIA" : "ACEPTADA EN BETA - SIN VALIDEZ TRIBUTARIA",
      detalle: `Respuesta recibida en ambiente ${canal.modo}. Esta guía no sustenta el traslado de bienes.`,
      color: NARANJA,
    };
  }
  return {
    aceptadaSunat,
    aceptadaBeta,
    leyenda: "BORRADOR - SIN VALIDEZ TRIBUTARIA",
    detalle: "Borrador pendiente de firma, envío y aceptación por SUNAT. No sustenta el traslado de bienes.",
    color: NARANJA,
  };
}

async function generarGuiaTransportistaPdf(guia, destino) {
  const grt = guia.transportista || {};
  const remitenteRegistrado = guia.remitente || {};
  const carga = grt.carga || {};
  const traslado = grt.traslado || {};
  const vehiculo = grt.vehiculo || {};
  const conductor = grt.conductor || {};
  const estado = estadoRepresentacion(grt);
  const subcontratador = grt.subcontratador || remitenteRegistrado.subcontratador || {};
  const pagador = grt.pagador || remitenteRegistrado.pagador || {};
  const observaciones = [...new Set(texto(grt.observaciones || grt.observacion_adicional, "")
    .split(/\s*\|\s*/).map((valor) => valor.trim()).filter(Boolean))].join(" | ");
  const qr = estado.aceptadaSunat
    ? await QRCode.toBuffer(cadenaQrFiscal(grt) || contenidoQrGuia(grt), {
      type: "png",
      errorCorrectionLevel: "M",
      margin: 1,
      width: 140,
    })
    : null;

  const doc = new PDFDocument({
    size: "LETTER",
    margins: { top: 24, right: 36, bottom: 22, left: 36 },
    info: {
      Title: `GRE Transportista ${grt.numero}`,
      Author: texto(grt.emisor?.razon_social, "LOGIN WORLD"),
      Subject: estado.aceptadaSunat
        ? "Representación impresa de GRE Transportista aceptada por SUNAT"
        : "Representación impresa de GRE Transportista sin validez tributaria",
    },
  });

  doc.pipe(destino);

  const izquierda = 36;
  const ancho = doc.page.width - 72;
  const logoPath = path.join(__dirname, "../../public/img/logo-empresa.png");

  if (!estado.aceptadaSunat) {
    doc.save();
    doc.rotate(-33, { origin: [doc.page.width / 2, 405] });
    doc
      .font("Helvetica-Bold")
      .fontSize(34)
      .fillColor("#E9EDF2")
      .opacity(0.52)
      .text(
        estado.aceptadaBeta ? estado.leyenda : "BORRADOR - PENDIENTE DE SUNAT",
        10,
        386,
        { width: doc.page.width - 20, align: "center" }
      );
    doc.restore();
    doc.opacity(1);
  }

  if (fs.existsSync(logoPath)) {
    doc.image(logoPath, izquierda, 28, { fit: [96, 42] });
  }
  doc
    .font("Helvetica-Bold")
    .fontSize(9.4)
    .fillColor(AZUL)
    .text(texto(grt.emisor?.razon_social), izquierda, 76, { width: 305 });
  doc
    .font("Helvetica")
    .fontSize(6.5)
    .fillColor(GRIS)
    .text(texto(grt.emisor?.direccion), izquierda, 90, {
      width: 305,
      height: 24,
      lineGap: 1,
      ellipsis: true,
    });

  caja(doc, 326, 30, 42, 42, { fondo: SUAVE, radio: 4 });
  if (qr) {
    doc.image(qr, 329, 33, { fit: [36, 36] });
  } else {
    doc.font("Helvetica-Bold").fontSize(5.2).fillColor(GRIS)
      .text("QR FISCAL", 328, 42, { width: 38, align: "center" });
    doc.font("Helvetica-Bold").fontSize(4.9).fillColor(AZUL)
      .text("PEND.", 328, 56, { width: 38, align: "center" });
  }

  const documentoX = 380;
  caja(doc, documentoX, 27, 196, 91, { fondo: "#FFF8F3", borde: NARANJA, linea: 1.2, radio: 7 });
  doc.font("Helvetica-Bold").fontSize(7).fillColor(GRIS)
    .text(`RUC ${texto(grt.emisor?.ruc)}`, documentoX + 10, 38, { width: 176, align: "center" });
  doc.font("Helvetica-Bold").fontSize(8.5).fillColor(NARANJA)
    .text("GUÍA DE REMISIÓN ELECTRÓNICA", documentoX + 10, 54, { width: 176, align: "center" });
  doc.font("Helvetica-Bold").fontSize(8.4).fillColor(AZUL)
    .text("TRANSPORTISTA", documentoX + 10, 70, { width: 176, align: "center" });
  doc.font("Helvetica-Bold").fontSize(10.2).fillColor(AZUL)
    .text(texto(grt.numero), documentoX + 10, 88, { width: 176, align: "center" });
  doc.font("Helvetica-Bold").fontSize(4.8).fillColor(AZUL_MEDIO)
    .text("FORMATO DE REPRESENTACIÓN IMPRESA V2", documentoX + 10, 105, { width: 176, align: "center" });

  doc.roundedRect(izquierda, 126, ancho, 17, 4).fill(estado.color);
  doc.font("Helvetica-Bold").fontSize(6.8).fillColor("#FFFFFF")
    .text(estado.leyenda, izquierda + 8, 131, { width: ancho - 16, align: "center" });

  caja(doc, izquierda, 151, ancho, 64, { fondo: "#FFFFFF" });
  tituloSeccion(doc, 1, "Identificación del traslado", 48, 160, ancho - 24);
  etiquetaValor(doc, "Emisión", fechaHora(grt.fecha_emision), 48, 181, 103, { negrita: true });
  etiquetaValor(doc, "Inicio del traslado", fecha(grt.fecha_inicio_traslado), 161, 181, 96);
  etiquetaValor(doc, "Motivo", remitenteRegistrado.motivo_traslado, 267, 181, 92);
  etiquetaValor(doc, "Modalidad", remitenteRegistrado.modalidad_traslado, 369, 181, 80);
  etiquetaValor(doc, "Orden de servicio", guia.numero_orden_servicio || grt.numero_orden_servicio, 459, 181, 99, { negrita: true });

  caja(doc, izquierda, 222, ancho, 82, { fondo: SUAVE });
  tituloSeccion(doc, 2, "Ruta declarada", 48, 231, ancho - 24);
  etiquetaValor(doc, "Punto de partida", grt.punto_partida, 48, 252, 244, { valorTamano: 6.8, valorAlto: 20 });
  etiquetaValor(doc, "Punto de llegada", grt.punto_llegada, 306, 252, 252, { valorTamano: 6.8, valorAlto: 20 });
  etiquetaValor(doc, "Ubigeo de partida", grt.punto_partida_ubigeo, 48, 281, 110, { negrita: true });
  etiquetaValor(doc, "Código local", grt.punto_partida_codigo_local, 168, 281, 80);
  etiquetaValor(doc, "Ubigeo de llegada", grt.punto_llegada_ubigeo, 306, 281, 110, { negrita: true });
  etiquetaValor(doc, "Código local", grt.punto_llegada_codigo_local, 426, 281, 80);

  caja(doc, izquierda, 311, ancho, 109, { fondo: "#FFFFFF" });
  tituloSeccion(doc, 3, "Participantes y documentos vinculados", 48, 320, ancho - 24);
  etiquetaValor(doc, "Remitente", persona(grt.remitente), 48, 341, 244, { negrita: true });
  etiquetaValor(doc, "Destinatario", persona(grt.destinatario), 306, 341, 252, { negrita: true });
  etiquetaValor(doc, "Dirección del remitente", grt.remitente?.direccion, 48, 369, 244, { valorTamano: 6.7 });
  etiquetaValor(doc, "Dirección del destinatario", grt.destinatario?.direccion, 306, 369, 252, { valorTamano: 6.7 });
  etiquetaValor(doc, "GRE del remitente", grt.guia_remitente_numero || remitenteRegistrado.numero, 48, 397, 124, { negrita: true });
  etiquetaValor(doc, "Documento relacionado", [remitenteRegistrado.documento_relacionado_tipo, remitenteRegistrado.documento_relacionado_numero].filter(Boolean).join(" "), 182, 397, 160);
  etiquetaValor(doc, "Pagador del flete", String(traslado.pagador_flete || "-").replaceAll("_", " "), 352, 397, 206, { negrita: true });

  caja(doc, izquierda, 427, ancho, 80, { fondo: SUAVE });
  tituloSeccion(doc, 4, "Bienes por transportar", 48, 436, ancho - 24);
  const hayDetalleCarga = Boolean(carga.descripcion || Number(carga.peso_bruto) || Number(carga.cantidad));
  etiquetaValor(doc, "Descripción", hayDetalleCarga ? carga.descripcion : "Sin detalle proporcionado", 48, 457, 246, { valorTamano: 6.8 });
  etiquetaValor(doc, "Cantidad", hayDetalleCarga ? carga.cantidad : "", 304, 457, 55, { negrita: true });
  etiquetaValor(doc, "Unidad", hayDetalleCarga ? carga.unidad_medida : "", 369, 457, 68);
  etiquetaValor(doc, "Peso bruto", hayDetalleCarga && Number(carga.peso_bruto) ? Number(carga.peso_bruto).toFixed(3) : "", 447, 457, 70, { negrita: true });
  etiquetaValor(doc, "U. peso", hayDetalleCarga ? carga.unidad_peso : "", 527, 457, 31);
  etiquetaValor(doc, "Contenedor", carga.contenedor_numero, 48, 485, 150, { negrita: true });
  etiquetaValor(doc, "Precinto", carga.precinto_numero, 208, 485, 134);

  caja(doc, izquierda, 514, ancho, 76, { fondo: "#FFFFFF" });
  tituloSeccion(doc, 5, "Condiciones del traslado", 48, 523, ancho - 24);
  etiquetaValor(doc, "Transbordo", indicador(traslado.transbordo_programado), 48, 544, 73, { negrita: true });
  etiquetaValor(doc, "Retorno vehículo vacío", indicador(traslado.retorno_vehiculo_vacio), 131, 544, 96, { negrita: true });
  etiquetaValor(doc, "Retorno envases vacíos", indicador(traslado.retorno_envases_vacios), 237, 544, 96, { negrita: true });
  etiquetaValor(doc, "Transporte subcontratado", indicador(traslado.transporte_subcontratado), 343, 544, 105, { negrita: true });
  etiquetaValor(doc, "Subcontratador", persona(subcontratador), 458, 544, 100, { valorTamano: 6.3 });
  etiquetaValor(doc, "Tercero pagador", persona(pagador), 48, 568, 510, { valorTamano: 6.8 });

  caja(doc, izquierda, 597, 264, 76, { fondo: SUAVE });
  tituloSeccion(doc, 6, "Vehículo", 48, 606, 240);
  etiquetaValor(doc, "Placa principal", vehiculo.placa_principal, 48, 627, 72, { negrita: true });
  etiquetaValor(doc, "Placa secundaria", vehiculo.placa_secundaria, 130, 627, 76);
  etiquetaValor(doc, "Registro MTC", vehiculo.registro_mtc, 216, 627, 72);
  etiquetaValor(doc, "Tipo / marca / modelo", [vehiculo.tipo, vehiculo.marca, vehiculo.modelo].filter(Boolean).join(" / "), 48, 651, 240, { valorTamano: 6.5 });

  caja(doc, 314, 597, 262, 76, { fondo: SUAVE });
  tituloSeccion(doc, 7, "Conductor", 326, 606, 238);
  etiquetaValor(doc, "Nombre", conductor.nombre || [conductor.nombres, conductor.apellidos].filter(Boolean).join(" "), 326, 627, 238, { negrita: true });
  etiquetaValor(doc, "Documento", conductor.documento, 326, 651, 100);
  etiquetaValor(doc, "Licencia", conductor.licencia, 438, 651, 126);

  caja(doc, izquierda, 680, ancho, 45, { fondo: "#FFF8F3", borde: "#F3C5A8" });
  etiquetaValor(doc, "Observaciones", observaciones, 48, 689, 510, {
    valorTamano: 6.8,
    negrita: true,
    permitirVacio: true,
    valorAlto: 23,
  });

  doc.font("Helvetica").fontSize(5.8).fillColor(GRIS)
    .text(estado.detalle, izquierda, 738, { width: ancho, align: "center" });
  doc.font("Helvetica-Bold").fontSize(5.9).fillColor(AZUL_MEDIO)
    .text("Documento generado por el sistema Login World · formato visual V2", izquierda, 752, {
      width: ancho,
      align: "center",
    });

  doc.end();
  return doc;
}

module.exports = { contenidoQrGuia, generarGuiaTransportistaPdf };
