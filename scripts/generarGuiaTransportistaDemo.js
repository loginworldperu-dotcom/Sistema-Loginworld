const fs = require("node:fs");
const path = require("node:path");

const {
  generarGuiaTransportistaPdf,
} = require("../src/services/guiaTransportistaPdfService");

const salidaDirectorio = path.join(__dirname, "../output/pdf");
const salidaArchivo = path.join(
  salidaDirectorio,
  "guia-remision-transportista-demo.pdf"
);

fs.mkdirSync(salidaDirectorio, { recursive: true });

const guia = {
  numero_orden_servicio: "LWD017777",
  remitente: {
    numero: "EG07-4517",
  },
  transportista: {
    estado: "SIMULADA",
    numero: "SIM-GRT-000001",
    fecha_emision: new Date("2026-08-25T21:15:00.000Z"),
    fecha_inicio_traslado: new Date("2026-08-26T13:00:00.000Z"),
    punto_partida:
      "AV. CONTRALMIRANTE RAYGADA NRO. 111 - ENTRADA DEL PUERTO - CALLAO",
    punto_partida_ubigeo: "070101",
    punto_partida_codigo_local: "0000",
    punto_llegada:
      "AV. OQUENDO MZ. H-S URB. INDUSTRIAL OQUENDO - CALLAO",
    punto_llegada_ubigeo: "070101",
    punto_llegada_codigo_local: "0000",
    emisor: {
      ruc: "20613059548",
      razon_social: "LOGISTC WORLD INTERNATIONAL S.A.C.",
      direccion:
        "URB. VILLA GENOVA MZA. C LOTE. 18 - SAN MARTIN DE PORRES - LIMA - LIMA",
    },
    remitente: {
      ruc: "20100312736",
      razon_social: "MERCANTIL S.A.",
    },
    destinatario: {
      ruc: "20100312736",
      razon_social: "MERCANTIL S.A.",
      direccion: "AV. OQUENDO MZ. H-S URB. INDUSTRIAL OQUENDO - CALLAO",
    },
    subcontratador: {
      ruc: "20552103816",
      razon_social: "TRANSPORTES ASOCIADOS S.A.C.",
    },
    pagador: {
      ruc: "20100312736",
      razon_social: "MERCANTIL S.A.",
    },
    guia_remitente_numero: "EG07-4517",
    carga: {
      descripcion: "CONTENEDOR DE IMPORTACION CON CARGA GENERAL",
      cantidad: 1,
      unidad_medida: "UNIDAD",
      peso_bruto: 27816,
      unidad_peso: "KGM",
      contenedor_numero: "MRSU7451168",
      precinto_numero: "MLCN7626201",
    },
    traslado: {
      transbordo_programado: false,
      retorno_vehiculo_vacio: false,
      retorno_envases_vacios: false,
      transporte_subcontratado: false,
      pagador_flete: "REMITENTE",
    },
    vehiculo: {
      placa_principal: "ATV723",
      placa_secundaria: "T6Y988",
      tipo: "TRACTO",
      marca: "VOLVO",
      modelo: "FH",
      registro_mtc: "1528381CNG",
    },
    conductor: {
      nombre: "MERA PARRINANGO JOSE JAIME",
      documento: "10195725",
      licencia: "Q10195725",
    },
    observaciones: "",
  },
};

const salida = fs.createWriteStream(salidaArchivo);
salida.on("finish", () => console.log(salidaArchivo));
salida.on("error", (error) => {
  console.error(error);
  process.exitCode = 1;
});

generarGuiaTransportistaPdf(guia, salida);
