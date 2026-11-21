const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const mongoose = require("mongoose");
const Alerta = require("../src/models/alertaModel");
const {
  resolverAlertaPorOperacion,
  sincronizarAlertaCotizacion,
} = require("../src/services/alertaService");

function consulta(resultado, sesiones) {
  return {
    session(sesion) {
      sesiones.push(sesion);
      return this;
    },
    then(resolver) {
      resolver(resultado);
    },
  };
}

function modelosFalsos({ existeOperacion = false } = {}) {
  const actualizaciones = [];
  const sesiones = [];
  return {
    actualizaciones,
    sesiones,
    modelos: {
      Alerta: {
        updateOne(filtro, cambio, opciones) {
          actualizaciones.push({ filtro, cambio, opciones });
          return consulta({ acknowledged: true }, sesiones);
        },
      },
      Operacion: {
        exists() {
          return consulta(existeOperacion ? { _id: "operacion-1" } : null, sesiones);
        },
      },
    },
  };
}

test("el modelo de alerta valida destinatarios y conserva una lectura por usuario", async () => {
  const alerta = new Alerta({
    tipo: "COTIZACION_ACEPTADA",
    cotizacion: new mongoose.Types.ObjectId(),
    titulo: "Nueva cotización aceptada",
    mensaje: "LWD0001 está lista para iniciar la fase de Operaciones.",
    leida_por: [{ usuario: new mongoose.Types.ObjectId() }],
  });

  await alerta.validate();
  assert.deepEqual(alerta.destinatarios_roles, [
    "DEVELOPER",
    "ADMIN",
    "JEFE_OPERACIONES",
    "OPERACIONES",
  ]);
  assert.equal(alerta.activa, true);
  assert.ok(alerta.leida_por[0].fecha instanceof Date);
});

test("aceptar una cotización crea la alerta y guardarla otra vez no borra lecturas", async () => {
  const base = modelosFalsos();
  const cotizacion = {
    _id: new mongoose.Types.ObjectId(),
    estado: "ACEPTADA",
    numero_orden_servicio: "LWD0042",
  };

  await sincronizarAlertaCotizacion({
    anterior: { estado: "EN_NEGOCIACION" },
    posterior: cotizacion,
    usuarioId: new mongoose.Types.ObjectId(),
    session: "sesion-1",
    modelos: base.modelos,
  });

  assert.equal(base.actualizaciones.length, 1);
  assert.equal(base.actualizaciones[0].opciones.upsert, true);
  assert.equal(base.actualizaciones[0].cambio.$set.activa, true);
  assert.deepEqual(base.actualizaciones[0].cambio.$set.leida_por, []);
  assert.match(base.actualizaciones[0].cambio.$set.mensaje, /LWD0042/);

  const repetida = modelosFalsos();
  await sincronizarAlertaCotizacion({
    anterior: { estado: "ACEPTADA" },
    posterior: cotizacion,
    modelos: repetida.modelos,
  });
  assert.ok(repetida.actualizaciones[0].cambio.$setOnInsert);
  assert.equal(repetida.actualizaciones[0].cambio.$set, undefined);
});

test("la alerta deja de estar activa si cambia el estado o se crea la operación", async () => {
  const rechazada = modelosFalsos();
  await sincronizarAlertaCotizacion({
    anterior: { estado: "ACEPTADA" },
    posterior: {
      _id: new mongoose.Types.ObjectId(),
      estado: "RECHAZADA",
    },
    modelos: rechazada.modelos,
  });
  assert.deepEqual(rechazada.actualizaciones[0].cambio, {
    $set: { activa: false },
  });

  const resuelta = modelosFalsos();
  await resolverAlertaPorOperacion({
    cotizacionId: new mongoose.Types.ObjectId(),
    modelos: resuelta.modelos,
  });
  assert.deepEqual(resuelta.actualizaciones[0].cambio, {
    $set: { activa: false },
  });

  const yaIniciada = modelosFalsos({ existeOperacion: true });
  await sincronizarAlertaCotizacion({
    anterior: { estado: "EN_NEGOCIACION" },
    posterior: {
      _id: new mongoose.Types.ObjectId(),
      estado: "ACEPTADA",
    },
    modelos: yaIniciada.modelos,
  });
  assert.deepEqual(yaIniciada.actualizaciones[0].cambio, {
    $set: { activa: false },
  });
});

test("la interfaz incorpora contador, panel y acceso accionable desde Tracking", () => {
  const raiz = path.join(__dirname, "..");
  const html = fs.readFileSync(path.join(raiz, "public/index.html"), "utf8");
  const navegacion = fs.readFileSync(
    path.join(raiz, "public/js/01-auth-navigation.js"),
    "utf8"
  );
  const operaciones = fs.readFileSync(
    path.join(raiz, "public/js/17-operations-view.js"),
    "utf8"
  );
  const alertas = fs.readFileSync(
    path.join(raiz, "public/js/25-operations-alerts.js"),
    "utf8"
  );
  const auditoria = fs.readFileSync(
    path.join(raiz, "src/services/auditoriaService.js"),
    "utf8"
  );

  assert.match(html, /25-operations-alerts\.js/);
  assert.match(navegacion, /id="contador-alertas-operaciones"/);
  assert.doesNotMatch(operaciones, /id="alertas-operaciones-modulo"/);
  assert.match(operaciones, /TRACKING DE LA OPERACIÓN/);
  assert.doesNotMatch(operaciones, /operacion-flujo/);
  assert.doesNotMatch(html, /<h1>Registro de cotización<\/h1>/);
  assert.doesNotMatch(html, /cotizacion-flujo/);
  assert.match(alertas, /\/api\/alertas/);
  assert.match(alertas, /mostrarModulo\("operaciones"\)/);
  assert.match(alertas, /op_orden_servicio/);
  assert.match(alertas, /reproducirSonidoAlertaOperaciones/);
  assert.match(alertas, /loginworld_sonido_alertas/);
  assert.match(auditoria, /sincronizarAlertaCotizacion/);
  assert.match(auditoria, /resolverAlertaPorOperacion/);
});

test("el sonido se reproduce una sola vez por evento nuevo y respeta el silencio", () => {
  const memoriaLocal = new Map();
  const memoriaSesion = new Map();
  let tonos = 0;
  class AudioContextFalso {
    constructor() {
      this.state = "running";
      this.currentTime = 1;
      this.destination = {};
    }
    createOscillator() {
      return {
        frequency: { setValueAtTime() {} },
        connect() {},
        start() { tonos += 1; },
        stop() {},
      };
    }
    createGain() {
      return {
        gain: {
          setValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect() {},
      };
    }
    async resume() {
      this.state = "running";
    }
  }
  const almacenamiento = (memoria) => ({
    getItem: (clave) => memoria.get(clave) ?? null,
    setItem: (clave, valor) => memoria.set(clave, String(valor)),
  });
  const contexto = {
    usuarioActual: { id: "jefe-1", rol: "JEFE_OPERACIONES" },
    localStorage: almacenamiento(memoriaLocal),
    sessionStorage: almacenamiento(memoriaSesion),
    window: { AudioContext: AudioContextFalso },
    document: { addEventListener() {}, getElementById() { return null; } },
    Intl,
    Date,
    Set,
    JSON,
    String,
    Array,
  };
  const codigo = fs.readFileSync(
    path.join(__dirname, "../public/js/25-operations-alerts.js"),
    "utf8"
  );
  vm.runInNewContext(codigo, contexto);

  const alerta = {
    _id: "alerta-1",
    fecha_evento: "2026-11-02T10:00:00.000Z",
    leida: false,
  };
  assert.equal(contexto.registrarAlertasOperacionesParaSonido([alerta]), 1);
  contexto.reproducirSonidoAlertaOperaciones();
  assert.equal(tonos, 2);
  assert.equal(contexto.registrarAlertasOperacionesParaSonido([alerta]), 0);

  memoriaLocal.set("loginworld_sonido_alertas", "silenciado");
  contexto.reproducirSonidoAlertaOperaciones();
  assert.equal(tonos, 2);
});
