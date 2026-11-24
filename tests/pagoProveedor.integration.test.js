const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');

test('cuentas y pagos de proveedores sobre MongoDB temporal', { skip:!process.env.LOGINWORLD_TEST_MONGO_URI }, async t=>{
  assert.match(process.env.LOGINWORLD_TEST_MONGO_URI,/^mongodb:\/\/127\.0\.0\.1:\d+\/loginworld_test_historial(?:\?|$)/);
  const Cuenta = require('../src/models/cuentaProveedorModel'); const Pago = require('../src/models/pagoProveedorModel');
  const Pre = require('../src/models/preliquidacionModel'); const Cot = require('../src/models/cotizacionModel'); const Op = require('../src/models/operacionModel');
  const Factura = require('../src/models/facturaModel'); const Guia = require('../src/models/guiaRemisionModel'); const User = require('../src/models/userModel'); const Entidad = require('../src/models/entidadModel'); const Auditoria = require('../src/models/auditoriaModel');
  const { crearConAuditoria, contexto } = require('../src/services/auditoriaService');
  const { emitirToken } = require('../src/services/authService');
  const { cambiarArchivoCotizacion } = require('../src/services/archivoCotizacionService');
  await mongoose.connect(process.env.LOGINWORLD_TEST_MONGO_URI); t.after(()=>mongoose.disconnect());
  await Promise.all([Cuenta,Pago,Pre,Cot,Op,Factura,Guia,User,Entidad,Auditoria].map(m=>m.init()));
  const admin = await User.create({email:'pagos-admin@test.invalid',pass:'Temporal-local',rol:'ADMIN',nombre:'Administrador de pagos'});
  const ops = await User.create({email:'pagos-ops@test.invalid',pass:'Temporal-local',rol:'OPERACIONES',nombre:'Operaciones'});
  const proveedor = await Entidad.create({documento:'20999999991',razon_social:'Proveedor ficticio de pagos',tipo:['PROVEEDOR']});
  let numero=70000;
  const preliquidar = (extras={})=>contexto.run({usuario:admin},async()=>{
    const n=++numero;
    const cot = await crearConAuditoria(Cot,{numero_cotizacion:`COT-PAGO-${n}`,numero_orden_servicio:`LWD${n}`,vendedor:admin._id,cliente:new mongoose.Types.ObjectId(),estado:'ACEPTADA',servicio:{tipo_carga:'CARGA_SUELTA'}});
    const op = await crearConAuditoria(Op,{cotizacion:cot._id,proveedor:proveedor._id,responsable:ops._id,estado:'FINALIZADA'});
    return crearConAuditoria(Pre,{cotizacion:cot._id,operacion:op._id,responsable:ops._id,estado:extras.estado || 'APROBADA',proveedor:{referencia:proveedor._id,documento:proveedor.documento,razon_social:proveedor.razon_social},datos_base:{numero_orden_servicio:`LWD${n}`,venta_cotizada:1500,costo_cotizado:extras.costo ?? 1000},...(extras.costos_proveedores?{costos_proveedores:extras.costos_proveedores}:{})});
  });
  const segundoProveedor = await Entidad.create({documento:'20999999983',razon_social:'Segundo proveedor ficticio',tipo:['PROVEEDOR']});
  const servidor=require('../src/app').listen(0,'127.0.0.1'); await once(servidor,'listening');
  t.after(async()=>{servidor.closeAllConnections();await new Promise(resolve=>servidor.close(resolve));});
  const base=`http://127.0.0.1:${servidor.address().port}`;
  async function pedir(url,method='GET',body,usuario=admin) {
    const res=await fetch(base+url,{method,headers:{'Content-Type':'application/json',...(usuario?{Authorization:`Bearer ${emitirToken(usuario)}`}:{})},...(body?{body:JSON.stringify(body)}:{})});
    return {status:res.status,body:await res.json()};
  }
  const documento = (p,extra={})=>({preliquidacion:String(p._id),version:p.__v || 0,numero:`FP01-${++numero}`,fecha_emision:'2026-01-01',fecha_vencimiento:'2026-01-31',impuesto:'180',detraccion:'48',clave_idempotencia:randomUUID(),...extra});
  async function crear(p,extra={}) { const r=await pedir('/api/pagos-proveedores/cuentas','POST',documento(p,extra)); assert.equal(r.status,201,JSON.stringify(r));return r.body.cuenta; }
  const consultar=id=>pedir(`/api/pagos-proveedores/cuentas/${id}`);
  const datosPago=(extra={})=>({version:0,clase:'PROVEEDOR',monto:'1132',fecha:'2026-01-15',banco:'BCP',referencia:randomUUID(),clave_idempotencia:randomUUID(),...extra});
  const pagar=(id,datos)=>pedir(`/api/pagos-proveedores/cuentas/${id}/pagos`,'POST',datos);
  const anular=(id,version,extra={})=>pedir(`/api/pagos-proveedores/movimientos/${id}/anular`,'POST',{version,causa_anulacion:'DATOS_INCORRECTOS',motivo:'La referencia registrada es incorrecta',clave_idempotencia:randomUUID(),...extra});

  // Debe ejecutarse primero: la migración del índice ocurre en la primera solicitud.
  await t.test('varios proveedores: una cuenta por proveedor con su costo, también sobre el índice anterior',async()=>{
    await Cuenta.collection.createIndex({preliquidacion:1},{unique:true,name:'preliquidacion_1'});
    const p=await preliquidar({costos_proveedores:[
      {referencia:proveedor._id,documento:proveedor.documento,razon_social:proveedor.razon_social,unidades:2,costo_base:600},
      {referencia:segundoProveedor._id,documento:segundoProveedor.documento,razon_social:segundoProveedor.razon_social,unidades:1,costo_base:400},
    ]});
    assert.equal(p.resumen.costo_final,1000);
    const listado=(await pedir('/api/pagos-proveedores/cuentas')).body.pendientes_registro.filter(o=>o.preliquidacion===String(p._id));
    assert.deepEqual(listado.map(o=>[o.proveedor_id,o.costo]).sort(),[[String(proveedor._id),600],[String(segundoProveedor._id),400]].sort());
    assert.equal((await pedir('/api/pagos-proveedores/cuentas','POST',documento(p))).status,400);
    assert.equal((await pedir('/api/pagos-proveedores/cuentas','POST',documento(p,{proveedor:String(new mongoose.Types.ObjectId())}))).status,409);
    const primera=await crear(p,{proveedor:String(proveedor._id),impuesto:'108',detraccion:'0'});
    const segunda=await crear(p,{proveedor:String(segundoProveedor._id),impuesto:'72',detraccion:'0'});
    assert.equal((await consultar(primera)).body.cuenta.subtotal,600);
    const otra=(await consultar(segunda)).body.cuenta; assert.equal(otra.subtotal,400); assert.equal(otra.total,472); assert.equal(otra.proveedor.referencia,String(segundoProveedor._id));
    assert.equal((await pedir('/api/pagos-proveedores/cuentas','POST',documento(p,{proveedor:String(segundoProveedor._id)}))).status,409);
    assert.equal(await Cuenta.countDocuments({preliquidacion:p._id}),2);
    assert.ok(!(await pedir('/api/pagos-proveedores/cuentas')).body.pendientes_registro.some(o=>o.preliquidacion===String(p._id)));
  });

  await t.test('solo ADMIN consulta y gestiona cuentas, pagos, correcciones y sustentos',async()=>{
    const p=await preliquidar(); const id=await crear(p);
    assert.equal((await pedir('/api/pagos-proveedores/cuentas','GET',undefined,null)).status,401);
    for (const [url,method,body] of [[`/api/pagos-proveedores/cuentas`,'GET'],[`/api/pagos-proveedores/cuentas/${id}`,'GET'],['/api/pagos-proveedores/cuentas','POST',documento(p)],[`/api/pagos-proveedores/cuentas/${id}`,'PUT',{}],[`/api/pagos-proveedores/cuentas/${id}/pagos`,'POST',datosPago()],[`/api/pagos-proveedores/movimientos/${id}/anular`,'POST',{}],[`/api/pagos-proveedores/movimientos/${id}/sustento`,'GET']]) assert.equal((await pedir(url,method,body,ops)).status,403);
  });
  await t.test('crea desde el costo aprobado, congela proveedor y bloquea reapertura de la preliquidación',async()=>{
    const p=await preliquidar(); const id=await crear(p,{subtotal:1,proveedor:new mongoose.Types.ObjectId(),total:1});
    const c=(await consultar(id)).body.cuenta;
    assert.equal(c.subtotal,1000);assert.equal(c.total,1180);assert.equal(c.proveedor.referencia,String(proveedor._id));
    const reabrir=await pedir(`/api/preliquidaciones/${p._id}/reabrir`,'POST',{version:p.__v,motivo:'Intento de cambiar costo aprobado'});
    assert.equal(reabrir.status,409);
    const respuesta=await pedir(`/api/preliquidaciones/${p._id}`);assert.equal(respuesta.body.acciones.reabrir,false);assert.equal(respuesta.body.cuenta_proveedor,true);
    const borrador=await preliquidar({estado:'BORRADOR'});
    assert.equal((await pedir('/api/pagos-proveedores/cuentas','POST',documento(borrador))).status,409);
    const cero=await preliquidar({costo:0});assert.equal((await pedir('/api/pagos-proveedores/cuentas','POST',documento(cero))).status,409);
  });
  await t.test('evita cuentas duplicadas e identifica reintentos de alta',async()=>{
    const p=await preliquidar();const d=documento(p);
    const resultados=await Promise.all([pedir('/api/pagos-proveedores/cuentas','POST',d),pedir('/api/pagos-proveedores/cuentas','POST',d)]);
    assert.deepEqual(resultados.map(r=>r.status).sort(),[200,201]); assert.equal(resultados[0].body.cuenta,resultados[1].body.cuenta);
    assert.equal((await pedir('/api/pagos-proveedores/cuentas','POST',{...d,impuesto:'181'})).status,409);
    assert.equal((await pedir('/api/pagos-proveedores/cuentas','POST',documento(p))).status,409);
    const otro=await preliquidar();assert.equal((await pedir('/api/pagos-proveedores/cuentas','POST',documento(otro,{numero:d.numero}))).status,409);
    assert.equal(await Cuenta.countDocuments({preliquidacion:p._id}),1);
  });
  await t.test('pago completo y detracción cierran la cuenta sin ejecutar una transferencia',async()=>{
    const id=await crear(await preliquidar());
    assert.equal((await pagar(id,datosPago({monto:'400'}))).status,409);
    assert.equal((await pagar(id,datosPago({monto:'1180'}))).status,409);
    const pago=await pagar(id,datosPago());assert.equal(pago.status,201,JSON.stringify(pago));
    const pendiente=(await consultar(id)).body.cuenta;assert.equal(pendiente.saldo,48);assert.equal(pendiente.estado,'DETRACCION_PENDIENTE');
    assert.equal((await pagar(id,datosPago({version:1,clase:'DETRACCION',monto:'24'}))).status,409);
    assert.equal((await pagar(id,datosPago({version:1,clase:'DETRACCION',monto:'48'}))).status,201);
    const pagada=(await consultar(id)).body.cuenta;assert.equal(pagada.saldo,0);assert.equal(pagada.estado,'PAGADA');
    const reporte=(await pedir('/api/pagos-proveedores/cuentas')).body;assert.ok(reporte.cuentas.some(c=>c.id===id&&c.estado==='PAGADA'));
    const evento=await Auditoria.findOne({registro:pago.body.movimiento});assert.equal(evento.accion,'REGISTRAR_PAGO_PROVEEDOR');assert.equal(String(evento.usuario.id),String(admin._id));
  });
  await t.test('pago idempotente, simultáneo y con versión evita duplicados',async()=>{
    const id=await crear(await preliquidar());const d=datosPago();
    const resultados=await Promise.all([pagar(id,d),pagar(id,d)]);assert.deepEqual(resultados.map(r=>r.status).sort(),[200,201]);
    assert.equal(await Pago.countDocuments({cuenta:id}),1);
    assert.equal((await pagar(id,{...d,monto:'1133'})).status,409);
    assert.equal((await pagar(id,datosPago({clase:'DETRACCION',monto:'48'}))).status,409);
    const id2=await crear(await preliquidar());const carrera=await Promise.all([pagar(id2,datosPago()),pagar(id2,datosPago())]);assert.deepEqual(carrera.map(r=>r.status).sort(),[201,409]);
  });
  await t.test('anula una vez con causa y motivo, conserva el pago y admite corregir el comprobante sin pagos vigentes',async()=>{
    const p=await preliquidar();const id=await crear(p);const pago=await pagar(id,datosPago());
    const d=documento(p,{version:1,motivo:'Corregir número del comprobante'});
    assert.equal((await pedir(`/api/pagos-proveedores/cuentas/${id}`,'PUT',d)).status,409);
    assert.equal((await anular(pago.body.movimiento,1,{causa_anulacion:'DEVOLUCION'})).status,400);
    assert.equal((await anular(pago.body.movimiento,1,{motivo:'abc'})).status,400);
    const llave=randomUUID();const r=await anular(pago.body.movimiento,1,{clave_idempotencia:llave});assert.equal(r.status,201);
    assert.equal((await anular(pago.body.movimiento,1,{clave_idempotencia:llave})).status,200);
    assert.equal((await anular(pago.body.movimiento,2)).status,409);
    assert.equal((await anular(r.body.movimiento,2)).status,409);
    const detalle=(await consultar(id)).body;assert.equal(detalle.cuenta.saldo,1180);assert.equal(detalle.movimientos.find(m=>m._id===pago.body.movimiento).anulado,true);
    const corregir=await pedir(`/api/pagos-proveedores/cuentas/${id}`,'PUT',{...d,version:2,impuesto:'0',detraccion:'0'});assert.equal(corregir.status,200,JSON.stringify(corregir));
    assert.equal((await consultar(id)).body.cuenta.total,1000);
    assert.equal((await Pago.findById(pago.body.movimiento)).referencia_factura,detalle.cuenta.numero);
    assert.equal((await pagar(id,datosPago({version:3,monto:'1000'}))).status,201);
  });
  await t.test('sustento autenticado no expone binarios en JSON ni en auditoría',async()=>{
    const id=await crear(await preliquidar());const bytes=Buffer.from('%PDF-1.4\nComprobante ficticio de prueba');
    const r=await pagar(id,datosPago({sustento:{nombre:'../../pago.html',base64:bytes.toString('base64')}}));assert.equal(r.status,201);
    const m=(await consultar(id)).body.movimientos[0];assert.equal(m.archivo_sustento,undefined);assert.equal(m.huella_solicitud,undefined);assert.equal(m.sustento_nombre,'pago.pdf');
    const res=await fetch(`${base}/api/pagos-proveedores/movimientos/${r.body.movimiento}/sustento`,{headers:{Authorization:`Bearer ${emitirToken(admin)}`}});assert.equal(res.status,200);assert.match(res.headers.get('content-type'),/application\/pdf/);assert.deepEqual(Buffer.from(await res.arrayBuffer()),bytes);
    assert.ok(!JSON.stringify(await Auditoria.findOne({registro:r.body.movimiento})).includes('archivo_sustento'));
  });
  await t.test('los fallos de auditoría revierten alta, pago y anulación junto con sus versiones',async()=>{
    const p=await preliquidar();const original=Auditoria.create;
    Auditoria.create=async()=>{throw new Error('Fallo simulado');};
    try {assert.equal((await pedir('/api/pagos-proveedores/cuentas','POST',documento(p))).status,500);} finally {Auditoria.create=original;}
    assert.equal(await Cuenta.countDocuments({preliquidacion:p._id}),0);
    const id=await crear(p);
    Auditoria.create=async()=>{throw new Error('Fallo simulado');};
    try {assert.equal((await pagar(id,datosPago())).status,500);} finally {Auditoria.create=original;}
    assert.equal((await consultar(id)).body.cuenta.version,0);assert.equal(await Pago.countDocuments({cuenta:id}),0);
    Auditoria.create=async()=>{throw new Error('Fallo simulado');};
    try {assert.equal((await pedir(`/api/pagos-proveedores/cuentas/${id}`,'PUT',documento(p,{version:0,impuesto:'0',detraccion:'0',motivo:'Corrección que debe revertirse por fallo de auditoría'}))).status,500);} finally {Auditoria.create=original;}
    assert.equal((await consultar(id)).body.cuenta.total,1180);assert.equal((await consultar(id)).body.cuenta.version,0);
    const pago=await pagar(id,datosPago());Auditoria.create=async()=>{throw new Error('Fallo simulado');};
    try {assert.equal((await anular(pago.body.movimiento,1)).status,500);} finally {Auditoria.create=original;}
    assert.equal((await consultar(id)).body.cuenta.version,1);assert.equal((await consultar(id)).body.cuenta.saldo,48);
  });
  await t.test('crear cuenta y reabrir en simultáneo nunca dejan una obligación sobre un borrador',async()=>{
    const p=await preliquidar();const resultados=await Promise.all([pedir('/api/pagos-proveedores/cuentas','POST',documento(p)),pedir(`/api/preliquidaciones/${p._id}/reabrir`,'POST',{version:p.__v,motivo:'Revisar de nuevo el costo'})]);
    assert.equal(resultados.filter(r=>r.status<300).length,1,JSON.stringify(resultados));
    const cuenta=await Cuenta.exists({preliquidacion:p._id});assert.ok(!cuenta||(await Pre.findById(p._id)).estado==='APROBADA');
  });
  await t.test('corregir comprobante y registrar pago simultáneamente obliga a revisar la versión vigente',async()=>{
    const p=await preliquidar();const id=await crear(p);
    const resultados=await Promise.all([pagar(id,datosPago()),pedir(`/api/pagos-proveedores/cuentas/${id}`,'PUT',documento(p,{version:0,impuesto:'0',detraccion:'0',motivo:'Ajustar impuestos según el comprobante recibido'}))]);
    assert.equal(resultados.filter(r=>r.status<300).length,1,JSON.stringify(resultados));
    const c=(await consultar(id)).body.cuenta;
    assert.ok(c.total===1180 ? c.pagado_proveedor===1132 : c.total===1000&&c.aplicado===0);
  });
  await t.test('los movimientos no se editan ni borran y archivar el servicio conserva deuda y sustentos',async()=>{
    const p=await preliquidar();const id=await crear(p);const r=await pagar(id,datosPago());
    await assert.rejects(Pago.updateOne({_id:r.body.movimiento},{$set:{monto_centimos:1}}),{status:409});await assert.rejects(Pago.deleteMany({cuenta:id}),{status:409});await assert.rejects(Cuenta.deleteOne({_id:id}),{status:409});
    await contexto.run({usuario:admin},()=>cambiarArchivoCotizacion({cotizacionId:p.cotizacion,modelos:{Cotizacion:Cot,Operacion:Op,GuiaRemision:Guia,Preliquidacion:Pre,Factura},archivar:true,motivo:'Archivar servicio concluido para prueba'}));
    assert.equal((await consultar(id)).body.cuenta.saldo,48);assert.ok((await pedir('/api/pagos-proveedores/cuentas')).body.cuentas.some(c=>c.id===id));
  });
  await t.test('pagina el historial con saldo completo y sin duplicar movimientos',async()=>{
    const id=await crear(await preliquidar());
    for (let i=0;i<16;i++) {const pago=await pagar(id,datosPago({version:i*2}));assert.equal(pago.status,201);assert.equal((await anular(pago.body.movimiento,i*2+1)).status,201);}
    const primera=(await consultar(id)).body;assert.equal(primera.movimientos.length,30);assert.equal(primera.cuenta.saldo,1180);assert.ok(primera.siguiente);
    const segunda=(await pedir(`/api/pagos-proveedores/cuentas/${id}?antes=${primera.siguiente}`)).body;assert.equal(segunda.movimientos.length,2);assert.equal(segunda.siguiente,null);assert.equal(segunda.cuenta.saldo,1180);assert.ok(!segunda.movimientos.some(m=>primera.movimientos.some(p=>p._id===m._id)));
    assert.equal((await pedir(`/api/pagos-proveedores/cuentas/${id}?antes=invalido`)).status,400);
  });
});
