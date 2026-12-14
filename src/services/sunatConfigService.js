const fs = require("node:fs");
const path = require("node:path");
const { esUbigeoValido } = require("./ubigeoService");

function texto(valor) {
  return String(valor ?? "").trim();
}

function booleano(valor, predeterminado = false) {
  if (valor === undefined || valor === null || valor === "") return predeterminado;
  return ["1", "true", "si", "sí", "yes", "on"].includes(
    texto(valor).toLowerCase()
  );
}

// Cuenta de detracciones del emisor en el Banco de la Nación (se puede sobrescribir por entorno).
const CUENTA_DETRACCION_PREDETERMINADA = "00074278027";

function cuentaDetraccionEmisor() {
  return texto(process.env.FACTURA_EMISOR_CUENTA_DETRACCION) || CUENTA_DETRACCION_PREDETERMINADA;
}

function modoSunat() {
  const modo = texto(process.env.SUNAT_MODO).toLowerCase();
  if (["produccion", "producción"].includes(modo)) return "produccion";
  return "beta";
}

function endpointFacturaValido(endpoint, modo) {
  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:") return false;
    if (modo === "beta") {
      return url.hostname === "e-beta.sunat.gob.pe" &&
        url.pathname.includes("ol-ti-itcpfegem-beta/billService");
    }
    return url.hostname === "e-factura.sunat.gob.pe" &&
      url.pathname.includes("ol-ti-itcpfegem/billService");
  } catch {
    return false;
  }
}

function resolverRutaCertificado() {
  const configurada = texto(process.env.SUNAT_CERTIFICADO_PFX);
  if (!configurada) return "";
  return path.isAbsolute(configurada)
    ? configurada
    : path.resolve(process.cwd(), configurada);
}

function serieFacturaBeta() {
  return (texto(process.env.SUNAT_FACTURA_SERIE_BETA) || "F999").toUpperCase();
}

function serieFacturaProduccion() {
  return (
    texto(process.env.SUNAT_FACTURA_SERIE_PRODUCCION) ||
    texto(process.env.SUNAT_FACTURA_SERIE) ||
    "F001"
  ).toUpperCase();
}

function configuracionSunat() {
  const modo = modoSunat();
  return {
    habilitado: booleano(process.env.SUNAT_HABILITADO),
    modo,
    emisor: {
      ruc: texto(process.env.FACTURA_EMISOR_RUC),
      razonSocial: texto(process.env.FACTURA_EMISOR_RAZON_SOCIAL),
      nombreComercial: texto(process.env.FACTURA_EMISOR_NOMBRE_COMERCIAL),
      direccion: texto(process.env.FACTURA_EMISOR_DIRECCION),
      ubigeo: texto(process.env.FACTURA_EMISOR_UBIGEO),
      codigoLocal: texto(process.env.FACTURA_EMISOR_CODIGO_LOCAL) || "0000",
      departamento: texto(process.env.FACTURA_EMISOR_DEPARTAMENTO),
      provincia: texto(process.env.FACTURA_EMISOR_PROVINCIA),
      distrito: texto(process.env.FACTURA_EMISOR_DISTRITO),
      cuentaDetraccion: cuentaDetraccionEmisor(),
    },
    certificado: {
      ruta: resolverRutaCertificado(),
      clave: texto(process.env.SUNAT_CERTIFICADO_CLAVE),
    },
    sol: {
      usuario: texto(process.env.SUNAT_SOL_USUARIO),
      clave: texto(process.env.SUNAT_SOL_CLAVE),
    },
    factura: {
      serieBeta: serieFacturaBeta(),
      serieProduccion: serieFacturaProduccion(),
      serie: modo === "produccion" ? serieFacturaProduccion() : serieFacturaBeta(),
      endpoint:
        texto(process.env.SUNAT_FACTURA_ENDPOINT) ||
        (modo === "produccion"
          ? "https://e-factura.sunat.gob.pe/ol-ti-itcpfegem/billService"
          : "https://e-beta.sunat.gob.pe/ol-ti-itcpfegem-beta/billService"),
    },
    gre: {
      serieTransportista: (
        texto(process.env.SUNAT_GRE_TRANSPORTISTA_SERIE) || "V001"
      ).toUpperCase(),
      clientId: texto(process.env.SUNAT_GRE_CLIENT_ID),
      clientSecret: texto(process.env.SUNAT_GRE_CLIENT_SECRET),
      tokenEndpoint:
        texto(process.env.SUNAT_GRE_TOKEN_ENDPOINT) ||
        "https://api-seguridad.sunat.gob.pe/v1/clientessol/{client_id}/oauth2/token/",
      apiBase:
        texto(process.env.SUNAT_GRE_API_BASE) ||
        "https://api-cpe.sunat.gob.pe/v1/contribuyente/gem",
      betaDisponible: false,
    },
  };
}

function diagnosticarConfiguracion() {
  const config = configuracionSunat();
  const comunes = [];
  if (!config.habilitado) comunes.push("SUNAT_HABILITADO=true");
  if (!/^\d{11}$/.test(config.emisor.ruc)) comunes.push("FACTURA_EMISOR_RUC");
  if (!config.emisor.razonSocial) comunes.push("FACTURA_EMISOR_RAZON_SOCIAL");
  if (!config.emisor.direccion) comunes.push("FACTURA_EMISOR_DIRECCION");
  if (!esUbigeoValido(config.emisor.ubigeo)) comunes.push("FACTURA_EMISOR_UBIGEO");
  if (!endpointFacturaValido(config.factura.endpoint, config.modo)) {
    comunes.push(`SUNAT_FACTURA_ENDPOINT no corresponde al ambiente ${config.modo}`);
  }

  const factura = [...comunes];
  if (!config.certificado.ruta) factura.push("SUNAT_CERTIFICADO_PFX (requerido para firmar el XML, también en beta)");
  else if (!fs.existsSync(config.certificado.ruta)) factura.push("SUNAT_CERTIFICADO_PFX (archivo no encontrado)");
  if (!config.certificado.clave) factura.push("SUNAT_CERTIFICADO_CLAVE");
  if (config.modo === "produccion") {
    if (!config.sol.usuario) factura.push("SUNAT_SOL_USUARIO");
    if (!config.sol.clave) factura.push("SUNAT_SOL_CLAVE");
  }
  if (!/^F[A-Z0-9]{3}$/.test(config.factura.serie)) {
    factura.push(config.modo === "beta" ? "SUNAT_FACTURA_SERIE_BETA (formato FXXX)" : "SUNAT_FACTURA_SERIE_PRODUCCION (formato FXXX)");
  }
  if (config.factura.serieBeta === config.factura.serieProduccion) {
    factura.push("las series beta y producción deben ser diferentes");
  }

  const gre = [...comunes];
  if (config.modo === "beta") {
    gre.push("la API REST de la Nueva GRE usa el canal de producción; el envío queda bloqueado en modo beta; use el validador local SFS");
  } else {
    if (!config.certificado.ruta) gre.push("SUNAT_CERTIFICADO_PFX");
    else if (!fs.existsSync(config.certificado.ruta)) gre.push("SUNAT_CERTIFICADO_PFX (archivo no encontrado)");
    if (!config.certificado.clave) gre.push("SUNAT_CERTIFICADO_CLAVE");
    if (!config.sol.usuario) gre.push("SUNAT_SOL_USUARIO");
    if (!config.sol.clave) gre.push("SUNAT_SOL_CLAVE");
    if (!config.gre.clientId) gre.push("SUNAT_GRE_CLIENT_ID");
    if (!config.gre.clientSecret) gre.push("SUNAT_GRE_CLIENT_SECRET");
  }
  if (!/^V[A-Z0-9]{3}$/.test(config.gre.serieTransportista)) {
    gre.push("SUNAT_GRE_TRANSPORTISTA_SERIE (formato VXXX)");
  }

  return {
    habilitado: config.habilitado,
    modo: config.modo,
    factura: { lista: factura.length === 0, faltantes: factura },
    gre: {
      lista: gre.length === 0 && config.modo === "produccion",
      beta_disponible: false,
      beta_motivo: "La API REST configurada para Nueva GRE no tiene un ambiente beta documentado; SUNAT ofrece validación local de XML con SFS.",
      faltantes: gre,
    },
    emisor: {
      ruc: config.emisor.ruc,
      razon_social: config.emisor.razonSocial,
      ubigeo: config.emisor.ubigeo,
    },
    series: {
      factura: config.factura.serie,
      factura_beta: config.factura.serieBeta,
      factura_produccion: config.factura.serieProduccion,
      gre_transportista: config.gre.serieTransportista,
    },
  };
}

function exigirConfiguracion(tipo) {
  const diagnostico = diagnosticarConfiguracion();
  if (tipo === "gre" && diagnostico.modo === "beta") {
    const error = new Error(
      "La integración REST de Nueva GRE está configurada solo para producción y no tiene un sandbox verificado. En modo beta, el envío queda bloqueado para evitar transmitir una guía real; valide el XML localmente con SFS."
    );
    error.status = 409;
    error.codigo = "SUNAT_GRE_SIN_BETA";
    throw error;
  }
  const canal = diagnostico[tipo];
  if (!canal?.lista) {
    const error = new Error(
      `La integración SUNAT de ${tipo} no está lista. Falta configurar: ${canal?.faltantes.join(", ")}.`
    );
    error.status = 503;
    error.codigo = "SUNAT_CONFIG_INCOMPLETA";
    throw error;
  }
  return configuracionSunat();
}

module.exports = {
  CUENTA_DETRACCION_PREDETERMINADA,
  cuentaDetraccionEmisor,
  configuracionSunat,
  diagnosticarConfiguracion,
  exigirConfiguracion,
};
