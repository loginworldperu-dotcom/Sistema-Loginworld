const fs = require("node:fs");
const path = require("node:path");
const PDFDocument = require("pdfkit");
const QRCode = require("qrcode");
const { cuentaDetraccionEmisor } = require("./sunatConfigService");
const {
  cadenaQrFiscal,
  canalFiscal,
  codigoFiscal,
  esDocumentoFiscalProduccion,
} = require("./facturaFiscalService");

const AZUL = "#132238";
const GRIS = "#5D6775";
const BORDE = "#D6DCE5";
const NARANJA = "#F36F21";
const SUAVE = "#F5F7FA";

function texto(valor, predeterminado = "-") {
  const limpio = String(valor ?? "").trim();
  return limpio || predeterminado;
}

function fecha(valor) {
  if (!valor) return "-";
  return new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(valor));
}

function moneda(valor) {
  return new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
    minimumFractionDigits: 2,
  }).format(Number(valor || 0));
}

function caja(doc, x, y, ancho, alto, opciones = {}) {
  doc
    .roundedRect(x, y, ancho, alto, opciones.radio ?? 5)
    .lineWidth(opciones.linea ?? 0.7)
    .fillAndStroke(opciones.fondo || "#FFFFFF", opciones.borde || BORDE);
}

function etiquetaValor(doc, etiqueta, valor, x, y, ancho, opciones = {}) {
  doc
    .font("Helvetica-Bold")
    .fontSize(opciones.etiquetaTamano || 7)
    .fillColor(GRIS)
    .text(etiqueta.toUpperCase(), x, y, { width: ancho });
  doc
    .font(opciones.negrita ? "Helvetica-Bold" : "Helvetica")
    .fontSize(opciones.valorTamano || 8.5)
    .fillColor(AZUL)
    .text(texto(valor), x, y + 11, {
      width: ancho,
      lineGap: 1.5,
    });
}

function contenidoQrFactura(factura) {
  const [serie = "", correlativo = ""] = String(factura.numero || "").split("-");
  return [
    factura.emisor?.ruc,
    "01",
    serie,
    correlativo,
    Number(factura.totales?.igv || 0).toFixed(2),
    Number(factura.totales?.total || 0).toFixed(2),
    new Date(factura.comprobante?.fecha_emision).toISOString().slice(0, 10),
    "6",
    factura.cliente?.ruc,
    factura.sunat?.resumen_firma,
    factura.sunat?.valor_firma,
  ].map((valor) => String(valor ?? "")).join("|") + "|";
}

async function generarFacturaPdf(factura, destino) {
  const respuestaAceptada = ["ACEPTADA", "OBSERVADA"].includes(factura.estado);
  const canal = canalFiscal(factura);
  const aceptadaSunat = esDocumentoFiscalProduccion(factura);
  const aceptadaBeta = respuestaAceptada && canal.modo && canal.modo !== "produccion";
  const etiquetaPrueba = canal.proveedor === "nubefact"
    ? "DEMO NUBEFACT - SIN VALIDEZ TRIBUTARIA"
    : "BETA - SIN VALIDEZ TRIBUTARIA";
  const qr = aceptadaSunat
    ? await QRCode.toBuffer(cadenaQrFiscal(factura) || contenidoQrFactura(factura), {
      type: "png",
      errorCorrectionLevel: "M",
      margin: 1,
      width: 160,
    })
    : null;
  const doc = new PDFDocument({
    size: "LETTER",
    margins: { top: 30, right: 36, bottom: 34, left: 36 },
    info: {
      Title: `Factura electrónica ${factura.numero}`,
      Author: texto(factura.emisor?.razon_social, "LOGIN WORLD"),
      Subject: aceptadaSunat
        ? "Representación impresa de factura electrónica aceptada por SUNAT"
        : "Borrador de factura electrónica pendiente de SUNAT",
    },
  });

  doc.pipe(destino);

  const paginaAncho = doc.page.width;
  const contenidoAncho = paginaAncho - 72;
  const izquierda = 36;
  const logoPath = path.join(__dirname, "../../public/img/logo-empresa.png");

  if (!aceptadaSunat) {
    doc.save();
    doc.rotate(-32, { origin: [paginaAncho / 2, 410] });
    doc
      .font("Helvetica-Bold")
      .fontSize(42)
      .fillColor("#E9EDF2")
      .opacity(0.55)
      .text(aceptadaBeta ? etiquetaPrueba : "BORRADOR - PENDIENTE DE SUNAT", 20, 380, {
        width: paginaAncho - 40,
        align: "center",
      });
    doc.restore();
    doc.opacity(1);
  }

  if (fs.existsSync(logoPath)) {
    doc.image(logoPath, izquierda, 30, { fit: [105, 48] });
  }

  doc
    .font("Helvetica-Bold")
    .fontSize(10.5)
    .fillColor(AZUL)
    .text(texto(factura.emisor?.razon_social), izquierda, 82, { width: 315 });
  doc
    .font("Helvetica")
    .fontSize(7.4)
    .fillColor(GRIS)
    .text(texto(factura.emisor?.direccion_fiscal), izquierda, 98, {
      width: 315,
      lineGap: 1.5,
    });

  const documentoX = 388;
  caja(doc, documentoX, 30, 188, 92, {
    fondo: "#FFF8F3",
    borde: NARANJA,
    linea: 1.2,
    radio: 7,
  });
  doc
    .font("Helvetica-Bold")
    .fontSize(8)
    .fillColor(GRIS)
    .text("RUC", documentoX + 12, 43, { width: 164, align: "center" });
  doc
    .font("Helvetica-Bold")
    .fontSize(13)
    .fillColor(AZUL)
    .text(texto(factura.emisor?.ruc), documentoX + 12, 54, {
      width: 164,
      align: "center",
    });
  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor(NARANJA)
    .text("FACTURA ELECTRONICA", documentoX + 12, 75, {
      width: 164,
      align: "center",
    });
  doc
    .font("Helvetica-Bold")
    .fontSize(11)
    .fillColor(AZUL)
    .text(texto(factura.numero), documentoX + 12, 94, {
      width: 164,
      align: "center",
    });

  caja(doc, izquierda, 136, contenidoAncho, 103, { fondo: "#FFFFFF" });
  etiquetaValor(doc, "Fecha de emision", fecha(factura.comprobante?.fecha_emision), 48, 149, 105);
  etiquetaValor(doc, "Senor(es)", factura.cliente?.razon_social, 168, 149, 244, { negrita: true });
  etiquetaValor(doc, "RUC", factura.cliente?.ruc, 428, 149, 130, { negrita: true });
  etiquetaValor(doc, "Direccion del cliente", factura.cliente?.direccion_fiscal, 48, 187, 355);
  etiquetaValor(doc, "Tipo de moneda", "SOLES", 428, 187, 130);
  etiquetaValor(
    doc,
    "Forma de pago",
    factura.comprobante?.forma_pago === "CREDITO"
      ? `Credito - ${factura.comprobante?.dias_credito || 0} dias`
      : "Contado",
    428,
    215,
    130
  );

  caja(doc, izquierda, 251, contenidoAncho, 54, { fondo: SUAVE });
  etiquetaValor(doc, "Orden de servicio", factura.referencias?.numero_orden_servicio, 48, 263, 116, { negrita: true });
  etiquetaValor(doc, "Guia remitente", factura.referencias?.guia_remision_remitente, 180, 263, 118);
  etiquetaValor(doc, "Guia transportista", factura.referencias?.guia_remision_transportista, 314, 263, 126);
  etiquetaValor(doc, "Contenedor", factura.referencias?.contenedor_numero, 456, 263, 102);

  const tablaY = 319;
  const columnas = [48, 102, 182, 472];
  caja(doc, izquierda, tablaY, contenidoAncho, 112, { radio: 4 });
  doc.rect(izquierda, tablaY, contenidoAncho, 25).fill(AZUL);
  ["CANT.", "UNIDAD", "DESCRIPCION", "VALOR UNITARIO"].forEach((titulo, indice) => {
    const anchos = [50, 76, 282, 92];
    doc
      .font("Helvetica-Bold")
      .fontSize(6.7)
      .fillColor("#FFFFFF")
      .text(titulo, columnas[indice], tablaY + 9, {
        width: anchos[indice],
        align: indice === 3 ? "right" : "left",
      });
  });
  doc
    .font("Helvetica")
    .fontSize(8.2)
    .fillColor(AZUL)
    .text(Number(factura.servicio?.cantidad || 1).toFixed(2), 48, tablaY + 40, { width: 50 });
  doc.text(texto(factura.servicio?.unidad_medida), 102, tablaY + 40, { width: 76 });
  doc
    .font("Helvetica")
    .fontSize(7.7)
    .text(texto(factura.servicio?.descripcion), 182, tablaY + 40, {
      width: 276,
      height: 60,
      lineGap: 2,
    });
  doc
    .font("Helvetica-Bold")
    .fontSize(8.2)
    .text(moneda(factura.servicio?.valor_unitario), 472, tablaY + 40, {
      width: 86,
      align: "right",
    });

  caja(doc, izquierda, 444, 318, 69, { fondo: "#FFFFFF" });
  etiquetaValor(doc, "Son", factura.totales?.monto_letras, 48, 457, 294, { negrita: true, valorTamano: 8 });
  if (factura.comprobante?.observacion) {
    etiquetaValor(doc, "Observacion", factura.comprobante.observacion, 48, 486, 294, { valorTamano: 7.2 });
  }

  caja(doc, 370, 444, 206, 143, { fondo: "#FFFFFF" });
  const totales = [
    ["Sub total ventas", factura.totales?.subtotal],
    ["Descuentos", 0],
    ["Valor venta", factura.totales?.subtotal],
    [`IGV (${factura.totales?.igv_porcentaje || 18}%)`, factura.totales?.igv],
    ["Otros cargos", 0],
  ];
  let totalY = 456;
  totales.forEach(([etiqueta, valor]) => {
    doc.font("Helvetica").fontSize(7.5).fillColor(GRIS).text(etiqueta, 382, totalY, { width: 106 });
    doc.font("Helvetica-Bold").fillColor(AZUL).text(moneda(valor), 488, totalY, { width: 74, align: "right" });
    totalY += 18;
  });
  doc.moveTo(382, totalY - 2).lineTo(562, totalY - 2).strokeColor(BORDE).stroke();
  doc.font("Helvetica-Bold").fontSize(8.5).fillColor(AZUL).text("IMPORTE TOTAL", 382, totalY + 7, { width: 106 });
  doc.font("Helvetica-Bold").fontSize(10).fillColor(NARANJA).text(moneda(factura.totales?.total), 488, totalY + 6, { width: 74, align: "right" });

  if (factura.detraccion?.aplica) {
    caja(doc, izquierda, 528, 318, 118, { fondo: "#FFF8F3", borde: "#F3C5A8" });
    doc.font("Helvetica-Bold").fontSize(8.2).fillColor(AZUL).text("INFORMACION DE LA DETRACCION", 48, 540, { width: 294 });
    doc.font("Helvetica").fontSize(7.2).fillColor(GRIS).text(
      "Operacion sujeta al Sistema de Pago de Obligaciones Tributarias con el Gobierno Central.",
      48,
      556,
      { width: 294, lineGap: 1.5 }
    );
    doc.font("Helvetica").fillColor(AZUL).text(
      `${texto(factura.detraccion.codigo_bien_servicio)} - ${texto(factura.detraccion.descripcion_bien_servicio)}`,
      48,
      581,
      { width: 294 }
    );
    doc.text(
      `Medio: ${texto(factura.detraccion.medio_pago)} - ${texto(factura.detraccion.descripcion_medio_pago)}`,
      48,
      596,
      { width: 294 }
    );
    doc.text(
      `Nro. Cta. Banco de la Nación: ${texto(factura.emisor?.cuenta_detraccion) || cuentaDetraccionEmisor()}`,
      48,
      611,
      { width: 294 }
    );
    const tasa = Number(factura.detraccion.porcentaje || 0);
    doc.font("Helvetica-Bold").fillColor(NARANJA).text(
      `Tasa de detracción ${Number.isInteger(tasa) ? tasa : tasa.toFixed(2)}% -> Monto de detracción: ${moneda(factura.detraccion.monto)}`,
      48,
      626,
      { width: 294 }
    );
  }

  caja(doc, 370, 602, 206, 44, { fondo: SUAVE });
  if (qr) doc.image(qr, 375, 604, { fit: [40, 40] });
  doc
    .font("Helvetica-Bold")
    .fontSize(7)
    .fillColor(GRIS)
    .text("QR FISCAL", qr ? 420 : 382, 614, { width: 62 });
  doc
    .font("Helvetica-Bold")
    .fontSize(8)
    .fillColor(AZUL)
    .text(aceptadaSunat ? "VERIFICACIÓN SUNAT" : "PENDIENTE DE ENVÍO", 448, 613, {
      width: 114,
      align: "right",
    });

  doc
    .font("Helvetica")
    .fontSize(6.8)
    .fillColor(GRIS)
    .text(
      aceptadaSunat
        ? `Representación impresa del comprobante aceptado por SUNAT en producción mediante ${canal.proveedor === "nubefact" ? "Nubefact" : "conexión directa"}. Estado: ${factura.estado}. Código CDR: ${texto(codigoFiscal(factura), "0")}.`
        : aceptadaBeta
          ? `Respuesta aceptada en ambiente ${canal.modo}. Este documento no tiene validez tributaria ni acredita una venta fiscal.`
          : "Borrador pendiente de firma, envío y aceptación por SUNAT. No tiene validez tributaria.",
      izquierda,
      675,
      { width: contenidoAncho, align: "center" }
    );
  doc
    .font("Helvetica-Bold")
    .fontSize(6.8)
    .fillColor(aceptadaSunat ? "#15803D" : NARANJA)
    .text(aceptadaSunat ? "COMPROBANTE ELECTRÓNICO ACEPTADO POR SUNAT" : aceptadaBeta ? etiquetaPrueba : "BORRADOR - SIN VALIDEZ TRIBUTARIA", izquierda, 692, {
      width: contenidoAncho,
      align: "center",
    });

  doc.end();
  return doc;
}

module.exports = { contenidoQrFactura, generarFacturaPdf };
