const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const mongoose = require("mongoose");
const Almacen = require("../src/models/almacenModel");
const Operacion = require("../src/models/operacionModel");
const Cotizacion = require("../src/models/cotizacionModel");
const { _internals: operacionInternals } = require("../src/controllers/operacionController");

function cargarVista(archivo, contexto) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../public/js", archivo), "utf8"), contexto);
}

test("un almacén requiere nombre y ubicación", async () => {
  await assert.rejects(new Almacen({ nombre: "Central" }).validate());
  await new Almacen({ nombre: "Central", ubicacion: "Callao" }).validate();
});

test("el trayecto se registra solo en Operaciones", () => {
  const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");
  const operaciones = fs.readFileSync(path.join(__dirname, "../public/js/17-operations-view.js"), "utf8");
  const datosCotizacion = fs.readFileSync(path.join(__dirname, "../public/js/12-quote-calculation-and-data.js"), "utf8");

  assert.doesNotMatch(html, /cotizacion-section--trayecto/);
  assert.doesNotMatch(html, /id="cot_inicio"/);
  assert.match(operaciones, /id="op_trayecto_inicio"/);
  assert.match(operaciones, /id="op_trayecto_final"/);
  assert.match(operaciones, /id="op_trayecto_devolucion"/);
  assert.doesNotMatch(datosCotizacion, /ruta:\s*\{/);
});

test("pago proveedor es opcional al cotizar y acepta crédito o contado", () => {
  assert.deepEqual(Cotizacion.schema.path("pago_proveedor").enumValues, ["", "CONTADO", "CREDITO"]);
  assert.equal(new Cotizacion().pago_proveedor, "");
});

test("Operaciones exige el proveedor, mientras pago proveedor permanece opcional", () => {
  assert.deepEqual(operacionInternals.faltantesParaIniciarOperacion({}), ["proveedor"]);
  assert.deepEqual(operacionInternals.faltantesParaIniciarOperacion({ proveedor_sugerido: "p-1" }), []);
});

test("los seis botones abren el registro de horas en una ventana flotante", () => {
  const botones = ["VACIO_RECOJO", "PUERTO_RECOJO", "CLIENTE_RECOJO", "CLIENTE_DESCARGA", "PUERTO_DESCARGA", "VACIO_DEVOLUCION"]
    .map((clave) => ({ dataset: { etapaBoton: clave }, classList: { toggle() {} }, setAttribute() {} }));
  const paneles = botones.map((boton) => ({ dataset: { etapaPanel: boton.dataset.etapaBoton }, hidden: false }));
  const campo = { value: "VACIO_RECOJO" };
  const titulo = { textContent: "" };
  const dialogo = { open: false, showModal() { this.open = true; }, close() { this.open = false; } };
  const contexto = { document: {
    getElementById: (id) => id === "op_trazabilidad_dialogo" ? dialogo : id === "op_trazabilidad_dialogo_titulo" ? titulo : campo,
    querySelectorAll: (selector) => selector === "[data-etapa-boton]" ? botones : paneles,
  } };
  cargarVista("16-operations-config.js", contexto);
  const html = contexto.renderTrazabilidadOperacion();
  assert.equal((html.match(/aria-haspopup="dialog"/g) || []).length, 6);
  assert.equal((html.match(/>REGISTRAR HORAS<\/button>/g) || []).length, 6);
  assert.ok(html.indexOf("</details>") < html.indexOf('<dialog id="op_trazabilidad_dialogo"'));
  assert.match(html, /RECOJO EN PUERTO O ALMACÉN/);
  assert.match(html, /DEVOLUCIÓN DE VACÍO/);
  contexto.abrirEtapaTrazabilidadOperacion("PUERTO_DESCARGA");
  assert.equal(campo.value, "PUERTO_DESCARGA");
  assert.equal(dialogo.open, true);
  assert.equal(titulo.textContent, "DESCARGA EN PUERTO O ALMACÉN");
  assert.equal(paneles.filter((panel) => !panel.hidden).length, 1);
  assert.equal(paneles[4].hidden, false);
  contexto.cerrarEtapaTrazabilidadOperacion();
  assert.equal(dialogo.open, false);
  assert.equal(contexto.etapaTrazabilidadGuardada({ ruta_tipo: "CLIENTE", cliente_descarga_punto: "Cliente" }), "CLIENTE_DESCARGA");
});

test("el módulo resume únicamente las horas guardadas", () => {
  const cuadros = new Map();
  const contexto = {
    document: { getElementById: (id) => {
      if (!cuadros.has(id)) cuadros.set(id, { innerHTML: "" });
      return cuadros.get(id);
    } },
    esc: (valor) => valor,
  };
  cargarVista("16-operations-config.js", contexto);
  contexto.mostrarResumenHorasTrazabilidad({
    vacio_h_llegada: "08:30",
    puerto_descarga_h_salida: "15:45",
  });
  const resumen = cuadros.get("op_resumen_horas").innerHTML;
  assert.match(resumen, /RECOJO CONTENEDOR VACÍO/);
  assert.match(resumen, /08:30/);
  assert.match(resumen, /DESCARGA EN PUERTO O ALMACÉN/);
  assert.match(resumen, /15:45/);
  assert.doesNotMatch(resumen, /RECOJO EN CLIENTE/);
});

test("Control operativo muestra y prepara los documentos BL y BK", () => {
  const contexto = {};
  cargarVista("16-operations-config.js", contexto);

  const html = contexto.renderDocumentosOperacion();

  assert.match(html, /id="op_documentos_documento_bl"/);
  assert.match(html, /Documento BL/);
  assert.match(html, /id="op_documentos_documento_bk"/);
  assert.match(html, /Documento BK/);
});

test("registrar horas guarda la operación y conserva el formulario abierto", async () => {
  const campos = new Map();
  const campo = (id) => {
    if (!campos.has(id)) campos.set(id, { value: "", disabled: false, textContent: "", style: {} });
    return campos.get(id);
  };
  const llamadas = [];
  const resúmenes = [];
  const contexto = {
    usuarioActual: { id: "usuario-1" },
    operacionEditandoId: null,
    document: { getElementById: campo },
    api: async (url, opciones) => {
      llamadas.push({ url, opciones });
      return { operacion: { _id: "operacion-1", trazabilidad: { vacio_h_cita: "08:00" } } };
    },
    cargarTablaOperaciones: async () => {},
    mostrarResumenHorasTrazabilidad: (datos) => resúmenes.push(datos),
    alert: () => { throw new Error("No debía aparecer una alerta"); },
  };
  cargarVista("18-operations-workflows.js", contexto);
  contexto.construirDatosOperacion = () => ({
    cotizacion: "LWD0001", proveedor: "proveedor-1", fechas: { inicio: "2026-11-18T08:00" },
    trazabilidad: { vacio_h_cita: "08:00" },
  });
  const resultado = await contexto.guardarOperacion({ preventDefault() {} }, { mantenerFormulario: true, silencioso: true });
  assert.equal(resultado.operacion._id, "operacion-1");
  assert.equal(llamadas[0].url, "/api/operaciones");
  assert.equal(JSON.parse(llamadas[0].opciones.body).trazabilidad.vacio_h_cita, "08:00");
  assert.equal(contexto.operacionEditandoId, "operacion-1");
  assert.equal(campo("op_orden_servicio").disabled, true);
  assert.equal(resúmenes[0].vacio_h_cita, "08:00");
});

test("la operación guarda la etapa elegida y la factura manual del cliente", async () => {
  const id = new mongoose.Types.ObjectId();
  const operacion = new Operacion({
    cotizacion: id,
    proveedor: new mongoose.Types.ObjectId(),
    responsable: new mongoose.Types.ObjectId(),
    trazabilidad: { etapa_activa: "VACIO_DEVOLUCION", vacio_punto: "Depósito", devolucion_vacio_h_inicio_descarga: "10:30" },
    documentos: {
      factura_cliente: "F001-123",
      documento_bl: "BL-456",
      documento_bk: "BK-789",
    },
  });
  await operacion.validate();
  assert.equal(operacion.toObject().trazabilidad.etapa_activa, "VACIO_DEVOLUCION");
  assert.equal(operacion.toObject().trazabilidad.devolucion_vacio_h_inicio_descarga, "10:30");
  assert.equal(operacion.toObject().documentos.factura_cliente, "F001-123");
  assert.equal(operacion.toObject().documentos.documento_bl, "BL-456");
  assert.equal(operacion.toObject().documentos.documento_bk, "BK-789");
});

test("la carga de Operaciones usa su propio catálogo de cotizaciones aceptadas", async () => {
  const llamadas = [];
  const campos = new Map([
    ["op_orden_servicio", { innerHTML: "", onchange: null }],
    ["op_proveedor", { innerHTML: "", onchange: null }],
    ["op_cotizaciones_pendientes", { innerHTML: "", hidden: true }],
  ]);
  const respuestas = {
    "/api/operaciones/cotizaciones-disponibles": [{
      _id: "cot-1",
      estado: "ACEPTADA",
      numero_orden_servicio: "LWD0001",
      cliente: { razon_social: "Cliente" },
      proveedor_sugerido: { _id: "proveedor-1", razon_social: "Proveedor" },
      pago_proveedor: "",
    }],
    "/api/entidades?tipo=PROVEEDOR": [],
    "/api/operaciones": [],
    "/api/entidades?tipo=SUBPROVEEDOR": [],
    "/api/conductores": [],
    "/api/unidades": [],
  };
  const contexto = {
    cotizacionesOperacionCache: [],
    proveedoresOperacionCache: [],
    subproveedoresCache: [],
    conductoresCache: [],
    unidadesCache: [],
    proveedorCatalogosOperacionActivoId: "",
    operacionEditandoId: null,
    document: { getElementById: (id) => campos.get(id) || null },
    api: async (url) => {
      llamadas.push(url);
      return respuestas[url];
    },
    renderCatalogosOperacion() {},
    esc: (valor) => String(valor),
    alert: (mensaje) => { throw new Error(mensaje); },
  };

  cargarVista("17-operations-view.js", contexto);
  await contexto.cargarDatosInicialesOperacion();

  assert.ok(llamadas.includes("/api/operaciones/cotizaciones-disponibles"));
  assert.ok(!llamadas.includes("/api/cotizaciones"));
  assert.match(campos.get("op_orden_servicio").innerHTML, /LWD0001/);
  assert.equal(campos.get("op_cotizaciones_pendientes").hidden, false);
  assert.match(campos.get("op_cotizaciones_pendientes").innerHTML, /Falta pago proveedor/);
});
