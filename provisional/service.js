// Excepción temporal y aislada. Los módulos habituales mantienen sus protecciones.
const mongoose = require('mongoose');
const { createHash } = require('node:crypto');
const Correlativo = require('../src/models/correlativoModel');
const modelos = {
  cotizaciones: require('../src/models/cotizacionModel'),
  operaciones: require('../src/models/operacionModel'),
  guias: require('../src/models/guiaRemisionModel'),
  preliquidaciones: require('../src/models/preliquidacionModel'),
  facturas: require('../src/models/facturaModel'),
  cuentas: require('../src/models/cuentaProveedorModel'),
  cobros: require('../src/models/cobroModel'),
  pagos: require('../src/models/pagoProveedorModel'),
  auditoria: require('../src/models/auditoriaModel'),
};
const modulos = { cotizaciones:'COTIZACIONES', operaciones:'OPERACIONES', guias:'GUIAS', preliquidaciones:'PRELIQUIDACIONES', facturas:'FACTURAS', cuentas:'CUENTAS_PROVEEDORES', cobros:'COBROS', pagos:'PAGOS_PROVEEDORES' };
const fallo = (status, mensaje) => Object.assign(new Error(mensaje), { status });
const id = valor => String(valor?._id || valor || '');
const variantes = valores => [...new Set(valores.map(id).filter(Boolean))].flatMap(v => mongoose.isValidObjectId(v) ? [new mongoose.Types.ObjectId(v),v] : [v]);
const ids = filas => filas.map(d=>d._id);
const proyeccion = { archivo_sustento:0, 'sunat.archivo_xml_base64':0, 'sunat.cdr_zip_base64':0, 'transportista.sunat.archivo_xml_base64':0, 'transportista.sunat.cdr_zip_base64':0 };
const finalizada = op => ['FINALIZADA','FINALIZADO','CERRADA','CERRADO','CANCELADA','COMPLETADA','COMPLETADO','TERMINADA','TERMINADO'].includes(String(op.estado || '').toUpperCase());
const PATRON_ORDEN = /^LWD\d+$/;
const CLAVE_ORDEN = 'orden_servicio';
const CONFIRMACION_REINICIO = 'REINICIAR LWD0001';
async function leer(nombre, filtro, session, projection = proyeccion) {
  return modelos[nombre].collection.find(filtro,{ session, projection }).sort({_id:1}).toArray();
}
const cualquiera = condiciones => condiciones.length ? { $or:condiciones } : { _id:{ $in:[] } };
function referencia(campo, valores) { return valores.length ? [{ [campo]:{ $in:variantes(valores) } }] : []; }
function heredadas(campos, cot) {
  if (!cot) return [];
  const condiciones = campos.flatMap(([campo, valor]) => valor ? [{ [campo]:valor }] : []);
  // Nunca asociar por número un documento que ya apunta a otra cotización.
  return condiciones.length ? [{ $and:[{ $or:[{ cotizacion:{ $exists:false } },{ cotizacion:null },{ cotizacion:'' }] },{ $or:condiciones }] }] : [];
}

async function expediente(origen, registro, session) {
  if (!['cotizacion','operacion'].includes(origen) || !/^[a-f\d]{24}$/i.test(String(registro))) throw fallo(400,'Servicio no válido.');
  const g = Object.fromEntries(Object.keys(modelos).map(k=>[k,[]]));
  if (origen === 'cotizacion') g.cotizaciones = await leer('cotizaciones',{ _id:{ $in:variantes([registro]) } },session);
  else {
    g.operaciones = await leer('operaciones',{ _id:{ $in:variantes([registro]) } },session);
    if (g.operaciones[0]?.cotizacion) g.cotizaciones = await leer('cotizaciones',{ _id:{ $in:variantes([g.operaciones[0].cotizacion]) } },session);
  }
  if (!g.cotizaciones.length && !g.operaciones.length) throw fallo(404,'El servicio ya no existe. Actualice la tabla.');
  const cot = g.cotizaciones[0];
  const numeros = cot ? [cot.numero_orden_servicio,cot.numero_cotizacion] : [g.operaciones[0]?.datos_cotizados?.numero_orden_servicio,g.operaciones[0]?.datos_cotizados?.numero_cotizacion];
  const condicionesOp = [...referencia('cotizacion',ids(g.cotizaciones)),...referencia('_id',ids(g.operaciones)),...heredadas([
    ['datos_cotizados.numero_orden_servicio',numeros[0]],['datos_cotizados.numero_cotizacion',numeros[1]],
  ],cot)];
  g.operaciones = await leer('operaciones',cualquiera(condicionesOp),session);
  const base = [...referencia('cotizacion',ids(g.cotizaciones)),...referencia('operacion',ids(g.operaciones))];
  g.preliquidaciones = await leer('preliquidaciones',cualquiera([...base,...heredadas([
    ['datos_base.numero_orden_servicio',numeros[0]],['datos_base.numero_cotizacion',numeros[1]],
  ],cot)]),session);
  g.guias = await leer('guias',cualquiera([...base,...heredadas([
    ['numero_orden_servicio',numeros[0]],['numero_cotizacion',numeros[1]],
  ],cot)]),session);
  const derivados = [...base,...referencia('preliquidacion',ids(g.preliquidaciones))];
  g.facturas = await leer('facturas',cualquiera([...derivados,...heredadas([
    ['referencias.numero_orden_servicio',numeros[0]],['referencias.numero_cotizacion',numeros[1]],
  ],cot)]),session);
  g.cuentas = await leer('cuentas',cualquiera([...derivados,...heredadas([['orden',numeros[0]]],cot)]),session);
  g.cobros = await leer('cobros',cualquiera(referencia('factura',ids(g.facturas))),session);
  g.pagos = await leer('pagos',cualquiera(referencia('cuenta',ids(g.cuentas))),session);
  g.auditoria = await leer('auditoria',cualquiera(Object.entries(modulos).filter(([k])=>g[k].length).map(([k,modulo])=>({ modulo, registro:{ $in:variantes(ids(g[k])) } }))),session);
  // Si un documento mezcla enlaces de dos servicios, exigir que se corrija
  // antes de borrarlo. Nunca expandir el borrado al expediente del otro cliente.
  for (const [campo, nombre] of [['cotizacion','cotizaciones'],['operacion','operaciones'],['preliquidacion','preliquidaciones']]) {
    const conocidos = new Set(g[nombre].map(id));
    const ajenos = Object.entries(g).filter(([k])=>k!=='auditoria').flatMap(([,filas])=>filas.map(d=>d[campo])).filter(v=>v&&!conocidos.has(id(v)));
    if (ajenos.length && await modelos[nombre].collection.findOne({ _id:{ $in:variantes(ajenos) } },{ session,projection:{_id:1} })) throw fallo(409,'Hay documentos con enlaces a otro servicio. Corrija esos enlaces antes de eliminar.');
  }
  const bloqueado = g.facturas.some(f=>f.estado==='ENVIANDO') || g.guias.some(d=>d.transportista?.estado==='ENVIANDO');
  if (bloqueado) throw fallo(409,'Hay un envío a SUNAT en curso. Espere a que termine antes de eliminar.');
  const etiqueta = numeros.find(Boolean) || `Operación ${id(g.operaciones[0])}`;
  const conteo = Object.fromEntries(Object.entries(g).map(([k,v])=>[k,v.length]));
  const huella = createHash('sha256').update(JSON.stringify(g)).digest('hex');
  return { g, etiqueta, conteo, huella, confirmacion:`ELIMINAR ${etiqueta}`, facturas:g.facturas.map(f=>({numero:f.numero,estado:f.estado,modo:f.sunat?.modo || ''})) };
}

async function consultar(origen, registro) {
  return mongoose.connection.transaction(async session=>{
    const {g,...datos} = await expediente(origen,registro,session);
    return datos;
  },{readConcern:{level:'snapshot'}});
}

async function eliminar({origen, registro, huella, confirmacion}, opciones = {}) {
  return mongoose.connection.transaction(async session=>{
    const actual = await expediente(origen,registro,session);
    if (confirmacion !== actual.confirmacion) throw fallo(400,'Escriba la confirmación exactamente como se muestra.');
    if (actual.huella !== huella) throw fallo(409,'El servicio cambió desde la revisión. Revise nuevamente sus documentos antes de eliminar.');
    // El uso de collection es deliberado y exclusivo de esta excepción temporal.
    // Los hooks normales de protección del historial no se modifican.
    for (const nombre of ['pagos','cobros','cuentas','facturas','guias','preliquidaciones','operaciones','cotizaciones','auditoria']) {
      if (!actual.g[nombre].length) continue;
      const resultado = await modelos[nombre].collection.deleteMany({_id:{$in:ids(actual.g[nombre])}},{session});
      if (resultado.deletedCount !== actual.g[nombre].length) throw fallo(409,'Los registros cambiaron. No se eliminó el expediente.');
      if (opciones.despuesDeBorrar) await opciones.despuesDeBorrar(nombre);
    }
    return {mensaje:'Servicio y registros vinculados eliminados definitivamente.',eliminados:actual.conteo};
  },{readConcern:{level:'snapshot'},writeConcern:{w:'majority'}});
}

async function listar({q='',estado='',pagina=1}={}) {
  if (typeof q!=='string' || q.length>100 || !['','DISPONIBLES','FINALIZADOS','ARCHIVADOS','PAPELERA','HISTORICOS'].includes(estado) || !Number.isInteger(pagina) || pagina<1 || pagina>100000) throw fallo(400,'Filtros no válidos.');
  return mongoose.connection.transaction(async session=>{
    const cotizaciones=await leer('cotizaciones',{},session,{numero_cotizacion:1,numero_orden_servicio:1,cliente:1,estado:1,archivada:1,eliminada:1,createdAt:1,'servicio.tipo_servicio':1});
    const operaciones=await leer('operaciones',{},session,{cotizacion:1,estado:1,createdAt:1,datos_cotizados:1});
    const facturas=await leer('facturas',{},session,{cotizacion:1,operacion:1,preliquidacion:1,numero:1,referencias:1});
    const preliquidaciones=await leer('preliquidaciones',{},session,{cotizacion:1,operacion:1,datos_base:1});
    const Entidad=require('../src/models/entidadModel');
    const clientes=await Entidad.collection.find({_id:{$in:variantes(cotizaciones.map(c=>c.cliente))}},{session,projection:{razon_social:1}}).toArray();
    const clientesPorId=new Map(clientes.map(c=>[id(c),c.razon_social]));
    const cotIds=new Set(cotizaciones.map(id));
    const filas=cotizaciones.map(c=>{
      const ops=operaciones.filter(o=>id(o.cotizacion)===id(c) || (!o.cotizacion && ((c.numero_orden_servicio && o.datos_cotizados?.numero_orden_servicio===c.numero_orden_servicio)||(c.numero_cotizacion && o.datos_cotizados?.numero_cotizacion===c.numero_cotizacion))));
      return fila(c,ops,'cotizacion',id(c));
    });
    // Incluye operaciones históricas cuya cotización ya no existe.
    for(const op of operaciones.filter(o=>!cotIds.has(id(o.cotizacion)) && !filas.some(f=>f.operaciones.some(x=>x.id===id(o))))) filas.push(fila(null,[op],'operacion',id(op)));
    function fila(c,ops,origen,registro) {
      const opIds=new Set(ops.map(id));
      const preIds=new Set(preliquidaciones.filter(p=>(c&&id(p.cotizacion)===id(c))||opIds.has(id(p.operacion))||(!p.cotizacion&&c&&((c.numero_orden_servicio&&p.datos_base?.numero_orden_servicio===c.numero_orden_servicio)||(c.numero_cotizacion&&p.datos_base?.numero_cotizacion===c.numero_cotizacion)))).map(id));
      const final=ops.length>0 && ops.every(finalizada);
      return {origen,id:registro,orden:c?.numero_orden_servicio || ops[0]?.datos_cotizados?.numero_orden_servicio || c?.numero_cotizacion || `Operación ${registro.slice(-8)}`,cotizacion:c?.numero_cotizacion || ops[0]?.datos_cotizados?.numero_cotizacion || 'Sin cotización vinculada',cliente:clientesPorId.get(id(c?.cliente)) || ops[0]?.datos_cotizados?.cliente_nombre || 'Cliente no disponible',servicio:c?.servicio?.tipo_servicio || ops[0]?.datos_cotizados?.tipo_servicio || 'Servicio histórico',estado:final?'FINALIZADOS':'DISPONIBLES',archivada:Boolean(c?.archivada),papelera:Boolean(c?.eliminada),historico:!c || !c.numero_orden_servicio,fecha:c?.createdAt || ops[0]?.createdAt || null,operaciones:ops.map(o=>({id:id(o),estado:o.estado || 'Estado no registrado'})),facturas:facturas.filter(f=>(c&&id(f.cotizacion)===id(c))||opIds.has(id(f.operacion))||preIds.has(id(f.preliquidacion))||(!f.cotizacion&&c&&((c.numero_orden_servicio&&f.referencias?.numero_orden_servicio===c.numero_orden_servicio)||(c.numero_cotizacion&&f.referencias?.numero_cotizacion===c.numero_cotizacion)))).map(f=>f.numero)};
    }
    const buscar=q.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const filtradas=filas.filter(f=>(!estado || (estado==='ARCHIVADOS'?f.archivada:estado==='PAPELERA'?f.papelera:estado==='HISTORICOS'?f.historico:f.estado===estado)) && (!buscar || [f.orden,f.cotizacion,f.cliente,f.servicio,...f.facturas].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(buscar))).sort((a,b)=>(new Date(b.fecha).getTime() || 0)-(new Date(a.fecha).getTime() || 0)||b.id.localeCompare(a.id));
    return {servicios:filtradas.slice((pagina-1)*20,pagina*20),total:filtradas.length,pagina,paginas:Math.max(1,Math.ceil(filtradas.length/20))};
  },{readConcern:{level:'snapshot'}});
}

async function estadoCorrelativo(session = null) {
  const opciones = session ? { session } : {};
  const filtros = {
    cotizaciones: { numero_orden_servicio:PATRON_ORDEN },
    operaciones: { 'datos_cotizados.numero_orden_servicio':PATRON_ORDEN },
    guias: { $or:[{ numero_orden_servicio:PATRON_ORDEN },{ 'transportista.numero_orden_servicio':PATRON_ORDEN }] },
    preliquidaciones: { 'datos_base.numero_orden_servicio':PATRON_ORDEN },
    facturas: { 'referencias.numero_orden_servicio':PATRON_ORDEN },
    cuentas: { orden:PATRON_ORDEN },
  };
  const entradas = [];
  for (const [nombre,filtro] of Object.entries(filtros)) {
    entradas.push([nombre,await modelos[nombre].collection.countDocuments(filtro,opciones)]);
  }
  const porColeccion = Object.fromEntries(entradas);
  const referencias = Object.values(porColeccion).reduce((total,cantidad)=>total+cantidad,0);
  const contador = await Correlativo.collection.findOne({_id:CLAVE_ORDEN},opciones);
  return {
    contador_actual:Number(contador?.valor || 0),
    referencias,
    por_coleccion:porColeccion,
    reiniciable:referencias===0,
    siguiente:referencias===0?'LWD0001':null,
    confirmacion:CONFIRMACION_REINICIO,
  };
}

async function reiniciarCorrelativo(confirmacion) {
  if (confirmacion!==CONFIRMACION_REINICIO) throw fallo(400,`Escriba ${CONFIRMACION_REINICIO} exactamente como se muestra.`);
  return mongoose.connection.transaction(async session=>{
    const estado = await estadoCorrelativo(session);
    if (!estado.reiniciable) throw fallo(409,`No se puede reiniciar: todavía existen ${estado.referencias} referencias con código LWD. Elimine primero todos los expedientes relacionados.`);
    const ahora = new Date();
    await Correlativo.collection.updateOne(
      {_id:CLAVE_ORDEN},
      {$set:{valor:0,updatedAt:ahora},$setOnInsert:{createdAt:ahora}},
      {upsert:true,session}
    );
    return {mensaje:'Serie reiniciada. La próxima orden de servicio será LWD0001.',contador_actual:0,siguiente:'LWD0001'};
  },{readConcern:{level:'snapshot'},writeConcern:{w:'majority'}});
}

module.exports={listar,consultar,eliminar,estadoCorrelativo,reiniciarCorrelativo};
