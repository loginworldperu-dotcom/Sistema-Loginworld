// ================================================================
// NAVEGADOR LATERAL DE TRACKING (Operaciones)
// Riel de puntos a la derecha: un punto por bloque del formulario,
// con estado de avance (vacío / parcial / completo / con error),
// resaltado del bloque visible y atajos (arriba, tabla, guardar,
// expandir / colapsar todo). Se construye leyendo los
// <details class="operacion-bloque"> del formulario, así que un
// bloque nuevo aparece en el riel sin tocar este archivo.
// ================================================================

const ESTADOS_NAVEGADOR_OPERACION = {
  vacio: "Sin datos",
  parcial: "Incompleto",
  completo: "Completo",
  error: "Revisar campos",
};

let navegadorOperacionActual = null;

function destruirNavegadorOperacion() {
  const actual = navegadorOperacionActual;
  if (!actual) return;
  actual.observador?.disconnect();
  actual.mutaciones?.disconnect();
  window.clearInterval(actual.intervalo);
  document.removeEventListener("keydown", actual.alPresionarTecla);
  document.removeEventListener("click", actual.alHacerClicFuera);
  actual.raiz?.remove();
  navegadorOperacionActual = null;
}

function campoCuentaParaAvanceOperacion(campo) {
  if (campo.closest("dialog")) return false;
  // Selectores de ayuda (almacén guardado) que solo rellenan otro campo.
  if (campo.matches('[id^="op_almacen_"]')) return false;
  if (campo.matches("button, [type=hidden], [type=search], [type=checkbox], [type=radio], [type=button], [type=submit]")) {
    return false;
  }
  // Los campos de solo lectura o bloqueados se completan solos;
  // solo cuentan si son obligatorios.
  if ((campo.readOnly || campo.disabled) && !campo.required) return false;
  return true;
}

function campoTieneValorOperacion(campo) {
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

function estadoBloqueOperacion(bloque) {
  if (bloque.querySelector(".campo-obligatorio-invalido, [aria-invalid='true']")) {
    return { estado: "error", llenos: 0, total: 0 };
  }

  const campos = [...bloque.querySelectorAll("input, select, textarea")]
    .filter(campoCuentaParaAvanceOperacion);
  const obligatorios = campos.filter((campo) => campo.required);
  let llenos = campos.filter(campoTieneValorOperacion).length;
  let total = campos.length;

  // Trazabilidad guarda sus horas en un diálogo aparte: se mide por el resumen.
  const resumenHoras = bloque.querySelector("#op_resumen_horas");
  if (resumenHoras) {
    const horas = resumenHoras.querySelectorAll("strong").length;
    llenos += horas;
    total += horas;
  }

  if (!llenos) return { estado: "vacio", llenos, total };

  const obligatoriosCompletos = obligatorios.every(campoTieneValorOperacion);
  const completo = obligatorios.length ? obligatoriosCompletos : llenos >= total;
  return { estado: completo ? "completo" : "parcial", llenos, total };
}

function tituloBloqueOperacion(bloque, indice) {
  return bloque.querySelector(":scope > summary span")?.textContent.replace(/\s+/g, " ").trim() ||
    `Sección ${indice + 1}`;
}

function irABloqueOperacion(bloque) {
  if (!bloque) return;
  if (bloque.tagName === "DETAILS") bloque.open = true;
  bloque.scrollIntoView({ behavior: "smooth", block: "start" });
  bloque.querySelector(":scope > summary")?.focus({ preventScroll: true });
  navegadorOperacionActual?.raiz.classList.remove("is-abierto");
  if (bloque.id) navegadorOperacionActual?.fijarBloque?.(bloque.id);
}

function iniciarNavegadorOperacion() {
  destruirNavegadorOperacion();

  const formulario = document.getElementById("form-operacion");
  if (!formulario) return;

  const bloques = [...formulario.querySelectorAll(":scope > details.operacion-bloque")];
  if (!bloques.length) return;

  const tabla = document.querySelector(".operacion-listado");

  bloques.forEach((bloque, indice) => {
    if (!bloque.id) bloque.id = `op-bloque-${indice + 1}`;
    bloque.classList.add("operacion-bloque--navegable");
  });

  const raiz = document.createElement("nav");
  raiz.className = "operacion-navegador";
  raiz.setAttribute("aria-label", "Secciones del tracking");
  raiz.innerHTML = `
    <button type="button" class="operacion-navegador__toggle" data-nav-accion="toggle" aria-expanded="false">
      <span aria-hidden="true">☰</span> Secciones
    </button>
    <div class="operacion-navegador__panel">
      <ol class="operacion-navegador__puntos">
        ${bloques.map((bloque, indice) => `
          <li>
            <button type="button" class="operacion-navegador__punto" data-nav-bloque="${esc(bloque.id)}"
              data-estado="vacio" aria-label="${esc(tituloBloqueOperacion(bloque, indice))}"
              ${indice < 9 ? `aria-keyshortcuts="Alt+${indice + 1}"` : ""}>
              <span class="operacion-navegador__marca" aria-hidden="true"></span>
              <span class="operacion-navegador__etiqueta">
                <strong>${esc(tituloBloqueOperacion(bloque, indice))}${indice < 9
                  ? ` <kbd class="operacion-navegador__tecla">Alt+${indice + 1}</kbd>`
                  : ""}</strong>
                <small data-nav-estado>${ESTADOS_NAVEGADOR_OPERACION.vacio}</small>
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
        ${tabla ? `
          <button type="button" class="operacion-navegador__atajo" data-nav-accion="tabla" aria-label="Ir a operaciones registradas">
            <span class="operacion-navegador__icono" aria-hidden="true">▤</span>
            <span class="operacion-navegador__etiqueta"><strong>Operaciones registradas</strong></span>
          </button>
        ` : ""}
        <button type="button" class="operacion-navegador__atajo operacion-navegador__atajo--guardar" data-nav-accion="guardar" aria-label="Guardar operación">
          <span class="operacion-navegador__icono" aria-hidden="true">✓</span>
          <span class="operacion-navegador__etiqueta"><strong>Guardar operación</strong></span>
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
      destruirNavegadorOperacion();
      return;
    }
    bloques.forEach((bloque) => {
      const punto = puntos.get(bloque.id);
      if (!punto) return;
      const { estado, llenos, total } = estadoBloqueOperacion(bloque);
      punto.dataset.estado = estado;
      const texto = estado === "parcial" && total
        ? `${ESTADOS_NAVEGADOR_OPERACION.parcial} · ${llenos}/${total}`
        : ESTADOS_NAVEGADOR_OPERACION[estado];
      const etiqueta = punto.querySelector("[data-nav-estado]");
      if (etiqueta && etiqueta.textContent !== texto) etiqueta.textContent = texto;
    });

    const todosAbiertos = bloques.every((bloque) => bloque.open);
    const boton = raiz.querySelector('[data-nav-accion="expandir"]');
    const texto = todosAbiertos ? "Colapsar todo" : "Expandir todo";
    boton?.setAttribute("aria-label", `${texto} los bloques`);
    raiz.querySelector("[data-nav-texto-expandir]").textContent = texto;
    raiz.querySelector("[data-nav-icono-expandir]").textContent = todosAbiertos ? "⊟" : "⊞";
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
    // Pasado el desplazamiento suave del salto, un scroll nuevo es del usuario.
    if (fijado && Date.now() - fijado.desde > 1000) fijado = null;
    if (resaltadoPendiente) return;
    resaltadoPendiente = true;
    window.requestAnimationFrame(() => {
      resaltadoPendiente = false;
      resaltarBloqueVisible();
    });
  };
  // Captura: también detecta el scroll de contenedores internos del panel.
  document.addEventListener("scroll", alDesplazar, true);
  window.addEventListener("resize", alDesplazar);
  const observador = {
    disconnect() {
      document.removeEventListener("scroll", alDesplazar, true);
      window.removeEventListener("resize", alDesplazar);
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
      irABloqueOperacion(document.getElementById(punto.dataset.navBloque));
      return;
    }

    const accion = evento.target.closest("[data-nav-accion]")?.dataset.navAccion;
    if (accion === "toggle") {
      const abierto = raiz.classList.toggle("is-abierto");
      evento.target.closest("[data-nav-accion]").setAttribute("aria-expanded", String(abierto));
    } else if (accion === "arriba") {
      const inicio = formulario.closest(".operacion-form-shell") || formulario;
      inicio.scrollIntoView({ behavior: "smooth", block: "start" });
      raiz.classList.remove("is-abierto");
      fijarBloque(bloques[0].id);
    } else if (accion === "tabla") {
      fijado = null;
      tabla?.scrollIntoView({ behavior: "smooth", block: "start" });
      raiz.classList.remove("is-abierto");
    } else if (accion === "expandir") {
      const abrir = !bloques.every((bloque) => bloque.open);
      bloques.forEach((bloque) => { bloque.open = abrir; });
      actualizarEstados();
    } else if (accion === "guardar") {
      raiz.classList.remove("is-abierto");
      formulario.requestSubmit(document.getElementById("btn-guardar-operacion") || undefined);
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
    // Con un modal abierto (trazabilidad, detalle) el formulario no está a la vista.
    if (document.querySelector("dialog[open], .operacion-modal")) return;

    let destino = -1;
    const digito = /^Digit([1-9])$/.exec(evento.code || "") || /^Numpad([1-9])$/.exec(evento.code || "");
    if (digito) {
      destino = Number(digito[1]) - 1;
    } else if (evento.key === "ArrowDown" || evento.key === "ArrowUp") {
      // En un select, Alt + ↓/↑ abre la lista de opciones: se respeta.
      if (evento.target?.tagName === "SELECT") return;
      // Mientras dura el desplazamiento suave, el resaltado aún no cambió:
      // se parte del último destino si la tecla se repite enseguida.
      const reciente = Date.now() - ultimoSaltoTeclado.momento < 900;
      const activoId = [...puntos.entries()].find(([, boton]) => boton.classList.contains("is-activo"))?.[0];
      const actual = reciente
        ? ultimoSaltoTeclado.indice
        : Math.max(0, bloques.findIndex((bloque) => bloque.id === activoId));
      destino = actual + (evento.key === "ArrowDown" ? 1 : -1);
    } else {
      return;
    }

    if (destino < 0 || destino >= bloques.length) return;
    evento.preventDefault();
    ultimoSaltoTeclado = { indice: destino, momento: Date.now() };
    irABloqueOperacion(bloques[destino]);
  };
  let ultimoSaltoTeclado = { indice: 0, momento: 0 };
  document.addEventListener("click", alHacerClicFuera);
  document.addEventListener("keydown", alPresionarTecla);

  // Los datos que se cargan por código (editar, precargar) no disparan
  // eventos de input: un repaso periódico mantiene los estados al día y
  // retira el riel cuando se sale del módulo.
  const intervalo = window.setInterval(actualizarEstados, 1200);

  navegadorOperacionActual = { raiz, observador, mutaciones, intervalo, alHacerClicFuera, alPresionarTecla, fijarBloque };
  actualizarEstados();
}
