const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const raiz = path.join(__dirname, "..");
const leer = (archivo) => fs.readFileSync(path.join(raiz, archivo), "utf8");

test("Facturación ofrece envío, consulta y archivos de Nubefact", () => {
  const js = leer("public/js/06-invoicing.js");
  assert.match(js, /fac_nubefact_estado_config/);
  assert.match(js, /enviarFacturaNubefact/);
  assert.match(js, /consultarFacturaNubefact/);
  assert.match(js, /\/nubefact\/(?:enviar|estado)/);
  assert.match(js, /PDF Nubefact/);
  assert.match(js, /DEMO/);
});

test("Guías ofrece envío, consulta y archivos de Nubefact", () => {
  const js = leer("public/js/04-guides.js");
  assert.match(js, /gre_nubefact_estado_config/);
  assert.match(js, /enviarGuiaNubefact/);
  assert.match(js, /consultarGuiaNubefact/);
  assert.match(js, /CDR Nubefact/);
  assert.match(js, /no sustentará el traslado/i);
});

test("el backend publica configuración y artefactos para ambos documentos", () => {
  const rutas = leer("src/Routes/index.js");
  assert.match(rutas, /\/nubefact\/configuracion/);
  assert.match(rutas, /\/facturas\/:id\/nubefact\/pdf/);
  assert.match(rutas, /\/guias-remision\/:id\/nubefact\/cdr/);
});

test("muestra el ambiente configurado y permite emitir borradores históricos con permiso de gestión", async () => {
  const aviso = { hidden: true, classList: { toggle() {} }, innerHTML: "" };
  const contexto = vm.createContext({ document: { getElementById: () => aviso, addEventListener() {} } });
  vm.runInContext(leer("public/js/00-core-validation.js"), contexto);
  vm.runInContext(`
    api = async () => ({ lista: true, modo: "produccion", series: { factura: "FFF1", gre_transportista: "VVV1" } });
    usuarioActual = { permisos: ["FACTURACION_GESTIONAR"] };
  `, contexto);

  await contexto.cargarEstadoConfiguracionNubefact("fac_nubefact_estado_config", "listado-facturas");
  assert.equal(aviso.hidden, false);
  assert.match(aviso.innerHTML, /Nubefact PRODUCCIÓN.*FFF1.*VVV1/);
  assert.match(aviso.innerHTML, /href="#listado-facturas">Ir a validación SUNAT/);
  const borrador = { estado: "SIMULADA" };
  const opciones = { id: "factura", permiso: "FACTURACION_GESTIONAR", enviar: "enviarFacturaNubefact", consultar: "consultarFacturaNubefact" };
  assert.match(contexto.htmlAccionesNubefact(borrador, opciones), /onclick="enviarFacturaNubefact\('factura'\)">Enviar vía Nubefact/);
  assert.match(contexto.htmlAccionesNubefact(borrador, { ...opciones, permiso: "GUIAS_GESTIONAR" }), /disabled>Enviar vía Nubefact[\s\S]*Se requiere permiso de emisión/);
  assert.equal(contexto.htmlAccionesNubefact({ ...borrador, sunat: { enviado_en: new Date() } }, opciones), "");

  vm.runInContext('configuracionNubefactCache = { lista: false };', contexto);
  assert.match(contexto.htmlAccionesNubefact(borrador, opciones), /disabled>Enviar vía Nubefact[\s\S]*Revise la configuración/);
});

test("las facturas muestran validación junto al número y las guías muestran Nubefact en Acciones", () => {
  const cuerpos = { "tabla-facturas-body": {}, "tabla-guias-body": {} };
  const contexto = vm.createContext({ document: { getElementById: (id) => cuerpos[id], addEventListener() {} } });
  for (const archivo of ["00-core-validation.js", "04-guides.js", "06-invoicing.js"]) {
    vm.runInContext(leer(`public/js/${archivo}`), contexto);
  }
  vm.runInContext(`
    usuarioActual = { permisos: ["FACTURACION_GESTIONAR", "GUIAS_GESTIONAR"] };
    configuracionNubefactCache = { lista: true, modo: "produccion" };
    const nubefactPendiente = { modo: "produccion", enviado_en: "2026-12-03" };
    facturasSimuladasCache = [
      { _id: "factura-manual", numero: "FFF1-1", origen: "MANUAL", estado: "BORRADOR" },
      { _id: "factura-servicio", numero: "FFF1-2", estado: "ENVIANDO", nubefact: nubefactPendiente },
    ];
    let guiasManualesCache = [
      { _id: "guia-manual", transportista: { numero: "VVV1-1", estado: "BORRADOR" } },
    ];
    operacionesGuiasCache = [
      { operacion: {}, guia: { _id: "guia-servicio", remitente: { numero: "T001-1" }, transportista: { numero: "VVV1-2", estado: "ENVIANDO", nubefact: nubefactPendiente } } },
      { operacion: {}, guia: { _id: "guia-operacion-nueva", remitente: { numero: "T001-3" }, transportista: { numero: "VVV1-3", estado: "BORRADOR" } } },
      { operacion: {}, guia: { _id: "guia-operacion-aceptada", remitente: { numero: "T001-4" }, transportista: { numero: "VVV1-4", estado: "ACEPTADA", nubefact: nubefactPendiente } } },
      { operacion: {}, guia: { _id: "solo-remitente", remitente: { numero: "T001-2" } } },
    ];
    renderTablaFacturas();
    renderTablaGuias();
  `, contexto);

  const facturas = cuerpos["tabla-facturas-body"].innerHTML;
  const guias = cuerpos["tabla-guias-body"].innerHTML;
  assert.match(facturas, /FFF1-1<\/strong><\/td>\s*<td>\s*<div class="nubefact-validacion">[^]*?enviarFacturaNubefact\('factura-manual'\)/);
  assert.match(facturas, /FFF1-2<\/strong><\/td>\s*<td>\s*<div class="nubefact-validacion">[^]*?consultarFacturaNubefact\('factura-servicio'\)/);
  const filasGuias = guias.split("</tr>");
  const fila = (id) => filasGuias.find((html) => html.includes(`'${id}'`)) || "";
  const acciones = (html) => html.slice(html.indexOf('<div class="guia-pdf-actions">'));
  assert.match(acciones(fila("guia-manual")), /enviarGuiaNubefact\('guia-manual'\)">Enviar vía Nubefact/);
  assert.match(acciones(fila("guia-manual")), /\/api\/guias-remision\/guia-manual\/xml/);
  assert.match(acciones(fila("guia-manual")), /disabled>Consultar estado/);
  assert.match(acciones(fila("guia-operacion-nueva")), /enviarGuiaNubefact\('guia-operacion-nueva'\)">Enviar vía Nubefact/);
  assert.match(acciones(fila("guia-operacion-nueva")), /disabled [^>]+>CDR Nubefact/);
  assert.match(acciones(fila("guia-servicio")), /consultarGuiaNubefact\('guia-servicio'\)">Consultar estado/);
  for (const tipo of ["pdf", "xml", "cdr"]) {
    assert.ok(acciones(fila("guia-operacion-aceptada")).includes(`abrirArtefactoGuiaNubefact('guia-operacion-aceptada','${tipo}')`));
  }
  assert.match(acciones(fila("solo-remitente")), /editarGuiaRemision\('solo-remitente'\)">Preparar GRE Transportista/);
  assert.match(guias, /Prepare la GRE Transportista/);
  assert.doesNotMatch(guias, /(?:enviar|consultar)GuiaNubefact\('solo-remitente'\)/);
});

test("abre un archivo externo de una GRE manual y descarga los ZIP por la API", () => {
  const acciones = [];
  const contexto = vm.createContext({
    guiasManualesCache: [{ _id: "manual", transportista: { nubefact: { enlaces: { pdf: "https://ejemplo.test/guia.pdf" } } } }],
    operacionesGuiasCache: [],
    abrirEnlaceNubefactSeguro: (url) => acciones.push(url),
    abrirPdfAutenticado: (url, descargar) => acciones.push([url, descargar]),
  });
  vm.runInContext(leer("public/js/04-guides.js"), contexto);
  contexto.abrirArtefactoGuiaNubefact("manual", "pdf");
  contexto.abrirArtefactoGuiaNubefact("manual", "cdr");
  assert.deepEqual(acciones, ["https://ejemplo.test/guia.pdf", ["/api/guias-remision/manual/nubefact/cdr", true]]);
});
