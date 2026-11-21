const {test}=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {randomUUID}=require('node:crypto');
const mongoose=require('mongoose');

test('eliminación provisional aislada en base temporal',{skip:!process.env.LOGINWORLD_TEST_MONGO_URI},async t=>{
  assert.match(process.env.LOGINWORLD_TEST_MONGO_URI,/^mongodb:\/\/127\.0\.0\.1:\d+\/loginworld_test_historial(?:\?|$)/);
  await mongoose.connect(process.env.LOGINWORLD_TEST_MONGO_URI);
  const fixtures=[];
  const modelos={cotizaciones:require('../src/models/cotizacionModel'),operaciones:require('../src/models/operacionModel'),guias:require('../src/models/guiaRemisionModel'),preliquidaciones:require('../src/models/preliquidacionModel'),facturas:require('../src/models/facturaModel'),cuentas:require('../src/models/cuentaProveedorModel'),cobros:require('../src/models/cobroModel'),pagos:require('../src/models/pagoProveedorModel'),auditoria:require('../src/models/auditoriaModel')};
  const modulos={cotizaciones:'COTIZACIONES',operaciones:'OPERACIONES',guias:'GUIAS',preliquidaciones:'PRELIQUIDACIONES',facturas:'FACTURAS',cuentas:'CUENTAS_PROVEEDORES',cobros:'COBROS',pagos:'PAGOS_PROVEEDORES'};
  const User=require('../src/models/userModel'),Entidad=require('../src/models/entidadModel'),Correlativo=require('../src/models/correlativoModel');
  await Promise.all([...Object.values(modelos),User,Entidad,Correlativo].map(m=>m.init()));
  const admin=await User.create({email:'provisional-developer@test.invalid',pass:'Temporal-local',rol:'DEVELOPER'});
  const otroAdmin=await User.create({email:'provisional-developer2@test.invalid',pass:'Temporal-local',rol:'DEVELOPER'});
  const otros=[];for(const rol of ['ADMIN','VENDEDOR','OPERACIONES','JEFE_OPERACIONES'])otros.push(await User.create({email:`provisional-${rol}@test.invalid`,pass:'Temporal-local',rol}));
  const entidad=await Entidad.create({documento:'20999999994',razon_social:'Cliente provisional ficticio',tipo:['CLIENTE','PROVEEDOR']});
  const servicio=require('./service');
  const {emitirToken}=require('../src/services/authService');
  const express=require('express');const app=express();app.use(express.json());
  let reloj=Date.now();require('./index')(app,{reloj:()=>reloj});
  let soltarEscritura,avisarEscritura;
  const escrituraIniciada=new Promise(r=>avisarEscritura=r);
  app.post('/api/prueba-escritura',async(_req,res)=>{avisarEscritura();await new Promise(r=>soltarEscritura=r);res.json({ok:true});});
  app.get('/api/prueba-consulta',(_req,res)=>res.json({ok:true}));
  const servidor=app.listen(0,'127.0.0.1');await once(servidor,'listening');
  t.after(async()=>{
    servidor.closeAllConnections();await new Promise(r=>servidor.close(r));
    // Solo nuestros fixtures descartables: no contaminar los libros de las
    // otras suites que comparten esta réplica temporal.
    for(const f of fixtures){
      for(const [nombre,_id] of Object.entries(f.registros))await modelos[nombre].collection.deleteMany({_id});
      await modelos.cobros.collection.deleteMany({factura:{$in:[f.registros.facturas,String(f.registros.facturas)]}});
      await modelos.auditoria.collection.deleteMany({_id:{$in:f.eventos.map(e=>e._id)}});
    }
    await Correlativo.collection.deleteOne({_id:'orden_servicio'});
    await mongoose.disconnect();
  });
  const base=`http://127.0.0.1:${servidor.address().port}`;
  async function pedir(ruta,{usuario=admin,contexto='',method='GET',body}={}){
    const res=await fetch(base+'/api'+ruta,{method,headers:{'Content-Type':'application/json',...(usuario?{Authorization:`Bearer ${emitirToken(usuario)}`} : {}),...(contexto?{'X-Provisional-Contexto':contexto}:{})},...(body?{body:JSON.stringify(body)}:{})});
    return {status:res.status,body:await res.json(),cache:res.headers.get('cache-control')};
  }
  const abrir=async(usuario=admin)=>(await pedir('/provisional/contexto',{usuario,method:'POST',body:{}})).body.contexto;
  const ruta=f=>`/provisional/servicios/${f.origen || 'cotizacion'}/${f.registros.cotizaciones || f.registros.operaciones}`;
  const revisar=async(f,contexto)=>(await pedir(ruta(f)+'/revisar',{contexto,method:'POST',body:{}}));
  const borrar=async(f,contexto,r,extra={})=>pedir(ruta(f),{contexto,method:'DELETE',body:{token:r.token,confirmacion:r.confirmacion,...extra}});
  let secuencia=0;
  async function fixture({legacy=false,orphan=false,estado='FINALIZADA'}={}){
    const n=++secuencia;const registros=Object.fromEntries(Object.keys(modelos).map(k=>[k,new mongoose.Types.ObjectId()]));
    const cot=registros.cotizaciones,op=registros.operaciones,pre=registros.preliquidaciones,fa=registros.facturas,cuenta=registros.cuentas;
    const s=v=>legacy?String(v):v;
    const numero=`COT-PURGA-${n}`,orden=`LWD9700${String(n).padStart(4,'0')}`;
    const eventos=[];
    const f={registros,eventos,numero,orden,origen:orphan?'operacion':'cotizacion'};
    fixtures.push(f);
    const fecha=new Date('2020-01-01T12:00:00Z');
    if(!orphan)await modelos.cotizaciones.collection.insertOne({_id:cot,numero_cotizacion:numero,...(!legacy?{numero_orden_servicio:orden}:{}),cliente:entidad._id,vendedor:admin._id,estado:'ACEPTADA',archivada:legacy,createdAt:fecha,__v:0});
    await modelos.operaciones.collection.insertOne({_id:op,cotizacion:s(cot),estado,datos_cotizados:{numero_cotizacion:numero,...(!legacy?{numero_orden_servicio:orden}:{}),cliente_nombre:'Cliente histórico ficticio'},createdAt:fecha,__v:0});
    await modelos.preliquidaciones.collection.insertOne({_id:pre,operacion:s(op),...(!legacy?{cotizacion:cot}:{}),estado:'APROBADA',datos_base:{numero_cotizacion:numero},__v:0});
    await modelos.guias.collection.insertOne({_id:registros.guias,operacion:s(op),...(!legacy?{cotizacion:cot}:{}),transportista:{numero:`V999-${n}`,estado:'ACEPTADA'},__v:0});
    await modelos.facturas.collection.insertOne({_id:fa,preliquidacion:s(pre),...(!legacy?{cotizacion:cot,operacion:op}:{}),numero:`F999-${n}`,estado:'ACEPTADA',sunat:{modo:'produccion'},totales:{total:118},__v:0});
    await modelos.cuentas.collection.insertOne({_id:cuenta,preliquidacion:s(pre),...(!legacy?{cotizacion:cot,operacion:op}:{}),numero:`FP99-${n}`,clave_alta:randomUUID(),proveedor:{referencia:entidad._id},total_centimos:5900,__v:0});
    await modelos.cobros.collection.insertOne({_id:registros.cobros,factura:s(fa),clave_idempotencia:randomUUID(),tipo:'COBRO',clase:'ABONO',monto_centimos:11800,archivo_sustento:Buffer.from('fixture cobro'),sustento_nombre:'prueba.pdf'});
    await modelos.pagos.collection.insertOne({_id:registros.pagos,cuenta:s(cuenta),clave_idempotencia:randomUUID(),tipo:'PAGO',clase:'PROVEEDOR',monto_centimos:5900,archivo_sustento:Buffer.from('fixture pago'),sustento_nombre:'prueba.pdf'});
    for(const [nombre,modulo] of Object.entries(modulos)){
      if(orphan&&nombre==='cotizaciones')continue;
      const evento={_id:new mongoose.Types.ObjectId(),modulo,registro:registros[nombre],accion:'CREAR',fecha,usuario:{id:admin._id},cambios:[{campo:'fixture',nuevo:true}]};
      eventos.push(evento);await modelos.auditoria.collection.insertOne(evento);
    }
    delete registros.auditoria;
    if(orphan)delete registros.cotizaciones;
    return f;
  }
  async function conservado(f,esperado){
    for(const [nombre,_id] of Object.entries(f.registros))assert.equal(Boolean(await modelos[nombre].collection.findOne({_id})),esperado,nombre);
    for(const e of f.eventos)assert.equal(Boolean(await modelos.auditoria.collection.findOne({_id:e._id})),esperado,'auditoria');
  }
  await t.test('reinicia la serie en cero solo cuando no quedan referencias LWD',async()=>{
    const ctx=await abrir();
    await Correlativo.collection.updateOne({_id:'orden_servicio'},{$set:{valor:87}},{upsert:true});
    let estado=await pedir('/provisional/correlativo',{contexto:ctx});
    assert.equal(estado.status,200);assert.equal(estado.body.contador_actual,87);assert.equal(estado.body.reiniciable,true);
    assert.equal((await pedir('/provisional/correlativo/reiniciar',{contexto:ctx,method:'POST',body:{confirmacion:'REINICIAR'}})).status,400);
    const reinicio=await pedir('/provisional/correlativo/reiniciar',{contexto:ctx,method:'POST',body:{confirmacion:'REINICIAR LWD0001'}});
    assert.equal(reinicio.status,200);assert.equal(reinicio.body.siguiente,'LWD0001');assert.equal((await Correlativo.findById('orden_servicio')).valor,0);
  });
  const ajeno=await fixture();
  await t.test('bloquea el reinicio mientras existe cualquier orden LWD',async()=>{
    const ctx=await abrir();const estado=await pedir('/provisional/correlativo',{contexto:ctx});
    assert.equal(estado.status,200);assert.equal(estado.body.reiniciable,false);assert.ok(estado.body.referencias>0);
    const reinicio=await pedir('/provisional/correlativo/reiniciar',{contexto:ctx,method:'POST',body:{confirmacion:'REINICIAR LWD0001'}});
    assert.equal(reinicio.status,409);assert.match(reinicio.body.mensaje,/todavía existen/);
  });
  await t.test('exige DEVELOPER, contexto propio y revisión del servicio',async()=>{
    assert.equal((await pedir('/provisional/estado',{usuario:null})).status,401);
    for(const usuario of otros){assert.equal((await pedir('/provisional/estado',{usuario})).status,403);assert.equal((await pedir('/provisional/contexto',{usuario,method:'POST',body:{}})).status,403);}
    assert.equal((await pedir('/provisional/servicios')).status,403);
    const ctx=await abrir();assert.equal((await pedir('/provisional/servicios',{contexto:ctx,usuario:otroAdmin})).status,403);
    assert.equal((await pedir(ruta(ajeno),{contexto:ctx,method:'DELETE',body:{confirmacion:'ELIMINAR'}})).status,409);
    assert.equal((await pedir('/provisional/servicios',{contexto:ctx})).cache,'private, no-store');
    await conservado(ajeno,true);
  });
  await t.test('detecta históricos sin orden, estados antiguos y facturas enlazadas por preliquidación',async()=>{
    const f=await fixture({legacy:true,estado:'CERRADA'});const ctx=await abrir();
    const r=await pedir('/provisional/servicios?estado=FINALIZADOS&q='+f.numero,{contexto:ctx});
    assert.equal(r.status,200);assert.equal(r.body.total,1);assert.equal(r.body.servicios[0].historico,true);assert.equal(r.body.servicios[0].archivada,true);assert.deepEqual(r.body.servicios[0].facturas,[`F999-${secuencia}`]);
    const revision=await revisar(f,ctx);assert.equal(revision.status,200);for(const k of Object.keys(f.registros))assert.equal(revision.body.conteo[k],1,k);
    assert.equal(revision.body.conteo.auditoria,8);assert.ok(!JSON.stringify(revision.body).includes('archivo_sustento'));
    assert.equal((await borrar(f,ctx,revision.body)).status,200);await conservado(f,false);await conservado(ajeno,true);
  });
  await t.test('elimina el expediente financiero completo sin dejar hijos ni borrar maestros',async()=>{
    const f=await fixture();const ctx=await abrir();const r=(await revisar(f,ctx)).body;
    assert.equal((await borrar(f,ctx,r)).status,200);await conservado(f,false);await conservado(ajeno,true);
    assert.ok(await User.findById(admin._id));assert.ok(await Entidad.findById(entidad._id));
    assert.equal((await borrar(f,ctx,r)).status,409);
    await assert.rejects(modelos.operaciones.deleteOne({_id:ajeno.registros.operaciones}),/no se elimina físicamente/);
  });
  await t.test('cancela la transacción completa si falla una eliminación intermedia',async()=>{
    const f=await fixture();const r=await servicio.consultar('cotizacion',String(f.registros.cotizaciones));
    await assert.rejects(servicio.eliminar({origen:'cotizacion',registro:String(f.registros.cotizaciones),huella:r.huella,confirmacion:r.confirmacion},{despuesDeBorrar:async nombre=>{if(nombre==='facturas')throw new Error('Fallo ficticio de rollback');}}),/Fallo ficticio/);
    await conservado(f,true);
    const cobro=await modelos.cobros.collection.findOne({_id:f.registros.cobros});assert.equal(Buffer.from(cobro.archivo_sustento.buffer).toString(),'fixture cobro');
  });
  await t.test('revisión de un solo uso, frase exacta, expiración y cierre del módulo',async()=>{
    const f=await fixture(),ctx=await abrir();let r=(await revisar(f,ctx)).body;
    assert.equal((await borrar(f,ctx,r,{confirmacion:'ELIMINAR OTRO'})).status,400);assert.equal((await borrar(f,ctx,r)).status,409);await conservado(f,true);
    r=(await revisar(f,ctx)).body;reloj+=91_000;assert.equal((await borrar(f,ctx,r)).status,409);
    const nuevo=await abrir();assert.equal((await revisar(f,ctx)).status,403);await pedir('/provisional/contexto',{contexto:nuevo,method:'DELETE'});assert.equal((await revisar(f,nuevo)).status,403);
    const expira=await abrir();reloj+=16*60_000;assert.equal((await revisar(f,expira)).status,403);
  });
  await t.test('un cambio o nuevo registro después de revisar impide el borrado',async()=>{
    const f=await fixture(),ctx=await abrir();let r=(await revisar(f,ctx)).body;
    await modelos.cotizaciones.collection.updateOne({_id:f.registros.cotizaciones},{$set:{observaciones:'Cambio concurrente'}});
    assert.equal((await borrar(f,ctx,r)).status,409);await conservado(f,true);
    r=(await revisar(f,ctx)).body;
    const cobro={_id:new mongoose.Types.ObjectId(),factura:f.registros.facturas,clave_idempotencia:randomUUID(),tipo:'REVERSO'};await modelos.cobros.collection.insertOne(cobro);
    assert.equal((await borrar(f,ctx,r)).status,409);assert.ok(await modelos.cobros.collection.findOne({_id:cobro._id}));await conservado(f,true);
  });
  await t.test('reconoce operaciones antiguas sin cotización existente',async()=>{
    const f=await fixture({orphan:true,legacy:true,estado:'TERMINADA'}),ctx=await abrir();
    const listado=await pedir('/provisional/servicios?estado=HISTORICOS&q='+f.numero,{contexto:ctx});assert.equal(listado.body.total,1);assert.equal(listado.body.servicios[0].origen,'operacion');
    const r=await revisar(f,ctx);assert.equal(r.body.conteo.cotizaciones,0);assert.equal(r.body.conteo.facturas,1);assert.equal((await borrar(f,ctx,r.body)).status,200);await conservado(f,false);
  });
  await t.test('bloquea enlaces ambiguos a otro expediente y envíos SUNAT activos',async()=>{
    const f=await fixture(),ctx=await abrir();await modelos.facturas.collection.updateOne({_id:f.registros.facturas},{$set:{cotizacion:ajeno.registros.cotizaciones}});
    assert.equal((await revisar(f,ctx)).status,409);await conservado(f,true);await conservado(ajeno,true);
    await modelos.facturas.collection.updateOne({_id:f.registros.facturas},{$set:{cotizacion:f.registros.cotizaciones,estado:'ENVIANDO'}});
    assert.equal((await revisar(f,ctx)).status,409);await conservado(f,true);
  });
  await t.test('respeta escrituras HTTP activas y no admite nuevas durante el borrado',async()=>{
    const f=await fixture(),ctx=await abrir();let r=(await revisar(f,ctx)).body;
    const escritura=pedir('/prueba-escritura',{method:'POST',body:{}});await escrituraIniciada;
    assert.equal((await borrar(f,ctx,r)).status,409);await conservado(f,true);soltarEscritura();await escritura;
    r=(await revisar(f,ctx)).body;
    const original=servicio.eliminar;let avisar,liberar;const iniciado=new Promise(resolve=>avisar=resolve),pausa=new Promise(resolve=>liberar=resolve);
    servicio.eliminar=async(...args)=>{avisar();await pausa;return original(...args);};
    try{const eliminando=borrar(f,ctx,r);await iniciado;const bloqueada=await pedir('/prueba-escritura',{method:'POST',body:{}});assert.equal(bloqueada.status,503);assert.equal((await pedir('/prueba-consulta')).status,503);liberar();assert.equal((await eliminando).status,200);await conservado(f,false);assert.equal((await pedir('/prueba-consulta')).status,200);}finally{liberar();servicio.eliminar=original;}
  });
});
