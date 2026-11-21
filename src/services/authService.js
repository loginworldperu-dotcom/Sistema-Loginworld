const crypto = require("node:crypto");

const ROLES = Object.freeze({
  DEVELOPER: "DEVELOPER",
  ADMIN: "ADMIN",
  JEFE_OPERACIONES: "JEFE_OPERACIONES",
  VENDEDOR: "VENDEDOR",
  OPERACIONES: "OPERACIONES",
  FINANZAS: "FINANZAS",
});

const PERMISOS = Object.freeze({
  AUDITORIA_VER: "AUDITORIA_VER",
  SERVICIOS_VER: "SERVICIOS_VER",
  INICIO_VER: "INICIO_VER",
  ENTIDADES_VER: "ENTIDADES_VER",
  ENTIDADES_CREAR: "ENTIDADES_CREAR",
  ENTIDADES_ELIMINAR: "ENTIDADES_ELIMINAR",
  TRABAJADORES_VER: "TRABAJADORES_VER",
  TRABAJADORES_GESTIONAR: "TRABAJADORES_GESTIONAR",
  SOLICITANTES_VER: "SOLICITANTES_VER",
  SOLICITANTES_GESTIONAR: "SOLICITANTES_GESTIONAR",
  CONDUCTORES_VER: "CONDUCTORES_VER",
  CONDUCTORES_GESTIONAR: "CONDUCTORES_GESTIONAR",
  UNIDADES_VER: "UNIDADES_VER",
  UNIDADES_GESTIONAR: "UNIDADES_GESTIONAR",
  COTIZACIONES_VER: "COTIZACIONES_VER",
  COTIZACIONES_GESTIONAR: "COTIZACIONES_GESTIONAR",
  COTIZACIONES_ELIMINAR: "COTIZACIONES_ELIMINAR",
  OPERACIONES_VER: "OPERACIONES_VER",
  OPERACIONES_GESTIONAR: "OPERACIONES_GESTIONAR",
  GUIAS_VER: "GUIAS_VER",
  GUIAS_GESTIONAR: "GUIAS_GESTIONAR",
  PRELIQUIDACIONES_VER: "PRELIQUIDACIONES_VER",
  PRELIQUIDACIONES_GESTIONAR: "PRELIQUIDACIONES_GESTIONAR",
  PRELIQUIDACIONES_APROBAR: "PRELIQUIDACIONES_APROBAR",
  PRELIQUIDACIONES_REABRIR: "PRELIQUIDACIONES_REABRIR",
  FACTURACION_VER: "FACTURACION_VER",
  FACTURACION_GESTIONAR: "FACTURACION_GESTIONAR",
  COBROS_VER: "COBROS_VER",
  COBROS_GESTIONAR: "COBROS_GESTIONAR",
  COBROS_REVERTIR: "COBROS_REVERTIR",
  PAGOS_PROVEEDORES_VER: "PAGOS_PROVEEDORES_VER",
  PAGOS_PROVEEDORES_GESTIONAR: "PAGOS_PROVEEDORES_GESTIONAR",
  PAGOS_PROVEEDORES_ANULAR: "PAGOS_PROVEEDORES_ANULAR",
  BOT_COBRANZA_VER: "BOT_COBRANZA_VER",
  BOT_COBRANZA_GESTIONAR: "BOT_COBRANZA_GESTIONAR",
  BI_VER: "BI_VER",
  RESUMEN_FINANCIERO_VER: 'RESUMEN_FINANCIERO_VER',
  USUARIOS_GESTIONAR: "USUARIOS_GESTIONAR",
  HERRAMIENTAS_DEVELOPER: "HERRAMIENTAS_DEVELOPER",
});

const TODOS_LOS_PERMISOS = Object.freeze(Object.values(PERMISOS));

const PERMISOS_POR_ROL = Object.freeze({
  [ROLES.DEVELOPER]: TODOS_LOS_PERMISOS,
  [ROLES.ADMIN]: Object.freeze(
    TODOS_LOS_PERMISOS.filter(
      (permiso) => permiso !== PERMISOS.HERRAMIENTAS_DEVELOPER
    )
  ),
  [ROLES.JEFE_OPERACIONES]: Object.freeze([
    PERMISOS.SERVICIOS_VER,
    PERMISOS.INICIO_VER,
    PERMISOS.ENTIDADES_VER,
    PERMISOS.ENTIDADES_CREAR,
    PERMISOS.CONDUCTORES_VER,
    PERMISOS.CONDUCTORES_GESTIONAR,
    PERMISOS.UNIDADES_VER,
    PERMISOS.UNIDADES_GESTIONAR,
    PERMISOS.OPERACIONES_VER,
    PERMISOS.OPERACIONES_GESTIONAR,
    PERMISOS.GUIAS_VER,
    PERMISOS.GUIAS_GESTIONAR,
  ]),
  [ROLES.OPERACIONES]: Object.freeze([
    PERMISOS.SERVICIOS_VER,
    PERMISOS.INICIO_VER,
    PERMISOS.ENTIDADES_VER,
    PERMISOS.ENTIDADES_CREAR,
    PERMISOS.CONDUCTORES_VER,
    PERMISOS.CONDUCTORES_GESTIONAR,
    PERMISOS.UNIDADES_VER,
    PERMISOS.UNIDADES_GESTIONAR,
    PERMISOS.OPERACIONES_VER,
    PERMISOS.OPERACIONES_GESTIONAR,
    PERMISOS.GUIAS_VER,
    PERMISOS.GUIAS_GESTIONAR,
  ]),
  [ROLES.VENDEDOR]: Object.freeze([
    PERMISOS.SERVICIOS_VER,
    PERMISOS.INICIO_VER,
    PERMISOS.ENTIDADES_VER,
    PERMISOS.ENTIDADES_CREAR,
    PERMISOS.SOLICITANTES_VER,
    PERMISOS.SOLICITANTES_GESTIONAR,
    PERMISOS.COTIZACIONES_VER,
    PERMISOS.COTIZACIONES_GESTIONAR,
  ]),
  [ROLES.FINANZAS]: Object.freeze([
    PERMISOS.SERVICIOS_VER,
    PERMISOS.INICIO_VER,
    PERMISOS.PRELIQUIDACIONES_VER,
    PERMISOS.PRELIQUIDACIONES_GESTIONAR,
    PERMISOS.PRELIQUIDACIONES_APROBAR,
    PERMISOS.PRELIQUIDACIONES_REABRIR,
    PERMISOS.FACTURACION_VER,
    PERMISOS.FACTURACION_GESTIONAR,
    PERMISOS.COBROS_VER,
    PERMISOS.COBROS_GESTIONAR,
    PERMISOS.COBROS_REVERTIR,
    PERMISOS.BOT_COBRANZA_VER,
    PERMISOS.BOT_COBRANZA_GESTIONAR,
    PERMISOS.PAGOS_PROVEEDORES_VER,
    PERMISOS.PAGOS_PROVEEDORES_GESTIONAR,
    PERMISOS.PAGOS_PROVEEDORES_ANULAR,
  ]),
});

const secretoConfigurado = String(process.env.AUTH_TOKEN_SECRET || "");
if (process.env.NODE_ENV === "production" && secretoConfigurado.length < 64) {
  throw new Error("AUTH_TOKEN_SECRET debe configurarse con al menos 64 caracteres en producción.");
}
const secretoToken = secretoConfigurado || crypto.randomBytes(64).toString("hex");

function permisosParaRol(rol) {
  return [...(PERMISOS_POR_ROL[String(rol || "").toUpperCase()] || [])];
}

function tienePermiso(rol, permiso) {
  return permisosParaRol(rol).includes(permiso);
}

function codificarBase64Url(valor) {
  return Buffer.from(JSON.stringify(valor)).toString("base64url");
}

function firmar(contenido) {
  return crypto
    .createHmac("sha256", secretoToken)
    .update(contenido)
    .digest("base64url");
}

function emitirToken(usuario) {
  const ahora = Math.floor(Date.now() / 1000);
  const horas = Number(process.env.AUTH_TOKEN_TTL_HOURS || 8);
  const duracion = Number.isFinite(horas) && horas > 0 ? horas * 3600 : 28800;
  const encabezado = codificarBase64Url({ alg: "HS256", typ: "JWT" });
  const contenido = codificarBase64Url({
    sub: String(usuario._id || usuario.id),
    iat: ahora,
    exp: ahora + duracion,
  });
  const firmado = `${encabezado}.${contenido}`;
  return `${firmado}.${firmar(firmado)}`;
}

function verificarToken(token) {
  const partes = String(token || "").split(".");
  if (partes.length !== 3) throw new Error("Token inválido.");

  const [encabezado, contenido, firma] = partes;
  const firmaEsperada = Buffer.from(firmar(`${encabezado}.${contenido}`));
  const firmaRecibida = Buffer.from(firma);

  if (
    firmaEsperada.length !== firmaRecibida.length ||
    !crypto.timingSafeEqual(firmaEsperada, firmaRecibida)
  ) {
    throw new Error("Token inválido.");
  }

  let datos;
  try {
    datos = JSON.parse(Buffer.from(contenido, "base64url").toString("utf8"));
  } catch {
    throw new Error("Token inválido.");
  }

  if (!datos.sub || Number(datos.exp) <= Math.floor(Date.now() / 1000)) {
    throw new Error("La sesión ha expirado.");
  }

  return datos;
}

function construirUsuarioPublico(usuario) {
  return {
    id: String(usuario._id || usuario.id),
    nombre: usuario.nombre || "",
    email: usuario.email,
    rol: usuario.rol,
    permisos: permisosParaRol(usuario.rol),
  };
}

module.exports = {
  PERMISOS,
  PERMISOS_POR_ROL,
  ROLES,
  construirUsuarioPublico,
  emitirToken,
  permisosParaRol,
  tienePermiso,
  verificarToken,
};
