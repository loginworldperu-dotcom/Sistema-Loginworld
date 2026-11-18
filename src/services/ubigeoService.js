const catalogo = require("../data/ubigeos-peru.json");

const registros = Object.freeze(
  catalogo.registros.map((item) => Object.freeze({ ...item }))
);
const porCodigo = new Map(registros.map((item) => [item.codigo, item]));

function normalizarTexto(valor) {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

function obtenerUbigeo(codigo) {
  return porCodigo.get(String(codigo ?? "").trim()) || null;
}

function esUbigeoValido(codigo) {
  return Boolean(obtenerUbigeo(codigo));
}

function inferirUbigeoDesdeDireccion(direccion) {
  const entrada = ` ${normalizarTexto(direccion)} `;
  if (entrada.trim().length < 4) return null;

  const candidatos = registros
    .map((item) => {
      const distrito = normalizarTexto(item.distrito);
      if (distrito.length < 4 || !entrada.includes(` ${distrito} `)) return null;
      const provincia = normalizarTexto(item.provincia);
      const departamento = normalizarTexto(item.departamento);
      return {
        item,
        puntaje:
          distrito.length * 10 +
          (entrada.includes(` ${provincia} `) ? 3 : 0) +
          (entrada.includes(` ${departamento} `) ? 1 : 0),
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.puntaje - a.puntaje);

  if (!candidatos.length) return null;
  if (
    candidatos[1] &&
    candidatos[0].puntaje === candidatos[1].puntaje &&
    candidatos[0].item.codigo !== candidatos[1].item.codigo
  ) {
    return null;
  }
  return candidatos[0].item;
}

function respuestaCatalogo() {
  return {
    fuente: catalogo.fuente,
    url_fuente: catalogo.url_fuente,
    fecha_fuente: catalogo.fecha_fuente,
    registros,
  };
}

module.exports = {
  esUbigeoValido,
  inferirUbigeoDesdeDireccion,
  normalizarTexto,
  obtenerUbigeo,
  respuestaCatalogo,
};
