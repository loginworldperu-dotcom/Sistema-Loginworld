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

module.exports = {
  construirObservaciones,
  indicador,
  normalizarNumeroGuia,
  numeroGuiaRemitenteValido,
  redondearPeso,
};
