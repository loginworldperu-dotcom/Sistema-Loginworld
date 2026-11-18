const test = require("node:test");
const assert = require("node:assert/strict");

const {
  mapearConsultaFacturaNubefact,
  mapearConsultaGreTransportistaNubefact,
  mapearFacturaNubefact,
  mapearGreTransportistaNubefact,
} = require("../src/services/nubefactMapperService");

function facturaEjemplo() {
  return {
    numero: "F001-00000001",
    cliente: {
      ruc: "20100047218",
      razon_social: "CLIENTE DE PRUEBA S.A.",
      direccion_fiscal: "AV. CLIENTE 123, LIMA",
    },
    comprobante: {
      fecha_emision: new Date("2026-09-22T15:30:00.000Z"),
      fecha_vencimiento: new Date("2026-10-22T15:30:00.000Z"),
      moneda: "PEN",
      forma_pago: "CREDITO",
      dias_credito: 30,
      observacion: "PRUEBA DE MAPEO",
    },
    servicio: {
      cantidad: 1,
      unidad_medida: "UNIDAD",
      descripcion: "SERVICIO DE TRANSPORTE DE CARGA",
      valor_unitario: 1000,
    },
    referencias: {
      numero_orden_servicio: "LWD000001",
      guia_remision_remitente: "T001-1",
      guia_remision_transportista: "V001-1",
      punto_partida_ubigeo: "070101",
      punto_partida_direccion: "AV. PRUEBA 100, CALLAO",
      punto_llegada_ubigeo: "150135",
      punto_llegada_direccion: "AV. PRUEBA 200, LIMA",
    },
    totales: { subtotal: 1000, igv_porcentaje: 18, igv: 180, total: 1180 },
    detraccion: {
      aplica: true,
      codigo_bien_servicio: "027",
      porcentaje: 4,
      monto: 47,
      valor_referencial_servicio: 1000,
      valor_referencial_carga_efectiva: 1000,
      valor_referencial_carga_util_nominal: 700,
      detalle_viaje: "CALLAO A SAN MARTIN DE PORRES",
    },
  };
}

function guiaEjemplo() {
  return {
    transportista: {
      numero: "V001-00000001",
      fecha_emision: new Date("2026-09-22T15:30:00.000Z"),
      fecha_inicio_traslado: new Date("2026-09-23T13:00:00.000Z"),
      punto_partida: "AV. PRUEBA 100, CALLAO",
      punto_partida_ubigeo: "070101",
      punto_llegada: "AV. PRUEBA 200, LIMA",
      punto_llegada_ubigeo: "150135",
      emisor: { ruc: "20613059548", razon_social: "LOGISTC WORLD INTERNATIONAL S.A.C." },
      remitente: {
        ruc: "20100047218",
        razon_social: "REMITENTE DE PRUEBA S.A.",
        direccion: "AV. REMITENTE 100, LIMA",
      },
      destinatario: { ruc: "20100047218", razon_social: "DESTINATARIO DE PRUEBA S.A." },
      guia_remitente_numero: "T001-1",
      carga: {
        descripcion: "CARGA GENERAL",
        cantidad: 2,
        unidad_medida: "UNIDAD",
        peso_bruto: 1200,
        unidad_peso: "KGM",
        contenedor_numero: "MSKU1234567",
      },
      vehiculo: {
        placa_principal: "ABC-123",
        placa_secundaria: "DEF-456",
        registro_mtc: "MTC-123",
      },
      conductor: {
        nombre: "JUAN CARLOS PEREZ LOPEZ",
        nombres: "JUAN CARLOS",
        apellidos: "PEREZ LOPEZ",
        documento: "12345678",
        licencia: "Q12345678",
      },
      traslado: { pagador_flete: "REMITENTE" },
      observaciones: "PRUEBA DE MAPEO",
    },
  };
}

test("mapea una factura de transporte con detracción al JSON de Nubefact", () => {
  const payload = mapearFacturaNubefact(facturaEjemplo());

  assert.equal(payload.operacion, "generar_comprobante");
  assert.equal(payload.tipo_de_comprobante, 1);
  assert.equal(payload.serie, "F001");
  assert.equal(payload.numero, 1);
  assert.equal(payload.sunat_transaction, 33);
  assert.equal(payload.detraccion_tipo, 25);
  assert.equal(payload.medio_de_pago_detraccion, 1);
  assert.equal(payload.items[0].unidad_de_medida, "ZZ");
  assert.equal(payload.items[0].total, 1180);
  assert.deepEqual(payload.guias, [
    { guia_tipo: 1, guia_serie_numero: "T001-1" },
    { guia_tipo: 2, guia_serie_numero: "V001-1" },
  ]);
  assert.deepEqual(payload.venta_al_credito, [
    { cuota: 1, fecha_de_pago: "22-10-2026", importe: 1133 },
  ]);
});

test("mapea una GRE Transportista con vehículo secundario y GRE Remitente relacionada", () => {
  const payload = mapearGreTransportistaNubefact(guiaEjemplo());

  assert.equal(payload.operacion, "generar_guia");
  assert.equal(payload.tipo_de_comprobante, 8);
  assert.equal(payload.serie, "V001");
  assert.equal(payload.numero, 1);
  assert.equal(payload.cliente_numero_de_documento, "20100047218");
  assert.equal(payload.transportista_placa_numero, "ABC123");
  assert.equal(payload.mtc, "MTC123");
  assert.equal(payload.sunat_envio_indicador, "01");
  assert.equal(payload.numero_de_bultos, undefined);
  assert.equal(payload.tipo_de_transporte, undefined);
  assert.equal(payload.transportista_denominacion, undefined);
  assert.equal(payload.fecha_de_entrega_al_transportista, "23-09-2026");
  assert.equal(payload.punto_de_partida_codigo_establecimiento_sunat, "0000");
  assert.equal(payload.items[0].cantidad, 2);
  assert.deepEqual(payload.documento_relacionado, [
    { tipo: "09", serie: "T001", numero: 1 },
  ]);
  assert.deepEqual(payload.vehiculos_secundarios, [{ placa_numero: "DEF456" }]);
});

test("normaliza KG a NIU en el ítem y conserva el peso separado en KGM", () => {
  const guia = guiaEjemplo();
  guia.transportista.carga.unidad_medida = "KG";

  const payload = mapearGreTransportistaNubefact(guia);

  assert.equal(payload.items[0].unidad_de_medida, "NIU");
  assert.equal(payload.peso_bruto_unidad_de_medida, "KGM");
});

test("mapea consultas sin conservar ceros a la izquierda", () => {
  assert.deepEqual(mapearConsultaFacturaNubefact("F001-00000123"), {
    operacion: "consultar_comprobante",
    tipo_de_comprobante: 1,
    serie: "F001",
    numero: 123,
  });
  assert.deepEqual(mapearConsultaGreTransportistaNubefact("V001-00000456"), {
    operacion: "consultar_guia",
    tipo_de_comprobante: 8,
    serie: "V001",
    numero: 456,
  });
});

test("mapea indicadores documentados y rechaza combinaciones sin representación", () => {
  const guia = guiaEjemplo();
  guia.transportista.traslado.retorno_vehiculo_vacio = true;
  assert.equal(mapearGreTransportistaNubefact(guia).sunat_envio_indicador, "05");

  guia.transportista.traslado.retorno_envases_vacios = true;
  assert.throws(
    () => mapearGreTransportistaNubefact(guia),
    /admite un solo sunat_envio_indicador/
  );
});

test("rechaza totales inconsistentes antes de construir el payload", () => {
  const factura = facturaEjemplo();
  factura.totales.total = 1179;
  assert.throws(() => mapearFacturaNubefact(factura), /no son consistentes/);
});
