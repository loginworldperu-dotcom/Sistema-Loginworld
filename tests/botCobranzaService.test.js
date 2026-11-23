const test = require("node:test");
const assert = require("node:assert/strict");
process.env.AUTH_TOKEN_SECRET = process.env.AUTH_TOKEN_SECRET || "x".repeat(64);
const bot = require("../src/services/botCobranzaService");

const cuentas = [
  { ruc: "20111111111", cliente: "ALFA SAC", factura: "F001-1", saldo: 500, estado: "VENCIDA", estado_etiqueta: "Vencida", dias_para_vencer: -12, fecha_emision: "2026-10-01", fecha_vencimiento: "2026-10-31" },
  { ruc: "20111111111", cliente: "ALFA SAC", factura: "F001-2", saldo: 300, estado: "VIGENTE", estado_etiqueta: "Vigente", dias_para_vencer: 20, fecha_emision: "2026-11-01", fecha_vencimiento: "2026-12-10" },
  { ruc: "20222222222", cliente: "BETA <SRL>", factura: "F001-3", saldo: 100, estado: "VENCE_HOY", estado_etiqueta: "Vence hoy", dias_para_vencer: 0, fecha_emision: "2026-11-01", fecha_vencimiento: "2026-11-21" },
  { ruc: "20333333333", cliente: "PAGADA SA", factura: "F001-4", saldo: 0, estado: "PAGADA", estado_etiqueta: "Pagada" },
];

test("agrupa cuentas con saldo por cliente y marca las que cumplen el criterio", () => {
  const grupos = bot.agruparPorCliente(cuentas, ["VENCIDA"]);
  assert.equal(grupos.length, 2);
  const alfa = grupos.find((g) => g.ruc === "20111111111");
  assert.equal(alfa.saldo_total, 800);
  assert.equal(alfa.saldo_objetivo, 500);
  assert.equal(alfa.estado_critico, "VENCIDA");
  assert.equal(alfa.cumple_criterio, true);
  assert.equal(grupos.find((g) => g.ruc === "20222222222").cumple_criterio, false);
});

test("construye el correo con variables, tabla de facturas y escapa HTML", () => {
  const [, beta] = bot.agruparPorCliente(cuentas, ["VENCIDA", "VENCE_HOY"]).sort((a, b) => a.ruc.localeCompare(b.ruc));
  const correo = bot.construirCorreo(beta, { asunto: "Pago pendiente {cliente} ({cantidad_facturas})", mensaje: "Hola {cliente}\n{facturas}\nTotal {saldo_total} {desconocida}", remitente: { nombre: "Cobranzas" } });
  assert.equal(correo.asunto, "Pago pendiente BETA <SRL> (1)");
  assert.match(correo.texto, /F001-3/);
  assert.match(correo.texto, /\{desconocida\}/);
  assert.match(correo.html, /BETA &lt;SRL&gt;/);
  assert.match(correo.html, /<table/);
  assert.doesNotMatch(correo.html, /<SRL>/);
});

test("usa el mensaje predeterminado si no hay plantilla", () => {
  const [alfa] = bot.agruparPorCliente(cuentas, ["VENCIDA"]);
  const correo = bot.construirCorreo(alfa, { remitente: { nombre: "Área de cobranzas" } });
  assert.match(correo.texto, /Estimados ALFA SAC/);
  assert.match(correo.texto, /F001-1/);
  assert.doesNotMatch(correo.texto, /F001-2/, "solo incluye las facturas en los estados objetivo");
});

test("tocaEjecutar respeta activo, hora, día y ejecución diaria única", () => {
  const sabado10am = new Date("2026-11-21T15:00:00Z"); // 10:00 en Lima, sábado
  const base = { activo: true, hora_envio: "09:00", dias_semana: [6], ultima_ejecucion_fecha: "" };
  assert.equal(bot.tocaEjecutar(base, sabado10am), true);
  assert.equal(bot.tocaEjecutar({ ...base, activo: false }, sabado10am), false);
  assert.equal(bot.tocaEjecutar({ ...base, hora_envio: "11:00" }, sabado10am), false);
  assert.equal(bot.tocaEjecutar({ ...base, dias_semana: [1, 2, 3, 4, 5] }, sabado10am), false);
  assert.equal(bot.tocaEjecutar({ ...base, ultima_ejecucion_fecha: "2026-11-21" }, sabado10am), false);
});

test("puedeReenviar aplica la frecuencia mínima en días", () => {
  const ahora = new Date("2026-11-21T15:00:00Z");
  assert.equal(bot.puedeReenviar(null, 7, ahora), true);
  assert.equal(bot.puedeReenviar(new Date("2026-11-18T15:00:00Z"), 7, ahora), false);
  assert.equal(bot.puedeReenviar(new Date("2026-11-14T15:00:00Z"), 7, ahora), true);
});

test("valida listas de correos y detecta errores de escritura", () => {
  assert.deepEqual(bot.listaCorreos("A@x.com, b@y.pe; a@x.com"), ["a@x.com", "b@y.pe"]);
  assert.throws(() => bot.listaCorreos("no-es-correo"), /mal escrito/);
  assert.throws(() => bot.listaCorreos("imatador12elrey@gmai..com"), /mal escrito/);
  assert.throws(() => bot.listaCorreos("juan@gmai.com"), /juan@gmail\.com/);
  assert.equal(bot.errorCorreo("cobranzas@empresa.com.pe"), "");
});

test("detecta el servidor de correo por dominio o registros MX", async () => {
  assert.equal((await bot.detectarServidor("a@gmail.com")).host, "smtp.gmail.com");
  assert.equal((await bot.detectarServidor("a@hotmail.com")).host, "smtp.office365.com");
  const mx = (registros) => async () => registros.map((exchange) => ({ exchange, priority: 1 }));
  assert.equal((await bot.detectarServidor("a@loginworld.pe", mx(["aspmx.l.google.com"]))).host, "smtp.gmail.com");
  assert.equal((await bot.detectarServidor("a@loginworld.pe", mx(["loginworld-pe.mail.protection.outlook.com"]))).host, "smtp.office365.com");
  const generico = await bot.detectarServidor("a@loginworld.pe", async () => { throw new Error("sin MX"); });
  assert.deepEqual([generico.host, generico.puerto], ["smtp.loginworld.pe", 587]);
});

test("traduce errores del servidor a mensajes claros y cifra la contraseña", () => {
  assert.match(bot.traducirError({ code: "EAUTH", responseCode: 535 }), /contraseña de aplicación/);
  assert.match(bot.traducirError({ code: "ETIMEDOUT" }), /No se pudo conectar/);
  assert.match(bot.traducirError({ code: "EENVELOPE" }), /dirección de destino/);
  const cifrada = bot.cifrar("abcd efgh");
  assert.notEqual(cifrada, "abcd efgh");
  assert.equal(bot.descifrar(cifrada), "abcd efgh");
  assert.equal(bot.descifrar("basura"), "");
});

test("la conexión de correo se lee de variables de entorno", () => {
  assert.equal(bot.conexionCorreo({}).listo, false);
  const gmail = bot.conexionCorreo({ SMTP_USER: "cobranzas@empresa.com", SMTP_PASS: "x" });
  assert.deepEqual([gmail.host, gmail.puerto, gmail.seguro, gmail.listo], ["smtp.gmail.com", 465, true, true]);
  const outlook = bot.conexionCorreo({ SMTP_HOST: "smtp.office365.com", SMTP_PORT: "587", SMTP_USER: "a@b.com", SMTP_PASS: "x" });
  assert.equal(outlook.seguro, false);
  assert.equal(bot.conexionCorreo({ SMTP_PORT: "587", SMTP_SECURE: "true" }).seguro, true);
});
