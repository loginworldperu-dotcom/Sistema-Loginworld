const test = require("node:test");
const assert = require("node:assert/strict");
const { comprobarSinDerivados, cambiarArchivoCotizacion } = require("../src/services/archivoCotizacionService");
const { eliminarCotizacionCorrelacionada } = require("../src/services/cotizacionCascadeService");

function modelosCon({ operaciones = [], preliquidaciones = [], guia = null, factura = null } = {}) {
  return {
    Operacion: { distinct: async () => operaciones },
    Preliquidacion: { distinct: async () => preliquidaciones },
    GuiaRemision: { exists: () => ({ session: async () => guia }) },
    Factura: { exists: () => ({ session: async () => factura }) },
  };
}

test("permite enviar a papelera solo cuando no existen registros derivados", async () => {
  await comprobarSinDerivados("cot-1", modelosCon(), {});
  for (const dependencias of [
    { operaciones: ["op-1"] }, { preliquidaciones: ["pre-1"] },
    { guia: { _id: "guia-1" } }, { factura: { _id: "fac-1" } },
  ]) {
    await assert.rejects(comprobarSinDerivados("cot-1", modelosCon(dependencias), {}), { status: 409 });
  }
});

test("rechaza motivos vacíos, cortos o demasiado largos antes de modificar datos", async () => {
  for (const motivo of ["", "abc", " ", "x".repeat(501), {}, ["Motivo inválido"]]) {
    await assert.rejects(cambiarArchivoCotizacion({ cotizacionId: "cot-1", modelos: {}, archivar: true, motivo }), { status: 400 });
  }
});

test("el servicio heredado no puede eliminar datos en cascada", async () => {
  await assert.rejects(eliminarCotizacionCorrelacionada({}), { status: 409 });
});
