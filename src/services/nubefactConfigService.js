function texto(valor) {
  return String(valor ?? "").trim();
}

function modoNubefact() {
  const modo = texto(process.env.NUBEFACT_MODO).toLowerCase();
  if (["produccion", "producción", "production"].includes(modo)) return "produccion";
  if (["demo", "prueba", "test"].includes(modo)) return "demo";
  return "";
}

function enteroNoNegativo(valor, predeterminado = 0) {
  if (valor === undefined || valor === null || texto(valor) === "") return predeterminado;
  const numero = Number(valor);
  return Number.isInteger(numero) && numero >= 0 ? numero : NaN;
}

function analizarRuta(ruta) {
  try {
    const url = new URL(ruta);
    const protocoloValido = url.protocol === "https:";
    const hostValido = url.hostname === "api.nubefact.com" ||
      url.hostname === "api.pse.pe" ||
      url.hostname.endsWith(".nubefact.com");
    const rutaValida = /^\/api\/v1\/[A-Za-z0-9-]+\/?$/.test(url.pathname);
    const sinExtras = !url.search && !url.hash && !url.username && !url.password;
    return {
      valida: protocoloValido && hostValido && rutaValida && sinExtras,
      host: url.hostname,
    };
  } catch {
    return { valida: false, host: "" };
  }
}

function configuracionNubefact() {
  const timeoutConfigurado = Number(process.env.NUBEFACT_TIMEOUT_MS || 30_000);
  return {
    modo: modoNubefact(),
    principal: texto(process.env.EMISION_FISCAL_PROVEEDOR).toLowerCase() === "nubefact",
    ruta: texto(process.env.NUBEFACT_API_URL),
    token: texto(process.env.NUBEFACT_API_TOKEN),
    series: {
      factura: (texto(process.env.NUBEFACT_FACTURA_SERIE) || "FFF1").toUpperCase(),
      greTransportista: (
        texto(process.env.NUBEFACT_GRE_TRANSPORTISTA_SERIE) ||
        texto(process.env.SUNAT_GRE_TRANSPORTISTA_SERIE) ||
        "VVV1"
      ).toUpperCase(),
    },
    correlativosIniciales: {
      factura: enteroNoNegativo(process.env.NUBEFACT_FACTURA_CORRELATIVO_INICIAL, 0),
      greTransportista: enteroNoNegativo(
        process.env.NUBEFACT_GRE_TRANSPORTISTA_CORRELATIVO_INICIAL,
        0
      ),
    },
    timeoutMs: Number.isFinite(timeoutConfigurado)
      ? Math.min(60_000, Math.max(5_000, Math.trunc(timeoutConfigurado)))
      : 30_000,
  };
}

function diagnosticarConfiguracionNubefact() {
  const config = configuracionNubefact();
  const ruta = analizarRuta(config.ruta);
  const faltantes = [];
  if (!config.modo) faltantes.push("NUBEFACT_MODO debe ser demo o produccion");
  if (!config.ruta) faltantes.push("NUBEFACT_API_URL");
  else if (!ruta.valida) faltantes.push("NUBEFACT_API_URL debe ser una ruta HTTPS /api/v1/... de Nubefact");
  if (!config.token) faltantes.push("NUBEFACT_API_TOKEN");
  else if (config.token.length < 32 || /\s/.test(config.token)) {
    faltantes.push("NUBEFACT_API_TOKEN no tiene un formato válido");
  }
  if (config.principal && !/^F[A-Z0-9]{3}$/.test(config.series.factura)) {
    faltantes.push("NUBEFACT_FACTURA_SERIE (formato FXXX)");
  }
  if (config.principal && !/^V[A-Z0-9]{3}$/.test(config.series.greTransportista)) {
    faltantes.push("NUBEFACT_GRE_TRANSPORTISTA_SERIE (formato VXXX)");
  }
  if (config.principal && !Number.isInteger(config.correlativosIniciales.factura)) {
    faltantes.push("NUBEFACT_FACTURA_CORRELATIVO_INICIAL debe ser un entero no negativo");
  }
  if (config.principal && !Number.isInteger(config.correlativosIniciales.greTransportista)) {
    faltantes.push("NUBEFACT_GRE_TRANSPORTISTA_CORRELATIVO_INICIAL debe ser un entero no negativo");
  }
  return {
    lista: faltantes.length === 0,
    modo: config.modo,
    host: ruta.host,
    timeout_ms: config.timeoutMs,
    token_configurado: Boolean(config.token),
    proveedor_principal: config.principal,
    series: {
      factura: config.series.factura,
      gre_transportista: config.series.greTransportista,
    },
    faltantes,
  };
}

function exigirConfiguracionNubefact() {
  const diagnostico = diagnosticarConfiguracionNubefact();
  if (!diagnostico.lista) {
    const error = new Error(
      `La integración Nubefact no está lista. Revise: ${diagnostico.faltantes.join(", ")}.`
    );
    error.status = 503;
    error.codigo = "NUBEFACT_CONFIG_INCOMPLETA";
    throw error;
  }
  return configuracionNubefact();
}

module.exports = {
  configuracionNubefact,
  diagnosticarConfiguracionNubefact,
  exigirConfiguracionNubefact,
};
