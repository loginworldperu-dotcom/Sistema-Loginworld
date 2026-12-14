const crypto = require("node:crypto");
const { PERMISOS, tienePermiso } = require("./authService");

// =========================================================
// SERVICIOS · CARGOS Y EVIDENCIA DEL EXPEDIENTE
// Validación de archivos, permisos y forma pública de los registros.
// =========================================================

const CATEGORIAS = Object.freeze({ CARGO: "CARGO", EVIDENCIA: "EVIDENCIA" });
const TIPOS_CARGO = Object.freeze({ GUIA: "GUIA", FACTURA: "FACTURA" });
const NOMBRES_TIPO_CARGO = Object.freeze({ GUIA: "Guía firmada", FACTURA: "Factura firmada" });
// Límite por archivo (no por servicio). Las fotos de evidencia no tienen tope de cantidad.
const MAX_ARCHIVO = 10 * 1024 * 1024;

const FORMATOS = Object.freeze([
  { mime: "application/pdf", extension: "pdf", es: d => d.subarray(0, 5).toString("latin1") === "%PDF-" },
  { mime: "image/jpeg", extension: "jpg", es: d => d[0] === 0xff && d[1] === 0xd8 && d[2] === 0xff },
  { mime: "image/png", extension: "png", es: d => d.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: "image/webp", extension: "webp", es: d => d.subarray(0, 4).toString("latin1") === "RIFF" && d.subarray(8, 12).toString("latin1") === "WEBP" },
]);

function fallo(status, mensaje) {
  return Object.assign(new Error(mensaje), { status });
}

function texto(valor) {
  return typeof valor === "string" ? valor.trim() : "";
}

function rolDe(usuario) {
  return String(usuario?.rol || "").toUpperCase();
}

// Cargos: quien gestiona guías o facturas. Evidencia: quien gestiona operaciones.
function puedeSubir(usuario, categoria) {
  const rol = rolDe(usuario);
  if (categoria === CATEGORIAS.CARGO) {
    return tienePermiso(rol, PERMISOS.GUIAS_GESTIONAR) || tienePermiso(rol, PERMISOS.FACTURACION_GESTIONAR);
  }
  if (categoria === CATEGORIAS.EVIDENCIA) return tienePermiso(rol, PERMISOS.OPERACIONES_GESTIONAR);
  return false;
}

function nombreSeguro(nombre, extension) {
  const base = String(nombre || "archivo").split(/[\\/]/).pop()
    .replace(/[\x00-\x1f\x7f"<>:|?*]/g, "_").replace(/\.[^.]*$/, "").trim().slice(0, 110) || "archivo";
  return `${base}.${extension}`;
}

function decodificarArchivo(archivo) {
  if (!archivo || typeof archivo.base64 !== "string" || !archivo.base64
    || archivo.base64.length > Math.ceil(MAX_ARCHIVO / 3) * 4 + 4
    || !/^[A-Za-z0-9+/]*={0,2}$/.test(archivo.base64)) {
    throw fallo(400, "Adjunte un archivo válido de máximo 10 MB.");
  }
  const datos = Buffer.from(archivo.base64, "base64");
  if (!datos.length || datos.length > MAX_ARCHIVO || datos.toString("base64") !== archivo.base64) {
    throw fallo(400, "Adjunte un archivo válido de máximo 10 MB.");
  }
  return datos;
}

function validarMotivo(motivo) {
  const limpio = texto(motivo);
  if (limpio.length < 5 || limpio.length > 500) throw fallo(400, "Indique un motivo de entre 5 y 500 caracteres.");
  return limpio;
}

function validarTitulo(titulo) {
  const limpio = texto(titulo).replace(/\s+/g, " ");
  if (limpio.length > 120) throw fallo(400, "El título debe tener como máximo 120 caracteres.");
  return limpio;
}

// El peso de cada archivo y el espacio usado solo los ve el rol DEVELOPER.
function puedeVerPeso(usuario) {
  return rolDe(usuario) === "DEVELOPER";
}

// Construye el registro a guardar a partir del cuerpo de la solicitud.
function construirArchivoServicio(entrada = {}) {
  const categoria = texto(entrada.categoria).toUpperCase();
  if (!CATEGORIAS[categoria]) throw fallo(400, "Indique si el archivo es un cargo o una evidencia.");

  let tipoCargo = "";
  if (categoria === CATEGORIAS.CARGO) {
    tipoCargo = texto(entrada.tipo_cargo).toUpperCase();
    if (!TIPOS_CARGO[tipoCargo]) throw fallo(400, "Indique si el cargo corresponde a una guía o a una factura.");
  }

  const referencia = texto(entrada.referencia).toUpperCase();
  if (referencia.length > 40) throw fallo(400, "El número de documento debe tener como máximo 40 caracteres.");
  const observaciones = texto(entrada.observaciones);
  if (observaciones.length > 500) throw fallo(400, "Las observaciones deben tener como máximo 500 caracteres.");

  const datos = decodificarArchivo(entrada.archivo);
  const formato = FORMATOS.find(f => f.es(datos));
  if (!formato) throw fallo(400, "Formato no admitido. Suba un PDF o una foto JPG, PNG o WEBP.");
  if (categoria === CATEGORIAS.EVIDENCIA && formato.mime === "application/pdf") {
    throw fallo(400, "La evidencia debe ser una foto JPG, PNG o WEBP.");
  }

  return {
    categoria,
    tipo_cargo: tipoCargo,
    referencia: categoria === CATEGORIAS.CARGO ? referencia : "",
    titulo: categoria === CATEGORIAS.EVIDENCIA ? validarTitulo(entrada.titulo) : "",
    observaciones,
    archivo: datos,
    nombre: nombreSeguro(entrada.archivo.nombre, formato.extension),
    mime: formato.mime,
    tamano: datos.length,
    sha256: crypto.createHash("sha256").update(datos).digest("hex"),
  };
}

// Forma pública del registro (sin el archivo binario).
function archivoParaExpediente(doc, usuario) {
  const gestiona = puedeSubir(usuario, doc.categoria);
  const publico = {
    id: String(doc._id),
    categoria: doc.categoria,
    tipo_cargo: doc.tipo_cargo || "",
    tipo_nombre: NOMBRES_TIPO_CARGO[doc.tipo_cargo] || "",
    referencia: doc.referencia || "",
    titulo: doc.titulo || "",
    observaciones: doc.observaciones || "",
    nombre: doc.nombre || "",
    mime: doc.mime || "",
    es_imagen: String(doc.mime || "").startsWith("image/"),
    registrado_por: doc.registrado_por && typeof doc.registrado_por === "object" ? doc.registrado_por.nombre || doc.registrado_por.email || "" : "",
    registrado_en: doc.createdAt || null,
    retirado: Boolean(doc.retirado),
    retiro: doc.retirado ? { fecha: doc.retiro?.fecha || null, motivo: doc.retiro?.motivo || "" } : null,
    puede_retirar: !doc.retirado && gestiona,
    puede_editar_titulo: !doc.retirado && gestiona && doc.categoria === CATEGORIAS.EVIDENCIA,
  };
  if (puedeVerPeso(usuario)) publico.tamano = Number(doc.tamano || 0);
  return publico;
}

// Agrupa los registros de un servicio para las pestañas Cargos y Evidencia.
function archivosParaExpediente(documentos = [], usuario, { activo = true, bytesSistema = 0 } = {}) {
  const verPeso = puedeVerPeso(usuario);
  const publicos = documentos.map(d => archivoParaExpediente(d, usuario));
  const cargos = publicos.filter(d => d.categoria === CATEGORIAS.CARGO);
  const fotos = publicos.filter(d => d.categoria === CATEGORIAS.EVIDENCIA);
  const vigentes = fotos.filter(d => !d.retirado);
  const suma = lista => lista.reduce((total, d) => total + Number(d.tamano || 0), 0);
  const evidencia = {
    puede_subir: activo && puedeSubir(usuario, CATEGORIAS.EVIDENCIA),
    total: vigentes.length,
    registros: fotos,
  };
  if (verPeso) {
    evidencia.espacio = {
      bytes: suma(vigentes),
      fotos: vigentes.length,
      bytes_retirados: suma(fotos.filter(d => d.retirado)),
      bytes_sistema: Number(bytesSistema || 0),
      max_por_foto: MAX_ARCHIVO,
    };
  }
  return {
    activo,
    ver_peso: verPeso,
    cargos: {
      puede_subir: activo && puedeSubir(usuario, CATEGORIAS.CARGO),
      total: cargos.filter(d => !d.retirado).length,
      registros: cargos,
    },
    evidencia,
  };
}

module.exports = {
  CATEGORIAS,
  TIPOS_CARGO,
  NOMBRES_TIPO_CARGO,
  MAX_ARCHIVO,
  archivoParaExpediente,
  archivosParaExpediente,
  construirArchivoServicio,
  puedeSubir,
  puedeVerPeso,
  validarMotivo,
  validarTitulo,
};
