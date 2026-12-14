/* =========================================================
   CONTADOR VISUAL DE REGISTROS EN TABLAS
   Muestra, junto al título de cada tabla, cuántos registros
   tiene. Es solo visual: no modifica datos ni llamadas a la API.
   ========================================================= */

(function iniciarContadoresDeTablas() {
  const SELECTOR_TITULO = "h2, h3, h4, h5, .maestro-listado__title, .history-card__title, summary > span";
  const TEXTO_CARGA = /cargando|actualizando/i;
  const contadorPorTabla = new WeakMap();
  let programado = false;

  function esFilaDeDatos(fila) {
    if (fila.hidden || fila.style.display === "none") return false;
    const celdas = fila.cells;
    // Filas de estado ("Cargando...", "No hay registros", errores) usan una sola celda con colspan.
    return !(celdas.length === 1 && celdas[0].colSpan > 1);
  }

  function estaCargando(tbody) {
    const filas = tbody.rows;
    return filas.length === 1 && filas[0].cells.length === 1 && TEXTO_CARGA.test(filas[0].textContent);
  }

  function buscarTitulo(tabla) {
    let nodo = tabla.parentElement;
    while (nodo && nodo !== document.body && nodo.id !== "area") {
      if (nodo.querySelectorAll("table").length > 1) return null;
      const candidatos = [...nodo.querySelectorAll(SELECTOR_TITULO)].filter(
        (titulo) =>
          !tabla.contains(titulo) &&
          titulo.compareDocumentPosition(tabla) & Node.DOCUMENT_POSITION_FOLLOWING
      );
      if (candidatos.length) return candidatos[candidatos.length - 1];
      nodo = nodo.parentElement;
    }
    return null;
  }

  function actualizarTabla(tabla) {
    const tbody = tabla.tBodies[0];
    if (!tbody) return;

    let contador = contadorPorTabla.get(tabla);
    if (!contador || !contador.isConnected) {
      const titulo = buscarTitulo(tabla);
      if (!titulo) return;
      contador = titulo.querySelector(":scope > .tabla-contador");
      if (!contador) {
        contador = document.createElement("span");
        contador.className = "tabla-contador";
        titulo.append(contador);
      }
      contadorPorTabla.set(tabla, contador);
    }

    if (estaCargando(tbody)) {
      contador.hidden = true;
      return;
    }

    const total = [...tbody.rows].filter(esFilaDeDatos).length;
    const texto = String(total);
    if (contador.textContent !== texto) contador.textContent = texto;
    const etiqueta = `${total} ${total === 1 ? "registro" : "registros"}`;
    if (contador.title !== etiqueta) {
      contador.title = etiqueta;
      contador.setAttribute("aria-label", etiqueta);
    }
    contador.hidden = false;
  }

  function actualizarTodas() {
    programado = false;
    document.querySelectorAll("table").forEach(actualizarTabla);
  }

  function programar() {
    if (programado) return;
    programado = true;
    requestAnimationFrame(actualizarTodas);
  }

  const observador = new MutationObserver((mutaciones) => {
    const relevante = mutaciones.some((m) => {
      const objetivo = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      return objetivo && !objetivo.closest(".tabla-contador");
    });
    if (relevante) programar();
  });

  function arrancar() {
    observador.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style", "hidden"],
    });
    programar();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", arrancar);
  } else {
    arrancar();
  }
})();
