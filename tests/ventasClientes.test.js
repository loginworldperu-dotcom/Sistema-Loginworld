const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const mongoose = require("mongoose");

const {
  filtroEntidadesPermitidas,
  puedeRegistrarTiposVendedor,
} = require("../src/controllers/entidadController");
const {
  datosSolicitante,
} = require("../src/controllers/solicitanteController");
const Solicitante = require("../src/models/solicitanteModel");

test("ventas solo consulta clientes creados por su usuario", () => {
  const usuario = {
    _id: new mongoose.Types.ObjectId("64b000000000000000000001"),
    rol: "VENDEDOR",
  };

  assert.deepEqual(filtroEntidadesPermitidas(usuario), {
    tipo: "CLIENTE",
    creado_por: usuario._id,
  });
  assert.deepEqual(filtroEntidadesPermitidas(usuario, "cliente"), {
    tipo: "CLIENTE",
    creado_por: usuario._id,
  });
});

test("ventas puede usar proveedores sin exponer entidades cliente ajenas", () => {
  const usuario = {
    _id: new mongoose.Types.ObjectId("64b000000000000000000002"),
    rol: "VENDEDOR",
  };
  const filtro = filtroEntidadesPermitidas(usuario, "PROVEEDOR");

  assert.equal(filtro.tipo, "PROVEEDOR");
  assert.deepEqual(filtro.$or, [
    { tipo: { $nin: ["CLIENTE"] } },
    { creado_por: usuario._id },
  ]);
  assert.deepEqual(filtroEntidadesPermitidas({ rol: "ADMIN" }, "CLIENTE"), {
    tipo: "CLIENTE",
  });
});

test("ventas puede registrar clientes o proveedores, pero no categorías privilegiadas", () => {
  assert.equal(puedeRegistrarTiposVendedor(["CLIENTE"]), true);
  assert.equal(puedeRegistrarTiposVendedor(["PROVEEDOR"]), true);
  assert.equal(puedeRegistrarTiposVendedor(["SUBPROVEEDOR"]), false);
  assert.equal(puedeRegistrarTiposVendedor(["CLIENTE", "PROVEEDOR"]), false);
});

test("el DNI del solicitante es opcional y, si se informa, exige 8 dígitos", async () => {
  assert.equal(datosSolicitante({ dni: "" }).dni, undefined);

  const base = {
    cliente: new mongoose.Types.ObjectId(),
    nombre: "CONTACTO DE PRUEBA",
    telefono: "999999999",
    correo: "contacto@example.test",
  };
  await assert.doesNotReject(new Solicitante(base).validate());
  await assert.rejects(
    new Solicitante({ ...base, dni: "1234567" }).validate(),
    /8 dígitos/
  );
});

test("la interfaz separa clientes y proveedores y elimina las pestañas rápidas", () => {
  const raiz = path.join(__dirname, "..", "public");
  const maestros = fs.readFileSync(path.join(raiz, "js", "08-master-data.js"), "utf8");
  const base = fs.readFileSync(path.join(raiz, "js", "00-core-validation.js"), "utf8");

  assert.match(maestros, /id="tabla-clientes-body"/);
  assert.match(maestros, /id="tabla-proveedores-body"/);
  assert.match(maestros, /usuarioActual\?\.rol === "VENDEDOR"/);
  assert.doesNotMatch(base, /data-registro-rapido-tipo=/);
  assert.match(base, /DNI \(opcional\)/);
});
