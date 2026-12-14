const mongoose = require("mongoose");
const nubefactSchema = require("./nubefactSchema");
const { ESTADOS_GRE_VIGENTES } = require("../services/guiaRemisionService");

const texto = (valorPredeterminado = "") => ({
  type: String,
  trim: true,
  default: valorPredeterminado,
});

const fecha = () => ({
  type: Date,
  default: null,
});

const entidadSchema = new mongoose.Schema(
  {
    ruc: texto(),
    razon_social: texto(),
    direccion: texto(),
  },
  { _id: false }
);

const cargaSchema = new mongoose.Schema(
  {
    descripcion: texto(),
    cantidad: {
      type: Number,
      min: 0,
      default: 1,
    },
    unidad_medida: texto("UNIDAD"),
    peso_bruto: {
      type: Number,
      min: 0,
      default: 0,
    },
    unidad_peso: texto("KGM"),
    contenedor_numero: texto(),
    precinto_numero: texto(),
  },
  { _id: false }
);

const remitenteSchema = new mongoose.Schema(
  {
    estado: {
      type: String,
      enum: ["REGISTRADA"],
      default: "REGISTRADA",
    },
    // Obligatorio en el flujo por operación (lo valida el controlador);
    // opcional en las guías manuales, donde se informa como relacionado.
    numero: {
      type: String,
      uppercase: true,
      trim: true,
      default: "",
    },
    fecha_emision: fecha(),
    motivo_traslado: texto("IMPORTACION"),
    modalidad_traslado: texto("PUBLICO"),
    punto_partida: texto(),
    punto_partida_ubigeo: texto(),
    punto_partida_codigo_local: texto("0000"),
    punto_llegada: texto(),
    punto_llegada_ubigeo: texto(),
    punto_llegada_codigo_local: texto("0000"),
    emisor: {
      type: entidadSchema,
      default: () => ({}),
    },
    destinatario: {
      type: entidadSchema,
      default: () => ({}),
    },
    subcontratador: {
      type: entidadSchema,
      default: () => ({}),
    },
    pagador: {
      type: entidadSchema,
      default: () => ({}),
    },
    documento_relacionado_tipo: texto(),
    documento_relacionado_numero: texto(),
    carga: {
      type: cargaSchema,
      default: () => ({}),
    },
    observaciones: texto(),
    registrado_por: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    fecha_registro: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const transportistaSchema = new mongoose.Schema(
  {
    estado: {
      type: String,
      enum: [
        "SIMULADA",
        "BORRADOR",
        "ENVIANDO",
        "INCIERTO",
        "ACEPTADA",
        "OBSERVADA",
        "RECHAZADA",
        "ANULADA",
        "CANCELADA",
        "ERROR",
      ],
      default: "BORRADOR",
    },
    numero: {
      type: String,
      uppercase: true,
      trim: true,
      default: "",
    },
    fecha_emision: fecha(),
    fecha_inicio_traslado: fecha(),
    fecha_entrega_transportista: fecha(),
    punto_partida: texto(),
    punto_partida_ubigeo: texto(),
    punto_partida_codigo_local: texto("0000"),
    punto_llegada: texto(),
    punto_llegada_ubigeo: texto(),
    punto_llegada_codigo_local: texto("0000"),
    emisor: {
      type: entidadSchema,
      default: () => ({}),
    },
    remitente: {
      type: entidadSchema,
      default: () => ({}),
    },
    destinatario: {
      type: entidadSchema,
      default: () => ({}),
    },
    subcontratador: {
      type: entidadSchema,
      default: () => ({}),
    },
    pagador: {
      type: entidadSchema,
      default: () => ({}),
    },
    guia_remitente_numero: texto(),
    carga: {
      type: cargaSchema,
      default: () => ({}),
    },
    traslado: {
      transbordo_programado: {
        type: Boolean,
        default: false,
      },
      retorno_vehiculo_vacio: {
        type: Boolean,
        default: false,
      },
      retorno_envases_vacios: {
        type: Boolean,
        default: false,
      },
      transporte_subcontratado: {
        type: Boolean,
        default: false,
      },
      pagador_flete: texto(),
    },
    vehiculo: {
      placa_principal: texto(),
      placa_secundaria: texto(),
      tipo: texto(),
      marca: texto(),
      modelo: texto(),
      registro_mtc: texto(),
    },
    conductor: {
      nombre: texto(),
      nombres: texto(),
      apellidos: texto(),
      documento: texto(),
      licencia: texto(),
    },
    numero_orden_servicio: texto(),
    observaciones: texto(),
    observacion_adicional: texto(),
    historial: { type: [mongoose.Schema.Types.Mixed], default: [] },
    emitido_por: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    sunat: {
      modo: texto(),
      ticket: texto(),
      codigo: texto(),
      descripcion: texto(),
      observaciones: {
        type: [String],
        default: [],
      },
      nombre_xml: texto(),
      hash_xml: texto(),
      resumen_firma: texto(),
      valor_firma: texto(),
      archivo_xml_base64: {
        type: String,
        default: "",
        select: false,
      },
      cdr_zip_base64: {
        type: String,
        default: "",
        select: false,
      },
      enviado_en: {
        type: Date,
        default: null,
      },
      respondido_en: {
        type: Date,
        default: null,
      },
      intentos: { type: [mongoose.Schema.Types.Mixed], default: [], select: false },
    },
    nubefact: {
      type: nubefactSchema,
      default: () => ({}),
    },
  },
  { _id: false }
);

function esDeServicio() {
  return this.origen !== "MANUAL";
}

const guiaRemisionSchema = new mongoose.Schema(
  {
    // SERVICIO: guía vinculada a una operación. MANUAL: ingresada a mano.
    origen: {
      type: String,
      enum: ["SERVICIO", "MANUAL"],
      default: "SERVICIO",
      index: true,
    },
    operacion: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Operacion",
      required: esDeServicio,
    },
    cotizacion: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Cotizacion",
      required: esDeServicio,
    },
    numero_orden_servicio: texto(),
    numero_cotizacion: texto(),
    huella_traslado: { type: String, select: false },
    remitente: {
      type: remitenteSchema,
      required: true,
    },
    transportista: {
      type: transportistaSchema,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: "guias_remision",
  }
);

// Una guía por operación; parcial para admitir varias guías manuales.
guiaRemisionSchema.index(
  { operacion: 1 },
  { unique: true, partialFilterExpression: { operacion: { $type: "objectId" } } }
);

guiaRemisionSchema.index(
  { "transportista.numero": 1 },
  { unique: true, sparse: true }
);

guiaRemisionSchema.index(
  { huella_traslado: 1 },
  {
    unique: true,
    partialFilterExpression: {
      huella_traslado: { $type: "string" },
      "transportista.estado": { $in: ESTADOS_GRE_VIGENTES },
    },
  }
);

guiaRemisionSchema.plugin(require("./plugins/protegerHistorial"));

module.exports =
  mongoose.models.GuiaRemision ||
  mongoose.model("GuiaRemision", guiaRemisionSchema);
