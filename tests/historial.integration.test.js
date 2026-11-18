const { test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { once } = require("node:events");

test("historial transaccional y API en MongoDB temporal", { skip: !process.env.LOGINWORLD_TEST_MONGO_URI }, async t => {
  assert.match(process.env.LOGINWORLD_TEST_MONGO_URI, /^mongodb:\/\/127\.0\.0\.1:\d+\/loginworld_test_historial(?:\?|$)/, "Las pruebas solo admiten su base temporal local.");
  const Cotizacion = require("../src/models/cotizacionModel");
  const Operacion = require("../src/models/operacionModel");
  const GuiaRemision = require("../src/models/guiaRemisionModel");
  const Preliquidacion = require("../src/models/preliquidacionModel");
  const Factura = require("../src/models/facturaModel");
  const Auditoria = require("../src/models/auditoriaModel");
  const User = require("../src/models/userModel");
  const { contexto, guardarConAuditoria, crearConAuditoria, auditarConsulta } = require("../src/services/auditoriaService");
  const { cambiarArchivoCotizacion, cambiarPapeleraCotizacion } = require("../src/services/archivoCotizacionService");
  const { emitirToken } = require("../src/services/authService");
  const modelos = { Cotizacion, Operacion, GuiaRemision, Preliquidacion, Factura };
  const oid = () => new mongoose.Types.ObjectId();
  const actor = { _id: oid(), nombre: "Administrador de prueba", rol: "ADMIN" };
  let numero = 0;
  const cotizar = () => contexto.run({ usuario: actor }, () => crearConAuditoria(Cotizacion, {
    numero_cotizacion: `COT-PRUEBA-${++numero}`, numero_orden_servicio: `LWD${String(numero).padStart(4, "0")}`,
    vendedor: actor._id, cliente: oid(), servicio: { tipo_carga: "CARGA_SUELTA" }, estado: "ACEPTADA",
  }));
  const archivar = (cot, valor = true) => contexto.run({ usuario: actor }, () => cambiarArchivoCotizacion({
    cotizacionId: cot._id, modelos, archivar: valor, motivo: valor ? "Archivo solicitado para prueba" : "Restauración de prueba",
  }));
  const eliminar = (cot, valor = true) => contexto.run({ usuario: actor }, () => cambiarPapeleraCotizacion({
    cotizacionId: cot._id, modelos, eliminar: valor, motivo: valor ? "Registro duplicado de prueba" : "Recuperación de prueba",
  }));
  await mongoose.connect(process.env.LOGINWORLD_TEST_MONGO_URI);
  t.after(() => mongoose.disconnect());
  await Promise.all([...Object.values(modelos), Auditoria, User].map(Modelo => Modelo.init()));

  await t.test("crea y modifica con identidad autenticada y valores anteriores", async () => {
    const cot = await cotizar();
    cot.observaciones = "Actualización verificada";
    await contexto.run({ usuario: actor }, () => guardarConAuditoria(cot));
    const eventos = await Auditoria.find({ registro: cot._id }).sort({ _id: 1 }).lean();
    assert.equal(eventos.length, 2);
    assert.equal(eventos[0].accion, "CREAR");
    assert.equal(String(eventos[1].usuario.id), String(actor._id));
    assert.ok(eventos[1].cambios.some(c => c.campo === "observaciones" && c.nuevo === "Actualización verificada"));
    assert.equal(cot.$session(), null);
  });

  await t.test("si falla auditoría se revierte también el cambio de negocio", async () => {
    const cot = await cotizar();
    const cantidad = await Auditoria.countDocuments({ registro: cot._id });
    const original = Auditoria.create;
    Auditoria.create = async () => { throw new Error("Fallo de auditoría simulado"); };
    try {
      cot.observaciones = "No debe persistirse";
      await assert.rejects(guardarConAuditoria(cot), /Fallo de auditoría simulado/);
    } finally { Auditoria.create = original; }
    assert.notEqual((await Cotizacion.findById(cot._id)).observaciones, "No debe persistirse");
    assert.equal(await Auditoria.countDocuments({ registro: cot._id }), cantidad);
  });

  await t.test("archiva, bloquea edición y creación de operaciones, y restaura sin perder datos", async () => {
    const cot = await cotizar();
    await archivar(cot);
    const archivada = await Cotizacion.findById(cot._id);
    assert.equal(archivada.archivada, true);
    assert.equal(String(archivada.archivo.usuario), String(actor._id));
    archivada.observaciones = "Edición prohibida";
    await assert.rejects(guardarConAuditoria(archivada), { status: 409 });
    await assert.rejects(crearConAuditoria(Operacion, { cotizacion: cot._id, proveedor: oid(), responsable: actor._id }), { status: 409 });
    await archivar(cot, false);
    assert.equal((await Cotizacion.findById(cot._id)).archivada, false);
    assert.equal(await Auditoria.countDocuments({ registro: cot._id, accion: { $in: ["ARCHIVAR", "RESTAURAR"] } }), 2);
  });

  await t.test("toda dependencia bloquea la papelera y se conserva al archivar", async () => {
    for (const Modelo of [Operacion, GuiaRemision, Preliquidacion, Factura]) {
      const cot = await cotizar();
      const _id = oid();
      await Modelo.collection.insertOne({ _id, cotizacion: cot._id, operacion: oid(), preliquidacion: oid(), numero: `F001-${numero}` });
      await assert.rejects(eliminar(cot), { status: 409 });
      await archivar(cot);
      assert.ok(await Modelo.exists({ _id }));
      assert.equal((await Cotizacion.findById(cot._id)).archivada, true);
    }
  });

  await t.test("audita upsert de guía y cambios internos por consulta", async () => {
    const cot = await cotizar();
    const operacion = oid();
    const guia = await contexto.run({ usuario: actor }, () => auditarConsulta(GuiaRemision.findOneAndUpdate(
      { operacion }, { $set: { cotizacion: cot._id, "remitente.numero": "T001-1" } },
      { upsert: true, new: true, runValidators: true }
    )));
    assert.equal(guia.$session(), null);
    assert.equal((await Auditoria.findOne({ registro: guia._id })).accion, "CREAR");
    await auditarConsulta(GuiaRemision.findByIdAndUpdate(guia._id, { $set: { "remitente.numero": "T001-2" } }));
    const cambios = await Auditoria.find({ registro: guia._id }).sort({ _id: -1 }).lean();
    assert.ok(cambios[0].cambios.some(c => c.campo === "remitente.numero" && c.anterior === "T001-1" && c.nuevo === "T001-2"));
  });

  await t.test("detecta edición obsoleta después de una actualización por consulta", async () => {
    const cot = await cotizar();
    const op = await crearConAuditoria(Operacion, { cotizacion: cot._id, proveedor: oid(), responsable: actor._id });
    const obsoleta = await Operacion.findById(op._id);
    await auditarConsulta(Operacion.findByIdAndUpdate(op._id, { $set: { observaciones: "Cambio vigente" } }));
    obsoleta.observaciones = "Cambio obsoleto";
    await assert.rejects(guardarConAuditoria(obsoleta), { status: 409 });
    assert.equal((await Operacion.findById(op._id)).observaciones, "Cambio vigente");
  });

  await t.test("dos reservas concurrentes SUNAT generan una sola transición", async () => {
    const cot = await cotizar();
    const operacion = oid();
    const preliquidacion = await crearConAuditoria(Preliquidacion, { cotizacion: cot._id, operacion, responsable: actor._id, estado: "APROBADA" });
    const factura = await crearConAuditoria(Factura, { numero: `F001-${numero}`, cotizacion: cot._id, operacion, preliquidacion: preliquidacion._id, responsable: actor._id, comprobante: { fecha_emision: new Date() } });
    const reservar = () => auditarConsulta(Factura.findOneAndUpdate(
      { _id: factura._id, estado: "BORRADOR" },
      { $set: { estado: "ENVIANDO", "sunat.archivo_xml_base64": "XML-PRUEBA" }, $push: { "sunat.intentos": { estado: "ENVIANDO" } } },
      { new: true }
    ).select("+sunat.archivo_xml_base64 +sunat.intentos"));
    const resultados = await Promise.all([reservar(), reservar()]);
    assert.equal(resultados.filter(Boolean).length, 1);
    assert.equal(await Auditoria.countDocuments({ registro: factura._id, accion: "MODIFICAR" }), 1);
    const reservada = resultados.find(Boolean);
    reservada.estado = "ACEPTADA";
    reservada.sunat.intentos[0].estado = "ACEPTADA";
    await guardarConAuditoria(reservada);
    assert.equal((await Factura.findById(factura._id).select("+sunat.archivo_xml_base64")).sunat.archivo_xml_base64, "XML-PRUEBA");
    const eventos = JSON.stringify(await Auditoria.find({ registro: factura._id }).lean());
    assert.ok(!eventos.includes("XML-PRUEBA"));
  });

  await t.test("papelera y creación concurrentes nunca dejan una operación sobre una cotización eliminada", async () => {
    const cot = await cotizar();
    const resultados = await Promise.allSettled([
      eliminar(cot),
      crearConAuditoria(Operacion, { cotizacion: cot._id, proveedor: oid(), responsable: actor._id }),
    ]);
    const actual = await Cotizacion.findById(cot._id);
    const operacion = await Operacion.exists({ cotizacion: cot._id });
    assert.ok(!(actual.eliminada && operacion));
    assert.equal(resultados.filter(r => r.status === "fulfilled").length, 1);
  });

  await t.test("papelera recuperable conserva datos y auditoría, bloqueando edición y operación", async () => {
    const cot = await cotizar();
    await eliminar(cot);
    const borrada = await Cotizacion.findById(cot._id);
    assert.equal(borrada.eliminada, true);
    assert.equal(borrada.numero_cotizacion, cot.numero_cotizacion);
    assert.equal(String(borrada.papelera.usuario), String(actor._id));
    borrada.observaciones = "No permitido";
    await assert.rejects(guardarConAuditoria(borrada), { status: 409 });
    await assert.rejects(crearConAuditoria(Operacion, { cotizacion: cot._id, proveedor: oid(), responsable: actor._id }), { status: 409 });
    await assert.rejects(archivar(cot), { status: 409 });
    await eliminar(cot, false);
    assert.equal((await Cotizacion.findById(cot._id)).eliminada, false);
    assert.equal(await Auditoria.countDocuments({ registro: cot._id, accion: "ELIMINAR" }), 1);
  });

  await t.test("un evento ya guardado no se puede modificar ni eliminar por los modelos", async () => {
    const evento = await Auditoria.findOne();
    evento.motivo = "Cambio prohibido";
    await assert.rejects(evento.save(), /solo lectura/);
    await assert.rejects(Auditoria.deleteMany({}), /solo lectura/);
  });

  await t.test("la API exige ADMIN, bloquea DELETE y permite archivo/restauración con motivo", async apiTest => {
    const app = require("../src/app");
    const admin = await User.create({ nombre: "Admin de integración", email: "admin@test.invalid", pass: "Prueba-local-123", rol: "ADMIN" });
    const vendedor = await User.create({ email: "vendedor@test.invalid", pass: "Prueba-local-456", rol: "VENDEDOR" });
    const servidor = app.listen(0, "127.0.0.1");
    await once(servidor, "listening");
    const base = `http://127.0.0.1:${servidor.address().port}`;
    const solicitar = (url, usuario, method = "GET", body) => fetch(base + url, { method, headers: { ...(usuario ? { Authorization: `Bearer ${emitirToken(usuario)}` } : {}), "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
    try {
      assert.equal((await solicitar("/api/auditoria")).status, 401);
      assert.equal((await solicitar("/api/auditoria", vendedor)).status, 403);
      assert.equal((await solicitar("/api/auditoria?modulo=OTRO", admin)).status, 400);
      const cot = await cotizar();
      assert.equal((await solicitar(`/api/cotizaciones/${cot._id}`, admin, "DELETE")).status, 409);
      assert.equal((await solicitar(`/api/cotizaciones/${cot._id}/archivar`, vendedor, "POST", { motivo: "No autorizado" })).status, 403);
      assert.equal((await solicitar(`/api/cotizaciones/${cot._id}/archivar`, admin, "POST", { motivo: "abc" })).status, 400);
      assert.equal((await solicitar(`/api/cotizaciones/${cot._id}/archivar`, admin, "POST", { motivo: "Archivo por API" })).status, 200);
      const evento = await Auditoria.findOne({ registro: cot._id, accion: "ARCHIVAR" });
      assert.equal(String(evento.usuario.id), String(admin._id));
      const archivos = await (await solicitar("/api/historial/cotizaciones-archivadas", admin)).json();
      assert.ok(archivos.cotizaciones.some(c => String(c._id) === String(cot._id)));
      const activas = await (await solicitar("/api/cotizaciones", admin)).json();
      assert.ok(!activas.some(c => String(c._id) === String(cot._id)));
      assert.equal((await solicitar(`/api/cotizaciones/${cot._id}/restaurar`, admin, "POST", { motivo: "Restauración por API" })).status, 200);
      const eventos = await (await solicitar("/api/auditoria", admin)).json();
      assert.ok(eventos.eventos.length <= 30);
      assert.equal(eventos.eventos[0].cambios, undefined);
      assert.equal((await solicitar(`/api/auditoria/${evento._id}`, admin)).status, 200);

      await apiTest.test("Servicios filtra por propietario y exige permisos para las acciones", async () => {
        assert.equal((await solicitar("/api/servicios")).status, 401);
        assert.equal((await solicitar("/api/servicios?vista=invalida", admin)).status, 400);
        assert.equal((await solicitar("/api/servicios?pagina=0", admin)).status, 400);
        assert.equal((await solicitar("/api/servicios?vista=papelera", vendedor)).status, 403);
        assert.equal((await solicitar(`/api/servicios/${cot._id}`, vendedor)).status, 404);
        const propia = await cotizar();
        propia.vendedor = vendedor._id;
        await guardarConAuditoria(propia);
        const listado = await (await solicitar("/api/servicios", vendedor)).json();
        assert.deepEqual(listado.servicios.map(s => s.id), [String(propia._id)]);
        assert.equal(listado.servicios[0].acciones.archivar, false);
        assert.equal((await solicitar(`/api/servicios/${propia._id}/eliminar`, vendedor, "POST", { motivo: "Sin permiso" })).status, 403);
      });

      await apiTest.test("Servicios encuentra el expediente por documentos de Tracking", async () => {
        const documentada = await cotizar();
        await contexto.run({ usuario: actor }, () => crearConAuditoria(Operacion, {
          cotizacion: documentada._id,
          proveedor: oid(),
          responsable: actor._id,
          documentos: {
            documento_bl: "BL-BUSQUEDA-101",
            documento_bk: "BK-BUSQUEDA-202",
            gr_transportista_proveedor: "GT-BUSQUEDA-303",
            gr_remitente: "GR-BUSQUEDA-404",
            factura_cliente: "FC-BUSQUEDA-505",
            gr_transportista_logistc_world: "LW-BUSQUEDA-606",
          },
        }));

        for (const referencia of [
          "BL-BUSQUEDA-101",
          "BK-BUSQUEDA-202",
          "GT-BUSQUEDA-303",
          "GR-BUSQUEDA-404",
          "FC-BUSQUEDA-505",
          "LW-BUSQUEDA-606",
        ]) {
          const resultado = await (await solicitar(`/api/servicios?q=${encodeURIComponent(referencia)}`, admin)).json();
          assert.ok(resultado.servicios.some(servicio => servicio.id === String(documentada._id)), referencia);
        }
      });

      await apiTest.test("Servicios elimina a papelera, oculta del listado y permite recuperar", async () => {
        const temporal = await cotizar();
        const id = temporal._id;
        assert.equal((await solicitar(`/api/servicios/${id}/eliminar`, admin, "POST", { motivo: "abc" })).status, 400);
        assert.equal((await solicitar(`/api/servicios/${id}/eliminar`, admin, "POST", { motivo: "Cotización duplicada" })).status, 200);
        const activos = await (await solicitar(`/api/servicios?q=${temporal.numero_cotizacion}`, admin)).json();
        assert.equal(activos.total, 0);
        const papelera = await (await solicitar(`/api/servicios?vista=papelera&q=${temporal.numero_cotizacion}`, admin)).json();
        assert.equal(papelera.servicios[0].id, String(id));
        assert.equal((await solicitar(`/api/cotizaciones/${id}`, admin)).status, 404);
        assert.equal((await solicitar(`/api/servicios/${id}/recuperar`, admin, "POST", { motivo: "Recuperar cotización" })).status, 200);
        const recuperadas = await (await solicitar(`/api/servicios?q=${temporal.numero_cotizacion}`, admin)).json();
        assert.equal(recuperadas.total, 1);
        assert.equal((await solicitar(`/api/servicios/${id}/recuperar`, admin, "POST", { motivo: "Restauración repetida" })).status, 409);
      });

      await apiTest.test("archivar un servicio facturado conserva comprobante, cuentas por cobrar y BI", async () => {
        const financiera = await cotizar();
        const operacion = await crearConAuditoria(Operacion, { cotizacion: financiera._id, proveedor: oid(), responsable: actor._id, estado: "FINALIZADA" });
        const preliquidacion = await crearConAuditoria(Preliquidacion, { cotizacion: financiera._id, operacion: operacion._id, responsable: actor._id, estado: "APROBADA", datos_base: { venta_cotizada: 100, costo_cotizado: 70 } });
        const factura = await crearConAuditoria(Factura, { numero: `F001-${numero}`, cotizacion: financiera._id, operacion: operacion._id, preliquidacion: preliquidacion._id, responsable: actor._id,
          estado: "ACEPTADA", sunat: { modo: "produccion" }, comprobante: { fecha_emision: new Date(), forma_pago: "CREDITO", fecha_vencimiento: new Date("2027-01-01") }, totales: { subtotal: 100, igv: 18, total: 118 } });
        const antes = await (await solicitar("/api/bi/resumen?desde=2020-01-01&hasta=2030-01-01", admin)).json();
        const estadoAntes = await (await solicitar(`/api/servicios/${financiera._id}`, admin)).json();
        assert.equal(estadoAntes.acciones.eliminar, false);
        assert.equal(estadoAntes.acciones.archivar, true);
        assert.equal((await solicitar(`/api/servicios/${financiera._id}/eliminar`, admin, "POST", { motivo: "No debería borrarse" })).status, 409);
        assert.equal((await solicitar(`/api/servicios/${financiera._id}/archivar`, admin, "POST", { motivo: "Servicio concluido" })).status, 200);
        const archivados = await (await solicitar(`/api/servicios?vista=archivados&q=${financiera.numero_cotizacion}`, admin)).json();
        assert.equal(archivados.servicios[0].documentos.facturas[0].numero, factura.numero);
        assert.equal((await solicitar(`/api/facturas/${factura._id}`, admin)).status, 200);
        const credito = await (await solicitar("/api/reportes/ventas-credito", admin)).json();
        assert.ok(credito.cuentas.some(c => c.id === String(factura._id) && c.saldo === 118));
        const despues = await (await solicitar("/api/bi/resumen?desde=2020-01-01&hasta=2030-01-01", admin)).json();
        assert.equal(despues.kpis.facturado_total, antes.kpis.facturado_total);
        assert.equal((await Factura.findById(factura._id)).estado, "ACEPTADA");
        assert.equal((await solicitar(`/api/servicios/${financiera._id}/desarchivar`, admin, "POST", { motivo: "Consultar servicio activo" })).status, 200);
      });
    } finally {
      servidor.closeAllConnections();
      await new Promise(resolve => servidor.close(resolve));
    }
  });
});
