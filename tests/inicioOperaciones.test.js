const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const { _internals } = require("../src/controllers/inicioController");

function cargarInicio() {
  const contexto = vm.createContext({});
  vm.runInContext(
    fs.readFileSync(
      path.join(__dirname, "../public/js/03-home-dashboard.js"),
      "utf8"
    ),
    contexto
  );
  return contexto;
}

test("el inicio usa alcance operativo solo para los dos roles de Operaciones", () => {
  for (const rol of ["OPERACIONES", "JEFE_OPERACIONES"]) {
    assert.equal(_internals.esVistaOperativa({ usuario: { rol } }), true);
  }
  for (const rol of ["DEVELOPER", "ADMIN", "VENDEDOR", "FINANZAS", ""]) {
    assert.equal(_internals.esVistaOperativa({ usuario: { rol } }), false);
  }
});

test("Operaciones ve solo cotizaciones aceptadas y concluye al finalizar Tracking", () => {
  const contexto = cargarInicio();
  const cotizaciones = [
    {
      _id: "cot-aceptada",
      estado: "ACEPTADA",
      fechas: { carga: "2026-11-02" },
      ruta: { hora_inicio: "10:00" },
    },
    {
      _id: "cot-pendiente",
      estado: "EN_NEGOCIACION",
      fechas: { carga: "2026-11-02" },
    },
  ];
  const operaciones = [{
    _id: "op-1",
    cotizacion: "cot-aceptada",
    estado: "FINALIZADA",
    fechas: { inicio: "2026-11-02T15:00:00.000Z", fin: "2026-11-02T18:00:00.000Z" },
  }];

  const operativo = contexto.construirResumenServiciosInicio(
    cotizaciones,
    operaciones,
    [],
    [],
    "OPERACIONES"
  );
  const completo = contexto.construirResumenServiciosInicio(
    cotizaciones,
    operaciones,
    [],
    [],
    "COMPLETO"
  );

  assert.equal(operativo.length, 1);
  assert.equal(operativo[0].cotizacion._id, "cot-aceptada");
  assert.equal(operativo[0].categoria, "CONCLUIDO");
  assert.equal(operativo[0].alcance, "OPERACIONES");
  assert.equal(contexto.detalleProgramacionServicio(operativo[0]), "Fase de operaciones completada");
  assert.equal(
    contexto.textoSeguimientoServicioInicio(operaciones[0], null, null, "OPERACIONES"),
    "Operación completada"
  );

  assert.equal(completo.length, 1);
  assert.equal(completo[0].categoria, "POR_ATENDER");
});

test("los períodos del inicio filtran por día, semana y mes calendario", () => {
  const contexto = cargarInicio();
  const referencia = new Date(2026, 10, 18, 12);

  assert.equal(contexto.coincidePeriodoServicioInicio("2026-11-18", "DIA", referencia), true);
  assert.equal(contexto.coincidePeriodoServicioInicio("2026-11-17", "DIA", referencia), false);
  assert.equal(contexto.coincidePeriodoServicioInicio("2026-11-16", "SEMANA", referencia), true);
  assert.equal(contexto.coincidePeriodoServicioInicio("2026-11-22", "SEMANA", referencia), true);
  assert.equal(contexto.coincidePeriodoServicioInicio("2026-11-23", "SEMANA", referencia), false);
  assert.equal(contexto.coincidePeriodoServicioInicio("2026-11-02", "MES", referencia), true);
  assert.equal(contexto.coincidePeriodoServicioInicio("2026-10-31", "MES", referencia), false);
  assert.equal(contexto.coincidePeriodoServicioInicio("", "TODOS", referencia), true);
  assert.equal(contexto.coincidePeriodoServicioInicio("", "MES", referencia), false);
});

test("la agenda agrupa por fecha de inicio, de la más antigua a la más reciente", () => {
  const contexto = cargarInicio();
  const servicio = (os, fecha) => ({ cotizacion: { numero_orden_servicio: os }, fecha });
  const grupos = contexto.agruparServiciosPorFechaInicio([
    servicio("OS-3", { clave: "2026-11-19", orden: new Date(2026, 10, 19, 8).getTime() }),
    servicio("OS-SIN", { clave: "", etiqueta: "Por definir" }),
    servicio("OS-2", { clave: "2026-11-18", orden: new Date(2026, 10, 18, 15).getTime() }),
    servicio("OS-1", { clave: "2026-11-18", orden: new Date(2026, 10, 18, 9).getTime() }),
  ]);

  assert.deepEqual(
    JSON.parse(JSON.stringify(
      grupos.map((grupo) => [grupo.clave, grupo.servicios.map((s) => s.cotizacion.numero_orden_servicio)])
    )),
    [
      ["2026-11-18", ["OS-1", "OS-2"]],
      ["2026-11-19", ["OS-3"]],
      ["", ["OS-SIN"]],
    ]
  );

  const dia = contexto.etiquetaDiaAgendaInicio("2026-11-18");
  assert.equal(dia.numero, "18");
  assert.equal(dia.dia, "miércoles");
  assert.equal(contexto.etiquetaDiaAgendaInicio("").dia, "Fecha por definir");
});

test("el filtro de calendario muestra solo los servicios de la fecha elegida", () => {
  const fuente = fs.readFileSync(
    path.join(__dirname, "../public/js/03-home-dashboard.js"),
    "utf8"
  );
  assert.match(fuente, /id="home-services-date-filter"\s+type="date"/);
  assert.doesNotMatch(fuente, /Programación por días/);

  const elementos = {
    "home-services-body": { innerHTML: "" },
    "home-services-status-filter": { value: "TODOS" },
    "home-services-period-filter": { value: "TODOS" },
    "home-services-client-filter": { value: "TODOS" },
    "home-services-search": { value: "" },
    "home-services-date-filter": {
      value: "2026-11-18",
      classList: { toggle() {} },
    },
    "home-services-results": { textContent: "" },
  };
  const contexto = vm.createContext({
    document: {
      getElementById: (id) => elementos[id] || null,
      querySelectorAll: () => [],
    },
    normalizarTextoCotizacion: (texto) => String(texto).toLowerCase(),
    esc: (texto) => String(texto ?? ""),
  });
  vm.runInContext(
    `var resumenServiciosInicioCache = [];\n${fuente}`,
    contexto
  );
  const servicio = (id, clave) => ({
    categoria: "PROXIMO",
    fecha: { clave, orden: 0, etiqueta: clave },
    cotizacion: { _id: id, numero_orden_servicio: id, cliente: {} },
  });
  vm.runInContext(
    "resumenServiciosInicioCache = servicios;",
    Object.assign(contexto, {
      servicios: [
        servicio("LWD0001", "2026-11-18"),
        servicio("LWD0002", "2026-11-19"),
      ],
    })
  );

  contexto.renderTablaResumenServiciosInicio();

  assert.equal(elementos["home-services-results"].textContent, "1 de 2 servicios");
  assert.match(elementos["home-services-body"].innerHTML, /LWD0001/);
  assert.doesNotMatch(elementos["home-services-body"].innerHTML, /LWD0002/);
});
