const {test}=require('node:test');const assert=require('node:assert/strict');const {once}=require('node:events');const {randomUUID}=require('node:crypto');const mongoose=require('mongoose');
test('resumen financiero consolidado en base temporal', {skip:!process.env.LOGINWORLD_TEST_MONGO_URI},async t=>{
  assert.match(process.env.LOGINWORLD_TEST_MONGO_URI,/^mongodb:\/\/127\.0\.0\.1:\d+\/loginworld_test_historial(?:\?|$)/);
  const Cot=require('../src/models/cotizacionModel'),Op=require('../src/models/operacionModel'),Pre=require('../src/models/preliquidacionModel'),Factura=require('../src/models/facturaModel'),Cuenta=require('../src/models/cuentaProveedorModel'),Pago=require('../src/models/pagoProveedorModel'),Cobro=require('../src/models/cobroModel'),User=require('../src/models/userModel'),Entidad=require('../src/models/entidadModel'),Audit=require('../src/models/auditoriaModel');
  const {contexto,crearConAuditoria}=require('../src/services/auditoriaService');const {emitirToken}=require('../src/services/authService');const pagos=require('../src/services/pagoProveedorService');const cobros=require('../src/services/cobroService');
  await mongoose.connect(process.env.LOGINWORLD_TEST_MONGO_URI);t.after(()=>mongoose.disconnect());await Promise.all([Cot,Op,Pre,Factura,Cuenta,Pago,Cobro,User,Entidad,Audit].map(m=>m.init()));
  const admin=await User.create({email:'resumen-admin@test.invalid',pass:'Temporal-local',rol:'ADMIN',nombre:'Administrador de resumen'});
  const otros=[];for(const rol of ['VENDEDOR','OPERACIONES','JEFE_OPERACIONES'])otros.push(await User.create({email:`resumen-${rol}@test.invalid`,pass:'Temporal-local',rol,nombre:rol}));
  const entidad=await Entidad.create({documento:'20999999993',razon_social:'Entidad ficticia de resumen',tipo:['CLIENTE','PROVEEDOR']});
  let cot,pre,factura,cuenta;
  await contexto.run({usuario:admin},async()=>{
    cot=await crearConAuditoria(Cot,{numero_cotizacion:'COT-RF-0001',numero_orden_servicio:'LWD61001',vendedor:admin._id,cliente:entidad._id,estado:'ACEPTADA',servicio:{tipo_carga:'CARGA_SUELTA'}});
    const op=await crearConAuditoria(Op,{cotizacion:cot._id,proveedor:entidad._id,responsable:admin._id,estado:'FINALIZADA'});
    pre=await crearConAuditoria(Pre,{cotizacion:cot._id,operacion:op._id,responsable:admin._id,estado:'APROBADA',proveedor:{referencia:entidad._id,documento:entidad.documento,razon_social:entidad.razon_social},datos_base:{numero_orden_servicio:'LWD61001',venta_cotizada:1000,costo_cotizado:600}});
    factura=await crearConAuditoria(Factura,{numero:'F610-1',cotizacion:cot._id,operacion:op._id,preliquidacion:pre._id,responsable:admin._id,estado:'ACEPTADA',sunat:{modo:'produccion'},cliente:{razon_social:entidad.razon_social},comprobante:{fecha_emision:new Date('2026-01-01T12:00:00Z'),fecha_vencimiento:new Date('2026-01-31T12:00:00Z'),forma_pago:'CREDITO'},totales:{subtotal:1000,igv:180,total:1180},detraccion:{aplica:true,monto:48}});
    cuenta=(await pagos.crearCuenta({usuario:admin,datos:{preliquidacion:String(pre._id),version:pre.__v,numero:'FP61-1',fecha_emision:'2026-01-01',fecha_vencimiento:'2026-01-31',impuesto:'108',detraccion:'28',clave_idempotencia:randomUUID()}})).cuenta;
  });
  const servidor=require('../src/app').listen(0,'127.0.0.1');await once(servidor,'listening');t.after(async()=>{servidor.closeAllConnections();await new Promise(r=>servidor.close(r));});const base=`http://127.0.0.1:${servidor.address().port}`;
  async function pedir(usuario=admin){const r=await fetch(base+'/api/bi/finanzas-por-servicio',{headers:usuario?{Authorization:`Bearer ${emitirToken(usuario)}`}:{}});return{status:r.status,body:await r.json(),cache:r.headers.get('cache-control')};}
  const fila=r=>r.body.servicios.find(s=>s.id===String(cot._id));
  await t.test('exige sesión y permiso administrativo sin ampliar acceso de otros roles',async()=>{assert.equal((await pedir(null)).status,401);for(const u of otros)assert.equal((await pedir(u)).status,403);const r=await pedir();assert.equal(r.status,200);assert.equal(r.cache,'private, no-store');});
  let cobroId,pagoId;
  await t.test('enlaza cliente y proveedor del mismo servicio y distingue resultado de neto directo',async()=>{
    await contexto.run({usuario:admin},async()=>{
      cobroId=(await cobros.registrar({usuario:admin,facturaId:String(factura._id),datos:{version:0,clase:'ABONO',monto:'1132',fecha:'2026-01-15',banco:'BCP',referencia:'RF-COBRO-1',clave_idempotencia:randomUUID()}})).movimiento;
      await cobros.registrar({usuario:admin,facturaId:String(factura._id),datos:{version:1,clase:'DETRACCION',monto:'48',fecha:'2026-01-15',banco:'BN',referencia:'RF-COBRO-DET',clave_idempotencia:randomUUID()}});
      pagoId=(await pagos.registrarPago({usuario:admin,cuentaId:cuenta,datos:{version:0,clase:'PROVEEDOR',monto:'680',fecha:'2026-01-15',banco:'BCP',referencia:'RF-PAGO-1',clave_idempotencia:randomUUID()}})).movimiento;
    });
    const r=await pedir();const f=fila(r);assert.equal(f.resultado.utilidad,400);assert.equal(f.neto_directo,452);assert.equal(f.cliente_finanzas.saldo,0);assert.equal(f.proveedor_finanzas.saldo,28);assert.equal(f.cliente_finanzas.detraccion,48);assert.equal(f.facturas[0].id,String(factura._id));assert.equal(f.cuentas_proveedor[0].id,cuenta);assert.ok(!JSON.stringify(r.body).includes('huella_solicitud'));assert.ok(!JSON.stringify(r.body).includes('archivo_sustento'));
    assert.ok(!r.body.vencimientos.some(v=>v.id===String(factura._id)));assert.ok(r.body.vencimientos.some(v=>v.id===cuenta&&v.saldo===28));
  });
  await t.test('la anulación restaura saldos y el archivo conserva el resumen',async()=>{
    await contexto.run({usuario:admin},async()=>{
      await cobros.revertir({usuario:admin,cobroId,datos:{version:2,causa_anulacion:'DATOS_INCORRECTOS',motivo:'Corrección ficticia para verificar resumen',clave_idempotencia:randomUUID()}});
      await pagos.anularPago({usuario:admin,pagoId,datos:{version:1,causa_anulacion:'DATOS_INCORRECTOS',motivo:'Corrección ficticia para verificar resumen',clave_idempotencia:randomUUID()}});
    });
    const antes=await pedir();assert.equal(fila(antes).cliente_finanzas.saldo,1132);assert.equal(fila(antes).proveedor_finanzas.saldo,708);assert.equal(fila(antes).neto_directo,0);assert.equal(fila(antes).resultado.utilidad,400);
    const {cambiarArchivoCotizacion}=require('../src/services/archivoCotizacionService');const Guia=require('../src/models/guiaRemisionModel');
    await contexto.run({usuario:admin},()=>cambiarArchivoCotizacion({cotizacionId:cot._id,modelos:{Cotizacion:Cot,Operacion:Op,GuiaRemision:Guia,Preliquidacion:Pre,Factura},archivar:true,motivo:'Archivo ficticio de resumen financiero'}));
    const despues=await pedir();assert.equal(fila(despues).archivado,true);assert.equal(despues.body.resumen.por_cobrar,antes.body.resumen.por_cobrar);assert.equal(despues.body.resumen.por_pagar,antes.body.resumen.por_pagar);
  });
  await t.test('consultar el resumen no escribe datos ni eventos',async()=>{const eventos=await Audit.countDocuments();const movimientos=await Pago.countDocuments();const version=(await Cuenta.findById(cuenta)).version;await pedir();await pedir();assert.equal(await Audit.countDocuments(),eventos);assert.equal(await Pago.countDocuments(),movimientos);assert.equal((await Cuenta.findById(cuenta)).version,version);});
});
