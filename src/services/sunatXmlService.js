const fs = require("node:fs");
const forge = require("node-forge");
const { SignedXml } = require("xml-crypto");
const { validarRuc } = require("./sunatService");
const { esUbigeoValido } = require("./ubigeoService");

const NS = {
  cac: "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2",
  cbc: "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2",
  ext: "urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2",
};

function escapar(valor) {
  return String(valor ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function decimal(valor, decimales = 2) {
  return Number(valor || 0).toFixed(decimales);
}

function fechaIso(valor) {
  const textoFecha = String(valor ?? "").trim();
  const soloFecha = textoFecha.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (soloFecha) {
    const [anio, mes, dia] = soloFecha.slice(1).map(Number);
    const fecha = new Date(Date.UTC(anio, mes - 1, dia));
    if (fecha.getUTCFullYear() !== anio || fecha.getUTCMonth() !== mes - 1 || fecha.getUTCDate() !== dia) {
      throw new Error("La fecha del documento no es válida.");
    }
    return textoFecha;
  }
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) throw new Error("La fecha del documento no es válida.");
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(fecha);
}

function horaIso(valor) {
  const textoHora = String(valor ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(textoHora)) return "12:00:00";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) throw new Error("La hora del documento no es válida.");
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Lima",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(fecha);
  return partes;
}

function unidadSunat(valor) {
  const normalizada = String(valor || "").trim().toUpperCase();
  const mapa = {
    UNIDAD: "NIU",
    UNIDADES: "NIU",
    KILOGRAMO: "KGM",
    KILOGRAMOS: "KGM",
    TONELADA: "TNE",
    TONELADAS: "TNE",
    SERVICIO: "ZZ",
  };
  if (mapa[normalizada]) return mapa[normalizada];
  if (/^[A-Z0-9]{2,3}$/.test(normalizada)) return normalizada;
  const error = new Error(`La unidad de medida "${normalizada || "(vacía)"}" no tiene un código SUNAT configurado.`);
  error.status = 400;
  error.codigo = "UNIDAD_SUNAT_INVALIDA";
  throw error;
}

function tipoDocumentoIdentidad(numero) {
  const valor = String(numero || "").trim();
  if (/^\d{11}$/.test(valor)) return "6";
  if (/^\d{8}$/.test(valor)) return "1";
  return "0";
}

function validarFactura(factura, config) {
  const faltantes = [];
  if (!/^F[A-Z0-9]{3}-\d{1,8}$/.test(String(factura.numero || ""))) faltantes.push("numeración FXXX-correlativo");
  const rucEmisor = String(factura.emisor?.ruc || config.emisor.ruc || "");
  const razonSocialEmisor = String(factura.emisor?.razon_social || config.emisor.razonSocial || "").trim();
  const direccionEmisor = String(factura.emisor?.direccion_fiscal || config.emisor.direccion || "").trim();
  const ubigeoEmisor = String(config.emisor.ubigeo || "").trim();
  const codigoLocalEmisor = String(config.emisor.codigoLocal || "0000").trim();
  if (!validarRuc(rucEmisor)) faltantes.push("RUC válido del emisor");
  if (razonSocialEmisor.length < 3 || razonSocialEmisor.length > 100) faltantes.push("razón social válida del emisor (3 a 100 caracteres)");
  if (direccionEmisor.length < 3 || direccionEmisor.length > 100 || /[\r\n\t]/.test(direccionEmisor)) faltantes.push("dirección fiscal válida del emisor (3 a 100 caracteres)");
  if (!esUbigeoValido(ubigeoEmisor)) faltantes.push("ubigeo válido del emisor");
  if (!/^\d{4}$/.test(codigoLocalEmisor)) faltantes.push("código de establecimiento anexo de cuatro dígitos");
  if (!validarRuc(factura.cliente?.ruc)) faltantes.push("RUC válido del cliente");
  const razonSocialCliente = String(factura.cliente?.razon_social || "").trim();
  if (razonSocialCliente.length < 3 || razonSocialCliente.length > 100) faltantes.push("razón social válida del cliente (3 a 100 caracteres)");
  const descripcionServicio = String(factura.servicio?.descripcion || "").trim();
  if (descripcionServicio.length < 3 || descripcionServicio.length > 250 || /[\r\n\t]/.test(descripcionServicio)) faltantes.push("descripción del servicio válida (3 a 250 caracteres)");
  if (String(factura.comprobante?.moneda || "PEN").toUpperCase() !== "PEN") faltantes.push("moneda PEN (única moneda soportada por esta facturación)");
  const cantidad = Number(factura.servicio?.cantidad);
  const valorUnitario = Number(factura.servicio?.valor_unitario);
  const subtotal = Number(factura.totales?.subtotal);
  const igv = Number(factura.totales?.igv);
  const total = Number(factura.totales?.total);
  if (!(cantidad > 0) || !Number.isFinite(cantidad)) faltantes.push("cantidad mayor a cero");
  if (!(valorUnitario > 0) || !Number.isFinite(valorUnitario)) faltantes.push("valor unitario mayor a cero");
  if (!(subtotal > 0) || !Number.isFinite(subtotal)) faltantes.push("subtotal mayor a cero");
  if (!(igv >= 0) || !Number.isFinite(igv)) faltantes.push("IGV válido");
  if (!(total > 0) || !Number.isFinite(total)) faltantes.push("total mayor a cero");
  if (Math.abs(total - subtotal - igv) > 0.02) faltantes.push("consistencia entre subtotal, IGV y total");
  if ([cantidad, valorUnitario, subtotal].every(Number.isFinite) && Math.abs(cantidad * valorUnitario - subtotal) > 0.02) {
    faltantes.push("consistencia entre cantidad, valor unitario y subtotal");
  }
  const porcentajeIgv = Number(factura.totales?.igv_porcentaje ?? 18);
  if (porcentajeIgv !== 18) faltantes.push("IGV de 18% (única afectación soportada por esta facturación)");
  if (Number.isFinite(subtotal) && Number.isFinite(igv) && Math.abs(igv - subtotal * porcentajeIgv / 100) > 0.02) {
    faltantes.push("consistencia entre subtotal, porcentaje de IGV e IGV");
  }
  if (String(factura.comprobante?.forma_pago || "CONTADO").toUpperCase() === "CREDITO") {
    if (!factura.comprobante?.fecha_vencimiento) faltantes.push("fecha de vencimiento para pago a crédito");
    else {
      const fechaEmision = new Date(factura.comprobante.fecha_emision);
      const fechaVencimiento = new Date(factura.comprobante.fecha_vencimiento);
      if (Number.isNaN(fechaEmision.getTime()) || Number.isNaN(fechaVencimiento.getTime()) || fechaVencimiento < fechaEmision) {
        faltantes.push("fecha de vencimiento válida e igual o posterior a la emisión");
      }
    }
  }
  if (factura.detraccion?.aplica) {
    if (!/^\d{11}$/.test(String(factura.emisor?.cuenta_detraccion || config.emisor.cuentaDetraccion || ""))) faltantes.push("cuenta de detracción del emisor");
    const porcentajeDetraccion = Number(factura.detraccion?.porcentaje);
    const montoDetraccion = Number(factura.detraccion?.monto);
    const valorReferencial = Number(factura.detraccion?.valor_referencial_servicio ?? factura.detraccion?.valor_referencial);
    const valorCargaEfectiva = Number(factura.detraccion?.valor_referencial_carga_efectiva);
    const valorCargaNominal = Number(factura.detraccion?.valor_referencial_carga_util_nominal);
    if (porcentajeDetraccion !== 4) faltantes.push("tasa de detracción de 4% para el código 027");
    if (!(montoDetraccion > 0) || !Number.isFinite(montoDetraccion)) faltantes.push("monto de detracción positivo y válido");
    if (!(valorReferencial > 0) || !Number.isFinite(valorReferencial)) faltantes.push("valor referencial del servicio sujeto a detracción");
    if (!(valorCargaEfectiva > 0) || !Number.isFinite(valorCargaEfectiva)) faltantes.push("valor referencial de carga efectiva");
    if (!(valorCargaNominal > 0) || !Number.isFinite(valorCargaNominal)) faltantes.push("valor referencial de carga útil nominal");
    if ([valorReferencial, valorCargaEfectiva, valorCargaNominal].every(Number.isFinite) &&
      Math.abs(valorReferencial - Math.max(valorCargaEfectiva, valorCargaNominal)) > 0.02) {
      faltantes.push("valor referencial del servicio igual al mayor entre carga efectiva y carga útil nominal");
    }
    if ([total, valorReferencial, montoDetraccion].every(Number.isFinite)) {
      const baseDetraccion = Math.max(total, valorReferencial);
      if (baseDetraccion <= 400) faltantes.push("aplicabilidad de detracción: la operación o el valor referencial debe superar S/ 400");
      if (Math.abs(montoDetraccion - Math.round(baseDetraccion * 0.04)) > 0.01) {
        faltantes.push("monto de detracción igual al 4% de la mayor base entre operación y valor referencial");
      }
    }
    const direccionOrigen = String(factura.referencias?.punto_partida_direccion || "").trim();
    const direccionDestino = String(factura.referencias?.punto_llegada_direccion || "").trim();
    const detalleViaje = String(factura.detraccion?.detalle_viaje || "").trim();
    if (!esUbigeoValido(factura.referencias?.punto_partida_ubigeo)) faltantes.push("ubigeo válido del punto de origen");
    if (!esUbigeoValido(factura.referencias?.punto_llegada_ubigeo)) faltantes.push("ubigeo válido del punto de destino");
    if (direccionOrigen.length < 3 || direccionOrigen.length > 200 || /[\r\n\t]/.test(direccionOrigen)) faltantes.push("dirección detallada de origen (3 a 200 caracteres)");
    if (direccionDestino.length < 3 || direccionDestino.length > 200 || /[\r\n\t]/.test(direccionDestino)) faltantes.push("dirección detallada de destino (3 a 200 caracteres)");
    if (detalleViaje.length < 3 || detalleViaje.length > 500 || /[\r\n\t]/.test(detalleViaje)) faltantes.push("detalle del viaje (3 a 500 caracteres)");
  }
  if (faltantes.length) {
    const error = new Error(`No se puede generar el XML SUNAT de la factura. Revise: ${faltantes.join(", ")}.`);
    error.status = 400;
    throw error;
  }
}

function partidoXml({ ruc, razonSocial, nombreComercial, direccion, ubigeo, codigoLocal, tipoDocumento = "6" }) {
  return `<cac:Party>
    ${nombreComercial ? `<cac:PartyName><cbc:Name>${escapar(nombreComercial)}</cbc:Name></cac:PartyName>` : ""}
    <cac:PartyIdentification><cbc:ID schemeID="${escapar(tipoDocumento)}" schemeName="Documento de Identidad" schemeAgencyName="PE:SUNAT">${escapar(ruc)}</cbc:ID></cac:PartyIdentification>
    <cac:PartyTaxScheme>
      <cbc:RegistrationName>${escapar(razonSocial)}</cbc:RegistrationName>
      <cbc:CompanyID schemeID="6" schemeName="SUNAT:Identificador de Documento de Identidad" schemeAgencyName="PE:SUNAT">${escapar(ruc)}</cbc:CompanyID>
      <cac:TaxScheme><cbc:ID>1000</cbc:ID><cbc:Name>IGV</cbc:Name><cbc:TaxTypeCode>VAT</cbc:TaxTypeCode></cac:TaxScheme>
    </cac:PartyTaxScheme>
    <cac:PartyLegalEntity><cbc:RegistrationName>${escapar(razonSocial)}</cbc:RegistrationName><cac:RegistrationAddress>
      <cbc:ID schemeName="Ubigeos" schemeAgencyName="PE:INEI">${escapar(ubigeo)}</cbc:ID>
      <cbc:AddressTypeCode listAgencyName="PE:SUNAT" listName="Establecimientos anexos">${escapar(codigoLocal || "0000")}</cbc:AddressTypeCode>
      <cac:AddressLine><cbc:Line>${escapar(direccion)}</cbc:Line></cac:AddressLine>
      <cac:Country><cbc:IdentificationCode listID="ISO 3166-1" listAgencyName="United Nations Economic Commission for Europe" listName="Country">PE</cbc:IdentificationCode></cac:Country>
    </cac:RegistrationAddress></cac:PartyLegalEntity>
  </cac:Party>`;
}

function generarFacturaXml(factura, config) {
  validarFactura(factura, config);
  const moneda = factura.comprobante?.moneda || "PEN";
  const cantidad = Number(factura.servicio?.cantidad);
  const subtotal = Number(factura.totales?.subtotal || 0);
  const igv = Number(factura.totales?.igv || 0);
  const total = Number(factura.totales?.total || subtotal + igv);
  const valorUnitario = Number(factura.servicio?.valor_unitario || subtotal / cantidad);
  const precioConIgv = total / cantidad;
  const emisor = {
    ruc: factura.emisor?.ruc || config.emisor.ruc,
    razonSocial: factura.emisor?.razon_social || config.emisor.razonSocial,
    nombreComercial: factura.emisor?.nombre_comercial || config.emisor.nombreComercial,
    direccion: factura.emisor?.direccion_fiscal || config.emisor.direccion,
    ubigeo: config.emisor.ubigeo,
    codigoLocal: config.emisor.codigoLocal,
  };
  const fechaEmision = factura.comprobante?.fecha_emision;
  const guiaRemitente = factura.referencias?.guia_remision_remitente;
  const guiaTransportista = factura.referencias?.guia_remision_transportista;
  const esCredito = factura.comprobante?.forma_pago === "CREDITO";
  const tipoOperacion = factura.detraccion?.aplica ? "1004" : "0101";
  const saldo = Math.max(0, total - Number(factura.detraccion?.monto || 0));

  return agregarDatosDetraccionFactura(`<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="${NS.cac}" xmlns:cbc="${NS.cbc}" xmlns:ext="${NS.ext}">
  <ext:UBLExtensions><ext:UBLExtension><ext:ExtensionContent/></ext:UBLExtension></ext:UBLExtensions>
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID schemeAgencyName="PE:SUNAT">2.0</cbc:CustomizationID>
  <cbc:ProfileID schemeName="Tipo de Operacion" schemeAgencyName="PE:SUNAT" schemeURI="urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo17">${tipoOperacion}</cbc:ProfileID>
  <cbc:ID>${escapar(factura.numero)}</cbc:ID>
  <cbc:IssueDate>${fechaIso(fechaEmision)}</cbc:IssueDate>
  <cbc:IssueTime>${horaIso(fechaEmision)}</cbc:IssueTime>
  ${factura.comprobante?.fecha_vencimiento ? `<cbc:DueDate>${fechaIso(factura.comprobante.fecha_vencimiento)}</cbc:DueDate>` : ""}
  <cbc:InvoiceTypeCode listID="${tipoOperacion}" listAgencyName="PE:SUNAT" listName="Tipo de Documento" listURI="urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo01">01</cbc:InvoiceTypeCode>
  <cbc:Note languageLocaleID="1000">${escapar(factura.totales?.monto_letras || "")}</cbc:Note>
  ${factura.detraccion?.aplica ? `<cbc:Note languageLocaleID="2006">Operación sujeta al Sistema de Pago de Obligaciones Tributarias con el Gobierno Central</cbc:Note>` : ""}
  ${factura.detraccion?.aplica && factura.referencias?.registro_mtc ? `<cbc:Note>Registro MTC del transportista: ${escapar(factura.referencias.registro_mtc)}</cbc:Note>` : ""}
  ${factura.comprobante?.observacion ? `<cbc:Note>${escapar(factura.comprobante.observacion)}</cbc:Note>` : ""}
  <cbc:DocumentCurrencyCode listID="ISO 4217 Alpha" listName="Currency" listAgencyName="United Nations Economic Commission for Europe">${escapar(moneda)}</cbc:DocumentCurrencyCode>
  <cbc:LineCountNumeric>1</cbc:LineCountNumeric>
  ${guiaRemitente ? `<cac:DespatchDocumentReference><cbc:ID>${escapar(guiaRemitente)}</cbc:ID><cbc:DocumentTypeCode listAgencyName="PE:SUNAT" listName="Tipo de Documento" listURI="urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo01">09</cbc:DocumentTypeCode></cac:DespatchDocumentReference>` : ""}
  ${guiaTransportista ? `<cac:DespatchDocumentReference><cbc:ID>${escapar(guiaTransportista)}</cbc:ID><cbc:DocumentTypeCode listAgencyName="PE:SUNAT" listName="Tipo de Documento" listURI="urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo01">31</cbc:DocumentTypeCode></cac:DespatchDocumentReference>` : ""}
  <cac:Signature><cbc:ID>IDSignKG</cbc:ID><cac:SignatoryParty><cac:PartyIdentification><cbc:ID>${escapar(emisor.ruc)}</cbc:ID></cac:PartyIdentification><cac:PartyName><cbc:Name>${escapar(emisor.razonSocial)}</cbc:Name></cac:PartyName></cac:SignatoryParty><cac:DigitalSignatureAttachment><cac:ExternalReference><cbc:URI>#signatureKG</cbc:URI></cac:ExternalReference></cac:DigitalSignatureAttachment></cac:Signature>
  <cac:AccountingSupplierParty>${partidoXml(emisor)}</cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty><cac:Party><cac:PartyIdentification><cbc:ID schemeID="${tipoDocumentoIdentidad(factura.cliente.ruc)}" schemeName="Documento de Identidad" schemeAgencyName="PE:SUNAT">${escapar(factura.cliente.ruc)}</cbc:ID></cac:PartyIdentification><cac:PartyTaxScheme><cbc:RegistrationName>${escapar(factura.cliente.razon_social)}</cbc:RegistrationName><cbc:CompanyID schemeID="${tipoDocumentoIdentidad(factura.cliente.ruc)}" schemeName="SUNAT:Identificador de Documento de Identidad" schemeAgencyName="PE:SUNAT">${escapar(factura.cliente.ruc)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>-</cbc:ID><cbc:Name>-</cbc:Name><cbc:TaxTypeCode>-</cbc:TaxTypeCode></cac:TaxScheme></cac:PartyTaxScheme><cac:PartyLegalEntity><cbc:RegistrationName>${escapar(factura.cliente.razon_social)}</cbc:RegistrationName><cac:RegistrationAddress><cac:AddressLine><cbc:Line>${escapar(factura.cliente.direccion_fiscal || "-")}</cbc:Line></cac:AddressLine><cac:Country><cbc:IdentificationCode>PE</cbc:IdentificationCode></cac:Country></cac:RegistrationAddress></cac:PartyLegalEntity></cac:Party></cac:AccountingCustomerParty>
  ${factura.detraccion?.aplica ? `<cac:PaymentMeans><cbc:ID>Detraccion</cbc:ID><cbc:PaymentMeansCode>${escapar(factura.detraccion.medio_pago || "001")}</cbc:PaymentMeansCode><cac:PayeeFinancialAccount><cbc:ID>${escapar(factura.emisor?.cuenta_detraccion || config.emisor.cuentaDetraccion)}</cbc:ID></cac:PayeeFinancialAccount></cac:PaymentMeans><cac:PaymentTerms><cbc:ID>Detraccion</cbc:ID><cbc:PaymentMeansID>${escapar(factura.detraccion.codigo_bien_servicio || "027")}</cbc:PaymentMeansID><cbc:PaymentPercent>${decimal(factura.detraccion.porcentaje)}</cbc:PaymentPercent><cbc:Amount currencyID="PEN">${decimal(factura.detraccion.monto)}</cbc:Amount></cac:PaymentTerms>` : ""}
  <cac:PaymentTerms><cbc:ID>FormaPago</cbc:ID><cbc:PaymentMeansID>${esCredito ? "Credito" : "Contado"}</cbc:PaymentMeansID>${esCredito ? `<cbc:Amount currencyID="${moneda}">${decimal(saldo)}</cbc:Amount>` : ""}</cac:PaymentTerms>
  ${esCredito ? `<cac:PaymentTerms><cbc:ID>FormaPago</cbc:ID><cbc:PaymentMeansID>Cuota001</cbc:PaymentMeansID><cbc:Amount currencyID="${moneda}">${decimal(saldo)}</cbc:Amount><cbc:PaymentDueDate>${fechaIso(factura.comprobante.fecha_vencimiento)}</cbc:PaymentDueDate></cac:PaymentTerms>` : ""}
  <cac:TaxTotal><cbc:TaxAmount currencyID="${moneda}">${decimal(igv)}</cbc:TaxAmount><cac:TaxSubtotal><cbc:TaxableAmount currencyID="${moneda}">${decimal(subtotal)}</cbc:TaxableAmount><cbc:TaxAmount currencyID="${moneda}">${decimal(igv)}</cbc:TaxAmount><cac:TaxCategory><cbc:ID schemeID="UN/ECE 5305" schemeName="Tax Category Identifier" schemeAgencyName="United Nations Economic Commission for Europe">S</cbc:ID><cac:TaxScheme><cbc:ID schemeID="UN/ECE 5153" schemeAgencyID="6">1000</cbc:ID><cbc:Name>IGV</cbc:Name><cbc:TaxTypeCode>VAT</cbc:TaxTypeCode></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal></cac:TaxTotal>
  <cac:LegalMonetaryTotal><cbc:LineExtensionAmount currencyID="${moneda}">${decimal(subtotal)}</cbc:LineExtensionAmount><cbc:TaxInclusiveAmount currencyID="${moneda}">${decimal(total)}</cbc:TaxInclusiveAmount><cbc:AllowanceTotalAmount currencyID="${moneda}">0.00</cbc:AllowanceTotalAmount><cbc:ChargeTotalAmount currencyID="${moneda}">0.00</cbc:ChargeTotalAmount><cbc:PrepaidAmount currencyID="${moneda}">0.00</cbc:PrepaidAmount><cbc:PayableAmount currencyID="${moneda}">${decimal(total)}</cbc:PayableAmount></cac:LegalMonetaryTotal>
  <cac:InvoiceLine><cbc:ID>1</cbc:ID><cbc:InvoicedQuantity unitCode="${unidadSunat(factura.servicio?.unidad_medida)}" unitCodeListID="UN/ECE rec 20" unitCodeListAgencyName="United Nations Economic Commission for Europe">${decimal(cantidad, 3)}</cbc:InvoicedQuantity><cbc:LineExtensionAmount currencyID="${moneda}">${decimal(subtotal)}</cbc:LineExtensionAmount><cac:PricingReference><cac:AlternativeConditionPrice><cbc:PriceAmount currencyID="${moneda}">${decimal(precioConIgv)}</cbc:PriceAmount><cbc:PriceTypeCode listName="Tipo de Precio" listAgencyName="PE:SUNAT" listURI="urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo16">01</cbc:PriceTypeCode></cac:AlternativeConditionPrice></cac:PricingReference><cac:TaxTotal><cbc:TaxAmount currencyID="${moneda}">${decimal(igv)}</cbc:TaxAmount><cac:TaxSubtotal><cbc:TaxableAmount currencyID="${moneda}">${decimal(subtotal)}</cbc:TaxableAmount><cbc:TaxAmount currencyID="${moneda}">${decimal(igv)}</cbc:TaxAmount><cac:TaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>${decimal(factura.totales?.igv_porcentaje || 18)}</cbc:Percent><cbc:TaxExemptionReasonCode listAgencyName="PE:SUNAT" listName="Afectacion del IGV" listURI="urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo07">10</cbc:TaxExemptionReasonCode><cac:TaxScheme><cbc:ID>1000</cbc:ID><cbc:Name>IGV</cbc:Name><cbc:TaxTypeCode>VAT</cbc:TaxTypeCode></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal></cac:TaxTotal><cac:Item><cbc:Description>${escapar(factura.servicio?.descripcion)}</cbc:Description><cac:SellersItemIdentification><cbc:ID>SERV-TRANSPORTE</cbc:ID></cac:SellersItemIdentification><cac:CommodityClassification><cbc:ItemClassificationCode listID="UNSPSC" listAgencyName="GS1 US" listName="Item Classification">78101800</cbc:ItemClassificationCode></cac:CommodityClassification></cac:Item><cac:Price><cbc:PriceAmount currencyID="${moneda}">${decimal(valorUnitario)}</cbc:PriceAmount></cac:Price></cac:InvoiceLine>
</Invoice>`, factura);
}

function agregarDatosDetraccionFactura(xml, factura) {
  if (!factura.detraccion?.aplica) return xml;
  const referencias = [
    ["01", factura.detraccion.valor_referencial_servicio ?? factura.detraccion.valor_referencial],
    ["02", factura.detraccion.valor_referencial_carga_efectiva],
    ["03", factura.detraccion.valor_referencial_carga_util_nominal],
  ];
  const ubigeoOrigen = escapar(factura.referencias.punto_partida_ubigeo);
  const direccionOrigen = escapar(factura.referencias.punto_partida_direccion);
  const ubigeoDestino = escapar(factura.referencias.punto_llegada_ubigeo);
  const direccionDestino = escapar(factura.referencias.punto_llegada_direccion);
  const entrega = `<cac:Delivery><cac:DeliveryLocation><cac:Address><cbc:ID schemeName="Ubigeos" schemeAgencyName="PE:INEI">${ubigeoDestino}</cbc:ID><cac:AddressLine><cbc:Line>${direccionDestino}</cbc:Line></cac:AddressLine></cac:Address></cac:DeliveryLocation><cac:Despatch><cbc:Instructions>${escapar(factura.detraccion.detalle_viaje)}</cbc:Instructions><cac:DespatchAddress><cbc:ID schemeName="Ubigeos" schemeAgencyName="PE:INEI">${ubigeoOrigen}</cbc:ID><cac:AddressLine><cbc:Line>${direccionOrigen}</cbc:Line></cac:AddressLine></cac:DespatchAddress></cac:Despatch>${referencias.map(([tipo, valor]) => `<cac:DeliveryTerms><cbc:ID>${tipo}</cbc:ID><cbc:Amount currencyID="PEN">${decimal(valor)}</cbc:Amount></cac:DeliveryTerms>`).join("")}</cac:Delivery>`;
  return xml.replace(
    "</cac:PricingReference><cac:TaxTotal>",
    `</cac:PricingReference>${entrega}<cac:TaxTotal>`
  );
}

function validarGre(guia, config) {
  const gre = guia.transportista || {};
  const faltantes = [];
  if (!/^V[A-Z0-9]{3}-\d{1,8}$/.test(String(gre.numero || ""))) faltantes.push("numeración VXXX-correlativo");
  if (!gre.guia_remitente_numero) faltantes.push("GRE remitente relacionada");
  if (!validarRuc(gre.emisor?.ruc || config.emisor.ruc)) faltantes.push("RUC válido del transportista emisor");
  if (!validarRuc(gre.remitente?.ruc)) faltantes.push("RUC válido del remitente");
  if (String(gre.emisor?.ruc || config.emisor.ruc) === String(gre.remitente?.ruc || "")) faltantes.push("transportista distinto del remitente");
  if (!gre.remitente?.razon_social) faltantes.push("razón social del remitente");
  const documentoDestinatario = String(gre.destinatario?.ruc || "").trim();
  if (!(validarRuc(documentoDestinatario) || /^\d{8}$/.test(documentoDestinatario)) || !gre.destinatario?.razon_social) faltantes.push("RUC válido o DNI de 8 dígitos y nombre del destinatario");
  if (String(gre.destinatario?.razon_social || "").trim().length > 100) faltantes.push("nombre del destinatario de hasta 100 caracteres");
  if (!esUbigeoValido(gre.punto_partida_ubigeo)) faltantes.push("ubigeo de partida");
  if (!esUbigeoValido(gre.punto_llegada_ubigeo)) faltantes.push("ubigeo de llegada");
  for (const [campo, direccion] of [["partida", gre.punto_partida], ["llegada", gre.punto_llegada]]) {
    const valor = String(direccion || "").trim();
    if (valor.length < 3 || valor.length > 200 || /[\r\n\t]/.test(valor)) faltantes.push(`dirección detallada de ${campo} (3 a 200 caracteres)`);
  }
  if (!gre.vehiculo?.placa_principal) faltantes.push("placa principal");
  if (!gre.vehiculo?.registro_mtc) faltantes.push("registro MTC");
  const documentoConductor = String(gre.conductor?.documento || "").trim();
  if (!(validarRuc(documentoConductor) || /^\d{8}$/.test(documentoConductor))) faltantes.push("RUC válido o DNI de 8 dígitos del conductor");
  if (!gre.conductor?.nombres) faltantes.push("nombres del conductor según documento");
  if (!gre.conductor?.apellidos) faltantes.push("apellidos del conductor según documento");
  if (!gre.conductor?.licencia) faltantes.push("licencia del conductor");
  if (!(Number(gre.carga?.peso_bruto) > 0)) faltantes.push("peso bruto");
  if (!(Number(gre.carga?.cantidad) > 0)) faltantes.push("cantidad de carga mayor a cero");
  const pagadorFlete = String(gre.traslado?.pagador_flete || "").toUpperCase();
  if (!["REMITENTE", "SUBCONTRATADOR", "TERCERO"].includes(pagadorFlete)) faltantes.push("indicador SUNAT del pagador del flete");
  if (gre.traslado?.transporte_subcontratado && (
    !validarRuc(gre.subcontratador?.ruc) ||
    !gre.subcontratador?.razon_social ||
    String(gre.subcontratador.ruc) === String(gre.emisor?.ruc || config.emisor.ruc)
  )) faltantes.push("RUC válido, distinto del transportista, y razón social del subcontratador");
  if (pagadorFlete === "SUBCONTRATADOR" && !gre.traslado?.transporte_subcontratado) faltantes.push("indicador de transporte subcontratado para el pagador subcontratador");
  if (pagadorFlete === "TERCERO") {
    const documentoPagador = String(gre.pagador?.ruc || "");
    if (!(/^\d{8}$/.test(documentoPagador) || validarRuc(documentoPagador)) || !gre.pagador?.razon_social) {
      faltantes.push("DNI o RUC y nombre del tercero que paga el flete");
    }
  }
  try { unidadSunat(gre.carga?.unidad_medida); } catch { faltantes.push("unidad de carga con código SUNAT conocido"); }
  if (faltantes.length) {
    const error = new Error(`No se puede generar el XML SUNAT de la GRE. Revise: ${faltantes.join(", ")}.`);
    error.status = 400;
    throw error;
  }
}

function generarGreTransportistaXml(guia, config) {
  validarGre(guia, config);
  const gre = guia.transportista;
  const emisorRuc = gre.emisor?.ruc || config.emisor.ruc;
  const emisorNombre = gre.emisor?.razon_social || config.emisor.razonSocial;
  const remitenteRuc = gre.remitente?.ruc || "";
  const destinatarioRuc = gre.destinatario?.ruc || "";
  const apellido = gre.conductor?.apellidos || "";
  const nombre = gre.conductor?.nombres || "";
  const observaciones = [gre.observaciones, gre.carga?.contenedor_numero ? `CONTENEDOR: ${gre.carga.contenedor_numero}` : ""].filter(Boolean).join(" | ");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<DespatchAdvice xmlns="urn:oasis:names:specification:ubl:schema:xsd:DespatchAdvice-2" xmlns:cac="${NS.cac}" xmlns:cbc="${NS.cbc}" xmlns:ext="${NS.ext}">
  <ext:UBLExtensions><ext:UBLExtension><ext:ExtensionContent/></ext:UBLExtension></ext:UBLExtensions>
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID><cbc:CustomizationID>2.0</cbc:CustomizationID>
  <cbc:ID>${escapar(gre.numero)}</cbc:ID><cbc:IssueDate>${fechaIso(gre.fecha_emision)}</cbc:IssueDate><cbc:IssueTime>${horaIso(gre.fecha_emision)}</cbc:IssueTime>
  <cbc:DespatchAdviceTypeCode listAgencyName="PE:SUNAT" listName="Tipo de Documento" listURI="urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo01">31</cbc:DespatchAdviceTypeCode>
  ${observaciones ? `<cbc:Note>${escapar(observaciones)}</cbc:Note>` : ""}<cbc:LineCountNumeric>1</cbc:LineCountNumeric>
  <cac:AdditionalDocumentReference><cbc:ID>${escapar(gre.guia_remitente_numero)}</cbc:ID><cbc:DocumentTypeCode listAgencyName="PE:SUNAT" listName="SUNAT:Identificador de documento relacionado" listURI="urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo61">09</cbc:DocumentTypeCode></cac:AdditionalDocumentReference>
  <cac:Signature><cbc:ID>IDSignKG</cbc:ID><cac:SignatoryParty><cac:PartyIdentification><cbc:ID>${escapar(emisorRuc)}</cbc:ID></cac:PartyIdentification><cac:PartyName><cbc:Name>${escapar(emisorNombre)}</cbc:Name></cac:PartyName></cac:SignatoryParty><cac:DigitalSignatureAttachment><cac:ExternalReference><cbc:URI>#signatureKG</cbc:URI></cac:ExternalReference></cac:DigitalSignatureAttachment></cac:Signature>
  <cac:DespatchSupplierParty><cac:Party><cac:PartyIdentification><cbc:ID schemeID="6">${escapar(remitenteRuc)}</cbc:ID></cac:PartyIdentification><cac:PartyLegalEntity><cbc:RegistrationName>${escapar(gre.remitente?.razon_social)}</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:DespatchSupplierParty>
  <cac:DeliveryCustomerParty><cac:Party><cac:PartyIdentification><cbc:ID schemeID="${tipoDocumentoIdentidad(destinatarioRuc)}">${escapar(destinatarioRuc)}</cbc:ID></cac:PartyIdentification><cac:PartyLegalEntity><cbc:RegistrationName>${escapar(gre.destinatario?.razon_social)}</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:DeliveryCustomerParty>
  <cac:Shipment><cbc:ID>SUNAT_Envio</cbc:ID><cbc:GrossWeightMeasure unitCode="KGM">${decimal(gre.carga?.peso_bruto, 3)}</cbc:GrossWeightMeasure><cac:ShipmentStage><cbc:TransportModeCode listName="Modalidad de traslado" listAgencyName="PE:SUNAT">01</cbc:TransportModeCode><cac:TransitPeriod><cbc:StartDate>${fechaIso(gre.fecha_inicio_traslado || gre.fecha_emision)}</cbc:StartDate></cac:TransitPeriod><cac:CarrierParty><cac:PartyIdentification><cbc:ID schemeID="6">${escapar(emisorRuc)}</cbc:ID></cac:PartyIdentification><cac:PartyLegalEntity><cbc:RegistrationName>${escapar(emisorNombre)}</cbc:RegistrationName><cbc:CompanyID>${escapar(gre.vehiculo?.registro_mtc)}</cbc:CompanyID></cac:PartyLegalEntity></cac:CarrierParty><cac:TransportMeans><cac:RoadTransport><cbc:LicensePlateID>${escapar(gre.vehiculo?.placa_principal)}</cbc:LicensePlateID></cac:RoadTransport></cac:TransportMeans><cac:DriverPerson><cbc:ID schemeID="${tipoDocumentoIdentidad(gre.conductor?.documento)}">${escapar(gre.conductor?.documento)}</cbc:ID><cbc:FirstName>${escapar(nombre)}</cbc:FirstName><cbc:FamilyName>${escapar(apellido)}</cbc:FamilyName><cbc:JobTitle>Principal</cbc:JobTitle><cac:IdentityDocumentReference><cbc:ID>${escapar(gre.conductor?.licencia)}</cbc:ID></cac:IdentityDocumentReference></cac:DriverPerson></cac:ShipmentStage><cac:Delivery><cac:DeliveryAddress><cbc:ID schemeName="Ubigeos" schemeAgencyName="PE:INEI">${escapar(gre.punto_llegada_ubigeo)}</cbc:ID><cbc:AddressTypeCode listAgencyName="PE:SUNAT" listName="Establecimientos anexos">${escapar(gre.punto_llegada_codigo_local || "0000")}</cbc:AddressTypeCode><cac:AddressLine><cbc:Line>${escapar(gre.punto_llegada)}</cbc:Line></cac:AddressLine><cac:Country><cbc:IdentificationCode>PE</cbc:IdentificationCode></cac:Country></cac:DeliveryAddress><cac:Despatch><cac:DespatchAddress><cbc:ID schemeName="Ubigeos" schemeAgencyName="PE:INEI">${escapar(gre.punto_partida_ubigeo)}</cbc:ID><cbc:AddressTypeCode listAgencyName="PE:SUNAT" listName="Establecimientos anexos">${escapar(gre.punto_partida_codigo_local || "0000")}</cbc:AddressTypeCode><cac:AddressLine><cbc:Line>${escapar(gre.punto_partida)}</cbc:Line></cac:AddressLine><cac:Country><cbc:IdentificationCode>PE</cbc:IdentificationCode></cac:Country></cac:DespatchAddress></cac:Despatch></cac:Delivery><cac:TransportHandlingUnit><cac:TransportEquipment><cbc:ID>${escapar(gre.vehiculo?.placa_principal)}</cbc:ID></cac:TransportEquipment>${gre.vehiculo?.placa_secundaria ? `<cac:TransportEquipment><cbc:ID>${escapar(gre.vehiculo.placa_secundaria)}</cbc:ID></cac:TransportEquipment>` : ""}</cac:TransportHandlingUnit></cac:Shipment>
  <cac:DespatchLine><cbc:ID>1</cbc:ID><cbc:DeliveredQuantity unitCode="${unidadSunat(gre.carga?.unidad_medida)}">${decimal(gre.carga?.cantidad || 1, 3)}</cbc:DeliveredQuantity><cac:OrderLineReference><cbc:LineID>1</cbc:LineID></cac:OrderLineReference><cac:Item><cbc:Description>${escapar(gre.carga?.descripcion)}</cbc:Description></cac:Item></cac:DespatchLine>
</DespatchAdvice>`;
  return ajustarGreXml(xml, gre, emisorRuc, emisorNombre);
}

function ajustarGreXml(xmlInicial, gre, emisorRuc, emisorNombre) {
  let xml = xmlInicial;
  const remitenteRuc = gre.remitente?.ruc || "";
  const remitenteNombre = gre.remitente?.razon_social || "";
  const docRelacionado = `</cac:AdditionalDocumentReference>`;
  xml = xml.replace(docRelacionado, `<cac:IssuerParty><cac:PartyIdentification><cbc:ID schemeID="6">${escapar(remitenteRuc)}</cbc:ID></cac:PartyIdentification></cac:IssuerParty>${docRelacionado}`);

  const proveedor = `<cac:DespatchSupplierParty><cac:Party><cac:PartyIdentification><cbc:ID schemeID="6">${escapar(emisorRuc)}</cbc:ID></cac:PartyIdentification><cac:PartyLegalEntity><cbc:RegistrationName>${escapar(emisorNombre)}</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:DespatchSupplierParty>`;
  xml = xml.replace(/<cac:DespatchSupplierParty>[\s\S]*?<\/cac:DespatchSupplierParty>/, proveedor);

  const remitente = `<cac:DespatchParty><cac:PartyIdentification><cbc:ID schemeID="${tipoDocumentoIdentidad(remitenteRuc)}">${escapar(remitenteRuc)}</cbc:ID></cac:PartyIdentification><cac:PartyLegalEntity><cbc:RegistrationName>${escapar(remitenteNombre)}</cbc:RegistrationName></cac:PartyLegalEntity></cac:DespatchParty>`;
  xml = xml.replace("</cac:DespatchAddress></cac:Despatch></cac:Delivery>", `</cac:DespatchAddress>${remitente}</cac:Despatch></cac:Delivery>`);

  const traslado = gre.traslado || {};
  const instrucciones = [];
  if (traslado.transbordo_programado) instrucciones.push("SUNAT_Envio_IndicadorTransbordoProgramado");
  if (traslado.retorno_vehiculo_vacio) instrucciones.push("SUNAT_Envio_IndicadorRetornoVehiculoVacio");
  if (traslado.retorno_envases_vacios) instrucciones.push("SUNAT_Envio_IndicadorRetornoVehiculoEnvaseVacio");
  if (traslado.transporte_subcontratado) instrucciones.push("SUNAT_Envio_IndicadorTrasporteSubcontratado");
  const pagador = String(traslado.pagador_flete || "").toUpperCase();
  const indicadorPagador = {
    REMITENTE: "SUNAT_Envio_IndicadorPagadorFlete_Remitente",
    SUBCONTRATADOR: "SUNAT_Envio_IndicadorPagadorFlete_Subcontratador",
    TERCERO: "SUNAT_Envio_IndicadorPagadorFlete_Tercero",
    TERCEROS: "SUNAT_Envio_IndicadorPagadorFlete_Tercero",
  }[pagador];
  if (indicadorPagador) instrucciones.push(indicadorPagador);
  if (instrucciones.length) {
    xml = xml.replace(/(<cbc:GrossWeightMeasure[^>]*>[\s\S]*?<\/cbc:GrossWeightMeasure>)/, `$1${instrucciones.map((valor) => `<cbc:SpecialInstructions>${valor}</cbc:SpecialInstructions>`).join("")}`);
  }

  if (gre.vehiculo?.placa_secundaria) {
    const equipoPrincipal = `<cac:TransportEquipment><cbc:ID>${escapar(gre.vehiculo.placa_principal)}</cbc:ID></cac:TransportEquipment>`;
    const equipoSecundario = `<cac:TransportEquipment><cbc:ID>${escapar(gre.vehiculo.placa_secundaria)}</cbc:ID></cac:TransportEquipment>`;
    const equipoAdjunto = `<cac:TransportEquipment><cbc:ID>${escapar(gre.vehiculo.placa_principal)}</cbc:ID><cac:AttachedTransportEquipment><cbc:ID>${escapar(gre.vehiculo.placa_secundaria)}</cbc:ID></cac:AttachedTransportEquipment></cac:TransportEquipment>`;
    xml = xml.replace(`${equipoPrincipal}${equipoSecundario}`, equipoAdjunto);
  }

  if (traslado.transporte_subcontratado) {
    const sub = gre.subcontratador || {};
    const consignment = `<cac:Consignment><cbc:ID>SUNAT_Envio</cbc:ID><cac:LogisticsOperatorParty><cac:PartyIdentification><cbc:ID schemeID="6">${escapar(sub.ruc)}</cbc:ID></cac:PartyIdentification><cac:PartyLegalEntity><cbc:RegistrationName>${escapar(sub.razon_social)}</cbc:RegistrationName></cac:PartyLegalEntity></cac:LogisticsOperatorParty></cac:Consignment>`;
    xml = xml.replace("</cac:Shipment>", `${consignment}</cac:Shipment>`);
  }

  if (["TERCERO", "TERCEROS"].includes(pagador)) {
    const tercero = gre.pagador || {};
    const partePagadora = `<cac:OriginatorCustomerParty><cac:Party><cac:PartyIdentification><cbc:ID schemeID="${tipoDocumentoIdentidad(tercero.ruc)}">${escapar(tercero.ruc)}</cbc:ID></cac:PartyIdentification><cac:PartyLegalEntity><cbc:RegistrationName>${escapar(tercero.razon_social)}</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:OriginatorCustomerParty>`;
    xml = xml.replace("</cac:DeliveryCustomerParty>", `</cac:DeliveryCustomerParty>${partePagadora}`);
  }

  return xml;
}

function extraerCredencialesPfx(ruta, clave) {
  const binario = fs.readFileSync(ruta).toString("binary");
  const asn1 = forge.asn1.fromDer(binario);
  const p12 = forge.pkcs12.pkcs12FromAsn1(asn1, false, clave);
  const bolsasLlave = [
    ...(p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag] || []),
    ...(p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag] || []),
  ];
  const certificados = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] || [];
  if (!bolsasLlave[0]?.key || !certificados[0]?.cert) {
    throw new Error("El archivo PFX no contiene una llave privada y un certificado utilizables.");
  }
  return {
    llavePrivada: forge.pki.privateKeyToPem(bolsasLlave[0].key),
    certificado: forge.pki.certificateToPem(certificados[0].cert),
  };
}

function firmarXml(xml, config) {
  let credenciales;
  try {
    credenciales = extraerCredencialesPfx(config.certificado.ruta, config.certificado.clave);
  } catch (error) {
    const fallo = new Error(`No se pudo abrir el certificado digital SUNAT: ${error.message}`);
    fallo.status = 503;
    fallo.codigo = "SUNAT_CERTIFICADO_INVALIDO";
    throw fallo;
  }
  const firma = new SignedXml({
    privateKey: credenciales.llavePrivada,
    publicCert: credenciales.certificado,
    canonicalizationAlgorithm: "http://www.w3.org/TR/2001/REC-xml-c14n-20010315",
    signatureAlgorithm: "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256",
    idAttribute: "Id",
  });
  firma.addReference({
    xpath: "/*",
    transforms: [
      "http://www.w3.org/2000/09/xmldsig#enveloped-signature",
      "http://www.w3.org/TR/2001/REC-xml-c14n-20010315",
    ],
    digestAlgorithm: "http://www.w3.org/2001/04/xmlenc#sha256",
    uri: "",
    isEmptyUri: true,
  });
  firma.computeSignature(xml, {
    location: {
      reference: "//*[local-name(.)='ExtensionContent']",
      action: "append",
    },
    attrs: { Id: "signatureKG" },
  });
  return firma.getSignedXml();
}

module.exports = {
  fechaIso,
  firmarXml,
  generarFacturaXml,
  generarGreTransportistaXml,
  unidadSunat,
  validarFactura,
  validarGre,
};
