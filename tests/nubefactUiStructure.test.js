const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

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
  const rutas = leer("src/routes/index.js");
  assert.match(rutas, /\/nubefact\/configuracion/);
  assert.match(rutas, /\/facturas\/:id\/nubefact\/pdf/);
  assert.match(rutas, /\/guias-remision\/:id\/nubefact\/cdr/);
});
