const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("JEFE_OPERACIONES no visualiza ni abre los módulos de registros", () => {
  const raiz = path.join(__dirname, "..", "public", "js");
  const base = fs.readFileSync(path.join(raiz, "00-core-validation.js"), "utf8");
  const navegacion = fs.readFileSync(path.join(raiz, "01-auth-navigation.js"), "utf8");

  assert.match(base, /usuarioActual\?\.rol === "JEFE_OPERACIONES"[\s\S]*?\["entidades", "tabla-registros"\]/);
  assert.match(navegacion, /usuario\.rol === "JEFE_OPERACIONES"[\s\S]*?submenu-registros/);
});

test("Ver expediente representa todos los bloques de la operación", () => {
  const archivo = fs.readFileSync(
    path.join(__dirname, "..", "public", "js", "20-services.js"),
    "utf8"
  );

  for (const bloque of [
    "Datos heredados de la cotización",
    "Conductor",
    "Unidad",
    "Fechas",
    "Trazabilidad y horas de Tracking",
    "Documentos operativos",
    "Facturación registrada en Operaciones",
    "Incidencias",
    "Observaciones",
  ]) {
    assert.match(archivo, new RegExp(bloque));
  }
  assert.match(archivo, /s\.operacion_detalle/);
});

test("Ver expediente se abre en una ventana superpuesta con secciones", () => {
  const archivo = fs.readFileSync(path.join(__dirname, "..", "public", "js", "20-services.js"), "utf8");
  assert.match(archivo, /<dialog id="servicio-expediente"/);
  assert.match(archivo, /dialogo\.showModal\(\)/);
  for (const seccion of ["Cotización", "Guía de transportista", "Factura"]) {
    assert.match(archivo, new RegExp(`nombre: "${seccion}"`));
  }
  assert.match(archivo, /role="tablist"/);
  assert.match(archivo, /s\.secciones/);
  assert.match(archivo, /sec\.id !== "guia" \|\| s\.secciones\?\.guias_transportista\?\.permitido/);
});
