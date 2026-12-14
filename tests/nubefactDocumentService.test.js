const test = require("node:test");
const assert = require("node:assert/strict");

const Factura = require("../src/models/facturaModel");
const GuiaRemision = require("../src/models/guiaRemisionModel");
const facturaController = require("../src/controllers/facturaController");
const guiaController = require("../src/controllers/guiaRemisionController");
const {
  aplicarConsultaNubefact,
  aplicarErrorNubefact,
  aplicarResultadoNubefact,
  crearIntentoNubefact,
  resolverArtefactoNubefact,
  resultadoPublicoNubefact,
} = require("../src/services/nubefactDocumentService");

test("crea una huella de intento sin conservar credenciales", () => {
  const intento = crearIntentoNubefact({
    config: {
      modo: "demo",
      ruta: "https://api.nubefact.com/api/v1/cuenta",
      token: "secreto-que-no-debe-persistirse",
    },
    payload: { operacion: "generar_comprobante", serie: "F001", numero: 7 },
    fecha: new Date("2026-11-04T12:00:00.000Z"),
  });

  assert.equal(intento.documento, "F001-7");
  assert.match(intento.hash_payload, /^[a-f0-9]{64}$/);
  assert.equal(JSON.stringify(intento).includes("secreto-que-no-debe-persistirse"), false);
  assert.equal(JSON.stringify(intento).includes("api.nubefact.com"), false);
});

test("aplica el estado y los archivos de Nubefact al documento", () => {
  const destino = { intentos: [{ estado: "ENVIANDO" }] };
  aplicarResultadoNubefact(destino, {
    estado: "ACEPTADA",
    codigo: "0",
    descripcion: "Aceptada por SUNAT",
    observaciones: [],
    enlace: "https://ejemplo.test/documento",
    enlaces: { pdf: "https://ejemplo.test/pdf", xml: "", cdr: "" },
    archivos: { cdrZipBase64: "Y2Ry" },
    cadenaQr: "QR",
  }, { modo: "demo" }, new Date("2026-11-04T12:01:00.000Z"));

  assert.equal(destino.modo, "demo");
  assert.equal(destino.codigo, "0");
  assert.equal(destino.archivos.cdr_zip_base64, "Y2Ry");
  assert.equal(destino.intentos[0].estado, "ACEPTADA");
});

test("distingue un error definitivo de un resultado incierto", () => {
  const definitivo = { intentos: [{}] };
  const incierto = { intentos: [{}] };
  assert.equal(aplicarErrorNubefact(definitivo, {
    resultadoDefinitivo: true,
    codigo: "24",
    message: "Documento inválido",
  }), "ERROR");
  assert.equal(aplicarErrorNubefact(incierto, {
    resultadoDefinitivo: false,
    codigo: "NUBEFACT_TIMEOUT",
    message: "Tiempo agotado",
  }), "INCIERTO");
  assert.match(incierto.descripcion, /consulte el estado/i);
});

test("las consultas de Nubefact conservan archivos y estados confirmados", () => {
  const factura = new Factura({ estado: "ACEPTADA", nubefact: {
    modo: "produccion",
    descripcion: "Aceptada por SUNAT",
    enlace: "https://ejemplo.test/documento",
    enlaces: { pdf: "https://ejemplo.test/pdf" },
    cadena_qr: "QR",
  } });
  const config = { modo: "produccion" };
  assert.equal(aplicarConsultaNubefact(factura, { estado: "ENVIANDO" }, config).estado, "ACEPTADA");
  assert.equal(factura.nubefact.descripcion, "Aceptada por SUNAT");

  aplicarConsultaNubefact(factura, {
    estado: "ANULADA",
    enlaces: { cdr: "https://ejemplo.test/cdr", pdf: "" },
  }, config);
  assert.equal(factura.estado, "ANULADA");
  assert.equal(factura.nubefact.enlaces.pdf, "https://ejemplo.test/pdf");
  assert.equal(factura.nubefact.enlaces.cdr, "https://ejemplo.test/cdr");
  assert.equal(factura.nubefact.cadena_qr, "QR");
});

test("la respuesta pública excluye los archivos base64", () => {
  const publico = resultadoPublicoNubefact({
    estado: "ACEPTADA",
    codigo: "0",
    descripcion: "Aceptada",
    enlaces: {},
    archivos: { cdrZipBase64: "contenido-sensible" },
  }, "demo");
  assert.equal(JSON.stringify(publico).includes("contenido-sensible"), false);
});

test("los artefactos fiscales son privados y los controladores exponen las operaciones", () => {
  assert.equal(Factura.schema.path("nubefact.archivos.cdr_zip_base64").options.select, false);
  assert.equal(GuiaRemision.schema.path("transportista.nubefact.archivos.cdr_zip_base64").options.select, false);
  assert.equal(typeof facturaController.enviarNubefact, "function");
  assert.equal(typeof facturaController.consultarNubefact, "function");
  assert.equal(typeof guiaController.enviarNubefact, "function");
  assert.equal(typeof guiaController.consultarNubefact, "function");
  assert.equal(typeof facturaController.descargarNubefactCdr, "function");
  assert.equal(typeof guiaController.descargarNubefactPdf, "function");
});

test("resuelve artefactos base64 o enlaces HTTPS y rechaza enlaces inseguros", () => {
  const embebido = resolverArtefactoNubefact({
    archivos: { cdr_zip_base64: Buffer.from("zip-cdr").toString("base64") },
  }, "cdr", "F001-1");
  assert.equal(embebido.buffer.toString(), "zip-cdr");
  assert.equal(embebido.contentType, "application/zip");

  const remoto = resolverArtefactoNubefact({
    enlaces: { pdf: "https://www.nubefact.com/documentos/f001-1.pdf" },
  }, "pdf", "F001-1");
  assert.match(remoto.enlace, /^https:/);
  assert.equal(resolverArtefactoNubefact({ enlaces: { pdf: "http://inseguro.test/a.pdf" } }, "pdf", "F001-1"), null);
});
