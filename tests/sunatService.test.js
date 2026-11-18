const test = require("node:test");
const assert = require("node:assert/strict");

const {
  consultarRuc,
  normalizarRespuestaRuc,
  validarRuc,
} = require("../src/services/sunatService");

test("valida el dígito verificador de un RUC peruano", () => {
  assert.equal(validarRuc("20100047218"), true);
  assert.equal(validarRuc("20100047219"), false);
  assert.equal(validarRuc("123"), false);
});

test("normaliza los datos necesarios para el registro de entidad", () => {
  assert.deepEqual(
    normalizarRespuestaRuc(
      {
        ruc: "20100047218",
        razon_social: "BANCO DE CREDITO DEL PERU",
        direccion: "JR. CENTENARIO NRO 156",
        estado: "ACTIVO",
        condicion: "HABIDO",
        source: "SUNAT",
        as_of: "2026-08-20",
      },
      "20100047218"
    ),
    {
      ruc: "20100047218",
      razon_social: "BANCO DE CREDITO DEL PERU",
      direccion_fiscal: "JR. CENTENARIO NRO 156",
      estado: "ACTIVO",
      condicion: "HABIDO",
      ubigeo: "",
      fuente: "SUNAT",
      actualizado_al: "2026-08-20",
    }
  );
});

test("consulta el proveedor desde el servidor y devuelve una respuesta segura", async () => {
  let urlConsultada = "";
  const empresa = await consultarRuc("20100047218", {
    fetchImpl: async (url) => {
      urlConsultada = url;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          ruc: "20100047218",
          razon_social: "BANCO DE CREDITO DEL PERU",
          direccion: "LIMA",
          estado: "ACTIVO",
          condicion: "HABIDO",
        }),
      };
    },
  });

  assert.match(urlConsultada, /20100047218/);
  assert.equal(empresa.razon_social, "BANCO DE CREDITO DEL PERU");
  assert.equal(empresa.direccion_fiscal, "LIMA");
});
