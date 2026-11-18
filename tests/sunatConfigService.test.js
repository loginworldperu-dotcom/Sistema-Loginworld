const test = require("node:test");
const assert = require("node:assert/strict");

const { diagnosticarConfiguracion, exigirConfiguracion } = require("../src/services/sunatConfigService");

test("el beta CPE exige certificado para firmar y la GRE REST sigue bloqueada", () => {
  const claves = [
    "SUNAT_HABILITADO",
    "SUNAT_MODO",
    "SUNAT_CERTIFICADO_PFX",
    "SUNAT_CERTIFICADO_CLAVE",
    "SUNAT_SOL_USUARIO",
    "SUNAT_SOL_CLAVE",
    "FACTURA_EMISOR_RUC",
    "FACTURA_EMISOR_RAZON_SOCIAL",
    "FACTURA_EMISOR_DIRECCION",
    "FACTURA_EMISOR_UBIGEO",
  ];
  const anterior = new Map(claves.map((clave) => [clave, process.env[clave]]));
  Object.assign(process.env, {
    SUNAT_HABILITADO: "true",
    SUNAT_MODO: "beta",
    SUNAT_CERTIFICADO_PFX: "",
    SUNAT_CERTIFICADO_CLAVE: "",
    SUNAT_SOL_USUARIO: "",
    SUNAT_SOL_CLAVE: "",
    FACTURA_EMISOR_RUC: "20613059548",
    FACTURA_EMISOR_RAZON_SOCIAL: "EMISOR DE PRUEBA S.A.C.",
    FACTURA_EMISOR_DIRECCION: "AV. PRUEBA 123",
    FACTURA_EMISOR_UBIGEO: "150135",
  });

  try {
    const diagnostico = diagnosticarConfiguracion();
    assert.equal(diagnostico.modo, "beta");
    assert.equal(diagnostico.factura.lista, false);
    assert.ok(diagnostico.factura.faltantes.includes("SUNAT_CERTIFICADO_PFX (requerido para firmar el XML, también en beta)"));
    assert.ok(diagnostico.factura.faltantes.includes("SUNAT_CERTIFICADO_CLAVE"));
    assert.equal(diagnostico.gre.beta_disponible, false);
    assert.throws(() => exigirConfiguracion("gre"), { codigo: "SUNAT_GRE_SIN_BETA", status: 409 });
  } finally {
    for (const [clave, valor] of anterior) {
      if (valor === undefined) delete process.env[clave];
      else process.env[clave] = valor;
    }
  }
});
