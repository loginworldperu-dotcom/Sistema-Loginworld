const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { cambiosEntre, normalizar, contexto } = require("../src/services/auditoriaService");
const { _internals } = require("../src/controllers/auditoriaController");
const { tienePermiso, PERMISOS } = require("../src/services/authService");

test("el historial conserva valores anteriores y nuevos de campos anidados", () => {
  const cambios = cambiosEntre({ estado: "BORRADOR", totales: { total: 100 }, observaciones: "Antes" },
    { estado: "APROBADA", totales: { total: 120 }, observaciones: "Después" });
  assert.deepEqual(cambios, [
    { campo: "estado", anterior: "BORRADOR", nuevo: "APROBADA" },
    { campo: "observaciones", anterior: "Antes", nuevo: "Después" },
    { campo: "totales.total", anterior: 100, nuevo: 120 },
  ]);
  assert.deepEqual(cambiosEntre({ a: 1 }, { a: 1 }), []);
});

test("auditoría excluye credenciales, binarios SUNAT y revisiones internas", () => {
  const datos = { pass: "privado", sunat: { archivo_xml_base64: "XML", cdr_zip_base64: "ZIP", intentos: [1], codigo: "0" }, __v: 2, updatedAt: new Date() };
  assert.deepEqual(normalizar(datos), { sunat: { codigo: "0" } });
});

test("normaliza fechas e identificadores sin convertirlos en objetos internos", () => {
  const id = new mongoose.Types.ObjectId();
  assert.deepEqual(normalizar({ id, fecha: new Date("2026-10-21T12:00:00Z") }), { fecha: "2026-10-21T12:00:00.000Z", id: String(id) });
});

test("registra eliminación de campos y cambios en listas", () => {
  const cambios = cambiosEntre({ observacion: "Anterior", incidencias: ["A"] }, { incidencias: ["B"] });
  assert.ok(cambios.some(c => c.campo === "observacion" && c.nuevo === null));
  assert.ok(cambios.some(c => c.campo === "incidencias" && c.anterior[0] === "A" && c.nuevo[0] === "B"));
});

test("el contexto de usuario se mantiene aislado entre solicitudes concurrentes", async () => {
  const resultados = await Promise.all(["usuario-1", "usuario-2"].map(id => contexto.run({ usuario: { _id: id } }, async () => {
    await new Promise(resolve => setTimeout(resolve, 5));
    return contexto.getStore().usuario._id;
  })));
  assert.deepEqual(resultados, ["usuario-1", "usuario-2"]);
  assert.equal(contexto.getStore(), undefined);
});

test("ADMIN y DEVELOPER pueden consultar auditoría y archivar/restaurar", () => {
  assert.equal(tienePermiso("ADMIN", PERMISOS.AUDITORIA_VER), true);
  assert.equal(tienePermiso("DEVELOPER", PERMISOS.AUDITORIA_VER), true);
  for (const rol of ["VENDEDOR", "OPERACIONES", "JEFE_OPERACIONES"]) {
    assert.equal(tienePermiso(rol, PERMISOS.AUDITORIA_VER), false);
    assert.equal(tienePermiso(rol, PERMISOS.COTIZACIONES_ELIMINAR), false);
  }
});

test("los filtros del historial rechazan módulos, cursores e identificadores inválidos", () => {
  for (const query of [{ modulo: "OTRO" }, { registro: "123" }, { antes: { $gt: "" } }]) {
    assert.throws(() => _internals.parametros(query), { status: 400 });
  }
  const id = new mongoose.Types.ObjectId().toString();
  assert.equal(String(_internals.parametros({ modulo: "FACTURAS", antes: id })._id.$lt), id);
});

test("los modelos del flujo rechazan eliminación física antes de acceder a MongoDB", async () => {
  for (const nombre of ["cotizacion", "operacion", "guiaRemision", "preliquidacion", "factura"]) {
    const Modelo = require(`../src/models/${nombre}Model`);
    await assert.rejects(Modelo.deleteMany({}), { status: 409 });
    await assert.rejects(Modelo.findOneAndDelete({}), { status: 409 });
  }
});
