const crypto = require("node:crypto");
const { esDocumentoFiscalProduccion } = require("./facturaFiscalService");
const fallo = (status, mensaje) => Object.assign(new Error(mensaje), { status });

function aCentimos(valor) {
  const cadena = typeof valor === "number" || typeof valor === "string" ? String(valor) : "";
  if (!/^(?:0|[1-9]\d{0,10})(?:\.\d{1,2})?$/.test(cadena)) throw fallo(400, "El importe debe ser positivo y tener como máximo dos decimales.");
  const [entero, decimal = ""] = cadena.split(".");
  const centimos = Number(entero) * 100 + Number(decimal.padEnd(2, "0"));
  if (!Number.isSafeInteger(centimos) || centimos <= 0) throw fallo(400, "El importe debe ser mayor a cero.");
  return centimos;
}

function hoyLima(ahora = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

function validarFecha(fecha, emision, ahora = new Date(), etiqueta = 'cobro') {
  if (typeof fecha !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw fallo(400, `La fecha del ${etiqueta} debe tener el formato AAAA-MM-DD.`);
  const date = new Date(`${fecha}T12:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== fecha) throw fallo(400, `La fecha del ${etiqueta} no es válida.`);
  if (fecha > hoyLima(ahora)) throw fallo(400, `La fecha del ${etiqueta} no puede estar en el futuro.`);
  if (emision && fecha < hoyLima(new Date(emision))) throw fallo(400, `El ${etiqueta} no puede ser anterior a la emisión de la factura.`);
  return fecha;
}

function validarSustento(sustento) {
  if (sustento === undefined || sustento === null) return {};
  if (typeof sustento.base64 !== "string" || sustento.base64.length > 7_000_000 || !/^[A-Za-z0-9+/]*={0,2}$/.test(sustento.base64)) throw fallo(400, "El archivo de sustento no es válido.");
  const datos = Buffer.from(sustento.base64, "base64");
  if (!datos.length || datos.length > 5 * 1024 * 1024 || datos.toString("base64") !== sustento.base64) throw fallo(400, "El sustento debe ser un archivo válido de hasta 5 MB.");
  const mime = datos.subarray(0, 5).toString() === "%PDF-" ? "application/pdf" : datos.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? "image/png" : datos[0] === 255 && datos[1] === 216 && datos[2] === 255 ? "image/jpeg" : "";
  if (!mime) throw fallo(400, "El sustento debe ser PDF, PNG o JPG.");
  const extension = mime === "application/pdf" ? "pdf" : mime === "image/png" ? "png" : "jpg";
  const nombre = String(sustento.nombre || "sustento").split(/[\\/]/).pop().replace(/[\x00-\x1f\x7f"<>:|?*]/g, "_").slice(0, 110).replace(/\.[^.]*$/, "") || "sustento";
  return { archivo_sustento: datos, sustento_nombre: `${nombre}.${extension}`, sustento_mime: mime, sustento_tamano: datos.length, sustento_sha256: crypto.createHash("sha256").update(datos).digest("hex") };
}

function saldoFactura(factura, cobros = {}) {
  const total = Math.round(Number(factura?.totales?.total || 0) * 100);
  const abonos = Number(cobros.abonos_centimos || 0);
  const detracciones = Number(cobros.detracciones_centimos || 0);
  const aplicado = abonos + detracciones;
  const saldo = Math.max(0, total - aplicado);
  return { total: total / 100, abonado: abonos / 100, detraccion_cobrada: detracciones / 100, cobrado: aplicado / 100, saldo: saldo / 100,
    estado_cobro: saldo === 0 ? "PAGADA" : aplicado > 0 ? "PARCIAL" : "PENDIENTE" };
}

const esFacturaCobrable = factura => esDocumentoFiscalProduccion(factura);
module.exports = { aCentimos, hoyLima, validarFecha, validarSustento, saldoFactura, esFacturaCobrable, fallo };
