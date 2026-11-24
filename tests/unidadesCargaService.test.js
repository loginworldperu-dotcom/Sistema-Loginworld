const test = require("node:test");
const assert = require("node:assert/strict");

const {
  normalizarServicioUnidades,
  unidadesIndividualesDesdeServicio,
  normalizarAsignacionesUnidades,
} = require("../src/services/unidadesCargaService");

test("acepta varios contenedores y conserva la primera fila en los campos anteriores", () => {
  const servicio = normalizarServicioUnidades({
    tipo_carga: "CONTENEDOR",
    contenedores: [
      { tamano: "40_FT", modelo: "HIGH_CUBE", cantidad: 3 },
      { tamano: "20_FT", modelo: "dry_standard", cantidad: "1" },
    ],
    unidades_carga: [{ tipo_unidad: "CAMION", cantidad: 2 }],
  });

  assert.equal(servicio.contenedores.length, 2);
  assert.equal(servicio.contenedores[1].modelo, "DRY_STANDARD");
  assert.equal(servicio.total_unidades, 4);
  assert.equal(servicio.tamano_contenedor, "40_FT");
  assert.equal(servicio.modelo_contenedor, "HIGH_CUBE");
  assert.deepEqual(servicio.unidades_carga, []);
});

test("convierte una cotización histórica de un contenedor", () => {
  const servicio = normalizarServicioUnidades({
    tipo_carga: "CONTENEDOR",
    tamano_contenedor: "20_FT",
    modelo_contenedor: "OPEN_TOP",
    contenedores: [],
  });

  assert.deepEqual(servicio.contenedores, [
    { tamano: "20_FT", modelo: "OPEN_TOP", cantidad: 1 },
  ]);
});

test("rechaza contenedores incompletos o cantidades inválidas", () => {
  assert.throws(
    () => normalizarServicioUnidades({
      tipo_carga: "CONTENEDOR",
      contenedores: [{ tamano: "40_FT", modelo: "", cantidad: 1 }],
    }),
    /modelo/
  );
  assert.throws(
    () => normalizarServicioUnidades({
      tipo_carga: "CONTENEDOR",
      contenedores: [{ tamano: "40_FT", modelo: "HIGH_CUBE", cantidad: 1.5 }],
    }),
    /entero/
  );
});

test("carga suelta admite varias unidades y limpia los contenedores", () => {
  const servicio = normalizarServicioUnidades({
    tipo_carga: "CARGA_SUELTA",
    tamano_contenedor: "40_FT",
    contenedores: [{ tamano: "40_FT", modelo: "HIGH_CUBE", cantidad: 1 }],
    unidades_carga: [
      { tipo_unidad: "camión", cantidad: 2 },
      { tipo_unidad: "", cantidad: 1 },
    ],
  });

  assert.equal(servicio.total_unidades, 3);
  assert.equal(servicio.unidades_carga[0].tipo_unidad, "CAMIÓN");
  assert.deepEqual(servicio.contenedores, []);
  assert.equal(servicio.tamano_contenedor, "");
});

test("carga suelta histórica equivale a un vehículo", () => {
  const servicio = normalizarServicioUnidades({
    tipo_carga: "CARGA_SUELTA",
    unidades_carga: [],
  });

  assert.equal(servicio.total_unidades, 1);
  assert.equal(servicio.unidades_carga.length, 1);
});

test("expande las filas cotizadas en un contenedor o vehículo por fila", () => {
  const contenedores = unidadesIndividualesDesdeServicio({
    tipo_carga: "CONTENEDOR",
    contenedores: [
      { tamano: "40_FT", modelo: "HIGH_CUBE", cantidad: 2 },
      { tamano: "20_FT", modelo: "DRY_STANDARD", cantidad: 1 },
    ],
  });

  assert.deepEqual(
    contenedores.map((item) => [item.referencia, item.descripcion]),
    [
      ["Contenedor 1", "40 FT · High Cube"],
      ["Contenedor 2", "40 FT · High Cube"],
      ["Contenedor 3", "20 FT · Dry Standard"],
    ]
  );

  const vehiculos = unidadesIndividualesDesdeServicio({
    tipo_carga: "CARGA_SUELTA",
    unidades_carga: [{ tipo_unidad: "FURGÓN", cantidad: 2 }],
  });

  assert.equal(vehiculos.length, 2);
  assert.equal(vehiculos[1].tipo, "VEHICULO");
  assert.equal(vehiculos[1].referencia, "Unidad 2");
});

test("cada contenedor puede tener un proveedor distinto", () => {
  const proveedores = new Map([
    ["a1", { razon_social: "TRANSPORTES A", documento: "20111111111" }],
    ["b2", { razon_social: "TRANSPORTES B", documento: "20222222222" }],
  ]);

  const asignaciones = normalizarAsignacionesUnidades(
    [
      { tipo: "CONTENEDOR", referencia: "Contenedor 1", contenedor_numero: "msku1234567", proveedor: "b2" },
      { tipo: "CONTENEDOR", referencia: "", proveedor: "" },
    ],
    { proveedorPrincipal: "a1", proveedores }
  );

  assert.equal(asignaciones[0].proveedor_nombre, "TRANSPORTES B");
  assert.equal(asignaciones[0].contenedor_numero, "MSKU1234567");
  // Sin proveedor explícito se usa el principal.
  assert.equal(asignaciones[1].proveedor, "a1");
  assert.equal(asignaciones[1].referencia, "Contenedor 2");

  assert.throws(
    () => normalizarAsignacionesUnidades(
      [{ tipo: "CONTENEDOR", proveedor: "zz" }],
      { proveedorPrincipal: "a1", proveedores }
    ),
    /proveedor válido/
  );
});
