// Demostración aislada con datos ficticios; nunca conecta a la base del usuario.
const path = require("node:path");
const fs = require("node:fs");
const crypto = require("node:crypto");
process.env.MONGOMS_DOWNLOAD_DIR = path.join(__dirname, "..", ".cache", "mongodb-test");
process.env.AUTH_TOKEN_SECRET = crypto.randomBytes(64).toString("hex");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const mongoose = require("mongoose");

async function main() {
  const replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  try {
  await mongoose.connect(replica.getUri("loginworld_demo_historial"));
  const app = require("../src/app");
  const express = require("express");
  const User = require("../src/models/userModel");
  const Cotizacion = require("../src/models/cotizacionModel");
  const Operacion = require("../src/models/operacionModel");
  const GuiaRemision = require("../src/models/guiaRemisionModel");
  const Preliquidacion = require("../src/models/preliquidacionModel");
  const Factura = require("../src/models/facturaModel");
  const Cobro = require("../src/models/cobroModel");
  const cobros = require("../src/services/cobroService");
  const CuentaProveedor = require('../src/models/cuentaProveedorModel');
  const PagoProveedor = require('../src/models/pagoProveedorModel');
  const pagosProveedor = require('../src/services/pagoProveedorService');
  const Entidad = require("../src/models/entidadModel");
  const Auditoria = require("../src/models/auditoriaModel");
  const { contexto, crearConAuditoria, guardarConAuditoria } = require("../src/services/auditoriaService");
  const { cambiarArchivoCotizacion, cambiarPapeleraCotizacion } = require("../src/services/archivoCotizacionService");
  const { emitirToken } = require("../src/services/authService");
  const modelos = { Cotizacion, Operacion, GuiaRemision, Preliquidacion, Factura };
  await Promise.all([...Object.values(modelos), Cobro, CuentaProveedor, PagoProveedor, Auditoria, User, Entidad].map(m => m.init()));
  const usuario = await User.create({ nombre: "Administrador · Demostración", email: "demo@local.invalid", pass: crypto.randomBytes(24).toString("hex"), rol: "ADMIN" });
  const preparador = await User.create({ nombre: "Operaciones · Demostración", email: "operaciones-demo@local.invalid", pass: crypto.randomBytes(24).toString("hex"), rol: "OPERACIONES" });
  const flujoPreliquidacion = require("../src/services/preliquidacionWorkflowService");
  const cliente = new mongoose.Types.ObjectId();
  await Entidad.collection.insertOne({ _id: cliente, documento: "20123456789", razon_social: "Cliente de demostración", tipo: ["CLIENTE", "PROVEEDOR"] });
  await contexto.run({ usuario }, async () => {
    const primera = await crearConAuditoria(Cotizacion, { numero_cotizacion: "COT-DEMO-001", numero_orden_servicio: "LWD0001", vendedor: usuario._id, cliente, servicio: { tipo_carga: "CARGA_SUELTA", tipo_servicio: "Transporte local" }, estado: "EN_NEGOCIACION", observaciones: "Cotización inicial" });
    primera.observaciones = "Se actualizó la coordinación de carga";
    await guardarConAuditoria(primera);
    const segunda = await crearConAuditoria(Cotizacion, { numero_cotizacion: "COT-DEMO-002", numero_orden_servicio: "LWD0002", vendedor: usuario._id, cliente, servicio: { tipo_carga: "CARGA_SUELTA" }, estado: "RECHAZADA" });
    await cambiarArchivoCotizacion({ cotizacionId: segunda._id, modelos, archivar: true, motivo: "El cliente descartó este servicio. Conservamos la cotización como referencia." });
    const tercera = await crearConAuditoria(Cotizacion, { numero_cotizacion: "COT-DEMO-003", numero_orden_servicio: "LWD0003", vendedor: usuario._id, cliente, servicio: { tipo_carga: "CONTENEDOR", tipo_servicio: "Transporte de contenedor" }, ruta: { punto_inicio: "Callao", punto_final: "Lurín" }, estado: "ACEPTADA" });
    const operacion = await crearConAuditoria(Operacion, { cotizacion: tercera._id, proveedor: cliente, responsable: usuario._id, estado: "EN_CURSO" });
    await crearConAuditoria(GuiaRemision, { cotizacion: tercera._id, operacion: operacion._id, remitente: { numero: "T001-000001", registrado_por: usuario._id }, transportista: { numero: "V001-000001", estado: "BORRADOR" } });
    const cuarta = await crearConAuditoria(Cotizacion, { numero_cotizacion: "COT-DEMO-004", numero_orden_servicio: "LWD0004", vendedor: usuario._id, cliente, servicio: { tipo_carga: "CARGA_SUELTA", tipo_servicio: "Distribución local" }, estado: "ACEPTADA" });
    const finalizada = await crearConAuditoria(Operacion, { cotizacion: cuarta._id, proveedor: cliente, responsable: usuario._id, estado: "FINALIZADA" });
    const liquidacion = await crearConAuditoria(Preliquidacion, { cotizacion: cuarta._id, operacion: finalizada._id, responsable: usuario._id, estado: "APROBADA", datos_base: { venta_cotizada: 100, costo_cotizado: 70 } });
    await crearConAuditoria(Factura, { numero: "F001-4", cotizacion: cuarta._id, operacion: finalizada._id, preliquidacion: liquidacion._id, responsable: usuario._id, estado: "BORRADOR", sunat: { modo: "beta" }, comprobante: { fecha_emision: new Date() } });
    const quinta = await crearConAuditoria(Cotizacion, { numero_cotizacion: "COT-DEMO-005", numero_orden_servicio: "LWD0005", vendedor: usuario._id, cliente, servicio: { tipo_carga: "CARGA_SUELTA", tipo_servicio: "Solicitud duplicada" }, estado: "EN_NEGOCIACION" });
    await cambiarPapeleraCotizacion({ cotizacionId: quinta._id, modelos, eliminar: true, motivo: "Cotización duplicada de demostración; puede recuperarse desde la papelera." });
    for (const [numero, destino] of [[6, "PENDIENTE"], [7, "OBSERVADA"], [8, "APROBADA"]]) {
      const cot = await crearConAuditoria(Cotizacion, { numero_cotizacion: `COT-DEMO-00${numero}`, numero_orden_servicio: `LWD000${numero}`, vendedor: usuario._id, cliente,
        servicio: { tipo_carga: "CARGA_SUELTA", tipo_servicio: "Transporte local" }, estado: "ACEPTADA", valores: { cliente: { subtotal: 1500 }, proveedor: { subtotal: 1100 } } });
      const op = await crearConAuditoria(Operacion, { cotizacion: cot._id, proveedor: cliente, responsable: preparador._id, estado: "FINALIZADA" });
      const id = await contexto.run({ usuario: preparador }, () => flujoPreliquidacion.crear({ usuario: preparador, datos: { operacion: op._id,
        ajustes: [{ concepto: "Horas adicionales", descripcion: "Dos horas de espera en descarga", cantidad: 2, precio_unitario: 50, naturaleza: "CARGO", aplica_cliente: true }],
        observaciones: "Servicio ejecutado. Se adjuntan los ajustes económicos para revisión." } }));
      let pre = await Preliquidacion.findById(id);
      await contexto.run({ usuario: preparador }, () => flujoPreliquidacion.transicionar({ id, accion: "presentar", version: pre.__v, usuario: preparador }));
      if (destino !== "PENDIENTE") {
        pre = await Preliquidacion.findById(id);
        await flujoPreliquidacion.transicionar({ id, accion: destino === "APROBADA" ? "aprobar" : "observar", version: pre.__v, usuario,
          motivo: destino === "APROBADA" ? "Importes y sustentos revisados" : "Precisar el sustento de las horas adicionales" });
      }
    }
    // Facturas ficticias para mostrar cobranza; no se envía nada a SUNAT.
    for (const [numero, total, forma] of [[10, 1180, 'CREDITO'], [11, 590, 'CONTADO'], [12, 2360, 'CREDITO']]) {
      const cot = await crearConAuditoria(Cotizacion, { numero_cotizacion: `COT-DEMO-${numero}`, numero_orden_servicio: `LWD00${numero}`, vendedor: usuario._id, cliente,
        servicio: { tipo_carga: 'CARGA_SUELTA', tipo_servicio: numero === 10 ? 'Transporte Callao → Lurín' : 'Distribución local' }, estado: 'ACEPTADA' });
      const op = await crearConAuditoria(Operacion, { cotizacion: cot._id, proveedor: cliente, responsable: preparador._id, estado: 'FINALIZADA' });
      const pre = await crearConAuditoria(Preliquidacion, { cotizacion: cot._id, operacion: op._id, responsable: usuario._id, estado: 'APROBADA', datos_base: { venta_cotizada: total / 1.18, costo_cotizado: total / 1.5 } });
      const factura = await crearConAuditoria(Factura, { numero: `F003-${numero}`, cotizacion: cot._id, operacion: op._id, preliquidacion: pre._id, responsable: usuario._id,
        estado: 'ACEPTADA', sunat: { modo: 'produccion' }, cliente: { razon_social: numero === 10 ? 'Comercial Andina · Demostración' : 'Distribuciones del Pacífico · Demostración', ruc: '20123456789' },
        comprobante: { fecha_emision: new Date('2026-01-01T12:00:00Z'), fecha_vencimiento: forma === 'CREDITO' ? new Date('2026-01-31T12:00:00Z') : null, forma_pago: forma, dias_credito: forma === 'CREDITO' ? 30 : 0 },
        referencias: { numero_orden_servicio: cot.numero_orden_servicio, numero_cotizacion: cot.numero_cotizacion, tipo_servicio: cot.servicio.tipo_servicio },
        totales: { subtotal: total / 1.18, igv: total - total / 1.18, total }, detraccion: { aplica: numero === 10, monto: numero === 10 ? 48 : 0 } });
      const registrar = (version, monto, referencia, extras = {}) => cobros.registrar({ facturaId: String(factura._id), usuario, datos: {
        version, monto, referencia, fecha: '2026-01-15', clase: 'ABONO', banco: 'BCP', clave_idempotencia: crypto.randomUUID(), ...extras } });
      if (numero === 10) {
        await registrar(0, '1132', 'DEMO-004801', { observaciones: 'Pago completo del cliente. Pendiente depósito de detracción · registro ficticio', sustento: { nombre: 'sustento-demo.png', base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jv1kAAAAASUVORK5CYII=' } });
      }
      if (numero === 11) await registrar(0, '590', 'DEMO-005900');
    }
  });
  const proveedorDemo = await Entidad.create({ documento:'20999999992',razon_social:'Transportes Costa · Demostración',tipo:['PROVEEDOR'] });
  await contexto.run({usuario},async()=>{
    for (const [n,costo,impuesto,detraccion,pagado] of [[20,1000,180,48,false],[21,600,108,28,true],[22,850,153,0,true],[23,500,90,0,false]]) {
      const cot=await crearConAuditoria(Cotizacion,{numero_cotizacion:`COT-PROV-${n}`,numero_orden_servicio:`LWD00${n}`,vendedor:usuario._id,cliente,estado:'ACEPTADA',servicio:{tipo_carga:'CARGA_SUELTA',tipo_servicio:'Transporte local'},valores:{cliente:{subtotal:costo+500},proveedor:{subtotal:costo}}});
      const op=await crearConAuditoria(Operacion,{cotizacion:cot._id,proveedor:proveedorDemo._id,responsable:usuario._id,estado:'FINALIZADA'});
      const preId=await flujoPreliquidacion.crear({usuario,datos:{operacion:op._id,ajustes:[]}});
      let pre=await Preliquidacion.findById(preId);
      await flujoPreliquidacion.transicionar({id:preId,usuario,accion:'presentar',version:pre.__v});
      pre=await Preliquidacion.findById(preId);
      await flujoPreliquidacion.transicionar({id:preId,usuario,accion:'aprobar',version:pre.__v});
      pre=await Preliquidacion.findById(preId);
      if (n===23) continue;
      const cuenta=await pagosProveedor.crearCuenta({usuario,datos:{preliquidacion:String(preId),version:pre.__v,numero:`FP01-${n}`,fecha_emision:'2026-01-05',fecha_vencimiento:'2026-01-31',impuesto:String(impuesto),detraccion:String(detraccion),clave_idempotencia:crypto.randomUUID()}});
      const venta=costo+500;
      const facturaResumen=await crearConAuditoria(Factura,{numero:`F004-${n}`,preliquidacion:preId,operacion:op._id,cotizacion:cot._id,responsable:usuario._id,estado:'ACEPTADA',sunat:{modo:'produccion'},cliente:{razon_social:'Comercial Andina · Demostración',ruc:'20123456789'},comprobante:{fecha_emision:new Date('2026-01-05T12:00:00Z'),fecha_vencimiento:new Date('2026-01-31T12:00:00Z'),forma_pago:'CREDITO',dias_credito:26},totales:{subtotal:venta,igv:venta*0.18,total:Math.round(venta*118)/100},detraccion:{aplica:n===20,monto:n===20?71:0},referencias:{numero_orden_servicio:cot.numero_orden_servicio,tipo_servicio:'Transporte local'}});
      if (n!==22) await cobros.registrar({usuario,facturaId:String(facturaResumen._id),datos:{version:0,clase:'ABONO',monto:(Math.round(venta*118)/100-(n===20?71:0)).toFixed(2),fecha:'2026-01-15',banco:'BCP',referencia:`COBRO-RESUMEN-${n}`,clave_idempotencia:crypto.randomUUID(),observaciones:'Pago completo del cliente · registro ficticio'}});
      if (pagado) await pagosProveedor.registrarPago({usuario,cuentaId:cuenta.cuenta,datos:{version:0,clase:'PROVEEDOR',monto:String(costo+impuesto-detraccion),fecha:'2026-01-15',banco:'BCP',referencia:`PAGO-DEMO-${n}`,clave_idempotencia:crypto.randomUUID(),observaciones:'Pago completo al proveedor · registro ficticio',sustento:{nombre:'pago-demo.png',base64:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jv1kAAAAASUVORK5CYII='}}});
    }
  });
  const demo = express();
  demo.get("/", (_req, res) => {
    const bootstrap = `<script>sessionStorage.setItem("loginworld_token", ${JSON.stringify(emitirToken(usuario))}); sessionStorage.setItem("loginworld_usuario", "{}");</script>`;
    res.type("html").send(fs.readFileSync(path.join(__dirname, "..", "public", "index.html"), "utf8").replace("</head>", bootstrap + "</head>"));
  });
  demo.use(app);
  const servidor = demo.listen(3099, "127.0.0.1", () => console.log("Vista previa con datos ficticios: http://127.0.0.1:3099"));
  const cerrar = async () => { servidor.closeAllConnections(); servidor.close(); await mongoose.disconnect(); await replica.stop(); process.exit(0); };
  process.once("SIGINT", cerrar);
  process.once("SIGTERM", cerrar);
  } catch (error) {
    await mongoose.disconnect();
    await replica.stop();
    throw error;
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
