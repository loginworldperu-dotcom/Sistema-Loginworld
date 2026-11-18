const test = require("node:test");
const assert = require("node:assert/strict");

const {
  normalizarServicioCargaSuelta,
} = require("../src/services/cargaSueltaService");

test("calcula y suma filas en centímetros y metros", () => {
  const servicio = normalizarServicioCargaSuelta({
    tipo_carga: "CARGA_SUELTA",
    detalle_carga_suelta: [
      {
        tipo: "CAJA",
        cantidad: 2,
        peso_unitario: 10,
        unidad_peso: "KG",
        unidad_dimensiones: "CM",
        largo: 100,
        ancho: 50,
        alto: 40,
      },
      {
        tipo: "IBC",
        cantidad: 1,
        peso_unitario: 1,
        unidad_peso: "TM",
        unidad_dimensiones: "M",
        largo: 1.2,
        ancho: 1,
        alto: 1,
      },
    ],
  });

  assert.equal(servicio.detalle_carga_suelta[0].volumen_total_m3, 0.4);
  assert.equal(servicio.detalle_carga_suelta[1].volumen_total_m3, 1.2);
  assert.equal(servicio.volumen_total_m3, 1.6);
  assert.equal(servicio.volumen_completo, true);
  assert.equal(servicio.peso, 1020);
  assert.equal(servicio.unidad_medida, "KG");
  assert.equal(servicio.cantidad, 3);
});

test("permite omitir por completo el cálculo de volumen", () => {
  const servicio = normalizarServicioCargaSuelta({
    tipo_carga: "CARGA_SUELTA",
    detalle_carga_suelta: [
      {
        tipo: "BIGBAG",
        cantidad: 4,
        peso_unitario: 500,
        unidad_peso: "KG",
        unidad_dimensiones: "CM",
        largo: null,
        ancho: null,
        alto: null,
      },
    ],
  });

  assert.equal(servicio.volumen_total_m3, null);
  assert.equal(servicio.volumen_completo, false);
  assert.equal(servicio.medidas, "");
});

test("acepta bolsas como tipo de carga suelta", () => {
  const servicio = normalizarServicioCargaSuelta({
    tipo_carga: "CARGA_SUELTA",
    detalle_carga_suelta: [
      {
        tipo: "BOLSAS",
        cantidad: 10,
        peso_unitario: 25,
        unidad_peso: "KG",
        unidad_dimensiones: "CM",
      },
    ],
  });

  assert.equal(servicio.tipo_carga_suelta, "BOLSAS");
  assert.equal(servicio.cantidad, 10);
  assert.equal(servicio.peso, 250);
});

test("marca el volumen como parcial si una fila no tiene dimensiones", () => {
  const servicio = normalizarServicioCargaSuelta({
    tipo_carga: "CARGA_SUELTA",
    detalle_carga_suelta: [
      {
        tipo: "CAJA",
        cantidad: 1,
        peso_unitario: 5,
        unidad_peso: "KG",
        unidad_dimensiones: "CM",
        largo: 50,
        ancho: 40,
        alto: 30,
      },
      {
        tipo: "OTRO",
        tipo_otro: "SACO",
        cantidad: 2,
        peso_unitario: 20,
        unidad_peso: "KG",
        unidad_dimensiones: "CM",
      },
    ],
  });

  assert.equal(servicio.volumen_total_m3, 0.06);
  assert.equal(servicio.volumen_completo, false);
  assert.equal(servicio.tipo_carga_suelta, "OTRO");
  assert.equal(servicio.tipo_carga_otro, "CARGA MIXTA");
});

test("rechaza dimensiones incompletas", () => {
  assert.throws(
    () =>
      normalizarServicioCargaSuelta({
        tipo_carga: "CARGA_SUELTA",
        detalle_carga_suelta: [
          {
            tipo: "PALETA",
            cantidad: 1,
            peso_unitario: 100,
            unidad_peso: "KG",
            unidad_dimensiones: "CM",
            largo: 120,
            ancho: 80,
          },
        ],
      }),
    /Complete largo, ancho y alto/
  );
});
