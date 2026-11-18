const test = require("node:test");
const assert = require("node:assert/strict");
const { PassThrough } = require("node:stream");

const {
  construirObservaciones,
  normalizarNumeroGuia,
  numeroGuiaRemitenteValido,
  redondearPeso,
} = require("../src/services/guiaRemisionService");
const {
  generarGuiaTransportistaPdf,
} = require("../src/services/guiaTransportistaPdfService");
const GuiaRemision = require("../src/models/guiaRemisionModel");
const {
  _internals: guiaControllerInternals,
} = require("../src/controllers/guiaRemisionController");

function guiaEjemplo() {
  return {
    numero_orden_servicio: "LWD017777",
    remitente: {
      numero: "EG07-4517",
    },
    transportista: {
      estado: "SIMULADA",
      numero: "SIM-GRT-000001",
      fecha_emision: new Date("2026-08-25T21:15:00.000Z"),
      fecha_inicio_traslado: new Date("2026-08-26T13:00:00.000Z"),
      punto_partida:
        "AV. CONTRALMIRANTE RAYGADA 111 - PUERTO DEL CALLAO - CALLAO",
      punto_llegada:
        "AV. OQUENDO MZ. H-S URB. INDUSTRIAL OQUENDO - CALLAO",
      emisor: {
        ruc: "20613059548",
        razon_social: "LOGISTC WORLD INTERNATIONAL S.A.C.",
        direccion:
          "URB. VILLA GENOVA MZA. C LOTE. 18 - SAN MARTIN DE PORRES - LIMA",
      },
      remitente: {
        ruc: "20100312736",
        razon_social: "MERCANTIL S.A.",
      },
      destinatario: {
        ruc: "20100312736",
        razon_social: "MERCANTIL S.A.",
      },
      guia_remitente_numero: "EG07-4517",
      carga: {
        descripcion: "CONTENEDOR DE IMPORTACION CON CARGA GENERAL",
        cantidad: 1,
        unidad_medida: "UNIDAD",
        peso_bruto: 27816,
        unidad_peso: "KGM",
        contenedor_numero: "MRSU7451168",
        precinto_numero: "MLCN7626201",
      },
      traslado: {
        transbordo_programado: false,
        retorno_vehiculo_vacio: false,
        retorno_envases_vacios: false,
        transporte_subcontratado: false,
        pagador_flete: "SIN_PAGADOR",
      },
      vehiculo: {
        placa_principal: "ATV723",
        placa_secundaria: "T6Y988",
        tipo: "TRACTO",
        marca: "VOLVO",
        modelo: "FH",
        registro_mtc: "1528381CNG",
      },
      conductor: {
        nombre: "MERA PARRINANGO JOSE JAIME",
        documento: "10195725",
        licencia: "Q10195725",
      },
      observaciones: "",
    },
  };
}

test("normaliza y valida correlativos de GRE Remitente", () => {
  assert.equal(normalizarNumeroGuia(" eg07 - 00004517 "), "EG07-00004517");
  assert.equal(numeroGuiaRemitenteValido("EG07-00004517"), true);
  assert.equal(numeroGuiaRemitenteValido("EG7-4517"), false);
});

test("redondea peso y conserva solamente la observación manual", () => {
  assert.equal(redondearPeso(27816.1236), 27816.124);
  assert.equal(
    construirObservaciones({
      orden: "LWD017777",
      contenedor: "MRSU7451168",
      observacion: "CARGA IMO",
    }),
    "CARGA IMO"
  );
  assert.equal(construirObservaciones({ observacion: "" }), "");
});

test("mantiene los datos de traslado restaurados en el esquema", () => {
  const remitente = GuiaRemision.schema.path("remitente").schema;
  const transportista = GuiaRemision.schema.path("transportista").schema;

  assert.equal(remitente.path("fecha_entrega_transportista"), undefined);
  assert.ok(transportista.path("traslado.transbordo_programado"));
  assert.ok(transportista.path("traslado.retorno_vehiculo_vacio"));
  assert.ok(transportista.path("traslado.retorno_envases_vacios"));
  assert.ok(transportista.path("traslado.transporte_subcontratado"));
  assert.ok(transportista.path("subcontratador.ruc"));
  assert.ok(transportista.path("subcontratador.razon_social"));
  assert.ok(transportista.path("pagador.ruc"));
  assert.ok(transportista.path("pagador.razon_social"));
  assert.ok(transportista.path("observacion_adicional"));
});

test("permite editar el destinatario conservando datos del cliente como respaldo", () => {
  const operacion = {
    cotizacion: {
      cliente: {
        documento: "20100312736",
        razon_social: "CLIENTE BASE S.A.",
        direccion_fiscal: "LIMA",
      },
    },
  };

  assert.deepEqual(
    guiaControllerInternals.entidadDestinatario(operacion, {
      razon_social: "DESTINATARIO EDITADO S.A.C.",
    }),
    {
      ruc: "20100312736",
      razon_social: "DESTINATARIO EDITADO S.A.C.",
      direccion: "LIMA",
    }
  );
});

test("genera un PDF valido de GRE Transportista simulada", async () => {
  const salida = new PassThrough();
  const fragmentos = [];
  salida.on("data", (fragmento) => fragmentos.push(fragmento));
  const terminado = new Promise((resolve, reject) => {
    salida.on("finish", resolve);
    salida.on("error", reject);
  });

  generarGuiaTransportistaPdf(guiaEjemplo(), salida);
  await terminado;

  const pdf = Buffer.concat(fragmentos);
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  assert.ok(pdf.length > 5000);
});

test("genera un PDF cuando faltan bienes, vehículo y chofer", async () => {
  const guia = guiaEjemplo();
  guia.transportista.carga = {};
  guia.transportista.vehiculo = {};
  guia.transportista.conductor = {};
  guia.transportista.observaciones = "OS ORD0000018600 FN01-34545 | OS ORD0000018600 FN01-34545";
  const salida = new PassThrough();
  const fragmentos = [];
  salida.on("data", (fragmento) => fragmentos.push(fragmento));
  const terminado = new Promise((resolve, reject) => {
    salida.on("finish", resolve);
    salida.on("error", reject);
  });
  generarGuiaTransportistaPdf(guia, salida);
  await terminado;
  assert.equal(Buffer.concat(fragmentos).subarray(0, 5).toString(), "%PDF-");
});
