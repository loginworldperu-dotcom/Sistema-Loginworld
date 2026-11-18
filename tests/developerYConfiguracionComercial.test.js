const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { _internals } = require("../src/controllers/cotizacionController");

test("el backend fuerza IGV de 18% aunque el cliente envíe otro valor", () => {
  const valores = _internals.calcularValores({
    cliente: { subtotal: 100, igv_porcentaje: 0 },
    proveedor: { subtotal: 50, igv_porcentaje: 99 },
    comision_venta: 0,
  });

  assert.equal(valores.cliente.igv_porcentaje, 18);
  assert.equal(valores.cliente.igv_monto, 18);
  assert.equal(valores.proveedor.igv_porcentaje, 18);
  assert.equal(valores.proveedor.igv_monto, 9);
});

test("la interfaz bloquea IGV y abre cotizaciones para Medallith", () => {
  const raiz = path.join(__dirname, "..", "public");
  const html = fs.readFileSync(path.join(raiz, "index.html"), "utf8");
  const navegacion = fs.readFileSync(path.join(raiz, "js", "01-auth-navigation.js"), "utf8");

  assert.match(html, /id="cot_cli_igv_pct"[\s\S]*?value="18"[\s\S]*?readonly/);
  assert.match(html, /id="cot_prov_igv_pct"[\s\S]*?value="18"[\s\S]*?readonly/);
  assert.match(navegacion, /ventas@loginworldperu\.com/);
  assert.match(navegacion, /\? "cotizaciones"/);
});

test("Mantenimiento y Eliminación provisional son exclusivos de Developer", () => {
  const raiz = path.join(__dirname, "..");
  const base = fs.readFileSync(path.join(raiz, "public", "js", "00-core-validation.js"), "utf8");
  const provisional = fs.readFileSync(path.join(raiz, "provisional", "index.js"), "utf8");

  assert.match(base, /mantenimiento: "HERRAMIENTAS_DEVELOPER"/);
  assert.match(provisional, /rol!==['"]DEVELOPER['"]/);
});
