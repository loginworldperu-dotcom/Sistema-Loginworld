// Bot de cobranza: arma y envía recordatorios por correo a los clientes que
// mantienen facturas con saldo pendiente (misma fuente que Finanzas → Cobros).
const crypto = require("node:crypto");
const { BotCobranzaConfig, EnvioCobranza, CORREO } = require("../models/botCobranzaModel");
const { hoyLima } = require("./cobroCalculoService");

const ESTADOS_VALIDOS = ["VENCIDA", "VENCE_HOY", "POR_VENCER", "VIGENTE", "SIN_VENCIMIENTO"];
const PRIORIDAD_ESTADO = { VENCIDA: 0, VENCE_HOY: 1, POR_VENCER: 2, VIGENTE: 3, SIN_VENCIMIENTO: 4 };
const VARIABLES = ["cliente", "ruc", "facturas", "saldo_total", "cantidad_facturas", "vencimiento_mas_antiguo", "dias_vencida", "empresa", "remitente", "fecha"];

const MENSAJE_PREDETERMINADO = `Estimados {cliente}:

Reciban un cordial saludo de {empresa}. Les recordamos que, a la fecha {fecha}, mantienen el siguiente saldo pendiente de pago:

{facturas}

Saldo total pendiente: {saldo_total}

Les agradeceremos regularizar el pago a la brevedad. Si ya lo realizaron, por favor respondan este correo adjuntando la constancia para actualizar nuestros registros.

Atentamente,
{remitente}`;

const fallo = (status, mensaje) => Object.assign(new Error(mensaje), { status });

// ---------------------------------------------------------------------------
// Utilidades puras (cubiertas por pruebas)
// ---------------------------------------------------------------------------

function formatoSoles(valor) {
  return new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" }).format(Number(valor || 0));
}

function fechaLegible(iso) {
  if (!iso) return "—";
  const texto = typeof iso === "string" ? iso.slice(0, 10) : hoyLima(new Date(iso));
  const [a, m, d] = texto.split("-");
  return d && m && a ? `${d}/${m}/${a}` : texto;
}

function escaparHtml(valor = "") {
  return String(valor).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
}

// Errores de escritura frecuentes en dominios de correo.
const DOMINIOS_CORREGIDOS = {
  "gmai.com": "gmail.com", "gmial.com": "gmail.com", "gmal.com": "gmail.com", "gamil.com": "gmail.com", "gmail.co": "gmail.com",
  "gmail.con": "gmail.com", "gmail.cm": "gmail.com", "gmaill.com": "gmail.com", "hotmial.com": "hotmail.com", "hotmal.com": "hotmail.com",
  "hotmail.co": "hotmail.com", "hotmail.con": "hotmail.com", "outlok.com": "outlook.com", "outlook.co": "outlook.com", "yahooo.com": "yahoo.com", "yaho.com": "yahoo.com",
};

// Devuelve el mensaje de error del correo o "" si es válido.
function errorCorreo(correo) {
  const limpio = String(correo || "").trim().toLowerCase();
  if (!CORREO.test(limpio)) return `El correo "${limpio}" está mal escrito. Revise que no tenga espacios, puntos dobles ni le falte el dominio (ej. nombre@empresa.com).`;
  const [usuario, dominio] = limpio.split("@");
  if (DOMINIOS_CORREGIDOS[dominio]) return `El correo "${limpio}" parece tener un error. ¿Quiso decir ${usuario}@${DOMINIOS_CORREGIDOS[dominio]}?`;
  return "";
}

function listaCorreos(valor) {
  const lista = Array.isArray(valor) ? valor : String(valor || "").split(/[,;\s]+/);
  const limpios = [...new Set(lista.map((c) => String(c || "").trim().toLowerCase()).filter(Boolean))];
  for (const correo of limpios) {
    const mensaje = errorCorreo(correo);
    if (mensaje) throw fallo(400, mensaje);
  }
  return limpios;
}

// Agrupa las cuentas del reporte de cobranza por cliente (RUC).
function agruparPorCliente(cuentas = [], estadosObjetivo = ESTADOS_VALIDOS) {
  const grupos = new Map();
  for (const cuenta of cuentas) {
    if (!(Number(cuenta.saldo) > 0) || !cuenta.ruc) continue;
    const grupo = grupos.get(cuenta.ruc) || { ruc: cuenta.ruc, cliente: cuenta.cliente, facturas: [], facturas_objetivo: [] };
    grupo.facturas.push(cuenta);
    if (estadosObjetivo.includes(cuenta.estado)) grupo.facturas_objetivo.push(cuenta);
    grupos.set(cuenta.ruc, grupo);
  }
  return [...grupos.values()].map((g) => {
    const objetivo = g.facturas_objetivo;
    const peor = [...g.facturas].sort((a, b) => (PRIORIDAD_ESTADO[a.estado] ?? 9) - (PRIORIDAD_ESTADO[b.estado] ?? 9))[0];
    return {
      ...g,
      saldo_total: Math.round(g.facturas.reduce((t, f) => t + Number(f.saldo || 0), 0) * 100) / 100,
      saldo_objetivo: Math.round(objetivo.reduce((t, f) => t + Number(f.saldo || 0), 0) * 100) / 100,
      estado_critico: peor?.estado || "",
      estado_critico_etiqueta: peor?.estado_etiqueta || "",
      cumple_criterio: objetivo.length > 0,
    };
  }).sort((a, b) => (PRIORIDAD_ESTADO[a.estado_critico] ?? 9) - (PRIORIDAD_ESTADO[b.estado_critico] ?? 9) || b.saldo_total - a.saldo_total);
}

function datosPlantilla(grupo, config, ahora = new Date()) {
  const facturas = grupo.facturas_objetivo?.length ? grupo.facturas_objetivo : grupo.facturas;
  const saldo = facturas.reduce((t, f) => t + Number(f.saldo || 0), 0);
  const vencimientos = facturas.map((f) => f.fecha_vencimiento).filter(Boolean).map((f) => String(f).slice(0, 10)).sort();
  const diasVencida = Math.max(0, ...facturas.map((f) => (Number.isFinite(f.dias_para_vencer) ? -f.dias_para_vencer : 0)));
  return {
    facturasLista: facturas,
    valores: {
      cliente: grupo.cliente || "",
      ruc: grupo.ruc || "",
      saldo_total: formatoSoles(saldo),
      cantidad_facturas: String(facturas.length),
      vencimiento_mas_antiguo: vencimientos.length ? fechaLegible(vencimientos[0]) : "—",
      dias_vencida: String(diasVencida),
      empresa: process.env.FACTURA_EMISOR_NOMBRE_COMERCIAL || process.env.FACTURA_EMISOR_RAZON_SOCIAL || "LoginWorld",
      remitente: config?.remitente?.nombre || "Área de cobranzas",
      fecha: fechaLegible(hoyLima(ahora)),
    },
  };
}

function facturasTexto(facturas) {
  return facturas.map((f) => `- Factura ${f.factura} · emitida ${fechaLegible(f.fecha_emision)} · vence ${fechaLegible(f.fecha_vencimiento)} · saldo ${formatoSoles(f.saldo)}${f.estado === "VENCIDA" ? ` (vencida hace ${-f.dias_para_vencer} día(s))` : ""}`).join("\n");
}

function facturasHtml(facturas) {
  const celda = "padding:8px 10px;border:1px solid #d6dee8;";
  const filas = facturas.map((f) => `<tr><td style="${celda}">${escaparHtml(f.factura)}</td><td style="${celda}">${escaparHtml(fechaLegible(f.fecha_emision))}</td><td style="${celda}">${escaparHtml(fechaLegible(f.fecha_vencimiento))}</td><td style="${celda}text-align:right;">${escaparHtml(formatoSoles(f.saldo))}</td><td style="${celda}">${escaparHtml(f.estado_etiqueta || "")}</td></tr>`).join("");
  return `<table style="border-collapse:collapse;font-size:13px;margin:6px 0;"><thead><tr style="background:#0f2946;color:#fff;"><th style="${celda}text-align:left;">Factura</th><th style="${celda}text-align:left;">Emisión</th><th style="${celda}text-align:left;">Vencimiento</th><th style="${celda}text-align:right;">Saldo</th><th style="${celda}text-align:left;">Estado</th></tr></thead><tbody>${filas}</tbody></table>`;
}

function reemplazar(plantilla, valores, transformar = (v) => v) {
  return String(plantilla || "").replace(/\{(\w+)\}/g, (coincidencia, nombre) =>
    Object.prototype.hasOwnProperty.call(valores, nombre) ? transformar(valores[nombre]) : coincidencia);
}

// Devuelve asunto, texto plano y HTML listos para enviar.
function construirCorreo(grupo, config, ahora = new Date()) {
  const { valores, facturasLista } = datosPlantilla(grupo, config, ahora);
  const plantilla = config?.mensaje?.trim() ? config.mensaje : MENSAJE_PREDETERMINADO;
  const asunto = reemplazar(config?.asunto || "Recordatorio de pago pendiente - {cliente}", { ...valores, facturas: valores.cantidad_facturas }).replace(/[\r\n]+/g, " ").trim();
  const texto = reemplazar(plantilla, { ...valores, facturas: facturasTexto(facturasLista) });
  const html = plantilla.split("{facturas}").map((parte) =>
    reemplazar(escaparHtml(parte), valores, escaparHtml).replace(/\r?\n/g, "<br>")).join(facturasHtml(facturasLista));
  return { asunto, texto, html: `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#1e293b;line-height:1.55;">${html}</div>` };
}

function minutosLima(ahora) {
  const partes = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Lima", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" })
    .formatToParts(ahora).map((p) => [p.type, p.value]));
  const dia = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(partes.weekday);
  return { minutos: Number(partes.hour) * 60 + Number(partes.minute), dia };
}

// ¿Corresponde la ejecución automática en este momento?
function tocaEjecutar(config, ahora = new Date()) {
  if (!config?.activo) return false;
  if (config.ultima_ejecucion_fecha === hoyLima(ahora)) return false;
  const { minutos, dia } = minutosLima(ahora);
  if (Array.isArray(config.dias_semana) && config.dias_semana.length && !config.dias_semana.includes(dia)) return false;
  const [h, m] = String(config.hora_envio || "09:00").split(":").map(Number);
  return minutos >= h * 60 + m;
}

// ¿Ya pasó la frecuencia mínima desde el último recordatorio a este cliente?
function puedeReenviar(ultimoEnvio, frecuenciaDias, ahora = new Date()) {
  if (!ultimoEnvio) return true;
  const dias = (new Date(hoyLima(ahora)) - new Date(hoyLima(new Date(ultimoEnvio)))) / 86400000;
  return dias >= Number(frecuenciaDias || 1);
}

// ---------------------------------------------------------------------------
// Conexión al correo. El usuario solo ingresa su correo y una contraseña de
// aplicación; el servidor se detecta automáticamente por el dominio.
// Si el área técnica define SMTP_USER y SMTP_PASS en el entorno, tienen prioridad.
// ---------------------------------------------------------------------------

function conexionCorreo(entorno = process.env) {
  const puerto = Number(entorno.SMTP_PORT) || 465;
  const seguro = entorno.SMTP_SECURE !== undefined && entorno.SMTP_SECURE !== ""
    ? ["true", "1", "si", "sí"].includes(String(entorno.SMTP_SECURE).toLowerCase())
    : puerto === 465;
  const usuario = String(entorno.SMTP_USER || "").trim();
  const clave = String(entorno.SMTP_PASS || "");
  return { host: String(entorno.SMTP_HOST || "smtp.gmail.com").trim(), puerto, seguro, usuario, clave, listo: Boolean(usuario && clave) };
}

const SERVIDORES = {
  google: { host: "smtp.gmail.com", puerto: 465, seguro: true, proveedor: "Gmail" },
  microsoft: { host: "smtp.office365.com", puerto: 587, seguro: false, proveedor: "Outlook / Microsoft 365" },
  yahoo: { host: "smtp.mail.yahoo.com", puerto: 465, seguro: true, proveedor: "Yahoo" },
  zoho: { host: "smtp.zoho.com", puerto: 465, seguro: true, proveedor: "Zoho" },
};
const DOMINIOS_CONOCIDOS = {
  "gmail.com": "google", "googlemail.com": "google", "outlook.com": "microsoft", "hotmail.com": "microsoft", "live.com": "microsoft",
  "msn.com": "microsoft", "outlook.es": "microsoft", "hotmail.es": "microsoft", "yahoo.com": "yahoo", "yahoo.es": "yahoo", "zoho.com": "zoho",
};

// Detecta el servidor de salida a partir del dominio (o de sus registros MX
// para dominios propios de empresa alojados en Google o Microsoft).
async function detectarServidor(correo, resolverMx = require("node:dns").promises.resolveMx) {
  const dominio = String(correo || "").split("@")[1] || "";
  if (DOMINIOS_CONOCIDOS[dominio]) return SERVIDORES[DOMINIOS_CONOCIDOS[dominio]];
  try {
    const mx = (await Promise.race([resolverMx(dominio), new Promise((_, r) => setTimeout(() => r(new Error("tiempo")), 5000))]))
      .map((m) => String(m.exchange).toLowerCase()).join(" ");
    if (/google|googlemail/.test(mx)) return SERVIDORES.google;
    if (/outlook\.com|office365|microsoft/.test(mx)) return SERVIDORES.microsoft;
    if (/zoho/.test(mx)) return SERVIDORES.zoho;
    if (/yahoo/.test(mx)) return SERVIDORES.yahoo;
  } catch { /* se usa el servidor genérico del dominio */ }
  return { host: `smtp.${dominio}`, puerto: 587, seguro: false, proveedor: dominio };
}

// Cifrado de la contraseña de aplicación guardada desde el módulo.
function claveCifrado() {
  const secreto = process.env.BOT_COBRANZA_CLAVE || process.env.AUTH_TOKEN_SECRET || process.env.MONGO_URI;
  if (!secreto) throw fallo(500, "No se puede proteger la contraseña: falta configuración del servidor.");
  return crypto.createHash("sha256").update(`bot-cobranza:${secreto}`).digest();
}

function cifrar(textoPlano) {
  const iv = crypto.randomBytes(12);
  const cifrador = crypto.createCipheriv("aes-256-gcm", claveCifrado(), iv);
  const datos = Buffer.concat([cifrador.update(String(textoPlano), "utf8"), cifrador.final()]);
  return [iv, cifrador.getAuthTag(), datos].map((b) => b.toString("base64")).join(".");
}

function descifrar(valor) {
  if (!valor) return "";
  try {
    const [iv, tag, datos] = valor.split(".").map((p) => Buffer.from(p, "base64"));
    const descifrador = crypto.createDecipheriv("aes-256-gcm", claveCifrado(), iv);
    descifrador.setAuthTag(tag);
    return Buffer.concat([descifrador.update(datos), descifrador.final()]).toString("utf8");
  } catch {
    return "";
  }
}

// Estado de la conexión para mostrar en pantalla (sin datos técnicos).
function estadoCorreo(config) {
  const entorno = conexionCorreo();
  if (entorno.listo) return { listo: true, verificado: true, cuenta: entorno.usuario, administrada: true };
  const cuenta = config?.remitente?.correo || "";
  const clave = Boolean(descifrar(config?.clave_correo));
  return { listo: Boolean(cuenta && clave), verificado: Boolean(cuenta && clave && config?.correo_verificado), cuenta, administrada: false, clave_guardada: clave };
}

// Traduce los errores del servidor de correo a mensajes comprensibles.
function traducirError(error) {
  if (error?.status) return error.message;
  const codigo = error?.code || "";
  const respuesta = Number(error?.responseCode || 0);
  if (codigo === "EAUTH" || [534, 535].includes(respuesta)) {
    return "El correo o la contraseña de aplicación no son correctos. Con Gmail u Outlook debe usar una \"contraseña de aplicación\", no la contraseña con la que entra a su correo.";
  }
  if (["ECONNECTION", "ETIMEDOUT", "ESOCKET", "EDNS", "ENOTFOUND", "ECONNREFUSED"].includes(codigo)) {
    return "No se pudo conectar con el servicio de correo. Verifique la conexión a internet e intente nuevamente.";
  }
  if (codigo === "EENVELOPE" || [550, 553].includes(respuesta)) {
    return "El servicio de correo rechazó la dirección de destino. Revise que el correo esté bien escrito.";
  }
  return `No se pudo enviar el correo (${error?.message || "error desconocido"}).`;
}

// ---------------------------------------------------------------------------
// Persistencia
// ---------------------------------------------------------------------------

async function obtenerConfig() {
  let config = await BotCobranzaConfig.findOne({ clave: "principal" }).select("+clave_correo");
  if (!config) {
    await BotCobranzaConfig.findOneAndUpdate({ clave: "principal" }, { $setOnInsert: { clave: "principal", mensaje: MENSAJE_PREDETERMINADO } }, { upsert: true, setDefaultsOnInsert: true });
    config = await BotCobranzaConfig.findOne({ clave: "principal" }).select("+clave_correo");
  }
  return config;
}

function configPublica(config) {
  const plano = config.toObject ? config.toObject() : { ...config };
  const correo = estadoCorreo(plano);
  delete plano.smtp; // datos técnicos heredados: nunca se exponen
  delete plano.clave_correo;
  return {
    ...plano,
    mensaje: plano.mensaje || MENSAJE_PREDETERMINADO,
    correo,
    variables: VARIABLES,
    estados_validos: ESTADOS_VALIDOS,
  };
}

function texto(valor, campo, maximo, obligatorio = false) {
  const salida = typeof valor === "string" ? valor.trim() : "";
  if (obligatorio && !salida) throw fallo(400, `Complete el campo ${campo}.`);
  if (salida.length > maximo) throw fallo(400, `${campo}: máximo ${maximo} caracteres.`);
  return salida;
}

async function guardarConfig(datos = {}, usuario) {
  const config = await obtenerConfig();
  const cambios = {};

  if (datos.activo !== undefined) cambios.activo = datos.activo === true;
  if (datos.hora_envio !== undefined) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(datos.hora_envio))) throw fallo(400, "La hora de envío debe tener el formato HH:MM.");
    cambios.hora_envio = datos.hora_envio;
  }
  if (datos.dias_semana !== undefined) {
    const dias = [...new Set((datos.dias_semana || []).map(Number))].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort();
    if (!dias.length) throw fallo(400, "Seleccione al menos un día de envío.");
    cambios.dias_semana = dias;
  }
  if (datos.frecuencia_dias !== undefined) {
    const f = Number(datos.frecuencia_dias);
    if (!Number.isInteger(f) || f < 1 || f > 90) throw fallo(400, "La frecuencia debe estar entre 1 y 90 días.");
    cambios.frecuencia_dias = f;
  }
  if (datos.estados_objetivo !== undefined) {
    const estados = [...new Set(datos.estados_objetivo || [])].filter((e) => ESTADOS_VALIDOS.includes(e));
    if (!estados.length) throw fallo(400, "Seleccione al menos un estado de factura a recordar.");
    cambios.estados_objetivo = estados;
  }
  if (datos.remitente) {
    const correo = texto(datos.remitente.correo, "correo del remitente", 200).toLowerCase();
    if (correo && errorCorreo(correo)) throw fallo(400, errorCorreo(correo));
    cambios["remitente.nombre"] = texto(datos.remitente.nombre, "nombre del remitente", 120);
    cambios["remitente.correo"] = correo;
    // Si cambia la cuenta remitente, la contraseña anterior deja de servir.
    if (correo !== (config.remitente?.correo || "")) {
      cambios.correo_verificado = false;
      if (!datos.clave_correo) cambios.clave_correo = "";
    }
  }
  if (typeof datos.clave_correo === "string" && datos.clave_correo.trim()) {
    // Google muestra la contraseña de aplicación en grupos con espacios: se quitan.
    cambios.clave_correo = cifrar(datos.clave_correo.replace(/\s+/g, ""));
    cambios.correo_verificado = false;
  }
  if (datos.copia !== undefined) cambios.copia = listaCorreos(datos.copia);
  if (datos.asunto !== undefined) cambios.asunto = texto(datos.asunto, "asunto", 200, true);
  if (datos.mensaje !== undefined) cambios.mensaje = texto(datos.mensaje, "mensaje", 5000, true);
  if (datos.destinatarios !== undefined) {
    if (!Array.isArray(datos.destinatarios)) throw fallo(400, "La lista de destinatarios no es válida.");
    const porRuc = new Map((config.destinatarios || []).map((d) => [d.ruc, d.toObject ? d.toObject() : d]));
    for (const d of datos.destinatarios) {
      if (!/^\d{11}$/.test(String(d?.ruc || ""))) throw fallo(400, "Cada destinatario debe tener un RUC de 11 dígitos.");
      porRuc.set(d.ruc, { ruc: d.ruc, razon_social: texto(d.razon_social, "razón social", 250), correos: listaCorreos(d.correos), excluido: d.excluido === true });
    }
    cambios.destinatarios = [...porRuc.values()];
  }
  cambios.actualizado_por = usuario?._id;

  const actualizado = await BotCobranzaConfig.findOneAndUpdate({ _id: config._id }, { $set: cambios }, { new: true, runValidators: true }).select("+clave_correo");
  return configPublica(actualizado);
}

// ---------------------------------------------------------------------------
// Cartera pendiente
// ---------------------------------------------------------------------------

async function cuentasPendientes() {
  const Factura = require("../models/facturaModel");
  const { resumenPorFacturas } = require("./cobroService");
  const { construirReporteCredito } = require("./reporteCreditoService");
  const { filtroFacturaFiscalProduccion } = require("./facturaFiscalService");
  const facturas = await Factura.find(filtroFacturaFiscalProduccion())
    .select("numero estado sunat.modo nubefact.modo cliente comprobante referencias servicio.descripcion totales.total detraccion").lean();
  const cobros = await resumenPorFacturas(facturas.map((f) => f._id));
  return construirReporteCredito(facturas, { incluirContado: true, cobrosPorFactura: cobros }).cuentas;
}

async function correosSugeridos(rucs) {
  if (!rucs.length) return new Map();
  const Entidad = require("../models/entidadModel");
  const Solicitante = require("../models/solicitanteModel");
  const entidades = await Entidad.find({ documento: { $in: rucs } }).select("documento").lean();
  const rucPorId = new Map(entidades.map((e) => [String(e._id), e.documento]));
  const solicitantes = await Solicitante.find({ cliente: { $in: entidades.map((e) => e._id) } }).select("cliente correo").lean();
  const salida = new Map();
  for (const s of solicitantes) {
    const ruc = rucPorId.get(String(s.cliente));
    if (!ruc || !s.correo) continue;
    salida.set(ruc, [...new Set([...(salida.get(ruc) || []), s.correo])]);
  }
  return salida;
}

async function ultimosEnvios(rucs) {
  const filas = await EnvioCobranza.aggregate([
    { $match: { ruc: { $in: rucs }, estado: "ENVIADO" } },
    { $sort: { enviado_en: -1 } },
    { $group: { _id: "$ruc", enviado_en: { $first: "$enviado_en" } } },
  ]);
  return new Map(filas.map((f) => [f._id, f.enviado_en]));
}

async function listarPendientes() {
  const config = await obtenerConfig();
  const grupos = agruparPorCliente(await cuentasPendientes(), config.estados_objetivo);
  const rucs = grupos.map((g) => g.ruc);
  const [sugeridos, envios] = await Promise.all([correosSugeridos(rucs), ultimosEnvios(rucs)]);
  const configurados = new Map((config.destinatarios || []).map((d) => [d.ruc, d]));
  const ahora = new Date();
  return {
    generado_en: ahora,
    clientes: grupos.map((g) => {
      const destino = configurados.get(g.ruc);
      const ultimo = envios.get(g.ruc) || null;
      return {
        ruc: g.ruc, cliente: g.cliente, saldo_total: g.saldo_total, saldo_objetivo: g.saldo_objetivo,
        cantidad_facturas: g.facturas.length, cantidad_objetivo: g.facturas_objetivo.length,
        estado_critico: g.estado_critico, estado_critico_etiqueta: g.estado_critico_etiqueta, cumple_criterio: g.cumple_criterio,
        facturas: g.facturas.map((f) => ({ id: f.id, factura: f.factura, fecha_vencimiento: f.fecha_vencimiento, saldo: f.saldo, estado: f.estado, estado_etiqueta: f.estado_etiqueta })),
        correos: destino?.correos || [], excluido: destino?.excluido === true, correos_sugeridos: sugeridos.get(g.ruc) || [],
        ultimo_envio: ultimo, puede_reenviar: puedeReenviar(ultimo, config.frecuencia_dias, ahora),
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// Envío
// ---------------------------------------------------------------------------

async function transportador(config) {
  const nodemailer = require("nodemailer");
  let conexion = conexionCorreo();
  if (!conexion.listo) {
    const usuario = config.remitente?.correo;
    const clave = descifrar(config.clave_correo);
    if (!usuario) throw fallo(409, "Escriba el correo que enviará los recordatorios (sección Remitente) y guarde.");
    if (!clave) throw fallo(409, "Falta la contraseña de aplicación de la cuenta remitente. Ingrésela en la sección Remitente y guarde.");
    conexion = { ...(await detectarServidor(usuario)), usuario, clave };
  }
  return nodemailer.createTransport({
    host: conexion.host, port: conexion.puerto, secure: conexion.seguro,
    auth: { user: conexion.usuario, pass: conexion.clave }, connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000,
  });
}

function remitenteDe(config) {
  const correo = config.remitente?.correo || conexionCorreo().usuario;
  if (!correo) throw fallo(409, "Escriba el correo que enviará los recordatorios (sección Remitente) y guarde.");
  return { correo, from: config.remitente?.nombre ? { name: config.remitente.nombre, address: correo } : correo };
}

async function enviarPrueba({ para, usuario }) {
  const config = await obtenerConfig();
  const destino = listaCorreos(para || usuario?.email);
  if (!destino.length) throw fallo(400, "Escriba el correo que recibirá la prueba.");
  const ejemplo = {
    ruc: "20123456789", cliente: "CLIENTE DE EJEMPLO S.A.C.", facturas: [], facturas_objetivo: [
      { factura: "F001-00000123", fecha_emision: hoyLima(new Date(Date.now() - 40 * 86400000)), fecha_vencimiento: hoyLima(new Date(Date.now() - 10 * 86400000)), saldo: 1180, estado: "VENCIDA", estado_etiqueta: "Vencida", dias_para_vencer: -10 },
    ],
  };
  const correo = construirCorreo(ejemplo, config);
  const { correo: desde, from } = remitenteDe(config);
  const asunto = `[PRUEBA] ${correo.asunto}`;
  const registro = { ruc: "PRUEBA", cliente: "Correo de prueba", destinatarios: destino, remitente: desde, asunto, origen: "PRUEBA", usuario: usuario?._id };
  try {
    const transporte = await transportador(config);
    await transporte.sendMail({ from, to: destino, subject: asunto, text: correo.texto, html: correo.html });
  } catch (error) {
    const mensaje = traducirError(error);
    await EnvioCobranza.create({ ...registro, estado: "ERROR", error: mensaje.slice(0, 500) });
    if (error.code === "EAUTH") await BotCobranzaConfig.updateOne({ _id: config._id }, { $set: { correo_verificado: false } });
    throw fallo(error.status || 502, mensaje);
  }
  await EnvioCobranza.create({ ...registro, estado: "PRUEBA" });
  await BotCobranzaConfig.updateOne({ _id: config._id }, { $set: { correo_verificado: true } });
  return { mensaje: `✓ Correo de prueba enviado a ${destino.join(", ")}. Revise la bandeja de entrada (y la carpeta de spam).` };
}

async function vistaPrevia({ ruc, borrador }) {
  const config = await obtenerConfig();
  const base = config.toObject();
  const efectiva = { ...base, ...(borrador?.asunto !== undefined ? { asunto: borrador.asunto } : {}), ...(borrador?.mensaje !== undefined ? { mensaje: borrador.mensaje } : {}),
    remitente: { ...base.remitente, ...(borrador?.remitente || {}) } };
  const grupos = agruparPorCliente(await cuentasPendientes(), base.estados_objetivo);
  let grupo = grupos.find((g) => g.ruc === ruc) || grupos.find((g) => g.cumple_criterio) || grupos[0];
  if (!grupo) {
    grupo = { ruc: "20123456789", cliente: "CLIENTE DE EJEMPLO S.A.C.", facturas: [], facturas_objetivo: [
      { factura: "F001-00000123", fecha_emision: hoyLima(), fecha_vencimiento: hoyLima(), saldo: 1180, estado: "VENCE_HOY", estado_etiqueta: "Vence hoy", dias_para_vencer: 0 }] };
  }
  const destino = (base.destinatarios || []).find((d) => d.ruc === grupo.ruc);
  return { ...construirCorreo(grupo, efectiva), ruc: grupo.ruc, cliente: grupo.cliente, para: destino?.correos || [], copia: base.copia || [] };
}

// Envía recordatorios. origen AUTOMATICO respeta frecuencia y estados;
// MANUAL envía a los RUC indicados aunque no haya pasado la frecuencia.
async function ejecutar({ origen = "MANUAL", rucs = null, usuario = null } = {}) {
  const config = await obtenerConfig();
  const transporte = await transportador(config);
  const { correo: desde, from } = remitenteDe(config);
  const grupos = agruparPorCliente(await cuentasPendientes(), config.estados_objetivo)
    .filter((g) => g.cumple_criterio || (rucs && rucs.includes(g.ruc)));
  const destinos = new Map((config.destinatarios || []).map((d) => [d.ruc, d]));
  const envios = await ultimosEnvios(grupos.map((g) => g.ruc));
  const resultado = { enviados: 0, errores: 0, omitidos: [], detalle: [] };

  for (const grupo of grupos) {
    if (rucs && !rucs.includes(grupo.ruc)) continue;
    const destino = destinos.get(grupo.ruc);
    if (destino?.excluido) { resultado.omitidos.push({ ruc: grupo.ruc, cliente: grupo.cliente, motivo: "Excluido del bot" }); continue; }
    if (!destino?.correos?.length) { resultado.omitidos.push({ ruc: grupo.ruc, cliente: grupo.cliente, motivo: "Sin correo de destinatario" }); continue; }
    if (origen === "AUTOMATICO" && !puedeReenviar(envios.get(grupo.ruc), config.frecuencia_dias)) {
      resultado.omitidos.push({ ruc: grupo.ruc, cliente: grupo.cliente, motivo: `Ya se envió en los últimos ${config.frecuencia_dias} día(s)` });
      continue;
    }
    const correo = construirCorreo(grupo, config);
    const incluidas = grupo.facturas_objetivo.length ? grupo.facturas_objetivo : grupo.facturas;
    const registro = { ruc: grupo.ruc, cliente: grupo.cliente, facturas: incluidas.map((f) => f.factura),
      saldo_total: Math.round(incluidas.reduce((t, f) => t + Number(f.saldo || 0), 0) * 100) / 100,
      destinatarios: destino.correos, copia: config.copia || [], remitente: desde, asunto: correo.asunto, origen, usuario: usuario?._id };
    try {
      await transporte.sendMail({ from, to: destino.correos, cc: config.copia?.length ? config.copia : undefined,
        subject: correo.asunto, text: correo.texto, html: correo.html });
      await EnvioCobranza.create({ ...registro, estado: "ENVIADO" });
      if (!resultado.enviados && !config.correo_verificado) await BotCobranzaConfig.updateOne({ _id: config._id }, { $set: { correo_verificado: true } });
      resultado.enviados += 1;
      resultado.detalle.push({ ruc: grupo.ruc, cliente: grupo.cliente, estado: "ENVIADO" });
    } catch (error) {
      const mensaje = traducirError(error);
      await EnvioCobranza.create({ ...registro, estado: "ERROR", error: mensaje.slice(0, 500) });
      resultado.errores += 1;
      resultado.detalle.push({ ruc: grupo.ruc, cliente: grupo.cliente, estado: "ERROR", error: mensaje });
    }
  }
  if (rucs) {
    for (const ruc of rucs) {
      if (!grupos.some((g) => g.ruc === ruc)) resultado.omitidos.push({ ruc, motivo: "No tiene facturas con saldo pendiente" });
    }
  }
  resultado.mensaje = `Enviados: ${resultado.enviados} · Errores: ${resultado.errores} · Omitidos: ${resultado.omitidos.length}`;
  return resultado;
}

async function historial({ limite = 50 } = {}) {
  return EnvioCobranza.find().sort({ enviado_en: -1 }).limit(Math.min(Number(limite) || 50, 200)).populate("usuario", "nombre email").lean();
}

// ---------------------------------------------------------------------------
// Programador automático (revisa cada minuto; una sola ejecución por día)
// ---------------------------------------------------------------------------

let temporizador = null;

async function revisarProgramacion(ahora = new Date()) {
  const config = await BotCobranzaConfig.findOne({ clave: "principal" }).lean();
  if (!tocaEjecutar(config, ahora)) return null;
  const hoy = hoyLima(ahora);
  // Reclamo atómico: si hay varias instancias, solo una ejecuta el envío del día.
  const reclamado = await BotCobranzaConfig.findOneAndUpdate(
    { _id: config._id, ultima_ejecucion_fecha: { $ne: hoy } },
    { $set: { ultima_ejecucion_fecha: hoy, ultima_ejecucion_en: ahora, ultima_ejecucion_resumen: "En curso..." } },
  );
  if (!reclamado) return null;
  let resumen;
  try {
    resumen = (await ejecutar({ origen: "AUTOMATICO" })).mensaje;
  } catch (error) {
    resumen = `Error: ${error.message}`;
  }
  await BotCobranzaConfig.updateOne({ _id: config._id }, { $set: { ultima_ejecucion_resumen: resumen } });
  console.log(`📧 Bot de cobranza (${hoy}): ${resumen}`);
  return resumen;
}

function iniciarProgramador(intervaloMs = 60000) {
  if (temporizador || process.env.BOT_COBRANZA_DESACTIVADO === "true") return;
  temporizador = setInterval(() => {
    revisarProgramacion().catch((error) => console.error("❌ Bot de cobranza:", error.message));
  }, intervaloMs);
  temporizador.unref?.();
}

module.exports = {
  MENSAJE_PREDETERMINADO, VARIABLES, ESTADOS_VALIDOS,
  agruparPorCliente, construirCorreo, tocaEjecutar, puedeReenviar, listaCorreos, errorCorreo, conexionCorreo,
  detectarServidor, traducirError, cifrar, descifrar,
  obtenerConfig, configPublica, guardarConfig, listarPendientes, vistaPrevia, enviarPrueba, ejecutar, historial,
  revisarProgramacion, iniciarProgramador,
};
