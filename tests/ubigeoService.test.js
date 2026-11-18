const test = require("node:test");
const assert = require("node:assert/strict");

const {
  esUbigeoValido,
  inferirUbigeoDesdeDireccion,
  obtenerUbigeo,
  respuestaCatalogo,
} = require("../src/services/ubigeoService");

test("carga el catálogo oficial y localiza ubigeos conocidos", () => {
  assert.ok(respuestaCatalogo().registros.length >= 1800);
  assert.equal(esUbigeoValido("150135"), true);
  assert.deepEqual(obtenerUbigeo("150135"), {
    codigo: "150135",
    departamento: "LIMA",
    provincia: "LIMA",
    distrito: "SAN MARTIN DE PORRES",
  });
  assert.equal(esUbigeoValido("999999"), false);
});

test("infiere el ubigeo cuando una dirección identifica el distrito", () => {
  assert.equal(
    inferirUbigeoDesdeDireccion(
      "MZA. C LOTE. 18 URB. VILLA GENOVA LIMA - LIMA - SAN MARTIN DE PORRES"
    )?.codigo,
    "150135"
  );
  assert.equal(
    inferirUbigeoDesdeDireccion("AV. CONTRALMIRANTE RAYGADA 111 - CALLAO")
      ?.codigo,
    "070101"
  );
});
