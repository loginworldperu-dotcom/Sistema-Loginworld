const { createHash } = require("node:crypto");

const ESTADOS_GRE_VIGENTES = [
  "SIMULADA", "BORRADOR", "ENVIANDO", "INCIERTO",
  "ACEPTADA", "OBSERVADA", "RECHAZADA", "ERROR",
];

function texto(valor) {
  return typeof valor === "string" ? valor.trim() : "";
}

function normalizarNumeroGuia(valor) {
  return texto(valor)
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/-+/g, "-");
}

function numeroGuiaRemitenteValido(valor) {
  return /^[A-Z0-9]{4}-\d{1,10}$/.test(
    normalizarNumeroGuia(valor)
  );
}

function redondearPeso(valor) {
  return Math.round((Math.max(0, Number(valor || 0)) + Number.EPSILON) * 1000) / 1000;
}

function construirObservaciones({ observacion }) {
  return texto(observacion);
}

function indicador(valor) {
  return valor ? "SI" : "NO";
}

function diaLimaGre(valor) {
  const fecha = valor ? new Date(valor) : null;
  if (!fecha || Number.isNaN(fecha.getTime())) return "";
  return new Date(fecha.getTime() - 5 * 3600 * 1000).toISOString().slice(0, 10);
}

function huellaTraslado(guia) {
  const { remitente = {}, transportista = {} } = guia;
  const normalizar = (valor) => texto(valor).normalize("NFC").toUpperCase().replace(/\s+/g, " ");
  const guiaRemitente = normalizarNumeroGuia(remitente.numero).replace(/-0+(?=\d)/, "-");
  const carga = transportista.carga || {};
  const pesoKg = Number(carga.peso_bruto || 0) * (carga.unidad_peso === "TNE" ? 1000 : 1);
  const datos = [
    guiaRemitente,
    ...(guiaRemitente ? [] : [
      normalizar(guia.numero_orden_servicio),
      normalizar(remitente.documento_relacionado_tipo),
      normalizar(remitente.documento_relacionado_numero),
    ]),
    texto(remitente.emisor?.ruc),
    texto(remitente.destinatario?.ruc),
    diaLimaGre(transportista.fecha_inicio_traslado || remitente.fecha_emision),
    ...["partida", "llegada"].flatMap((punto) => [
      normalizar(remitente[`punto_${punto}`]),
      texto(remitente[`punto_${punto}_ubigeo`]),
      texto(remitente[`punto_${punto}_codigo_local`]) || "0000",
    ]),
    ...["placa_principal", "placa_secundaria"].map((campo) =>
      normalizar(transportista.vehiculo?.[campo]).replace(/[\s-]/g, "")
    ),
    normalizar(carga.descripcion),
    Number(carga.cantidad || 0),
    normalizar(carga.unidad_medida) || "UNIDAD",
    redondearPeso(pesoKg),
    normalizar(carga.contenedor_numero),
    normalizar(carga.precinto_numero),
    Boolean(transportista.traslado?.retorno_vehiculo_vacio),
    Boolean(transportista.traslado?.retorno_envases_vacios),
  ];
  return createHash("sha256").update(JSON.stringify(datos)).digest("hex");
}

module.exports = {
  ESTADOS_GRE_VIGENTES,
  construirObservaciones,
  diaLimaGre,
  huellaTraslado,
  indicador,
  normalizarNumeroGuia,
  numeroGuiaRemitenteValido,
  redondearPeso,
};
