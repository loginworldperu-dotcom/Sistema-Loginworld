const fs = require("node:fs");
const path = require("node:path");
const AdmZip = require("adm-zip");
const { DOMParser } = require("@xmldom/xmldom");

const raiz = path.resolve(__dirname, "..");
const origen = path.join(
  raiz,
  "audit",
  "sunat-2026-09-28",
  "fuentes",
  "UBIGEODISTRITOS.xlsx"
);
const destino = path.join(raiz, "src", "data", "ubigeos-peru.json");

function textoNodo(nodo) {
  return nodo?.textContent || "";
}

function columna(referencia = "") {
  return referencia.replace(/\d/g, "");
}

function leerXlsx(ruta) {
  const zip = new AdmZip(ruta);
  const parser = new DOMParser();
  const sharedXml = parser.parseFromString(
    zip.readAsText("xl/sharedStrings.xml"),
    "text/xml"
  );
  const compartidos = Array.from(sharedXml.getElementsByTagName("si")).map(
    (nodo) => Array.from(nodo.getElementsByTagName("t")).map(textoNodo).join("")
  );
  const hoja = parser.parseFromString(
    zip.readAsText("xl/worksheets/sheet1.xml"),
    "text/xml"
  );

  return Array.from(hoja.getElementsByTagName("row")).map((fila) => {
    const valores = {};
    Array.from(fila.getElementsByTagName("c")).forEach((celda) => {
      const valor = textoNodo(celda.getElementsByTagName("v")[0]);
      valores[columna(celda.getAttribute("r"))] =
        celda.getAttribute("t") === "s" ? compartidos[Number(valor)] : valor;
    });
    return valores;
  });
}

if (!fs.existsSync(origen)) {
  throw new Error(`No se encontró el catálogo oficial: ${origen}`);
}

const filas = leerXlsx(origen);
const registros = filas
  .slice(1)
  .map((fila) => ({
    codigo: String(fila.A || "").padStart(6, "0"),
    departamento: String(fila.B || "").trim(),
    provincia: String(fila.C || "").trim(),
    distrito: String(fila.D || "").trim(),
  }))
  .filter(
    (item) =>
      /^\d{6}$/.test(item.codigo) &&
      item.departamento &&
      item.provincia &&
      item.distrito
  );

if (registros.length < 1800) {
  throw new Error(`El catálogo parece incompleto: ${registros.length} registros.`);
}

fs.mkdirSync(path.dirname(destino), { recursive: true });
fs.writeFileSync(
  destino,
  `${JSON.stringify(
    {
      fuente: "INEI - Plataforma Nacional de Datos Abiertos / Catálogo SUNAT N.° 13",
      url_fuente:
        "https://www.datosabiertos.gob.pe/sites/default/files/UBIGEODISTRITOS.XLSX",
      fecha_fuente: "2018-06-26",
      registros,
    },
    null,
    2
  )}\n`,
  "utf8"
);

console.log(`Catálogo generado: ${registros.length} ubigeos en ${destino}`);
