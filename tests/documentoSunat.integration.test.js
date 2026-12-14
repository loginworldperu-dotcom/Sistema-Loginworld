const { test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { once } = require("node:events");

// Se ejecuta con `npm run test:historial` (MongoDB temporal en memoria).
test("documentos SUNAT adjuntados al servicio de una cotización", { skip: !process.env.LOGINWORLD_TEST_MONGO_URI }, async t => {
  assert.match(process.env.LOGINWORLD_TEST_MONGO_URI, /^mongodb:\/\/127\.0\.0\.1:\d+\/loginworld_test_historial(?:\?|$)/, "Las pruebas solo admiten su base temporal local.");
  const Cotizacion = require("../src/models/cotizacionModel");
  const DocumentoSunat = require("../src/models/documentoSunatModel");
  const Auditoria = require("../src/models/auditoriaModel");
  const User = require("../src/models/userModel");
  const { contexto, crearConAuditoria } = require("../src/services/auditoriaService");
  const { emitirToken } = require("../src/services/authService");
  const { formatearNumeroOrdenServicio } = require("../src/services/ordenServicioService");
  const app = require("../src/app");

  if (mongoose.connection.readyState !== 1) {
    await mongoose.connect(process.env.LOGINWORLD_TEST_MONGO_URI);
    t.after(() => mongoose.disconnect());
  }
  await Promise.all([Cotizacion, DocumentoSunat, Auditoria, User].map(Modelo => Modelo.init()));

  const sufijo = Date.now();
  const admin = await User.create({ nombre: "Admin SUNAT", email: `admin-sunat-${sufijo}@test.invalid`, pass: "Prueba-local-123", rol: "ADMIN" });
  const finanzas = await User.create({ nombre: "Finanzas SUNAT", email: `finanzas-sunat-${sufijo}@test.invalid`, pass: "Prueba-local-123", rol: "FINANZAS" });
  const operaciones = await User.create({ nombre: "Operaciones SUNAT", email: `ops-sunat-${sufijo}@test.invalid`, pass: "Prueba-local-123", rol: "OPERACIONES" });
  let numero = 0;
  const cotizar = () => contexto.run({ usuario: admin }, () => crearConAuditoria(Cotizacion, {
    numero_cotizacion: `COT-SUNAT-${sufijo}-${++numero}`,
    numero_orden_servicio: formatearNumeroOrdenServicio(62000 + numero),
    vendedor: admin._id, cliente: new mongoose.Types.ObjectId(), servicio: { tipo_carga: "CARGA_SUELTA" }, estado: "ACEPTADA",
  }));

  const servidor = app.listen(0, "127.0.0.1");
  await once(servidor, "listening");
  t.after(() => servidor.close());
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const solicitar = (url, usuario, method = "GET", body) => fetch(base + url, {
    method,
    headers: { Authorization: `Bearer ${emitirToken(usuario)}`, "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const pdf = { nombre: "comprobante.pdf", base64: Buffer.from("%PDF-1.4\n% prueba\n").toString("base64") };
  const factura = (extra = {}) => ({
    tipo: "FACTURA", serie: "E001", correlativo: String(900 + numero), fecha_emision: "2026-01-15",
    emisor_ruc: "20100070970", moneda: "PEN", total: 1180, pdf, ...extra,
  });

  await t.test("finanzas adjunta una factura y aparece en el expediente", async () => {
    const cot = await cotizar();
    const respuesta = await solicitar(`/api/servicios/${cot._id}/documentos-sunat`, finanzas, "POST", factura());
    assert.equal(respuesta.status, 201);
    const { documento } = await respuesta.json();
    assert.equal(documento.tipo, "FACTURA");

    const expediente = await (await solicitar(`/api/servicios/${cot._id}`, finanzas)).json();
    assert.equal(expediente.secciones.documentos_sunat.facturas.total, 1);
    assert.equal(expediente.secciones.documentos_sunat.facturas.puede_subir, true);
    assert.equal(expediente.secciones.documentos_sunat.guias.permitido, false);
    assert.equal(expediente.documentos.sunat.facturas, 1);

    const archivo = await solicitar(`/api/documentos-sunat/${documento.id}/archivo/pdf`, finanzas);
    assert.equal(archivo.status, 200);
    assert.equal(archivo.headers.get("content-type"), "application/pdf");
    assert.equal(Buffer.from(await archivo.arrayBuffer()).subarray(0, 5).toString(), "%PDF-");
    assert.equal((await solicitar(`/api/documentos-sunat/${documento.id}/archivo/xml`, finanzas)).status, 404);

    const evento = await Auditoria.findOne({ modulo: "DOCUMENTOS_SUNAT", registro: documento.id }).lean();
    assert.equal(evento.accion, "CREAR");
    assert.ok(!JSON.stringify(evento.cambios).includes("archivo_pdf"));
  });

  await t.test("respeta permisos por tipo y evita duplicados vigentes", async () => {
    const cot = await cotizar();
    const datos = factura();
    assert.equal((await solicitar(`/api/servicios/${cot._id}/documentos-sunat`, operaciones, "POST", datos)).status, 403);
    assert.equal((await solicitar(`/api/servicios/${cot._id}/documentos-sunat`, finanzas, "POST", { ...datos, tipo: "GRE_REMITENTE", serie: "EG01" })).status, 403);
    assert.equal((await solicitar(`/api/servicios/${cot._id}/documentos-sunat`, finanzas, "POST", datos)).status, 201);
    assert.equal((await solicitar(`/api/servicios/${cot._id}/documentos-sunat`, admin, "POST", datos)).status, 409);
  });

  await t.test("bloquea archivados y la papelera; se retira con motivo y se puede volver a subir", async () => {
    const cot = await cotizar();
    const guia = { tipo: "GRE_TRANSPORTISTA", serie: "V001", correlativo: String(500 + numero), fecha_emision: "2026-01-15", emisor_ruc: "20100070970", pdf };
    const subida = await solicitar(`/api/servicios/${cot._id}/documentos-sunat`, admin, "POST", guia);
    assert.equal(subida.status, 201);
    const { documento } = await subida.json();

    // Un documento vigente cuenta como derivado: la cotización solo puede archivarse.
    assert.equal((await solicitar(`/api/servicios/${cot._id}/eliminar`, admin, "POST", { motivo: "Prueba de papelera" })).status, 409);
    assert.equal((await solicitar(`/api/servicios/${cot._id}/archivar`, admin, "POST", { motivo: "Prueba de archivo" })).status, 200);
    assert.equal((await solicitar(`/api/servicios/${cot._id}/documentos-sunat`, admin, "POST", { ...guia, correlativo: "1" })).status, 409);
    assert.equal((await solicitar(`/api/servicios/${cot._id}/desarchivar`, admin, "POST", { motivo: "Prueba de restauración" })).status, 200);

    assert.equal((await solicitar(`/api/documentos-sunat/${documento.id}/retirar`, admin, "POST", { motivo: "x" })).status, 400);
    assert.equal((await solicitar(`/api/documentos-sunat/${documento.id}/retirar`, admin, "POST", { motivo: "Subido al servicio equivocado" })).status, 200);
    assert.equal((await solicitar(`/api/documentos-sunat/${documento.id}/retirar`, admin, "POST", { motivo: "Subido al servicio equivocado" })).status, 409);
    const retirado = await DocumentoSunat.findById(documento.id).select("+archivo_pdf").lean();
    assert.equal(retirado.retirado, true);
    assert.ok(retirado.archivo_pdf);
    assert.equal((await solicitar(`/api/servicios/${cot._id}/documentos-sunat`, admin, "POST", guia)).status, 201);
    await assert.rejects(DocumentoSunat.deleteOne({ _id: documento.id }), { status: 409 });
  });
});
