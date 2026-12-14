// ================================================================
// BORRADORES AUTOMÁTICOS DE FORMULARIOS
// Guarda lo que el usuario escribe en los formularios de cada módulo
// para que no se pierda al recargar la página o al cambiar de módulo.
//
// - Se guarda en sessionStorage (por pestaña), separado por usuario y
//   por módulo. Se borra al cerrar la pestaña o la sesión.
// - Solo se crea un borrador cuando el usuario escribe algo; cargar un
//   registro para editarlo no genera borrador por sí solo.
// - Si se estaba editando un registro, al restaurar se vuelve a abrir en
//   modo edición antes de aplicar los cambios, para que "Guardar"
//   actualice ese registro y no cree uno nuevo.
// - Tras un guardado exitoso el borrador se descarta.
// - Las filas dinámicas (contenedores, bultos, incidencias, ítems…) se
//   recrean con la misma función que usa el botón "+ Agregar".
// ================================================================

const PREFIJO_BORRADOR = "loginworld_borrador";
const CLAVE_MODULO_ACTUAL = "loginworld_modulo_actual";
const VERSION_BORRADOR = 1;

// Formularios que no son captura de datos (filtros, búsquedas, login).
const SELECTOR_FORMULARIOS_EXCLUIDOS = [
  "#form-login",
  "#auditoria-filtros",
  "[id*='filtro']",
  "[role='search']",
  "[data-sin-borrador]",
].join(", ");

const TIPOS_CAMPO_EXCLUIDOS = new Set([
  "password", "file", "submit", "button", "reset", "image",
]);

// Contenedores de filas dinámicas. `agregar` recibe los data-* de la fila
// guardada (lo usa Operaciones para saber si es contenedor o vehículo).
const REPETIDORES_BORRADOR = [
  { contenedor: "#cot_carga_suelta_items", fila: ".carga-suelta-item", agregar: () => crearFilaCargaSuelta() },
  { contenedor: "#cot_contenedores_items", fila: ".unidad-carga-item", agregar: () => crearFilaContenedor() },
  { contenedor: "#cot_unidades_carga_items", fila: ".unidad-carga-item", agregar: () => crearFilaUnidadCarga() },
  { contenedor: "#op_asignaciones_unidades", fila: ".operacion-asignacion", agregar: (datos) => crearFilaAsignacionOperacion(datos) },
  { contenedor: "#contenedor-incidencias", fila: ".fila-incidencia", agregar: () => agregarIncidenciaOperacion() },
  { contenedor: "#pre_ajustes_body", fila: ".fila-ajuste-preliquidacion", agregar: () => agregarAjustePreliquidacion() },
  { contenedor: "#fac_descripcion_lineas", fila: ".facturacion-descripcion__linea", agregar: () => agregarLineaDescripcionFactura() },
  { contenedor: "#contenedor-cuentas", fila: ".fila-cuenta", agregar: () => agregarFilaCuenta() },
];

// Registros en edición por módulo: cómo leer el id y cómo reabrirlo.
// Las variables son `let` globales (no viven en window), por eso se leen
// con funciones y `typeof`.
const EDICIONES_BORRADOR = {
  cotizaciones: [
    { clave: "cotizacion", obtener: () => (typeof cotizacionEditandoId !== "undefined" ? cotizacionEditandoId : null), editar: (id) => editarCotizacion(id) },
  ],
  operaciones: [
    { clave: "operacion", obtener: () => (typeof operacionEditandoId !== "undefined" ? operacionEditandoId : null), editar: (id) => editarOperacion(id) },
  ],
  "guias-remision": [
    { clave: "guia", obtener: () => (typeof guiaRemisionEditandoId !== "undefined" ? guiaRemisionEditandoId : null), editar: (id) => editarGuiaRemision(id) },
    { clave: "guia_manual", obtener: () => (typeof guiaManualEditandoId !== "undefined" ? guiaManualEditandoId : null), editar: (id) => editarGuiaManual(id) },
  ],
  preliquidacion: [
    { clave: "preliquidacion", obtener: () => (typeof preliquidacionEditandoId !== "undefined" ? preliquidacionEditandoId : null), editar: (id) => editarPreliquidacion(id) },
  ],
  finanzas: [
    { clave: "factura", obtener: () => (typeof facturaEditandoId !== "undefined" ? facturaEditandoId : null), editar: (id) => editarFacturaSimulada(id) },
    { clave: "factura_manual", obtener: () => (typeof facturaManualEditandoId !== "undefined" ? facturaManualEditandoId : null), editar: (id) => editarFacturaManual(id) },
  ],
  entidades: [
    { clave: "trabajador", obtener: () => (typeof trabajadorEditandoId !== "undefined" ? trabajadorEditandoId : null), editar: (id) => editarTrabajador(id) },
    { clave: "solicitante", obtener: () => (typeof solicitanteEditandoId !== "undefined" ? solicitanteEditandoId : null), editar: (id) => editarSolicitante(id) },
    { clave: "conductor", obtener: () => (typeof conductorEditandoId !== "undefined" ? conductorEditandoId : null), editar: (id) => editarConductorMaestro(id) },
    { clave: "unidad", obtener: () => (typeof unidadEditandoId !== "undefined" ? unidadEditandoId : null), editar: (id) => editarUnidadMaestro(id) },
    { clave: "almacen", obtener: () => (typeof almacenEditandoId !== "undefined" ? almacenEditandoId : null), editar: (id) => editarAlmacen(id) },
    { clave: "punto_partida", obtener: () => (typeof puntoPartidaEditandoId !== "undefined" ? puntoPartidaEditandoId : null), editar: (id) => editarPuntoPartida(id) },
  ],
};

// Botones que guardan: un envío exitoso al servidor poco después de
// pulsarlos indica que lo escrito ya quedó registrado.
const PATRON_BOTON_GUARDAR = /guardar|registrar|actualizar|emitir|generar|crear|enviar|preparar|confirmar/i;
const VENTANA_GUARDADO_MS = 15000;
const DURACION_RESTAURACION_MS = 4000;

const estadoBorrador = {
  modulo: null,
  sucio: false,
  restaurando: false,
  ultimoIntentoGuardar: 0,
  temporizador: null,
  omitirRestauracion: false,
  restaurarSiguiente: false,
  reabriendo: false,
};

// ---------------------------------------------------------------
// Utilidades de almacenamiento
// ---------------------------------------------------------------

function usuarioBorradorId() {
  if (typeof usuarioActual === "undefined" || !usuarioActual) return "";
  return String(usuarioActual.id || usuarioActual._id || usuarioActual.email || "");
}

function claveBorrador(modulo) {
  const usuario = usuarioBorradorId();
  return usuario && modulo ? `${PREFIJO_BORRADOR}:${usuario}:${modulo}` : "";
}

function leerBorrador(modulo) {
  const clave = claveBorrador(modulo);
  if (!clave) return null;
  try {
    const datos = JSON.parse(sessionStorage.getItem(clave) || "null");
    return datos?.version === VERSION_BORRADOR ? datos : null;
  } catch {
    return null;
  }
}

function escribirBorrador(modulo, datos) {
  const clave = claveBorrador(modulo);
  if (!clave) return;
  try {
    sessionStorage.setItem(clave, JSON.stringify(datos));
  } catch {
    // Almacenamiento lleno o bloqueado: no se interrumpe al usuario.
  }
}

function borrarBorrador(modulo) {
  const clave = claveBorrador(modulo);
  if (clave) sessionStorage.removeItem(clave);
}

function borrarTodosLosBorradores() {
  Object.keys(sessionStorage)
    .filter((clave) => clave.startsWith(`${PREFIJO_BORRADOR}:`))
    .forEach((clave) => sessionStorage.removeItem(clave));
}

// ---------------------------------------------------------------
// Captura de campos
// ---------------------------------------------------------------

function areaTrabajoBorrador() {
  return document.getElementById("area-trabajo");
}

function formularioCapturable(formulario) {
  return Boolean(formulario) && !formulario.matches(SELECTOR_FORMULARIOS_EXCLUIDOS);
}

function campoCapturable(campo) {
  if (!campo.matches("input, select, textarea")) return false;
  if (TIPOS_CAMPO_EXCLUIDOS.has(String(campo.type || "").toLowerCase())) return false;
  if (campo.closest("[data-sin-borrador]")) return false;
  return formularioCapturable(campo.closest("form"));
}

function camposDe(raiz) {
  return [...raiz.querySelectorAll("input, select, textarea")].filter(campoCapturable);
}

function valorCampo(campo) {
  if (campo.type === "checkbox" || campo.type === "radio") return campo.checked;
  if (campo.tagName === "SELECT" && campo.multiple) {
    return [...campo.selectedOptions].map((opcion) => opcion.value);
  }
  return campo.value;
}

function mismoValor(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

// Devuelve true si el valor quedó aplicado (un select puede no tener aún
// la opción porque sus datos se cargan después).
function asignarValorCampo(campo, valor) {
  if (campo.type === "checkbox" || campo.type === "radio") {
    campo.checked = Boolean(valor);
    return true;
  }
  if (campo.tagName === "SELECT" && campo.multiple) {
    const valores = new Set(Array.isArray(valor) ? valor : []);
    [...campo.options].forEach((opcion) => { opcion.selected = valores.has(opcion.value); });
    return true;
  }
  campo.value = valor ?? "";
  return mismoValor(campo.value, valor ?? "");
}

function repetidoresPresentes(area) {
  return REPETIDORES_BORRADOR
    .map((repetidor) => ({ ...repetidor, nodo: area.querySelector(repetidor.contenedor) }))
    .filter((repetidor) => repetidor.nodo && formularioCapturable(repetidor.nodo.closest("form")));
}

function filasDe(repetidor) {
  return [...repetidor.nodo.querySelectorAll(`:scope > ${repetidor.fila}`)];
}

// Identificador estable de cada campo: id si lo tiene; si no, su posición
// dentro de su formulario (o de su fila, si es una fila dinámica).
function mapaCampos(area) {
  const mapa = new Map();
  const enFilas = new Set();

  repetidoresPresentes(area).forEach((repetidor) => {
    filasDe(repetidor).forEach((fila, indiceFila) => {
      camposDe(fila).forEach((campo, indiceCampo) => {
        mapa.set(`fila:${repetidor.contenedor}:${indiceFila}:${indiceCampo}`, campo);
        enFilas.add(campo);
      });
    });
  });

  const contadores = new Map();
  camposDe(area).forEach((campo) => {
    if (enFilas.has(campo)) return;
    if (campo.id) {
      if (!mapa.has(`#${campo.id}`)) mapa.set(`#${campo.id}`, campo);
      return;
    }
    const formulario = campo.closest("form");
    const base = formulario?.id || "form";
    const nombre = campo.name ? `@${campo.name}` : "";
    const clave = `${base}${nombre}`;
    const indice = contadores.get(clave) || 0;
    contadores.set(clave, indice + 1);
    mapa.set(`${clave}:${indice}`, campo);
  });

  return mapa;
}

function capturarFormularios(area) {
  const campos = {};
  mapaCampos(area).forEach((campo, clave) => {
    campos[clave] = valorCampo(campo);
  });

  const filas = {};
  repetidoresPresentes(area).forEach((repetidor) => {
    filas[repetidor.contenedor] = filasDe(repetidor).map((fila) => ({ ...fila.dataset }));
  });

  return { campos, filas };
}

function capturarEdicion(modulo) {
  const ediciones = {};
  (EDICIONES_BORRADOR[modulo] || []).forEach((edicion) => {
    try {
      const id = edicion.obtener();
      if (id) ediciones[edicion.clave] = String(id);
    } catch {
      // La variable no existe en esta versión: se ignora.
    }
  });
  return ediciones;
}

// ---------------------------------------------------------------
// Guardado
// ---------------------------------------------------------------

function guardarBorradorAhora() {
  window.clearTimeout(estadoBorrador.temporizador);
  estadoBorrador.temporizador = null;

  const modulo = estadoBorrador.modulo;
  const area = areaTrabajoBorrador();
  if (!modulo || !area || !estadoBorrador.sucio || estadoBorrador.restaurando) return;
  if (!sessionStorage.getItem("loginworld_token")) return;

  const { campos, filas } = capturarFormularios(area);
  if (!Object.keys(campos).length) return;

  escribirBorrador(modulo, {
    version: VERSION_BORRADOR,
    modulo,
    guardado: Date.now(),
    edicion: capturarEdicion(modulo),
    campos,
    filas,
  });
}

function programarGuardadoBorrador() {
  window.clearTimeout(estadoBorrador.temporizador);
  estadoBorrador.temporizador = window.setTimeout(guardarBorradorAhora, 400);
}

function alEditarCampoBorrador(evento) {
  if (!evento.isTrusted) return;
  const campo = evento.target;
  const area = areaTrabajoBorrador();
  if (!area || !area.contains(campo) || !campoCapturable(campo)) return;
  // Se marca aunque se esté restaurando, para no pisar lo que el usuario
  // escribe en esos segundos; el guardado espera a que termine.
  campo.dataset.borradorTocado = "true";
  estadoBorrador.sucio = true;
  if (!estadoBorrador.restaurando) programarGuardadoBorrador();
}

function alPulsarBotonBorrador(evento) {
  if (!evento.isTrusted) return;
  const boton = evento.target.closest?.("button, input[type=submit]");
  const area = areaTrabajoBorrador();
  if (!boton || !area?.contains(boton)) return;
  const formulario = boton.closest("form") || boton.form;
  if (!formularioCapturable(formulario)) return;
  const texto = `${boton.textContent || ""} ${boton.value || ""}`;
  if (boton.type === "submit" || PATRON_BOTON_GUARDAR.test(texto)) {
    estadoBorrador.ultimoIntentoGuardar = Date.now();
  }
}

function alEnviarFormularioBorrador(evento) {
  const area = areaTrabajoBorrador();
  if (area?.contains(evento.target) && formularioCapturable(evento.target)) {
    estadoBorrador.ultimoIntentoGuardar = Date.now();
  }
}

// Un envío exitoso al servidor justo después de pulsar "Guardar" marca
// el borrador como ya registrado.
function marcarBorradorGuardado() {
  if (!estadoBorrador.modulo) return;
  borrarBorrador(estadoBorrador.modulo);
  estadoBorrador.sucio = false;
  window.clearTimeout(estadoBorrador.temporizador);
  document.getElementById("aviso-borrador")?.remove();
  areaTrabajoBorrador()?.querySelectorAll("[data-borrador-tocado]")
    .forEach((campo) => campo.removeAttribute("data-borrador-tocado"));
}

(function interceptarFetchBorrador() {
  if (typeof window.fetch !== "function" || window.fetch.__borrador) return;
  const fetchOriginal = window.fetch.bind(window);
  const envuelto = async (recurso, opciones = {}) => {
    const respuesta = await fetchOriginal(recurso, opciones);
    try {
      const metodo = String(opciones?.method || recurso?.method || "GET").toUpperCase();
      const reciente = Date.now() - estadoBorrador.ultimoIntentoGuardar < VENTANA_GUARDADO_MS;
      if (respuesta.ok && reciente && ["POST", "PUT", "PATCH"].includes(metodo)) {
        marcarBorradorGuardado();
      }
    } catch {
      // Nunca interferir con la petición original.
    }
    return respuesta;
  };
  envuelto.__borrador = true;
  window.fetch = envuelto;
})();

// ---------------------------------------------------------------
// Restauración
// ---------------------------------------------------------------

function sincronizarFilasBorrador(area, filasGuardadas = {}) {
  repetidoresPresentes(area).forEach((repetidor) => {
    const guardadas = filasGuardadas[repetidor.contenedor];
    if (!Array.isArray(guardadas)) return;

    let actuales = filasDe(repetidor);
    // Si las filas actuales no coinciden en tipo con las guardadas
    // (p. ej. contenedor vs. vehículo), se rehacen desde cero.
    const distintas = actuales.some((fila, indice) =>
      guardadas[indice] && guardadas[indice].tipo && fila.dataset.tipo !== guardadas[indice].tipo
    );
    if (distintas) {
      actuales.forEach((fila) => fila.remove());
      actuales = [];
    }

    actuales.slice(guardadas.length).forEach((fila) => fila.remove());
    for (let indice = actuales.length; indice < guardadas.length; indice += 1) {
      try {
        repetidor.agregar({ ...guardadas[indice] });
      } catch {
        break;
      }
    }
  });
}

function aplicarCamposBorrador(area, campos, { conEventos = false, respetarTocados = false } = {}) {
  let aplicados = 0;
  let pendientes = 0;
  mapaCampos(area).forEach((campo, clave) => {
    if (!(clave in campos)) return;
    if (respetarTocados && campo.dataset.borradorTocado) return;
    const valor = campos[clave];
    if (mismoValor(valorCampo(campo), valor)) {
      aplicados += 1;
      return;
    }
    if (asignarValorCampo(campo, valor)) {
      aplicados += 1;
      if (conEventos) campo.dispatchEvent(new Event("change", { bubbles: true }));
    } else {
      pendientes += 1;
    }
  });
  return { aplicados, pendientes };
}

function dispararInputBorrador(area, campos) {
  mapaCampos(area).forEach((campo, clave) => {
    if (clave in campos && campo.type !== "checkbox" && campo.type !== "radio" && campo.tagName !== "SELECT") {
      campo.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
}

function esperarBorrador(ms) {
  return new Promise((resolver) => window.setTimeout(resolver, ms));
}

async function reabrirEdicionBorrador(modulo, edicion = {}) {
  const definiciones = EDICIONES_BORRADOR[modulo] || [];
  estadoBorrador.reabriendo = true;
  try {
    for (const definicion of definiciones) {
      const id = edicion[definicion.clave];
      if (!id) continue;
      try {
        await definicion.editar(id);
        await esperarBorrador(150);
        if (String(definicion.obtener() || "") !== String(id)) return false;
      } catch {
        return false;
      }
    }
    return true;
  } finally {
    estadoBorrador.reabriendo = false;
  }
}

function mostrarAvisoBorrador(modulo, datos) {
  const area = areaTrabajoBorrador();
  if (!area) return;
  document.getElementById("aviso-borrador")?.remove();

  const hora = new Date(datos.guardado).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });
  const aviso = document.createElement("div");
  aviso.id = "aviso-borrador";
  aviso.className = "aviso-borrador";
  aviso.setAttribute("role", "status");
  aviso.innerHTML = `
    <span class="aviso-borrador__icono" aria-hidden="true">↺</span>
    <p>
      <strong>Recuperamos lo que estabas escribiendo</strong>
      <span>Borrador guardado a las ${esc(hora)}${Object.keys(datos.edicion || {}).length ? " · sigues editando el registro" : ""}</span>
    </p>
    <button type="button" class="aviso-borrador__descartar">Descartar borrador</button>
    <button type="button" class="aviso-borrador__cerrar" aria-label="Cerrar aviso">×</button>
  `;
  aviso.querySelector(".aviso-borrador__descartar").addEventListener("click", () => {
    if (!window.confirm("¿Descartar el borrador? Se perderá lo que escribiste y no guardaste.")) return;
    borrarBorrador(modulo);
    estadoBorrador.sucio = false;
    estadoBorrador.omitirRestauracion = true;
    mostrarModulo(modulo);
  });
  aviso.querySelector(".aviso-borrador__cerrar").addEventListener("click", () => aviso.remove());

  const titulo = area.querySelector(":scope > .module-title-simple");
  if (titulo) titulo.after(aviso);
  else area.prepend(aviso);
}

async function restaurarBorradorModulo(modulo, resultadoRender) {
  const datos = leerBorrador(modulo);
  if (!datos) return;

  estadoBorrador.restaurando = true;
  try {
    // Espera a que el módulo cargue sus catálogos (selects, filas, etc.).
    try { await resultadoRender; } catch { /* el módulo ya informa sus errores */ }
    await esperarBorrador(250);
    if (estadoBorrador.modulo !== modulo) return;

    if (Object.keys(datos.edicion || {}).length) {
      const reabierto = await reabrirEdicionBorrador(modulo, datos.edicion);
      if (!reabierto) {
        // Sin el registro en edición, guardar crearía uno nuevo: se descarta.
        borrarBorrador(modulo);
        alert("No se pudo reabrir el registro que estabas editando (quizá ya no existe). Se descartó el borrador.");
        return;
      }
    }
    if (estadoBorrador.modulo !== modulo) return;

    const area = areaTrabajoBorrador();
    // 1) Con eventos "change", para que se muestren secciones dependientes
    //    y se carguen datos encadenados (cliente → contactos, etc.).
    aplicarCamposBorrador(area, datos.campos, { conEventos: true });
    // 2) Filas dinámicas y valores sin eventos (los encadenamientos
    //    anteriores pueden haber pisado algunos valores).
    sincronizarFilasBorrador(area, datos.filas);
    aplicarCamposBorrador(area, datos.campos);
    // 3) "input" para que se recalculen totales y vistas previas.
    dispararInputBorrador(area, datos.campos);
    let resultado = aplicarCamposBorrador(area, datos.campos);

    // 4) Algunos datos llegan después (selects que se llenan por API):
    //    se reintenta durante unos segundos sin pisar lo que el usuario toque.
    const limite = Date.now() + DURACION_RESTAURACION_MS;
    while (Date.now() < limite && estadoBorrador.modulo === modulo) {
      await esperarBorrador(300);
      if (estadoBorrador.modulo !== modulo) return;
      sincronizarFilasBorrador(area, datos.filas);
      resultado = aplicarCamposBorrador(area, datos.campos, { respetarTocados: true });
      if (!resultado.pendientes && Date.now() > limite - DURACION_RESTAURACION_MS + 1200) break;
    }

    if (resultado.aplicados) {
      estadoBorrador.sucio = true;
      mostrarAvisoBorrador(modulo, datos);
    }
  } finally {
    if (estadoBorrador.modulo === modulo) estadoBorrador.restaurando = false;
    if (estadoBorrador.sucio) guardarBorradorAhora();
  }
}

// ---------------------------------------------------------------
// Integración con la navegación
// ---------------------------------------------------------------

// Al recargar con sesión activa se vuelve al último módulo abierto en
// esta pestaña, y ese primer render sí restaura su borrador.
function moduloRecordadoTrasRecarga() {
  const modulo = sessionStorage.getItem(CLAVE_MODULO_ACTUAL);
  if (!modulo) return null;
  try {
    if (typeof puedeVerModulo !== "function" || !puedeVerModulo(modulo)) return null;
  } catch {
    return null;
  }
  estadoBorrador.restaurarSiguiente = true;
  return modulo;
}

// El borrador se restaura solo cuando el usuario abre el módulo (menú
// lateral, accesos de Inicio o recarga). Si el sistema lo abre para otra
// tarea (editar un registro, atender una alerta, abrir un servicio), se
// respeta esa tarea y el borrador queda guardado para después.
function navegacionDirectaBorrador(boton) {
  if (estadoBorrador.restaurarSiguiente) {
    estadoBorrador.restaurarSiguiente = false;
    return true;
  }
  if (boton) return true;
  const evento = window.event;
  if (!evento || evento.type !== "click" || !evento.isTrusted) return false;
  const origen = evento.target?.closest?.("[onclick]");
  return /^\s*mostrarModulo\(/.test(origen?.getAttribute("onclick") || "");
}

(function envolverNavegacionBorrador() {
  if (typeof mostrarModulo !== "function" || mostrarModulo.__borrador) return;
  const mostrarModuloOriginal = mostrarModulo;

  const envuelto = function (nombre, boton = null) {
    // Al reabrir un registro en edición, algunas funciones `editar…`
    // vuelven a mostrar el módulo: eso no debe reiniciar la restauración.
    if (estadoBorrador.reabriendo) {
      return mostrarModuloOriginal(nombre, boton);
    }

    // Antes de salir, se guarda lo pendiente del módulo actual.
    guardarBorradorAhora();

    const restaurar = navegacionDirectaBorrador(boton);
    const resultado = mostrarModuloOriginal(nombre, boton);

    // mostrarModulo no cambia de módulo si falta permiso o el área no existe.
    const area = areaTrabajoBorrador();
    if (!area || (typeof puedeVerModulo === "function" && !puedeVerModulo(nombre))) {
      return resultado;
    }

    estadoBorrador.modulo = nombre;
    estadoBorrador.sucio = false;
    estadoBorrador.restaurando = false;
    sessionStorage.setItem(CLAVE_MODULO_ACTUAL, nombre);

    if (estadoBorrador.omitirRestauracion) {
      estadoBorrador.omitirRestauracion = false;
    } else if (restaurar) {
      restaurarBorradorModulo(nombre, resultado);
    }
    return resultado;
  };
  envuelto.__borrador = true;
  mostrarModulo = envuelto;
})();

(function envolverCierreSesionBorrador() {
  if (typeof cerrarSesion !== "function" || cerrarSesion.__borrador) return;
  const cerrarSesionOriginal = cerrarSesion;
  const envuelto = function (...argumentos) {
    estadoBorrador.sucio = false;
    borrarTodosLosBorradores();
    sessionStorage.removeItem(CLAVE_MODULO_ACTUAL);
    return cerrarSesionOriginal.apply(this, argumentos);
  };
  envuelto.__borrador = true;
  cerrarSesion = envuelto;
})();

document.addEventListener("input", alEditarCampoBorrador, true);
document.addEventListener("change", alEditarCampoBorrador, true);
document.addEventListener("click", alPulsarBotonBorrador, true);
document.addEventListener("submit", alEnviarFormularioBorrador, true);
window.addEventListener("pagehide", guardarBorradorAhora);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") guardarBorradorAhora();
});
// Cambios hechos por código (autocompletados) tras una edición del usuario.
window.setInterval(() => {
  if (estadoBorrador.sucio && !estadoBorrador.restaurando) guardarBorradorAhora();
}, 2000);
