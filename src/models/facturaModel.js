const mongoose = require("mongoose");
const nubefactSchema = require("./nubefactSchema");

const texto = (valorPredeterminado = "") => ({
  type: String,
  trim: true,
  default: valorPredeterminado,
});

const dinero = () => ({
  type: Number,
  min: 0,
  default: 0,
});

function esDeServicio() {
  return this.origen !== "MANUAL";
}

const facturaSchema = new mongoose.Schema(
  {
    numero: {
      type: String,
      required: true,
      unique: true,
      index: true,
      match: /^(?:SIM-E001-\d{6}|F[A-Z0-9]{3}-\d{1,8})$/,
    },
    // SERVICIO: generada desde una preliquidación aprobada.
    // MANUAL: ingresada a mano, sin operación ni preliquidación vinculada.
    origen: {
      type: String,
      enum: ["SERVICIO", "MANUAL"],
      default: "SERVICIO",
      index: true,
    },
    preliquidacion: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Preliquidacion",
      required: esDeServicio,
    },
    version_preliquidacion: { type: Number, min: 0 },
    revision_preliquidacion: { type: Number, min: 1 },
    revision_cobranza: { type: Number, default: 0, select: false },
    acuerdo_cobro: {
      permite_parciales: { type: Boolean, default: false },
      detalle: { type: String, trim: true, maxlength: 500, default: "" },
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
    responsable: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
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
    emisor: {
      ruc: texto(),
      razon_social: texto(),
      nombre_comercial: texto(),
      direccion_fiscal: texto(),
      cuenta_detraccion: texto(),
    },
    cliente: {
      referencia: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Entidad",
        default: null,
      },
      ruc: texto(),
      razon_social: texto(),
      direccion_fiscal: texto(),
    },
    comprobante: {
      fecha_emision: {
        type: Date,
        required: true,
      },
      fecha_vencimiento: {
        type: Date,
        default: null,
      },
      moneda: {
        type: String,
        enum: ["PEN"],
        default: "PEN",
      },
      forma_pago: {
        type: String,
        enum: ["CONTADO", "CREDITO"],
        default: "CONTADO",
      },
      dias_credito: {
        type: Number,
        min: 0,
        default: 0,
      },
      observacion: texto(),
    },
    servicio: {
      cantidad: {
        type: Number,
        min: 0,
        default: 1,
      },
      unidad_medida: texto("UNIDAD"),
      descripcion: texto(),
      valor_unitario: dinero(),
    },
    referencias: {
      numero_orden_servicio: texto(),
      numero_cotizacion: texto(),
      tipo_servicio: texto(),
      origen: texto(),
      destino: texto(),
      punto_partida_ubigeo: texto(),
      punto_partida_direccion: texto(),
      punto_llegada_ubigeo: texto(),
      punto_llegada_direccion: texto(),
      contenedor_numero: texto(),
      guia_remision_remitente: texto(),
      guia_remision_transportista: texto(),
      registro_mtc: texto(),
    },
    totales: {
      subtotal: dinero(),
      igv_porcentaje: dinero(),
      igv: dinero(),
      total: dinero(),
      monto_letras: texto(),
    },
    detraccion: {
      aplica: {
        type: Boolean,
        default: false,
      },
      codigo_bien_servicio: texto("027"),
      descripcion_bien_servicio: texto("Servicio de transporte de carga"),
      medio_pago: texto("001"),
      descripcion_medio_pago: texto("Deposito en cuenta"),
      porcentaje: dinero(),
      importe_operacion: dinero(),
      valor_referencial: dinero(),
      valor_referencial_servicio: dinero(),
      valor_referencial_carga_efectiva: dinero(),
      valor_referencial_carga_util_nominal: dinero(),
      base_calculo: dinero(),
      monto: dinero(),
      detalle_viaje: texto(),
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
  {
    timestamps: true,
    collection: "facturas_simuladas",
  }
);

// Una factura por preliquidación y por operación. Los índices son parciales
// para que las facturas manuales (sin esos vínculos) no colisionen entre sí.
facturaSchema.index(
  { preliquidacion: 1 },
  { unique: true, partialFilterExpression: { preliquidacion: { $type: "objectId" } } }
);
facturaSchema.index(
  { operacion: 1 },
  { unique: true, partialFilterExpression: { operacion: { $type: "objectId" } } }
);

facturaSchema.plugin(require("./plugins/protegerHistorial"));

module.exports =
  mongoose.models.Factura || mongoose.model("Factura", facturaSchema);
