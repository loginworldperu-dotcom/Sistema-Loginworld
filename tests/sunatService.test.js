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
      tipo_persona: "PERSONA_JURIDICA",
      razon_social: "BANCO DE CREDITO DEL PERU",
      direccion_fiscal: "JR. CENTENARIO NRO 156",
      estado: "ACTIVO",
      condicion: "HABIDO",
      ubigeo: "",
      fecha_inicio_actividades: "",
      actividades_economicas: "",
      fuente: "SUNAT",
      actualizado_al: "2026-08-20",
    }
  );
});

test("consulta el RUC 20 en ConsultadeRUC.pe y trae sus actividades económicas", async () => {
  const empresa = await consultarRuc("20100047218", {
    env: { SUNAT_RUC_API_TOKEN: "token-de-prueba" },
    fetchImpl: async (url, opciones) => {
      assert.equal(url, "https://consultaderuc.pe/api/v1/ruc/20100047218");
      assert.equal(opciones.headers.Authorization, "Bearer token-de-prueba");
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: {
            ruc: "20100047218",
            razon_social: "BANCO DE CREDITO DEL PERU",
            direccion: "LIMA",
            estado: "ACTIVO",
            condicion_domicilio: "HABIDO",
            perfil: {
              actividad_economica: "INTERMEDIACION MONETARIA",
              actividad_economica_secundaria: "OTROS TIPOS DE INTERMEDIACION",
              actividad_economica_ciiu4: "OTROS TIPOS DE INTERMEDIACION MONETARIA",
            },
          },
        }),
      };
    },
  });

  assert.equal(empresa.razon_social, "BANCO DE CREDITO DEL PERU");
  assert.equal(empresa.direccion_fiscal, "LIMA");
  assert.equal(
    empresa.actividades_economicas,
    "Principal - OTROS TIPOS DE INTERMEDIACION MONETARIA\nSecundaria - OTROS TIPOS DE INTERMEDIACION"
  );
});

test("un RUC 20 sin credencial no consulta ningún proveedor", async () => {
  const fetchImpl = test.mock.fn();
  await assert.rejects(
    consultarRuc("20100047218", { env: {}, fetchImpl }),
    { status: 503, message: /Falta configurar la credencial/ }
  );
  assert.equal(fetchImpl.mock.callCount(), 0);
});

test("consulta el RUC 10 en ConsultadeRUC.pe y normaliza su padrón", async () => {
  const ruc = "10000000006";
  const resultado = await consultarRuc(ruc, {
    env: { SUNAT_RUC_API_TOKEN: "token-de-prueba" },
    fetchImpl: async (url, opciones) => {
      assert.equal(url, `https://consultaderuc.pe/api/v1/ruc/${ruc}`);
      assert.equal(opciones.method, "GET");
      assert.equal(opciones.headers.Authorization, "Bearer token-de-prueba");
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: {
            ruc,
            razon_social: "Titular de prueba",
            estado: "ACTIVO",
            condicion_domicilio: "HABIDO",
            direccion: null,
            ubigeo: null,
          },
          padron: { actualizado_el: "2026-09-03" },
        }),
      };
    },
  });

  assert.equal(resultado.ruc, ruc);
  assert.equal(resultado.tipo_persona, "PERSONA_NATURAL");
  assert.equal(resultado.razon_social, "Titular de prueba");
  assert.equal(resultado.estado, "ACTIVO");
  assert.equal(resultado.condicion, "HABIDO");
  assert.equal(resultado.direccion_fiscal, "");
  assert.equal(resultado.actualizado_al, "2026-09-03");
});

test("un RUC 10 sin credencial queda pendiente de configuración", async () => {
  const fetchImpl = test.mock.fn();
  await assert.rejects(
    consultarRuc("10000000006", { env: {}, fetchImpl }),
    { status: 503, message: /Falta configurar la credencial/ }
  );
  assert.equal(fetchImpl.mock.callCount(), 0);
});

test("informa cuando se alcanza el límite de consultas de ConsultadeRUC.pe", async () => {
  const fetchImpl = test.mock.fn(async () => ({ status: 429 }));
  await assert.rejects(
    consultarRuc("20100047218", {
      env: { SUNAT_RUC_API_TOKEN: "token-de-prueba" },
      fetchImpl,
    }),
    { status: 503, message: /límite de consultas/ }
  );
  assert.equal(fetchImpl.mock.callCount(), 1);
});

test("un prefijo distinto de 10 y 20 queda para ingreso manual", async () => {
  const fetchImpl = test.mock.fn();
  await assert.rejects(
    consultarRuc("15000000008", {
      env: { SUNAT_RUC_API_TOKEN: "token-de-prueba" },
      fetchImpl,
    }),
    { status: 422, message: /Ingrese los datos manualmente/ }
  );
  assert.equal(fetchImpl.mock.callCount(), 0);
});

test("distingue un RUC ausente de un fallo de acceso al proveedor", async () => {
  const env = { SUNAT_RUC_API_TOKEN: "token-de-prueba" };
  await assert.rejects(
    consultarRuc("10000000006", { env, fetchImpl: async () => ({ status: 404 }) }),
    { status: 404, message: /no encontró/ }
  );
  await assert.rejects(
    consultarRuc("10000000006", { env, fetchImpl: async () => ({ status: 401 }) }),
    { status: 503, message: /rechazó el acceso/ }
  );
});

test("normaliza fecha de inicio y actividades económicas", () => {
  const conFecha = normalizarRespuestaRuc(
    { ruc: "20100047218", razon_social: "EMPRESA", fecha_inicio_actividades: "10/06/2021" },
    "20100047218"
  );
  assert.equal(conFecha.fecha_inicio_actividades, "2021-06-10");

  const conPerfil = normalizarRespuestaRuc(
    {
      data: {
        ruc: "20100047218",
        razon_social: "EMPRESA",
        perfil: {
          actividad_economica: "OTRAS ACTIVIDADES DE INFORMATICA",
          actividad_economica_secundaria: null,
        },
      },
    },
    "20100047218"
  );
  assert.equal(conPerfil.actividades_economicas, "Principal - OTRAS ACTIVIDADES DE INFORMATICA");
  assert.equal(conPerfil.fecha_inicio_actividades, "");
});

test("rechaza datos que pertenecen a otro RUC", () => {
  assert.throws(
    () => normalizarRespuestaRuc({ ruc: "20100047218", razon_social: "Otro titular" }, "10000000006"),
    { status: 502, message: /RUC distinto/ }
  );
});
