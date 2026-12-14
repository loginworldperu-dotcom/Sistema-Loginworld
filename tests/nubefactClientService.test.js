const test = require("node:test");
const assert = require("node:assert/strict");

const {
  clasificarRespuestaNubefact,
  consultarFacturaNubefact,
  consultarGreTransportistaNubefact,
  solicitarNubefact,
} = require("../src/services/nubefactClientService");
const {
  diagnosticarConfiguracionNubefact,
} = require("../src/services/nubefactConfigService");

const config = {
  modo: "demo",
  ruta: "https://api.nubefact.com/api/v1/cuenta-prueba",
  token: "token-secreto-de-prueba-con-mas-de-treinta-caracteres",
  timeoutMs: 5_000,
};

function respuestaJson(datos, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() { return JSON.stringify(datos); },
  };
}

test("envía JSON con el esquema de autenticación de Nubefact", async () => {
  let solicitud;
  const fetchImpl = async (url, opciones) => {
    solicitud = { url, opciones };
    return respuestaJson({ aceptada_por_sunat: false });
  };

  await solicitarNubefact({ operacion: "consultar_comprobante" }, { config, fetchImpl });

  assert.equal(solicitud.url, config.ruta);
  assert.equal(solicitud.opciones.method, "POST");
  assert.equal(solicitud.opciones.headers.Authorization, config.token);
  assert.equal(solicitud.opciones.headers["Content-Type"], "application/json; charset=utf-8");
  assert.deepEqual(JSON.parse(solicitud.opciones.body), { operacion: "consultar_comprobante" });
});

test("consulta una factura usando el mapeador y clasifica una aceptación", async () => {
  const fetchImpl = async (_url, opciones) => {
    assert.deepEqual(JSON.parse(opciones.body), {
      operacion: "consultar_comprobante",
      tipo_de_comprobante: 1,
      serie: "F001",
      numero: 12,
    });
    return respuestaJson({
      aceptada_por_sunat: true,
      sunat_responsecode: "0",
      sunat_description: "Documento aceptado",
      enlace_del_pdf: "https://nubefact.test/factura.pdf",
    });
  };

  const respuesta = await consultarFacturaNubefact("F001-00000012", { config, fetchImpl });
  assert.equal(respuesta.resultado.estado, "ACEPTADA");
  assert.equal(respuesta.resultado.enlaces.pdf, "https://nubefact.test/factura.pdf");
});

test("distingue procesamiento, observación, rechazo y error de transporte", () => {
  assert.equal(clasificarRespuestaNubefact({ aceptada_por_sunat: false }).estado, "ENVIANDO");
  assert.equal(clasificarRespuestaNubefact({
    aceptada_por_sunat: true,
    sunat_responsecode: "0",
    sunat_note: "Observación tributaria",
  }).estado, "OBSERVADA");
  assert.equal(clasificarRespuestaNubefact({
    aceptada_por_sunat: false,
    sunat_responsecode: "2335",
  }).estado, "RECHAZADA");
  assert.equal(clasificarRespuestaNubefact({ sunat_soap_error: "Sin conexión" }).estado, "ERROR");
});

test("reconoce el código 3433 en el detalle SOAP de una GRE", async () => {
  const datos = {
    aceptada_por_sunat: false,
    sunat_soap_error: '[{"numError"=>"3433", "desError"=>"La GRE remitente no existe"}]',
  };
  const fetchImpl = async () => respuestaJson(datos);
  const { resultado } = await consultarGreTransportistaNubefact("VVV1-0005", { config, fetchImpl });
  assert.equal(resultado.estado, "RECHAZADA");
  assert.equal(resultado.codigo, "3433");
  assert.equal(resultado.descripcion, datos.sunat_soap_error);
  assert.equal(clasificarRespuestaNubefact(datos, "consultar_comprobante").estado, "ERROR");
  assert.equal(clasificarRespuestaNubefact({
    sunat_soap_error: "Sin conexión",
  }, "consultar_guia").estado, "ERROR");
});

test("no incorpora el token en errores HTTP", async () => {
  const fetchImpl = async () => respuestaJson({ errors: ["Documento inválido"] }, 422);
  await assert.rejects(
    solicitarNubefact({ operacion: "prueba" }, { config, fetchImpl }),
    (error) => error.message === "Documento inválido" && !error.message.includes(config.token)
  );
});

test("el diagnóstico nunca devuelve el valor del token", () => {
  const anterior = {
    modo: process.env.NUBEFACT_MODO,
    ruta: process.env.NUBEFACT_API_URL,
    token: process.env.NUBEFACT_API_TOKEN,
    proveedor: process.env.EMISION_FISCAL_PROVEEDOR,
    facturaSerie: process.env.NUBEFACT_FACTURA_SERIE,
    greSerie: process.env.NUBEFACT_GRE_TRANSPORTISTA_SERIE,
  };
  process.env.NUBEFACT_MODO = "demo";
  process.env.NUBEFACT_API_URL = config.ruta;
  process.env.NUBEFACT_API_TOKEN = config.token;
  process.env.EMISION_FISCAL_PROVEEDOR = "nubefact";
  process.env.NUBEFACT_FACTURA_SERIE = "FFF1";
  process.env.NUBEFACT_GRE_TRANSPORTISTA_SERIE = "VVV1";
  try {
    const diagnostico = diagnosticarConfiguracionNubefact();
    assert.equal(diagnostico.lista, true);
    assert.equal(diagnostico.host, "api.nubefact.com");
    assert.equal(diagnostico.proveedor_principal, true);
    assert.deepEqual(diagnostico.series, {
      factura: "FFF1",
      gre_transportista: "VVV1",
    });
    assert.equal(JSON.stringify(diagnostico).includes(config.token), false);
  } finally {
    if (anterior.modo === undefined) delete process.env.NUBEFACT_MODO;
    else process.env.NUBEFACT_MODO = anterior.modo;
    if (anterior.ruta === undefined) delete process.env.NUBEFACT_API_URL;
    else process.env.NUBEFACT_API_URL = anterior.ruta;
    if (anterior.token === undefined) delete process.env.NUBEFACT_API_TOKEN;
    else process.env.NUBEFACT_API_TOKEN = anterior.token;
    if (anterior.proveedor === undefined) delete process.env.EMISION_FISCAL_PROVEEDOR;
    else process.env.EMISION_FISCAL_PROVEEDOR = anterior.proveedor;
    if (anterior.facturaSerie === undefined) delete process.env.NUBEFACT_FACTURA_SERIE;
    else process.env.NUBEFACT_FACTURA_SERIE = anterior.facturaSerie;
    if (anterior.greSerie === undefined) delete process.env.NUBEFACT_GRE_TRANSPORTISTA_SERIE;
    else process.env.NUBEFACT_GRE_TRANSPORTISTA_SERIE = anterior.greSerie;
  }
});

test("el diagnóstico exige un modo explícito y reconoce producción", () => {
  const anterior = {
    modo: process.env.NUBEFACT_MODO,
    ruta: process.env.NUBEFACT_API_URL,
    token: process.env.NUBEFACT_API_TOKEN,
  };
  process.env.NUBEFACT_API_URL = config.ruta;
  process.env.NUBEFACT_API_TOKEN = config.token;
  try {
    delete process.env.NUBEFACT_MODO;
    assert.equal(diagnosticarConfiguracionNubefact().lista, false);
    assert.ok(diagnosticarConfiguracionNubefact().faltantes.some((item) => item.includes("NUBEFACT_MODO")));

    process.env.NUBEFACT_MODO = "produccion";
    const diagnostico = diagnosticarConfiguracionNubefact();
    assert.equal(diagnostico.lista, true);
    assert.equal(diagnostico.modo, "produccion");
  } finally {
    if (anterior.modo === undefined) delete process.env.NUBEFACT_MODO;
    else process.env.NUBEFACT_MODO = anterior.modo;
    if (anterior.ruta === undefined) delete process.env.NUBEFACT_API_URL;
    else process.env.NUBEFACT_API_URL = anterior.ruta;
    if (anterior.token === undefined) delete process.env.NUBEFACT_API_TOKEN;
    else process.env.NUBEFACT_API_TOKEN = anterior.token;
  }
});
