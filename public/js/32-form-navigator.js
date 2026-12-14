// ================================================================
// NAVEGADOR LATERAL DE FORMULARIOS
// Riel de puntos a la derecha para los formularios largos de
// Tracking (Operaciones), Cotización, Preliquidación y Facturación:
// un punto por bloque con estado de avance (vacío / parcial /
// completo / con error), resaltado del bloque visible, atajos (arriba,
// historial, guardar, expandir / colapsar todo) y atajos de teclado
// (Alt + ↑/↓, Alt + 1…9).
//
// Cada módulo se describe en NAVEGADORES_FORMULARIO. Los puntos se
// construyen leyendo los bloques <details> del formulario, así que un
// bloque nuevo aparece en el riel sin tocar este archivo.
// ================================================================

const NAVEGADORES_FORMULARIO = {
  operaciones: {
    formulario: "#form-operacion",
    bloques: "details.operacion-bloque",
    historial: ".operacion-listado",
    inicio: ".operacion-form-shell",
    nombre: "Secciones del tracking",
  },
  cotizaciones: {
    formulario: "#form-cotizacion",
    bloques: "details.cotizacion-section",
    historial: ".cotizacion-history",
    nombre: "Secciones de la cotización",
  },
  preliquidacion: {
    formulario: "#form-preliquidacion",
    bloques: "details.operacion-bloque",
    historial: ".preliquidacion-listado",
    nombre: "Secciones de la preliquidación",
  },
  finanzas: {
    formulario: "#form-facturacion",
    bloques: "details.operacion-bloque",
    historial: ".facturacion-listado",
    nombre: "Secciones de la factura",
  },
};

const ESTADOS_NAVEGADOR_FORMULARIO = {
  vacio: "Sin datos",
  parcial: "Incompleto",
  completo: "Completo",
  error: "Revisar campos",
};

// Selectores de ayuda (almacén guardado) que solo rellenan otro campo.
const CAMPOS_AYUDA_NAVEGADOR = '[id^="op_almacen_"], [id^="cot_almacen_"]';

let navegadorFormularioActual = null;

function destruirNavegadorFormulario() {
  const actual = navegadorFormularioActual;
  if (!actual) return;
  actual.observador?.disconnect();
  actual.mutaciones?.disconnect();
  window.clearInterval(actual.intervalo);
  document.removeEventListener("keydown", actual.alPresionarTecla);
  document.removeEventListener("click", actual.alHacerClicFuera);
  actual.raiz?.remove();
  navegadorFormularioActual = null;
}

function campoCuentaParaAvanceFormulario(campo) {
  if (campo.closest("dialog")) return false;
  if (campo.matches(CAMPOS_AYUDA_NAVEGADOR)) return false;
  if (campo.matches("button, [type=hidden], [type=search], [type=checkbox], [type=radio], [type=button], [type=submit]")) {
    return false;
  }
  // Los campos de solo lectura o bloqueados se completan solos;
  // solo cuentan si son obligatorios.
  if ((campo.readOnly || campo.disabled) && !campo.required) return false;
  return true;
}

function campoTieneValorFormulario(campo) {
  if (campo.tagName === "SELECT") {
    if (!campo.value) return false;
    const porDefecto = [...campo.options].find((opcion) => opcion.defaultSelected) || campo.options[0];
    // Un select que conserva su opción por defecto no cuenta como "llenado",
    // salvo que sea obligatorio (entonces basta con que tenga valor).
    return campo.required || campo.value !== porDefecto?.value;
  }
  const valor = String(campo.value || "").trim();
  if (campo.type === "number") return valor !== "" && Number(valor) !== 0;
  return valor !== "";
}

// Secciones condicionales (p. ej. "carga suelta" cuando se eligió
// contenedor) se ocultan con display:none o [hidden]: no cuentan.
function campoEnSeccionOcultaFormulario(campo, bloque) {
  let nodo = campo;
  while (nodo && nodo !== bloque) {
    if (nodo.hidden || window.getComputedStyle(nodo).display === "none") return true;
    nodo = nodo.parentElement;
  }
  return false;
}

// Valores que el formulario trae al cargar (fecha de hoy, cantidad 1…) no
// son avance del usuario: solo cuenta lo que cambió desde entonces. Para
// filas agregadas después se usa su valor inicial del HTML.
function campoLlenadoPorUsuarioFormulario(campo, valoresIniciales) {
  if (!campoTieneValorFormulario(campo)) return false;
  if (campo.tagName === "SELECT") return true;
  const inicial = valoresIniciales?.has(campo) ? valoresIniciales.get(campo) : campo.defaultValue;
  return campo.value !== inicial;
}

function estadoBloqueFormulario(bloque, valoresIniciales) {
  if (bloque.querySelector(".campo-obligatorio-invalido, [aria-invalid='true']")) {
    return { estado: "error", llenos: 0, total: 0 };
  }

  const campos = [...bloque.querySelectorAll("input, select, textarea")]
    .filter(campoCuentaParaAvanceFormulario)
    .filter((campo) => !campoEnSeccionOcultaFormulario(campo, bloque));
  const obligatorios = campos.filter((campo) => campo.required);
  let llenos = campos.filter((campo) => campoLlenadoPorUsuarioFormulario(campo, valoresIniciales)).length;
  let total = campos.length;

  // Trazabilidad guarda sus horas en un diálogo aparte: se mide por el resumen.
  const resumenHoras = bloque.querySelector("#op_resumen_horas");
  if (resumenHoras) {
    const horas = resumenHoras.querySelectorAll("strong").length;
    llenos += horas;
    total += horas;
  }

  if (!llenos) return { estado: "vacio", llenos, total };

  const obligatoriosCompletos = obligatorios.every(campoTieneValorFormulario);
  const completo = obligatorios.length ? obligatoriosCompletos : llenos >= total;
  return { estado: completo ? "completo" : "parcial", llenos, total };
}

function textoLimpioNavegador(texto) {
  return String(texto || "").replace(/\s+/g, " ").trim();
}

function tituloBloqueFormulario(bloque, indice) {
  const resumen = bloque.querySelector(":scope > summary");
  return textoLimpioNavegador(
    resumen?.querySelector("h2, h3")?.textContent ||
    resumen?.querySelector(":scope > span")?.textContent
  ) || `Sección ${indice + 1}`;
}

// "GUARDAR BORRADOR" → "Guardar borrador" (respeta el texto del modo edición).
function textoBotonGuardarNavegador(formulario) {
  const boton = formulario.querySelector("[type=submit]");
  const texto = textoLimpioNavegador(boton?.textContent).toLocaleLowerCase("es");
  return texto ? texto.charAt(0).toLocaleUpperCase("es") + texto.slice(1) : "Guardar";
}

// El historial se convierte en un <details> plegable después de dibujar el
// módulo, por eso se busca cada vez en lugar de guardar la referencia.
function historialFormulario(configuracion) {
  return configuracion.historial ? document.querySelector(configuracion.historial) : null;
}

function tituloHistorialFormulario(historial) {
  const texto = textoLimpioNavegador(
    historial?.querySelector(":scope > summary span, h2, h3, .maestro-listado__title")?.textContent
  );
  return texto.replace(/^Historial:\s*/i, "") || "Registros guardados";
}

function irABloqueFormulario(bloque) {
  if (!bloque) return;
  if (bloque.tagName === "DETAILS") bloque.open = true;
  bloque.scrollIntoView({ behavior: "smooth", block: "start" });
  bloque.querySelector(":scope > summary")?.focus({ preventScroll: true });
  navegadorFormularioActual?.raiz.classList.remove("is-abierto");
  if (bloque.id) navegadorFormularioActual?.fijarBloque?.(bloque.id);
}

function iniciarNavegadorFormulario(modulo) {
  destruirNavegadorFormulario();

  const configuracion = NAVEGADORES_FORMULARIO[modulo];
  if (!configuracion) return;

  const formulario = document.querySelector(configuracion.formulario);
  if (!formulario) return;

  const bloques = [...formulario.querySelectorAll(`:scope > ${configuracion.bloques}`)];
  if (!bloques.length) return;

  const prefijoId = `${formulario.id || modulo}-bloque`;
  bloques.forEach((bloque, indice) => {
    if (!bloque.id) bloque.id = `${prefijoId}-${indice + 1}`;
    bloque.classList.add("operacion-bloque--navegable");
  });

  const historial = historialFormulario(configuracion);

  // Foto de los valores con que cargó el formulario (ver campoLlenadoPorUsuarioFormulario).
  const valoresIniciales = new WeakMap();
  formulario.querySelectorAll("input, textarea").forEach((campo) => {
    valoresIniciales.set(campo, campo.value);
  });

  const raiz = document.createElement("nav");
  raiz.className = "operacion-navegador";
  raiz.setAttribute("aria-label", configuracion.nombre);
  raiz.dataset.modulo = modulo;
  raiz.innerHTML = `
    <button type="button" class="operacion-navegador__toggle" data-nav-accion="toggle" aria-expanded="false">
      <span aria-hidden="true">☰</span> Secciones
    </button>
    <div class="operacion-navegador__panel">
      <ol class="operacion-navegador__puntos">
        ${bloques.map((bloque, indice) => `
          <li>
            <button type="button" class="operacion-navegador__punto" data-nav-bloque="${esc(bloque.id)}"
              data-estado="vacio" aria-label="${esc(tituloBloqueFormulario(bloque, indice))}"
              ${indice < 9 ? `aria-keyshortcuts="Alt+${indice + 1}"` : ""}>
              <span class="operacion-navegador__marca" aria-hidden="true"></span>
              <span class="operacion-navegador__etiqueta">
                <strong>${esc(tituloBloqueFormulario(bloque, indice))}${indice < 9
                  ? ` <kbd class="operacion-navegador__tecla">Alt+${indice + 1}</kbd>`
                  : ""}</strong>
                <small data-nav-estado>${ESTADOS_NAVEGADOR_FORMULARIO.vacio}</small>
              </span>
            </button>
          </li>
        `).join("")}
      </ol>
      <div class="operacion-navegador__atajos">
        <button type="button" class="operacion-navegador__atajo" data-nav-accion="arriba" aria-label="Ir al inicio del formulario">
          <span class="operacion-navegador__icono" aria-hidden="true">↑</span>
          <span class="operacion-navegador__etiqueta"><strong>Ir arriba</strong></span>
        </button>
        <button type="button" class="operacion-navegador__atajo" data-nav-accion="expandir" aria-label="Colapsar todos los bloques">
          <span class="operacion-navegador__icono" aria-hidden="true" data-nav-icono-expandir>⊟</span>
          <span class="operacion-navegador__etiqueta"><strong data-nav-texto-expandir>Colapsar todo</strong></span>
        </button>
        ${historial ? `
          <button type="button" class="operacion-navegador__atajo" data-nav-accion="tabla" aria-label="Ir a ${esc(tituloHistorialFormulario(historial).toLocaleLowerCase("es"))}">
            <span class="operacion-navegador__icono" aria-hidden="true">▤</span>
            <span class="operacion-navegador__etiqueta"><strong>${esc(tituloHistorialFormulario(historial))}</strong></span>
          </button>
        ` : ""}
        <button type="button" class="operacion-navegador__atajo operacion-navegador__atajo--guardar" data-nav-accion="guardar" aria-label="${esc(textoBotonGuardarNavegador(formulario))}">
          <span class="operacion-navegador__icono" aria-hidden="true">✓</span>
          <span class="operacion-navegador__etiqueta"><strong data-nav-texto-guardar>${esc(textoBotonGuardarNavegador(formulario))}</strong></span>
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(raiz);

  const puntos = new Map(
    [...raiz.querySelectorAll("[data-nav-bloque]")].map((boton) => [boton.dataset.navBloque, boton])
  );

  const actualizarEstados = () => {
    if (!formulario.isConnected) {
      destruirNavegadorFormulario();
      // El módulo volvió a dibujar su formulario sin cambiar de módulo
      // (p. ej. al editar un registro): se reconstruye el riel.
      if (document.querySelector(configuracion.formulario)) iniciarNavegadorFormulario(modulo);
      return;
    }
    bloques.forEach((bloque) => {
      const punto = puntos.get(bloque.id);
      if (!punto) return;
      const { estado, llenos, total } = estadoBloqueFormulario(bloque, valoresIniciales);
      punto.dataset.estado = estado;
      const texto = estado === "parcial" && total
        ? `${ESTADOS_NAVEGADOR_FORMULARIO.parcial} · ${llenos}/${total}`
        : ESTADOS_NAVEGADOR_FORMULARIO[estado];
      const etiqueta = punto.querySelector("[data-nav-estado]");
      if (etiqueta && etiqueta.textContent !== texto) etiqueta.textContent = texto;
    });

    const todosAbiertos = bloques.every((bloque) => bloque.open);
    const boton = raiz.querySelector('[data-nav-accion="expandir"]');
    const texto = todosAbiertos ? "Colapsar todo" : "Expandir todo";
    boton?.setAttribute("aria-label", `${texto} los bloques`);
    raiz.querySelector("[data-nav-texto-expandir]").textContent = texto;
    raiz.querySelector("[data-nav-icono-expandir]").textContent = todosAbiertos ? "⊟" : "⊞";

    // El botón de guardar cambia de texto en modo edición ("Actualizar…").
    const textoGuardar = textoBotonGuardarNavegador(formulario);
    const etiquetaGuardar = raiz.querySelector("[data-nav-texto-guardar]");
    if (etiquetaGuardar && etiquetaGuardar.textContent !== textoGuardar) {
      etiquetaGuardar.textContent = textoGuardar;
      raiz.querySelector('[data-nav-accion="guardar"]')?.setAttribute("aria-label", textoGuardar);
    }

    // Abrir o cerrar bloques mueve los demás sin que haya scroll.
    resaltarBloqueVisible();
  };

  let pendiente = false;
  const programarActualizacion = () => {
    if (pendiente) return;
    pendiente = true;
    window.requestAnimationFrame(() => {
      pendiente = false;
      actualizarEstados();
    });
  };

  // Resalta el punto del bloque visible: el último cuyo borde superior ya
  // llegó a la parte alta de la pantalla. Así un bloque corto (o colapsado)
  // al que se acaba de saltar queda marcado, y no el que viene debajo.
  const LINEA_LECTURA_PX = 90;
  // Tras un salto (clic o teclado) se marca el destino aunque, cerca del
  // final de la página, no alcance a subir hasta arriba. Se libera cuando
  // el usuario vuelve a desplazarse por su cuenta.
  let fijado = null;
  const fijarBloque = (id) => {
    fijado = { id, desde: Date.now() };
    resaltarBloqueVisible();
  };
  const resaltarBloqueVisible = () => {
    if (!formulario.isConnected) return;
    let activo = bloques[0];
    bloques.forEach((bloque) => {
      if (bloque.getBoundingClientRect().top <= LINEA_LECTURA_PX) activo = bloque;
    });
    if (fijado) activo = bloques.find((bloque) => bloque.id === fijado.id) || activo;
    puntos.forEach((boton, id) => {
      const esActivo = id === activo.id;
      boton.classList.toggle("is-activo", esActivo);
      if (esActivo) boton.setAttribute("aria-current", "true");
      else boton.removeAttribute("aria-current");
    });
  };
  let resaltadoPendiente = false;
  const alDesplazar = () => {
    if (resaltadoPendiente) return;
    resaltadoPendiente = true;
    window.requestAnimationFrame(() => {
      resaltadoPendiente = false;
      resaltarBloqueVisible();
    });
  };
  // El destino de un salto se suelta solo cuando el usuario se desplaza por
  // su cuenta (un salto largo puede tardar más de un segundo en llegar).
  const TECLAS_DESPLAZAMIENTO = new Set(["PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown", " "]);
  const soltarFijado = (evento) => {
    if (evento.type === "keydown" && (evento.altKey || !TECLAS_DESPLAZAMIENTO.has(evento.key))) return;
    if (evento.type === "mousedown" && raiz.contains(evento.target)) return;
    if (fijado) {
      fijado = null;
      alDesplazar();
    }
  };
  const EVENTOS_USUARIO = ["wheel", "touchstart", "mousedown", "keydown"];
  EVENTOS_USUARIO.forEach((tipo) => document.addEventListener(tipo, soltarFijado, { capture: true, passive: true }));
  // Captura: también detecta el scroll de contenedores internos del panel.
  document.addEventListener("scroll", alDesplazar, true);
  window.addEventListener("resize", alDesplazar);
  const observador = {
    disconnect() {
      document.removeEventListener("scroll", alDesplazar, true);
      window.removeEventListener("resize", alDesplazar);
      EVENTOS_USUARIO.forEach((tipo) => document.removeEventListener(tipo, soltarFijado, { capture: true }));
    },
  };

  const mutaciones = new MutationObserver(programarActualizacion);
  mutaciones.observe(formulario, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["class", "aria-invalid", "open"],
  });
  formulario.addEventListener("input", programarActualizacion);
  formulario.addEventListener("change", programarActualizacion);
  formulario.addEventListener("toggle", programarActualizacion, true);

  raiz.addEventListener("click", (evento) => {
    const punto = evento.target.closest("[data-nav-bloque]");
    if (punto) {
      irABloqueFormulario(document.getElementById(punto.dataset.navBloque));
      return;
    }

    const accion = evento.target.closest("[data-nav-accion]")?.dataset.navAccion;
    if (accion === "toggle") {
      const abierto = raiz.classList.toggle("is-abierto");
      evento.target.closest("[data-nav-accion]").setAttribute("aria-expanded", String(abierto));
    } else if (accion === "arriba") {
      const inicio = (configuracion.inicio && formulario.closest(configuracion.inicio)) || formulario;
      inicio.scrollIntoView({ behavior: "smooth", block: "start" });
      raiz.classList.remove("is-abierto");
      fijarBloque(bloques[0].id);
    } else if (accion === "tabla") {
      fijado = null;
      const destino = historialFormulario(configuracion);
      if (destino?.tagName === "DETAILS") destino.open = true;
      destino?.scrollIntoView({ behavior: "smooth", block: "start" });
      raiz.classList.remove("is-abierto");
    } else if (accion === "expandir") {
      const abrir = !bloques.every((bloque) => bloque.open);
      bloques.forEach((bloque) => { bloque.open = abrir; });
      actualizarEstados();
    } else if (accion === "guardar") {
      raiz.classList.remove("is-abierto");
      formulario.requestSubmit(formulario.querySelector("[type=submit]") || undefined);
      window.setTimeout(actualizarEstados, 50);
    }
  });

  const alHacerClicFuera = (evento) => {
    if (raiz.classList.contains("is-abierto") && !raiz.contains(evento.target)) {
      raiz.classList.remove("is-abierto");
    }
  };
  const alPresionarTecla = (evento) => {
    if (evento.key === "Escape") {
      raiz.classList.remove("is-abierto");
      return;
    }

    // Atajos: Alt + ↑/↓ (bloque anterior/siguiente) y Alt + 1…9 (bloque directo).
    // Se excluye Ctrl/Meta/Shift para no chocar con AltGr ni con atajos del navegador.
    if (!evento.altKey || evento.ctrlKey || evento.metaKey || evento.shiftKey) return;
    if (!formulario.isConnected) return;
    // Con un modal abierto el formulario no está a la vista.
    if (document.querySelector("dialog[open], .operacion-modal")) return;

    let destino = -1;
    const digito = /^Digit([1-9])$/.exec(evento.code || "") || /^Numpad([1-9])$/.exec(evento.code || "");
    if (digito) {
      destino = Number(digito[1]) - 1;
    } else if (evento.key === "ArrowDown" || evento.key === "ArrowUp") {
      // En un select, Alt + ↓/↑ abre la lista de opciones: se respeta.
      if (evento.target?.tagName === "SELECT") return;
      // Tras un salto, el destino ya está marcado aunque la página siga
      // desplazándose: se parte de él.
      const activoId = fijado?.id ||
        [...puntos.entries()].find(([, boton]) => boton.classList.contains("is-activo"))?.[0];
      const actual = Math.max(0, bloques.findIndex((bloque) => bloque.id === activoId));
      destino = actual + (evento.key === "ArrowDown" ? 1 : -1);
    } else {
      return;
    }

    if (destino < 0 || destino >= bloques.length) return;
    evento.preventDefault();
    irABloqueFormulario(bloques[destino]);
  };
  document.addEventListener("click", alHacerClicFuera);
  document.addEventListener("keydown", alPresionarTecla);

  // Los datos que se cargan por código (editar, precargar) no disparan
  // eventos de input: un repaso periódico mantiene los estados al día y
  // retira el riel cuando se sale del módulo.
  const intervalo = window.setInterval(actualizarEstados, 1200);

  navegadorFormularioActual = { raiz, observador, mutaciones, intervalo, alHacerClicFuera, alPresionarTecla, fijarBloque };
  actualizarEstados();
}

// Se activa al terminar de dibujar cada módulo (incluido el historial
// plegable que agrega la navegación), y se retira en los demás.
(function envolverNavegacionNavegadorFormulario() {
  if (typeof mostrarModulo !== "function" || mostrarModulo.__navegadorFormulario) return;
  const mostrarModuloOriginal = mostrarModulo;
  const envuelto = function (nombre, boton = null) {
    const resultado = mostrarModuloOriginal(nombre, boton);
    if (NAVEGADORES_FORMULARIO[nombre]) iniciarNavegadorFormulario(nombre);
    else destruirNavegadorFormulario();
    return resultado;
  };
  envuelto.__navegadorFormulario = true;
  mostrarModulo = envuelto;
})();
