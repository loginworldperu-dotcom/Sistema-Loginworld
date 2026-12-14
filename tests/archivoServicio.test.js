const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const mongoose = require("mongoose");
const { once } = require("node:events");

process.env.AUTH_TOKEN_SECRET = process.env.AUTH_TOKEN_SECRET || crypto.randomBytes(64).toString("hex");

const {
  MAX_ARCHIVO,
  archivosParaExpediente,
  construirArchivoServicio,
  puedeSubir,
  validarTitulo,
} = require("../src/services/archivoServicioService");

const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 1)]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 2)]);
const PDF = Buffer.from("%PDF-1.4\n% cargo firmado\n");
const b64 = (buffer) => buffer.toString("base64");

test("valida formato por contenido y categoría", () => {
  const foto = construirArchivoServicio({ categoria: "evidencia", titulo: "  Carga   sellada ", archivo: { nombre: "IMG_01.jpeg", base64: b64(JPG) } });
  assert.equal(foto.categoria, "EVIDENCIA");
  assert.equal(foto.mime, "image/jpeg");
  assert.equal(foto.nombre, "IMG_01.jpg");
  assert.equal(foto.titulo, "Carga sellada");
  assert.equal(foto.tamano, JPG.length);

  const cargo = construirArchivoServicio({ categoria: "CARGO", tipo_cargo: "factura", referencia: "e001-12", archivo: { nombre: "f.pdf", base64: b64(PDF) } });
  assert.equal(cargo.tipo_cargo, "FACTURA");
  assert.equal(cargo.referencia, "E001-12");
  assert.equal(cargo.titulo, "");
  assert.equal(construirArchivoServicio({ categoria: "CARGO", tipo_cargo: "GUIA", archivo: { nombre: "g.png", base64: b64(PNG) } }).mime, "image/png");

  assert.throws(() => construirArchivoServicio({ categoria: "EVIDENCIA", archivo: { nombre: "x.pdf", base64: b64(PDF) } }), /foto JPG/);
  assert.throws(() => construirArchivoServicio({ categoria: "CARGO", archivo: { nombre: "x.pdf", base64: b64(PDF) } }), /guía o a una factura/);
  assert.throws(() => construirArchivoServicio({ categoria: "OTRO", archivo: { nombre: "x.jpg", base64: b64(JPG) } }), /cargo o una evidencia/);
  assert.throws(() => construirArchivoServicio({ categoria: "EVIDENCIA", archivo: { nombre: "x.jpg", base64: b64(Buffer.from("texto plano")) } }), /Formato no admitido/);
  assert.throws(() => construirArchivoServicio({ categoria: "EVIDENCIA", archivo: { nombre: "x.jpg", base64: "no-es-base64!" } }), /10 MB/);
  assert.throws(() => construirArchivoServicio({ categoria: "EVIDENCIA", archivo: { nombre: "x.jpg", base64: b64(Buffer.concat([JPG, Buffer.alloc(MAX_ARCHIVO)])) } }), /10 MB/);
  assert.throws(() => validarTitulo("x".repeat(121)), /120/);
});

test("permisos de subida por rol", () => {
  for (const rol of ["ADMIN", "DEVELOPER", "JEFE_OPERACIONES", "OPERACIONES"]) {
    assert.equal(puedeSubir({ rol }, "EVIDENCIA"), true, rol);
    assert.equal(puedeSubir({ rol }, "CARGO"), true, rol);
  }
  assert.equal(puedeSubir({ rol: "FINANZAS" }, "CARGO"), true);
  assert.equal(puedeSubir({ rol: "FINANZAS" }, "EVIDENCIA"), false);
  assert.equal(puedeSubir({ rol: "VENDEDOR" }, "CARGO"), false);
  assert.equal(puedeSubir({ rol: "VENDEDOR" }, "EVIDENCIA"), false);
});

test("resume el espacio usado por la evidencia vigente", () => {
  const base = { cotizacion: "c", createdAt: new Date() };
  const r = archivosParaExpediente([
    { ...base, _id: "1", categoria: "EVIDENCIA", tamano: 1000, mime: "image/jpeg" },
    { ...base, _id: "2", categoria: "EVIDENCIA", tamano: 3000, mime: "image/jpeg" },
    { ...base, _id: "3", categoria: "EVIDENCIA", tamano: 500, mime: "image/jpeg", retirado: true, retiro: { motivo: "duplicada" } },
    { ...base, _id: "4", categoria: "CARGO", tipo_cargo: "GUIA", tamano: 900, mime: "application/pdf" },
  ], { rol: "DEVELOPER" }, { activo: true, bytesSistema: 40000 });
  assert.deepEqual(r.evidencia.espacio, { bytes: 4000, fotos: 2, bytes_retirados: 500, bytes_sistema: 40000, max_por_foto: MAX_ARCHIVO });
  assert.equal(r.evidencia.total, 2);
  assert.equal(r.cargos.total, 1);
  assert.equal(r.evidencia.registros[0].puede_editar_titulo, true);
  assert.equal(r.evidencia.registros[2].puede_retirar, false);
  assert.equal(r.ver_peso, true);
  assert.equal(r.evidencia.registros[0].tamano, 1000);
  assert.equal(archivosParaExpediente([], { rol: "OPERACIONES" }, { activo: false }).evidencia.puede_subir, false);
});

test("solo DEVELOPER recibe el peso de los archivos y el espacio usado", () => {
  const docs = [
    { _id: "1", categoria: "EVIDENCIA", tamano: 1000, mime: "image/jpeg" },
    { _id: "2", categoria: "CARGO", tipo_cargo: "GUIA", tamano: 900, mime: "application/pdf" },
  ];
  for (const rol of ["ADMIN", "JEFE_OPERACIONES", "OPERACIONES", "FINANZAS", "VENDEDOR"]) {
    const r = archivosParaExpediente(docs, { rol }, { bytesSistema: 5000 });
    assert.equal(r.ver_peso, false, rol);
    assert.equal("espacio" in r.evidencia, false, rol);
    assert.equal([...r.evidencia.registros, ...r.cargos.registros].some(d => "tamano" in d), false, rol);
  }
  const dev = archivosParaExpediente(docs, { rol: "DEVELOPER" }, { bytesSistema: 5000 });
  assert.equal(dev.evidencia.espacio.bytes_sistema, 5000);
  assert.equal(dev.cargos.registros[0].tamano, 900);
});

test("el modelo solo permite cambiar el título de la evidencia o retirar", async () => {
  const ArchivoServicio = require("../src/models/archivoServicioModel");
  const doc = ArchivoServicio.hydrate({ _id: new mongoose.Types.ObjectId(), categoria: "CARGO", tipo_cargo: "GUIA", titulo: "", nombre: "a.pdf", mime: "application/pdf", tamano: 1, sha256: "x", cotizacion: new mongoose.Types.ObjectId(), registrado_por: new mongoose.Types.ObjectId() });
  doc.titulo = "No corresponde";
  await assert.rejects(() => ArchivoServicio.schema.s.hooks.execPre("save", doc, [{}]), /no se edita/);
  const foto = ArchivoServicio.hydrate({ _id: new mongoose.Types.ObjectId(), categoria: "EVIDENCIA", titulo: "", nombre: "a.jpg", mime: "image/jpeg", tamano: 1, sha256: "x" });
  foto.titulo = "Nuevo";
  await ArchivoServicio.schema.s.hooks.execPre("save", foto, [{}]);
  foto.nombre = "otro.jpg";
  await assert.rejects(() => ArchivoServicio.schema.s.hooks.execPre("save", foto, [{}]), /no se edita/);
});

// ---------------------------------------------------------
// API completa sobre Express con la base de datos simulada en memoria.
// ---------------------------------------------------------
test("API de cargos y evidencia", async t => {
  const { instalarBaseSimulada } = require("./helpers/archivosServicioSimulados");
  const app = require("../src/app");
  const { emitirToken } = require("../src/services/authService");
  const db = instalarBaseSimulada(t);

  const admin = db.usuario("ADMIN");
  const developer = db.usuario("DEVELOPER");
  const ops = db.usuario("OPERACIONES");
  const finanzas = db.usuario("FINANZAS");
  const vendedor = db.usuario("VENDEDOR");
  const otroVendedor = db.usuario("VENDEDOR");
  const activa = db.cotizacion({ vendedor: vendedor._id });
  const archivada = db.cotizacion({ vendedor: vendedor._id, archivada: true });
  const papelera = db.cotizacion({ vendedor: vendedor._id, eliminada: true });

  const servidor = app.listen(0, "127.0.0.1");
  await once(servidor, "listening");
  t.after(() => servidor.close());
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const pedir = (url, usuario, method = "GET", body) => fetch(base + url, {
    method,
    headers: { Authorization: `Bearer ${emitirToken(usuario)}`, "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const foto = (titulo = "") => ({ categoria: "EVIDENCIA", titulo, archivo: { nombre: "foto.jpg", base64: b64(JPG) } });

  await t.test("operaciones sube fotos con título y se calcula el espacio", async () => {
    for (const titulo of ["Llegada al almacén", "", "Descarga terminada"]) {
      const r = await pedir(`/api/servicios/${activa._id}/archivos`, ops, "POST", foto(titulo));
      assert.equal(r.status, 201, await r.clone().text());
    }
    const sinPeso = await (await pedir(`/api/servicios/${activa._id}/archivos`, ops)).json();
    assert.equal(sinPeso.evidencia.espacio, undefined);
    assert.equal(sinPeso.evidencia.registros[0].tamano, undefined);
    const datos = await (await pedir(`/api/servicios/${activa._id}/archivos`, developer)).json();
    assert.equal(datos.evidencia.total, 3);
    assert.equal(datos.evidencia.espacio.bytes, JPG.length * 3);
    assert.equal(datos.evidencia.espacio.bytes_sistema, JPG.length * 3);
    assert.equal(datos.evidencia.registros[0].titulo, "Llegada al almacén");
    assert.equal(datos.evidencia.registros[0].registrado_por, ops.nombre);
    assert.equal(datos.evidencia.puede_subir, true);
  });

  await t.test("cargos: finanzas sube una factura firmada; no puede subir evidencia", async () => {
    let r = await pedir(`/api/servicios/${activa._id}/archivos`, finanzas, "POST", { categoria: "CARGO", tipo_cargo: "FACTURA", referencia: "E001-55", archivo: { nombre: "factura firmada.pdf", base64: b64(PDF) } });
    assert.equal(r.status, 201);
    r = await pedir(`/api/servicios/${activa._id}/archivos`, finanzas, "POST", foto());
    assert.equal(r.status, 403);
    const datos = await (await pedir(`/api/servicios/${activa._id}/archivos`, finanzas)).json();
    assert.equal(datos.cargos.total, 1);
    assert.equal(datos.cargos.registros[0].referencia, "E001-55");
    assert.equal(datos.evidencia.puede_subir, false);
  });

  await t.test("el contenido se entrega con su tipo y solo a quien ve el servicio", async () => {
    const datos = await (await pedir(`/api/servicios/${activa._id}/archivos`, ops)).json();
    const id = datos.evidencia.registros[0].id;
    const r = await pedir(`/api/archivos-servicio/${id}/contenido`, vendedor);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("content-type"), "image/jpeg");
    assert.deepEqual(Buffer.from(await r.arrayBuffer()), JPG);
    const descarga = await pedir(`/api/archivos-servicio/${id}/contenido?descargar=1`, ops);
    assert.match(descarga.headers.get("content-disposition"), /attachment/);
    assert.equal((await pedir(`/api/archivos-servicio/${id}/contenido`, otroVendedor)).status, 404);
    assert.equal((await pedir(`/api/servicios/${activa._id}/archivos`, otroVendedor)).status, 404);
  });

  await t.test("el vendedor solo consulta", async () => {
    const datos = await (await pedir(`/api/servicios/${activa._id}/archivos`, vendedor)).json();
    assert.equal(datos.cargos.puede_subir, false);
    assert.equal(datos.evidencia.registros.every(d => !d.puede_retirar && !d.puede_editar_titulo), true);
    assert.equal((await pedir(`/api/servicios/${activa._id}/archivos`, vendedor, "POST", foto())).status, 403);
  });

  await t.test("editar título y retirar con motivo", async () => {
    const datos = await (await pedir(`/api/servicios/${activa._id}/archivos`, ops)).json();
    const [primera, segunda] = datos.evidencia.registros;
    let r = await pedir(`/api/archivos-servicio/${segunda.id}/titulo`, ops, "PATCH", { titulo: "Precinto verificado" });
    assert.equal(r.status, 200);
    r = await pedir(`/api/archivos-servicio/${datos.cargos.registros[0].id}/titulo`, admin, "PATCH", { titulo: "x" });
    assert.equal(r.status, 400);
    assert.equal((await pedir(`/api/archivos-servicio/${primera.id}/retirar`, ops, "POST", { motivo: "no" })).status, 400);
    assert.equal((await pedir(`/api/archivos-servicio/${primera.id}/retirar`, ops, "POST", { motivo: "Foto duplicada" })).status, 200);
    assert.equal((await pedir(`/api/archivos-servicio/${primera.id}/retirar`, ops, "POST", { motivo: "Foto duplicada" })).status, 409);
    assert.equal((await pedir(`/api/archivos-servicio/${primera.id}/titulo`, ops, "PATCH", { titulo: "x" })).status, 409);
    const despues = await (await pedir(`/api/servicios/${activa._id}/archivos`, developer)).json();
    assert.equal(despues.evidencia.total, 2);
    assert.equal(despues.evidencia.espacio.bytes, JPG.length * 2);
    assert.equal(despues.evidencia.espacio.bytes_retirados, JPG.length);
    assert.equal(despues.evidencia.registros.find(d => d.id === segunda.id).titulo, "Precinto verificado");
    assert.equal(despues.evidencia.registros.find(d => d.id === primera.id).retiro.motivo, "Foto duplicada");
  });

  await t.test("no se adjunta a servicios archivados ni en papelera", async () => {
    assert.equal((await pedir(`/api/servicios/${archivada._id}/archivos`, ops, "POST", foto())).status, 409);
    const datos = await (await pedir(`/api/servicios/${archivada._id}/archivos`, ops)).json();
    assert.equal(datos.activo, false);
    assert.equal(datos.evidencia.puede_subir, false);
    assert.equal((await pedir(`/api/servicios/${papelera._id}/archivos`, ops)).status, 404);
    assert.equal((await pedir(`/api/servicios/${papelera._id}/archivos`, admin, "POST", foto())).status, 409);
  });

  await t.test("acepta fotos de hasta 10 MB y rechaza cuerpos mayores con mensaje claro", async () => {
    const grande = Buffer.concat([JPG, Buffer.alloc(MAX_ARCHIVO - JPG.length, 7)]);
    let r = await pedir(`/api/servicios/${activa._id}/archivos`, ops, "POST", { categoria: "EVIDENCIA", archivo: { nombre: "grande.jpg", base64: b64(grande) } });
    assert.equal(r.status, 201);
    r = await pedir(`/api/servicios/${activa._id}/archivos`, ops, "POST", { categoria: "EVIDENCIA", archivo: { nombre: "enorme.jpg", base64: b64(Buffer.alloc(12 * 1024 * 1024)) } });
    assert.equal(r.status, 413);
    assert.match((await r.json()).mensaje, /10 MB/);
  });

  await t.test("valida identificadores", async () => {
    assert.equal((await pedir(`/api/servicios/no-valido/archivos`, ops)).status, 400);
    assert.equal((await pedir(`/api/archivos-servicio/no-valido/contenido`, ops)).status, 400);
    assert.equal((await pedir(`/api/archivos-servicio/${new mongoose.Types.ObjectId()}/contenido`, ops)).status, 404);
  });
});
