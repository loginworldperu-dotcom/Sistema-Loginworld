const { test, mock } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const { once } = require("node:events");
const mongoose = require("mongoose");
const User = require("../src/models/userModel");
const { emitirToken } = require("../src/services/authService");
const { verificarPassword } = require("../src/services/passwordService");
const { _validarDatos } = require("../src/controllers/usuarioController");

test("valida datos y roles antes de guardar usuarios", () => {
  const base = { nombre: "  Ana  ", email: " ANA@EJEMPLO.COM ", rol: "VENDEDOR", password: "ClaveSegura123" };
  assert.deepEqual(_validarDatos(base, true), {
    nombre: "Ana", email: "ana@ejemplo.com", rol: "VENDEDOR", password: "ClaveSegura123", activo: true,
  });
  assert.throws(() => _validarDatos({ ...base, rol: "SUPERADMIN" }, true), /rol válido/);
  assert.throws(() => _validarDatos({ ...base, password: "corta" }, true), /8 caracteres/);
  assert.throws(() => _validarDatos({ ...base, activo: "false" }, false), /estado válido/);
  assert.equal(_validarDatos({ ...base, rol: "finanzas" }, true).rol, "FINANZAS");
});

test("DEVELOPER supera a ADMIN y las cuentas Developer quedan protegidas", async (t) => {
  const developerId = new mongoose.Types.ObjectId().toString();
  const adminId = new mongoose.Types.ObjectId().toString();
  const vendedorId = new mongoose.Types.ObjectId().toString();
  const usuarios = new Map();
  function documento(datos) {
    return {
      _id: datos._id || new mongoose.Types.ObjectId().toString(),
      nombre: datos.nombre || "", email: datos.email, rol: datos.rol,
      activo: datos.activo, pass: datos.pass,
      async save() { usuarios.set(String(this._id), this); return this; },
    };
  }
  usuarios.set(developerId, documento({ _id: developerId, email: "developer@test.invalid", rol: "DEVELOPER", activo: true, pass: "secreto" }));
  usuarios.set(adminId, documento({ _id: adminId, email: "admin@test.invalid", rol: "ADMIN", activo: true, pass: "secreto" }));
  usuarios.set(vendedorId, documento({ _id: vendedorId, email: "ventas@test.invalid", rol: "VENDEDOR", activo: true, pass: "secreto" }));

  const parches = [
    mock.method(User, "findById", (id) => {
      const valor = usuarios.get(String(id)) || null;
      const promesa = Promise.resolve(valor);
      promesa.select = () => promesa;
      return promesa;
    }),
    mock.method(User, "find", () => ({ sort: () => ({ lean: async () => [...usuarios.values()] }) })),
    mock.method(User, "create", async (datos) => {
      const nuevo = documento(datos);
      usuarios.set(String(nuevo._id), nuevo);
      return nuevo;
    }),
    mock.method(User, "countDocuments", async ({ rol }) => [...usuarios.values()].filter((u) => u.rol === rol && u.activo !== false).length),
    mock.method(User, "deleteOne", async ({ _id }) => ({ deletedCount: Number(usuarios.delete(String(_id))) })),
  ];
  t.after(() => parches.forEach((parche) => parche.mock.restore()));

  const app = express();
  app.use(express.json());
  app.use("/api", require("../src/Routes/index"));
  const servidor = app.listen(0, "127.0.0.1");
  t.after(() => servidor.close());
  await once(servidor, "listening");
  const base = `http://127.0.0.1:${servidor.address().port}/api/usuarios`;
  const pedir = async (id, ruta = "", method = "GET", body) => {
    const respuesta = await fetch(base + ruta, {
      method, headers: { "Content-Type": "application/json", ...(id ? { Authorization: `Bearer ${emitirToken({ _id: id })}` } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: respuesta.status, body: await respuesta.json() };
  };

  assert.equal((await pedir(null)).status, 401);
  assert.equal((await pedir(vendedorId)).status, 403);
  assert.equal((await pedir(vendedorId, "", "POST", { nombre: "Intruso" })).status, 403);
  const listado = await pedir(adminId);
  assert.equal(listado.status, 200);
  assert.equal(listado.body.usuarios.length, 3);
  assert.equal("pass" in listado.body.usuarios[0], false);

  assert.equal((await pedir(adminId, `/${developerId}`, "DELETE")).status, 403);
  assert.equal((await pedir(adminId, `/${developerId}`, "PUT", {
    nombre: "Developer", email: "developer@test.invalid", rol: "ADMIN", password: "", activo: true,
  })).status, 403);
  assert.equal((await pedir(adminId, "", "POST", {
    nombre: "Escalamiento", email: "escalamiento@test.invalid", rol: "DEVELOPER", password: "ClaveSegura123",
  })).status, 403);

  const legado = await pedir(adminId, `/${vendedorId}`, "PUT", {
    nombre: "Ventas", email: "ventas@test.invalid", rol: "OPERACIONES", password: "", activo: true,
  });
  assert.equal(legado.status, 200);
  assert.equal(await verificarPassword("secreto", usuarios.get(vendedorId).pass), true);

  const creado = await pedir(adminId, "", "POST", { nombre: "Ana", email: "ana@test.invalid", rol: "VENDEDOR", password: "ClaveSegura123" });
  assert.equal(creado.status, 201);
  assert.equal("pass" in creado.body.usuario, false);
  assert.equal("password" in creado.body.usuario, false);
  const nuevoId = creado.body.usuario.id;
  const editado = await pedir(adminId, `/${nuevoId}`, "PUT", { nombre: "Ana", email: "ana@test.invalid", rol: "OPERACIONES", password: "", activo: true });
  assert.equal(editado.status, 200);
  assert.equal(usuarios.get(nuevoId).rol, "OPERACIONES");
  assert.match(usuarios.get(nuevoId).pass, /^scrypt\$/);

  assert.equal((await pedir(adminId, `/${adminId}`, "DELETE")).status, 409);
  assert.equal((await pedir(adminId, `/${adminId}`, "PUT", { nombre: "Admin", email: "admin@test.invalid", rol: "VENDEDOR", password: "", activo: true })).status, 409);
  assert.equal((await pedir(adminId, `/${nuevoId}`, "DELETE")).status, 200);
  assert.equal(usuarios.has(nuevoId), false);

  const creadoPorDeveloper = await pedir(developerId, "", "POST", {
    nombre: "Segundo Developer", email: "developer2@test.invalid", rol: "DEVELOPER", password: "ClaveSegura123",
  });
  assert.equal(creadoPorDeveloper.status, 201);
  assert.equal(creadoPorDeveloper.body.usuario.rol, "DEVELOPER");
});
