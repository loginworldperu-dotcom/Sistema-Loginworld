const test = require("node:test");
const assert = require("node:assert/strict");
const {
  construirDocumentoSunat,
  documentoParaExpediente,
  leerXmlSunat,
  puedeGestionar,
  puedeVer,
  separarNumero,
  validarMotivo,
} = require("../src/services/documentoSunatService");

const RUC = "20100070970";
const AHORA = new Date("2026-12-10T17:00:00Z");
const pdf = (nombre = "factura.pdf") => ({ nombre, base64: Buffer.from("%PDF-1.4\n% prueba\n").toString("base64") });
const xmlBase64 = (xml) => ({ nombre: "documento.xml", base64: Buffer.from(xml, "utf8").toString("base64") });

const xmlFactura = ({ id = "E001-25", ruc = RUC, fecha = "2026-12-05", total = "1180.00", moneda = "PEN" } = {}) => `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:ID>${id}</cbc:ID>
  <cbc:IssueDate>${fecha}</cbc:IssueDate>
  <cbc:InvoiceTypeCode listID="0101">01</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>${moneda}</cbc:DocumentCurrencyCode>
  <cac:AccountingSupplierParty><cac:Party>
    <cac:PartyIdentification><cbc:ID schemeID="6">${ruc}</cbc:ID></cac:PartyIdentification>
    <cac:PartyLegalEntity><cbc:RegistrationName>EMPRESA DE PRUEBA S.A.C.</cbc:RegistrationName></cac:PartyLegalEntity>
  </cac:Party></cac:AccountingSupplierParty>
  <cac:LegalMonetaryTotal><cbc:PayableAmount currencyID="${moneda}">${total}</cbc:PayableAmount></cac:LegalMonetaryTotal>
</Invoice>`;

const xmlGuia = ({ id = "EG01-7", codigo = "09" } = {}) => `<?xml version="1.0" encoding="UTF-8"?>
<DespatchAdvice xmlns="urn:oasis:names:specification:ubl:schema:xsd:DespatchAdvice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:ID>${id}</cbc:ID>
  <cbc:IssueDate>2026-12-05</cbc:IssueDate>
  <cbc:DespatchAdviceTypeCode>${codigo}</cbc:DespatchAdviceTypeCode>
  <cac:DespatchSupplierParty><cac:Party><cac:PartyIdentification><cbc:ID schemeID="6">${RUC}</cbc:ID></cac:PartyIdentification></cac:Party></cac:DespatchSupplierParty>
</DespatchAdvice>`;

const facturaBase = (extra = {}) => ({
  tipo: "FACTURA", serie: "e001", correlativo: "00000025", fecha_emision: "2026-12-05",
  emisor_ruc: RUC, moneda: "PEN", total: "1180", pdf: pdf(), ...extra,
});

test("una factura emitida en SUNAT se normaliza con su PDF", () => {
  const doc = construirDocumentoSunat(facturaBase(), AHORA);
  assert.equal(doc.numero, "E001-25");
  assert.equal(doc.serie, "E001");
  assert.equal(doc.total, 1180);
  assert.equal(doc.pdf_nombre, "factura.pdf");
  assert.equal(doc.pdf_sha256.length, 64);
  assert.equal(doc.xml_verificado, false);
  assert.ok(Buffer.isBuffer(doc.archivo_pdf));
});

test("el XML se contrasta con los datos ingresados", () => {
  const doc = construirDocumentoSunat(facturaBase({ xml: xmlBase64(xmlFactura()) }), AHORA);
  assert.equal(doc.xml_verificado, true);
  assert.equal(doc.emisor.razon_social, "EMPRESA DE PRUEBA S.A.C.");

  assert.throws(() => construirDocumentoSunat(facturaBase({ xml: xmlBase64(xmlFactura({ total: "999.00" })) }), AHORA), /total del XML es 999.00/);
  assert.throws(() => construirDocumentoSunat(facturaBase({ xml: xmlBase64(xmlFactura({ id: "E001-26" })) }), AHORA), /número del XML es E001-26/);
  assert.throws(() => construirDocumentoSunat(facturaBase({ xml: xmlBase64(xmlGuia()) }), AHORA), /otro tipo de documento/);
});

test("las guías validan su serie y el código del XML", () => {
  const base = { tipo: "GRE_REMITENTE", serie: "EG01", correlativo: "7", fecha_emision: "2026-12-05", emisor_ruc: RUC, pdf: pdf("guia.pdf") };
  const guia = construirDocumentoSunat({ ...base, xml: xmlBase64(xmlGuia()) }, AHORA);
  assert.equal(guia.numero, "EG01-7");
  assert.equal(guia.total, undefined);
  assert.throws(() => construirDocumentoSunat({ ...base, tipo: "GRE_TRANSPORTISTA", serie: "V001", correlativo: "7", xml: xmlBase64(xmlGuia({ id: "V001-7", codigo: "09" })) }, AHORA), /otro tipo de documento/);
  assert.throws(() => construirDocumentoSunat({ ...base, serie: "F001" }, AHORA), /serie de la guía/);
});

test("rechaza archivos y datos inválidos", () => {
  assert.throws(() => construirDocumentoSunat(facturaBase({ pdf: undefined }), AHORA), { status: 400, message: /Adjunte el PDF/ });
  assert.throws(() => construirDocumentoSunat(facturaBase({ pdf: { nombre: "x.pdf", base64: Buffer.from("no es pdf").toString("base64") } }), AHORA), /debe ser un PDF/);
  assert.throws(() => construirDocumentoSunat(facturaBase({ emisor_ruc: "20100070971" }), AHORA), /RUC del emisor/);
  assert.throws(() => construirDocumentoSunat(facturaBase({ fecha_emision: "2026-12-11" }), AHORA), /futuro/);
  assert.throws(() => construirDocumentoSunat(facturaBase({ total: 0 }), AHORA), /importe total/);
  assert.throws(() => construirDocumentoSunat(facturaBase({ correlativo: "123456789" }), AHORA), /correlativo/);
  assert.throws(() => construirDocumentoSunat(facturaBase({ tipo: "BOLETA" }), AHORA), /Seleccione/);
  const conEntidad = `<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "b">]><Invoice/>`;
  assert.throws(() => construirDocumentoSunat(facturaBase({ xml: xmlBase64(conEntidad) }), AHORA), /no permitidas/);
  assert.throws(() => leerXmlSunat("<Invoice><cbc:ID>"), /no se pudo leer/);
});

test("permisos: facturas para finanzas, guías para jefatura y administración", () => {
  assert.equal(puedeGestionar({ rol: "FINANZAS" }, "FACTURA"), true);
  assert.equal(puedeGestionar({ rol: "FINANZAS" }, "GRE_REMITENTE"), false);
  assert.equal(puedeGestionar({ rol: "JEFE_OPERACIONES" }, "GRE_TRANSPORTISTA"), true);
  assert.equal(puedeVer({ rol: "OPERACIONES" }, "GRE_TRANSPORTISTA"), false);
  assert.equal(puedeVer({ rol: "VENDEDOR" }, "FACTURA"), false);
  assert.equal(puedeGestionar({ rol: "ADMIN" }, "FACTURA"), true);
});

test("separa números escritos con ceros o espacios y valida el motivo", () => {
  assert.deepEqual(separarNumero("f001 - 00000123"), { serie: "F001", correlativo: "123", numero: "F001-123" });
  assert.equal(separarNumero("F01-1"), null);
  assert.throws(() => validarMotivo("x"), { status: 400 });
  assert.equal(validarMotivo("  Subido por error  "), "Subido por error");
});

test("la forma pública no expone archivos binarios", () => {
  const publico = documentoParaExpediente({
    _id: "a".repeat(24), tipo: "FACTURA", numero: "E001-25", fecha_emision: "2026-12-05",
    emisor: { ruc: RUC }, moneda: "PEN", total: 1180, archivo_pdf: Buffer.from("x"), pdf_nombre: "f.pdf", pdf_tamano: 1,
  }, { rol: "FINANZAS" });
  assert.equal("archivo_pdf" in publico, false);
  assert.equal(publico.puede_retirar, true);
  assert.equal(publico.xml, null);
});
