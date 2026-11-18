const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

test("el cuadro flotante muestra incidencias y nota, y bloquea la aprobación hasta leerlas", () => {
  const elementos = new Map();
  const contexto = vm.createContext({
    document: { getElementById(id) {
      if (!elementos.has(id)) elementos.set(id, { innerHTML: "", disabled: false });
      return elementos.get(id);
    } },
    esc: (valor) => String(valor).replaceAll("<", "&lt;"),
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../public/js/05-preliquidations.js"), "utf8"), contexto);
  const contenido = contexto.contenidoOperativoPreliquidacion({
    incidencias: [{ tipo: "DEMORA", descripcion: "Espera en <puerto>" }],
    observaciones: "Avisar al cliente",
  });
  assert.match(contenido, /Espera en &lt;puerto>/);
  assert.match(contenido, /Avisar al cliente/);

  vm.runInContext("revisionPreliquidacionActual = { accion: 'aprobar', documento: { lectura_operativa: { requerida: true, confirmada: false } } }", contexto);
  contexto.actualizarLecturaRevisionPreliquidacion();
  assert.equal(elementos.get("pre-revision-confirmar").disabled, true);
  vm.runInContext("revisionPreliquidacionActual.documento.lectura_operativa.confirmada = true", contexto);
  contexto.actualizarLecturaRevisionPreliquidacion();
  assert.equal(elementos.get("pre-revision-confirmar").disabled, false);
});
