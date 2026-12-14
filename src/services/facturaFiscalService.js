function canalFiscal(documento) {
  if (documento?.nubefact?.modo) {
    return { proveedor: "nubefact", modo: documento.nubefact.modo };
  }
  if (documento?.sunat?.modo) {
    return { proveedor: "sunat", modo: documento.sunat.modo };
  }
  return { proveedor: "", modo: "" };
}

function esDocumentoFiscalProduccion(documento) {
  return canalFiscal(documento).modo === "produccion" &&
    ["ACEPTADA", "OBSERVADA"].includes(String(documento?.estado || "").toUpperCase());
}

function filtroFacturaFiscalProduccion(extra = {}) {
  return {
    ...extra,
    estado: { $in: ["ACEPTADA", "OBSERVADA"] },
    $or: [
      { "nubefact.modo": "produccion" },
      { "sunat.modo": "produccion", "nubefact.modo": { $in: [null, ""] } },
    ],
  };
}

function codigoFiscal(documento) {
  const canal = canalFiscal(documento);
  return canal.proveedor === "nubefact"
    ? documento?.nubefact?.codigo
    : documento?.sunat?.codigo;
}

function cadenaQrFiscal(documento) {
  return String(documento?.nubefact?.cadena_qr || "").trim();
}

module.exports = {
  cadenaQrFiscal,
  canalFiscal,
  codigoFiscal,
  esDocumentoFiscalProduccion,
  filtroFacturaFiscalProduccion,
};
