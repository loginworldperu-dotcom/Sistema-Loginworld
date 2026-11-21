const express=require('express');
const path=require('node:path');
const {randomBytes}=require('node:crypto');
const {autenticar}=require('../src/middlewares/authMiddleware');
const servicio=require('./service');

module.exports=function instalarProvisional(app,{reloj=Date.now}={}) {
  const sesiones=new Map();
  let solicitudes=0,borrando=false;
  // Esta aplicación ejecuta un único proceso Node. Ninguna escritura HTTP
  // normal puede iniciar o quedar en curso durante el borrado excepcional.
  // Se incluyen GET: algunas consultas antiguas asignan números de orden.
  app.use('/api',(req,res,next)=>{
    if (req.path.startsWith('/provisional/')) return next();
    if (borrando) return res.status(503).json({mensaje:'Hay una eliminación provisional en curso. Intente nuevamente.'});
    solicitudes++;
    let liberado=false;
    const liberar=()=>{if(!liberado){liberado=true;solicitudes--;}};
    res.once('finish',liberar);
    // Un cliente desconectado no implica que su escritura haya terminado.
    const end=res.end;
    res.end=function(...args){try{return end.apply(this,args);}finally{liberar();}};
    next();
  });
  app.use('/provisional',express.static(path.join(__dirname,'public'),{index:'index.html',setHeaders:res=>res.set('Cache-Control','no-store')}));
  const router=express.Router();
  router.use(autenticar,(req,res,next)=>{
    res.set('Cache-Control','private, no-store');
    if(req.usuario.rol!=='DEVELOPER')return res.status(403).json({mensaje:'Este módulo provisional es exclusivo de DEVELOPER.'});
    next();
  });
  router.get('/estado',(_req,res)=>res.json({disponible:true}));
  router.post('/contexto',(req,res)=>{
    const ahora=reloj();
    for(const [clave,s] of sesiones)if(s.expira<=ahora || s.usuario===String(req.usuario._id))sesiones.delete(clave);
    if(sesiones.size>=500)return res.status(429).json({mensaje:'Demasiadas sesiones provisionales. Intente después.'});
    const clave=randomBytes(32).toString('hex');
    sesiones.set(clave,{usuario:String(req.usuario._id),expira:ahora+15*60_000,revision:null});
    res.json({contexto:clave});
  });
  router.use((req,res,next)=>{
    const clave=req.get('X-Provisional-Contexto');const sesion=sesiones.get(clave);
    if(!sesion || sesion.usuario!==String(req.usuario._id) || sesion.expira<=reloj()){
      if(sesion?.expira<=reloj())sesiones.delete(clave);
      return res.status(403).json({mensaje:'Entre nuevamente al módulo provisional para realizar esta acción.'});
    }
    req.provisional=sesion;req.contextoProvisional=clave;sesion.expira=reloj()+15*60_000;next();
  });
  router.delete('/contexto',(req,res)=>{sesiones.delete(req.contextoProvisional);res.json({cerrado:true});});
  function ejecutar(fn){return async(req,res)=>{try{await fn(req,res);}catch(e){res.status(e.status || 500).json({mensaje:e.status?e.message:'No fue posible confirmar el resultado. Actualice la tabla antes de reintentar.'});}};}
  router.get('/correlativo',ejecutar(async(_req,res)=>res.json(await servicio.estadoCorrelativo())));
  router.post('/correlativo/reiniciar',ejecutar(async(req,res)=>{
    if(borrando || solicitudes)return res.status(409).json({mensaje:'Hay consultas o cambios en curso. Intente nuevamente.'});
    borrando=true;
    try {res.json(await servicio.reiniciarCorrelativo(req.body?.confirmacion));}
    finally {borrando=false;}
  }));
  router.get('/servicios',ejecutar(async(req,res)=>res.json(await servicio.listar({q:req.query.q || '',estado:req.query.estado || '',pagina:Number(req.query.pagina || 1)}))));
  router.post('/servicios/:origen/:id/revisar',ejecutar(async(req,res)=>{
    const datos=await servicio.consultar(req.params.origen,req.params.id);
    const token=randomBytes(32).toString('hex');
    req.provisional.revision={token,huella:datos.huella,origen:req.params.origen,registro:req.params.id,expira:reloj()+90_000};
    const {huella,...publicos}=datos;
    res.json({...publicos,token,vence_en_segundos:90});
  }));
  router.delete('/servicios/:origen/:id',ejecutar(async(req,res)=>{
    const revision=req.provisional.revision;
    if(!revision || revision.expira<=reloj() || revision.token!==req.body?.token || revision.origen!==req.params.origen || revision.registro!==req.params.id) return res.status(409).json({mensaje:'Revise el servicio desde este módulo antes de eliminarlo. La confirmación es de un solo uso.'});
    req.provisional.revision=null;
    if(borrando || solicitudes)return res.status(409).json({mensaje:'Hay consultas o cambios en curso. Vuelva a revisar el servicio e intente nuevamente.'});
    borrando=true;
    try {res.json(await servicio.eliminar({...revision,confirmacion:req.body?.confirmacion}));}
    finally {borrando=false;}
  }));
  app.use('/api/provisional',router);
};
