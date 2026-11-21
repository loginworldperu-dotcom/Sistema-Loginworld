(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const nombres={cotizaciones:'Cotizaciones',operaciones:'Operaciones y tracking',guias:'Guías de remisión',preliquidaciones:'Preliquidaciones',facturas:'Facturas',cuentas:'Cuentas del proveedor',cobros:'Cobros y sus sustentos',pagos:'Pagos y sus sustentos',auditoria:'Eventos del historial vinculado'};
  let contexto='',pagina=1,paginas=1,filas=[],revision=null,peticion=0,preparando=false,borrando=false,reiniciando=false,temporizador,epoca=0;
  async function api(ruta,opciones={}) {
    const respuesta=await fetch('/api'+ruta,{...opciones,headers:{'Content-Type':'application/json',Authorization:`Bearer ${sessionStorage.getItem('loginworld_token') || ''}`,...(contexto?{'X-Provisional-Contexto':contexto}:{}),...opciones.headers},cache:'no-store'});
    const datos=await respuesta.json();
    if(!respuesta.ok)throw new Error(datos.mensaje || 'No fue posible completar la consulta.');
    return datos;
  }
  function mensaje(texto,error=false){$('mensaje').textContent=texto;$('mensaje').className=error?'error':'';}
  function invalidarRevision(){revision=null;clearTimeout(temporizador);$('eliminar').disabled=true;if($('confirmar').open)$('confirmar').close();}
  async function cargarSerie() {
    if(!contexto)return;
    $('reiniciar-serie').disabled=true;$('serie-estado').className='';$('serie-estado').textContent='Consultando el correlativo LWD...';
    try {
      const estado=await api('/provisional/correlativo');
      if(estado.reiniciable){
        $('serie-estado').textContent=`Contador actual: ${estado.contador_actual}. No quedan referencias LWD; puedes reiniciar para que la próxima orden sea ${estado.siguiente}.`;
        $('reiniciar-serie').disabled=false;
      } else {
        $('serie-estado').textContent=`Reinicio bloqueado: todavía existen ${estado.referencias} referencias LWD. Elimina primero todos los expedientes relacionados.`;
      }
    } catch(error){$('serie-estado').className='error';$('serie-estado').textContent=error.message;}
  }
  async function iniciar() {
    const turno=++epoca;
    try {
      const {usuario}=await api('/me');if(turno!==epoca)return;
      if(usuario.rol!=='DEVELOPER')throw new Error('Este módulo es exclusivo de DEVELOPER.');
      const sesion=await api('/provisional/contexto',{method:'POST',body:'{}'});if(turno!==epoca)return;
      contexto=sesion.contexto;await Promise.all([cargar(),cargarSerie()]);
    } catch(e){if(turno!==epoca)return;contexto='';filas=[];$('filas').innerHTML='<tr><td colspan="6">Entre al sistema con una cuenta DEVELOPER y vuelva a abrir este módulo.</td></tr>';mensaje(e.message,true);}
  }
  async function cargar() {
    if(!contexto)return;
    invalidarRevision();const n=++peticion;const turno=epoca;
    $('anterior').disabled=true;$('siguiente').disabled=true;mensaje('Consultando servicios...');
    try {
      const consulta=new URLSearchParams({q:$('buscar').value,estado:$('estado').value,pagina:String(pagina)});
      const datos=await api('/provisional/servicios?'+consulta);
      if(n!==peticion||turno!==epoca)return;
      if(pagina>datos.paginas){pagina=datos.paginas;return cargar();}
      filas=datos.servicios;paginas=datos.paginas;
      $('filas').innerHTML=filas.length?filas.map((f,i)=>`<tr><td><strong>${esc(f.orden)}</strong><small>${esc(f.cotizacion)}</small><small>${esc(f.servicio)}${f.historico?' · Histórico':''}</small></td><td>${esc(f.cliente)}</td><td><span class="estado">${f.estado==='FINALIZADOS'?'Finalizado':'Disponible / en curso'}</span>${f.archivada?'<small>Archivado</small>':''}${f.papelera?'<small>En papelera</small>':''}</td><td>${f.operaciones.length?f.operaciones.map(o=>`<small>${esc(o.estado)}</small>`).join(''):'Sin operación'}</td><td>${f.facturas.length?f.facturas.map(esc).join('<br>'):'Sin factura vinculada'}</td><td><button type="button" class="peligro" data-revisar="${i}" aria-label="Revisar eliminación de ${esc(f.orden)}">Eliminar servicio</button></td></tr>`).join(''):'<tr><td colspan="6">No hay servicios para estos filtros.</td></tr>';
      $('total').textContent=`${datos.total} servicio${datos.total===1?'':'s'} · Página ${pagina} de ${paginas}`;
      $('anterior').disabled=pagina<=1;$('siguiente').disabled=pagina>=paginas;
      mensaje('El borrado solo se realiza desde este módulo, después de revisar y confirmar el expediente.');
    } catch(e){if(n!==peticion||turno!==epoca)return;filas=[];$('filas').innerHTML='<tr><td colspan="6">No se pudo cargar la tabla. Vuelva a consultar.</td></tr>';$('total').textContent='';mensaje(e.message,true);}
  }
  $('filtros').addEventListener('submit',e=>{e.preventDefault();pagina=1;cargar();});
  $('estado').addEventListener('change',()=>{pagina=1;cargar();});
  $('anterior').addEventListener('click',()=>{if(pagina>1){pagina--;cargar();}});
  $('siguiente').addEventListener('click',()=>{if(pagina<paginas){pagina++;cargar();}});
  $('reiniciar-serie').addEventListener('click',()=>{
    if($('reiniciar-serie').disabled||reiniciando||!contexto)return;
    $('texto-confirmacion-serie').value='';$('error-confirmar-serie').textContent='';$('confirmar-reinicio').disabled=true;
    $('confirmar-serie').showModal();$('titulo-confirmar-serie').focus?.({preventScroll:true});
  });
  $('texto-confirmacion-serie').addEventListener('input',()=>{$('confirmar-reinicio').disabled=reiniciando||$('texto-confirmacion-serie').value!==$('frase-serie').textContent;});
  $('cerrar-serie').addEventListener('click',()=>{if(!reiniciando)$('confirmar-serie').close();});
  $('confirmar-serie').addEventListener('cancel',e=>{if(reiniciando)e.preventDefault();});
  $('form-confirmar-serie').addEventListener('submit',async e=>{
    e.preventDefault();const confirmacion=$('texto-confirmacion-serie').value;
    if(reiniciando||confirmacion!==$('frase-serie').textContent)return;
    reiniciando=true;$('confirmar-reinicio').disabled=true;$('cerrar-serie').disabled=true;
    try {
      const resultado=await api('/provisional/correlativo/reiniciar',{method:'POST',body:JSON.stringify({confirmacion})});
      $('confirmar-serie').close();await cargarSerie();mensaje(resultado.mensaje);
    } catch(error){$('error-confirmar-serie').textContent=error.message;await cargarSerie();}
    finally{reiniciando=false;$('cerrar-serie').disabled=false;}
  });
  $('filas').addEventListener('click',async e=>{
    const boton=e.target.closest('[data-revisar]');if(!boton||preparando||borrando||!contexto)return;
    const f=filas[Number(boton.dataset.revisar)];if(!f)return;
    const turno=epoca,n=peticion;preparando=true;boton.disabled=true;
    try {
      const datos=await api(`/provisional/servicios/${f.origen}/${f.id}/revisar`,{method:'POST',body:'{}'});
      if(turno!==epoca||n!==peticion)return;
      revision={...datos,origen:f.origen,id:f.id};
      $('titulo-confirmar').textContent=`Eliminar ${datos.etiqueta}`;$('referencia').textContent=f.cliente;
      $('conteos').innerHTML=Object.entries(nombres).map(([k,nombre])=>`<dt>${nombre}</dt><dd>${datos.conteo[k]}</dd>`).join('');
      $('documentos').textContent=datos.facturas.length?'Facturas: '+datos.facturas.map(d=>`${d.numero} (${d.estado}${d.modo?' · '+d.modo:''})`).join(', ')+'. El borrado local no anula estos documentos en SUNAT.':'Sin facturas vinculadas.';
      $('frase').textContent=datos.confirmacion;$('texto-confirmacion').value='';$('error-confirmar').textContent='';$('eliminar').disabled=true;
      $('confirmar').showModal();$('titulo-confirmar').focus({preventScroll:true});$('confirmar').scrollTop=0;
      temporizador=setTimeout(()=>{revision=null;$('eliminar').disabled=true;$('error-confirmar').textContent='La revisión caducó. Vuelve a revisar el servicio.';},datos.vence_en_segundos*1000);
    } catch(error){mensaje(error.message,true);}finally{preparando=false;boton.disabled=false;}
  });
  $('texto-confirmacion').addEventListener('input',()=>{$('eliminar').disabled=borrando||!revision||$('texto-confirmacion').value!==revision.confirmacion;});
  $('cerrar').addEventListener('click',()=>{if(!borrando)invalidarRevision();});
  $('confirmar').addEventListener('cancel',e=>{if(borrando)e.preventDefault();else invalidarRevision();});
  $('form-confirmar').addEventListener('submit',async e=>{
    e.preventDefault();if(!revision||borrando||$('texto-confirmacion').value!==revision.confirmacion)return;
    const datos=revision;revision=null;clearTimeout(temporizador);borrando=true;$('eliminar').disabled=true;$('cerrar').disabled=true;
    try {
      const resultado=await api(`/provisional/servicios/${datos.origen}/${datos.id}`,{method:'DELETE',body:JSON.stringify({token:datos.token,confirmacion:datos.confirmacion})});
      $('confirmar').close();await cargar();mensaje(`${datos.etiqueta}: ${resultado.mensaje}`);
    } catch(error){$('error-confirmar').textContent=`${error.message} Cierra y consulta la tabla antes de reintentar.`;}
    finally{borrando=false;$('cerrar').disabled=false;}
  });
  function salir(){
    epoca++;peticion++;invalidarRevision();const anterior=contexto;contexto='';
    if($('confirmar-serie').open&&!reiniciando)$('confirmar-serie').close();
    if(anterior)api('/provisional/contexto',{method:'DELETE',headers:{'X-Provisional-Contexto':anterior},keepalive:true}).catch(()=>{});
  }
  window.addEventListener('pagehide',salir);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)salir();else iniciar();});
  iniciar();
})();
