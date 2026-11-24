const test = require("node:test");
const assert = require("node:assert/strict");

const {
  costosDesdeOperacion,
  sumaCostosBase,
  calcularCostosProveedores,
} = require("../src/services/costoProveedoresService");
const pagos = require("../src/services/pagoProveedorService");

const operacion = {
  proveedor: "a1",
  asignaciones_unidades: [
    { proveedor: "b2", proveedor_nombre: "TRANSPORTES B", proveedor_ruc: "20222222222", costo: 700 },
    { proveedor: "a1", proveedor_nombre: "TRANSPORTES A", proveedor_ruc: "20111111111", costo: 500 },
    { proveedor: "a1", proveedor_nombre: "TRANSPORTES A", proveedor_ruc: "20111111111", costo: 500.255 },
  ],
};

test("agrupa los costos por proveedor con el principal primero", () => {
  const costos = costosDesdeOperacion(operacion);

  assert.deepEqual(costos.map((c) => [c.referencia, c.unidades, c.costo_base]), [
    ["a1", 2, 1000.26],
    ["b2", 1, 700],
  ]);
  assert.equal(sumaCostosBase(costos), 1700.26);
});

test("sin costos por fila no hay reparto", () => {
  assert.equal(costosDesdeOperacion({ proveedor: "a1", asignaciones_unidades: [{ proveedor: "a1", costo: 0 }] }), null);
  assert.equal(costosDesdeOperacion({ proveedor: "a1" }), null);
});

test("imputa los ajustes del proveedor al indicado o al principal", () => {
  const filas = calcularCostosProveedores(
    [
      { referencia: "a1", costo_base: 1000 },
      { referencia: "b2", costo_base: 700 },
    ],
    [
      { aplica_proveedor: true, naturaleza: "CARGO", importe: 100, proveedor_referencia: "b2" },
      { aplica_proveedor: true, naturaleza: "DESCUENTO", importe: 50 },
      { aplica_proveedor: false, aplica_cliente: true, naturaleza: "CARGO", importe: 999 },
      { aplica_proveedor: true, naturaleza: "DESCUENTO", importe: 900, proveedor_referencia: "b2" },
    ],
    "a1"
  );

  assert.equal(filas[0].costo_final, 950);
  assert.equal(filas[1].cargos, 100);
  // El costo de un proveedor no baja de cero.
  assert.equal(filas[1].costo_final, 0);
});

test("pagos lista una cuenta pendiente por proveedor", () => {
  const { costosPorProveedor, origenParaRespuesta } = pagos._internals;
  const pre = {
    _id: "p1",
    datos_base: { numero_orden_servicio: "LWD0001" },
    resumen: { costo_final: 1700 },
    costos_proveedores: [
      { referencia: "a1", razon_social: "TRANSPORTES A", documento: "20111111111", unidades: 2, costo_final: 1000 },
      { referencia: "b2", razon_social: "TRANSPORTES B", documento: "20222222222", unidades: 1, costo_final: 700 },
    ],
  };

  const costos = costosPorProveedor(pre);
  assert.deepEqual(costos.map((c) => c.costo), [1000, 700]);
  const origen = origenParaRespuesta(pre, costos[1], costos.length);
  assert.equal(origen.id, "p1:b2");
  assert.equal(origen.preliquidacion, "p1");
  assert.equal(origen.proveedor_id, "b2");
  assert.equal(origen.costo, 700);

  // Preliquidaciones anteriores: el proveedor principal con todo el costo.
  const anterior = costosPorProveedor({ resumen: { costo_final: 900 }, proveedor: { referencia: "a1", razon_social: "TRANSPORTES A" } });
  assert.deepEqual(anterior.map((c) => [c.referencia, c.costo]), [["a1", 900]]);
});
