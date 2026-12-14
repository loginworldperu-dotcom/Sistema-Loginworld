const test = require("node:test");
const assert = require("node:assert/strict");
const { accionesPreliquidacion, estadoLecturaOperativa, _internals } = require("../src/services/preliquidacionWorkflowService");

test("la lectura operativa depende del usuario, la revisión y el contenido vigente", () => {
  const usuario = { _id: "preparador" };
  const operacion = { incidencias: [{ tipo: "DEMORA", descripcion: "Espera en puerto" }], observaciones: "Avisar al cliente" };
  const documento = { revision: 2, operacion, lecturas_operativas: [] };
  assert.deepEqual(estadoLecturaOperativa({ ...documento, operacion: {} }, usuario).requerida, false);
  assert.equal(estadoLecturaOperativa({ ...documento, operacion: { incidencias: operacion.incidencias } }, usuario).requerida, true);
  assert.equal(estadoLecturaOperativa({ ...documento, operacion: { observaciones: operacion.observaciones } }, usuario).requerida, true);
  const pendiente = estadoLecturaOperativa(documento, usuario);
  assert.equal(pendiente.requerida, true);
  assert.equal(pendiente.confirmada, false);
  documento.lecturas_operativas.push({ usuario: "preparador", revision: 2, huella: pendiente.huella });
  assert.equal(estadoLecturaOperativa(documento, usuario).confirmada, true);
  assert.equal(estadoLecturaOperativa(documento, { _id: "revisor" }).confirmada, false);
  assert.equal(estadoLecturaOperativa({ ...documento, revision: 3 }, usuario).confirmada, false);
  assert.equal(estadoLecturaOperativa({ ...documento, operacion: { ...operacion, observaciones: "Nota corregida" } }, usuario).confirmada, false);
});

test("sin notas ni incidencias reales no se exige abrir ni confirmar la lectura operativa", () => {
  const usuario = { _id: "preparador" };
  for (const observaciones of ["", "   ", "-", "N/A", "Sin observaciones", "ninguna", "Sin novedad.", "OK"]) {
    const lectura = estadoLecturaOperativa({ revision: 1, operacion: { observaciones, incidencias: [{ tipo: "OTRO", descripcion: "-" }] }, lecturas_operativas: [] }, usuario);
    assert.equal(lectura.requerida, false, `"${observaciones}" no debería exigir lectura`);
    assert.equal(lectura.confirmada, true);
  }
  assert.equal(estadoLecturaOperativa({ revision: 1, operacion: { observaciones: "Sin acceso por la puerta 2" }, lecturas_operativas: [] }, usuario).requerida, true);
});

test("ADMIN y DEVELOPER conservan acciones de revisión financiera", () => {
  const pendiente = { estado: "PENDIENTE", responsable: "autor", preparadores: ["editor"] };
  assert.equal(accionesPreliquidacion(pendiente, { _id: "revisor", rol: "OPERACIONES" }, false).aprobar, false);
  assert.equal(accionesPreliquidacion(pendiente, { _id: "revisor", rol: "JEFE_OPERACIONES" }, false).aprobar, false);
  assert.equal(accionesPreliquidacion(pendiente, { _id: "autor", rol: "ADMIN" }, false).aprobar, true);
  assert.equal(accionesPreliquidacion(pendiente, { _id: "editor", rol: "ADMIN" }, false).aprobar, true);
  assert.equal(accionesPreliquidacion(pendiente, { _id: "autor", rol: "ADMIN" }, false).observar, true);
  assert.equal(accionesPreliquidacion(pendiente, { _id: "autor", rol: "DEVELOPER" }, false).aprobar, true);
  assert.equal(accionesPreliquidacion(pendiente, { _id: "autor", rol: "JEFE_OPERACIONES" }, false).aprobar, false);
  assert.equal(accionesPreliquidacion(pendiente, { _id: "editor", rol: "JEFE_OPERACIONES" }, false).aprobar, false);
});

test("los documentos en revisión, aprobados y facturados no admiten edición directa", () => {
  const usuario = { _id: "usuario", rol: "ADMIN" };
  for (const estado of ["PENDIENTE", "APROBADA"]) assert.equal(accionesPreliquidacion({ estado }, usuario, false).editar, false);
  for (const estado of ["BORRADOR", "OBSERVADA"]) assert.equal(accionesPreliquidacion({ estado }, usuario, false).editar, true);
  assert.equal(accionesPreliquidacion({ estado: "APROBADA" }, usuario, true).reabrir, false);
});

test("la versión revisada es obligatoria y debe coincidir", () => {
  assert.throws(() => _internals.exigirVersion({ __v: 2 }, undefined), { status: 400 });
  assert.throws(() => _internals.exigirVersion({ __v: 2 }, 1), { status: 409 });
  assert.doesNotThrow(() => _internals.exigirVersion({ __v: 2 }, 2));
});

test("el formulario no puede inyectar aprobaciones, revisiones ni otros responsables", () => {
  const usuario = { _id: "usuario" };
  for (const datos of [{ estado: "APROBADA" }, { aprobado_por: "usuario" }, { responsable: "otro" }, { revision: 10 }]) {
    assert.throws(() => _internals.validarCampos(datos, usuario, "BORRADOR"), { status: 400 });
  }
});

test("valida importes y destinatarios de los ajustes", () => {
  const ajuste = { concepto: "Horas extra", cantidad: 2, precio_unitario: 30, naturaleza: "CARGO", aplica_cliente: true };
  assert.equal(_internals.normalizarAjustes([ajuste])[0].precio_unitario, 30);
  for (const cambio of [{ cantidad: -1 }, { precio_unitario: "no" }, { aplica_cliente: "true" }, { naturaleza: "OTRA" }]) {
    assert.throws(() => _internals.normalizarAjustes([{ ...ajuste, ...cambio }]), { status: 400 });
  }
});
