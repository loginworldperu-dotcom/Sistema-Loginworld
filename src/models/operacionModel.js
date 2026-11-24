const mongoose = require("mongoose");

const incidenciaSchema = new mongoose.Schema(
    {
    fecha: {
      type: Date,
      default: Date.now,
    },

    tipo: {
      type: String,
      trim: true,
      default: "OTRO",
    },

    descripcion: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
  },
  {
    _id: true,
  }
);

const campoTexto = () => ({
  type: String,
  trim: true,
  default: "",
});

const campoFecha = () => ({
  type: Date,
  default: null,
});

const trayectoSchema = new mongoose.Schema(
  {
    punto_inicio: campoTexto(),
    punto_final: campoTexto(),
    punto_devolucion: campoTexto(),
  },
  { _id: false }
);

// Copia de los datos principales usados al generar la operación.
// Más adelante se completará desde la cotización para conservar el histórico.
const datosCotizadosSchema = new mongoose.Schema(
  {
    numero_orden_servicio: campoTexto(),
    numero_cotizacion: campoTexto(),
    proveedor_nombre: campoTexto(),
    proveedor_ruc: campoTexto(),
    cliente_nombre: campoTexto(),
    cliente_ruc: campoTexto(),
    cliente_contacto: campoTexto(),
    cliente_celular: campoTexto(),
    servicio_empresa_nombre: campoTexto(),
    tipo_carga: campoTexto(),
    tipo_servicio: campoTexto(),
    carga_descripcion: campoTexto(),
    peso_total: {
      type: Number,
      min: 0,
      default: 0,
    },
  },
  {
    _id: false,
  }
);

// Campos 25 al 65 del cuadro de seguimiento operativo.
const trazabilidadSchema = new mongoose.Schema(
  {
    ruta_tipo: { type: String, enum: ["", "VACIO", "PUERTO", "CLIENTE"], default: "" },
    etapa_activa: { type: String, enum: ["", "VACIO_RECOJO", "PUERTO_RECOJO", "CLIENTE_RECOJO", "CLIENTE_DESCARGA", "PUERTO_DESCARGA", "VACIO_DEVOLUCION"], default: "" },
    vacio_punto: campoTexto(),
    vacio_h_cita: campoTexto(),
    vacio_h_llegada: campoTexto(),
    vacio_h_ingreso: campoTexto(),
    vacio_h_inicio_carga: campoTexto(),
    vacio_h_termino_carga: campoTexto(),
    vacio_h_salida: campoTexto(),
    vacio_fecha: campoFecha(),

    puerto_recojo_punto: campoTexto(),
    puerto_recojo_h_cita: campoTexto(),
    puerto_recojo_h_llegada: campoTexto(),
    puerto_recojo_h_inicio_carga: campoTexto(),
    puerto_recojo_h_termino_carga: campoTexto(),
    puerto_recojo_h_salida: campoTexto(),
    puerto_recojo_fecha: campoFecha(),

    cliente_recojo_punto: campoTexto(),
    cliente_recojo_h_cita: campoTexto(),
    cliente_recojo_h_llegada: campoTexto(),
    cliente_recojo_h_inicio_carga: campoTexto(),
    cliente_recojo_h_termino_carga: campoTexto(),
    cliente_recojo_h_salida: campoTexto(),
    cliente_recojo_fecha: campoFecha(),

    cliente_descarga_punto: campoTexto(),
    cliente_descarga_h_cita: campoTexto(),
    cliente_descarga_h_llegada: campoTexto(),
    cliente_descarga_h_inicio_descarga: campoTexto(),
    cliente_descarga_h_termino_descarga: campoTexto(),
    cliente_descarga_h_salida: campoTexto(),
    cliente_descarga_fecha: campoFecha(),

    puerto_descarga_punto: campoTexto(),
    puerto_descarga_h_cita: campoTexto(),
    puerto_descarga_h_llegada: campoTexto(),
    puerto_descarga_h_inicio_descarga: campoTexto(),
    puerto_descarga_h_termino_descarga: campoTexto(),
    puerto_descarga_h_salida: campoTexto(),
    puerto_descarga_fecha: campoFecha(),

    devolucion_vacio_punto: campoTexto(),
    devolucion_vacio_h_cita: campoTexto(),
    devolucion_vacio_h_llegada: campoTexto(),
    devolucion_vacio_h_inicio_descarga: campoTexto(),
    devolucion_vacio_h_termino_descarga: campoTexto(),
    devolucion_vacio_h_salida: campoTexto(),
    devolucion_vacio_fecha: campoFecha(),
  },
  {
    _id: false,
  }
);

const documentosOperacionSchema = new mongoose.Schema(
  {
    factura_cliente: campoTexto(),
    documento_bl: campoTexto(),
    documento_bk: campoTexto(),
    contenedor_numero: campoTexto(),
    dua_numero: campoTexto(),
    dam_numero: campoTexto(),
    gr_remitente: campoTexto(),
    gr_transportista_proveedor: campoTexto(),
    gr_transportista_logistc_world: campoTexto(),
  },
  {
    _id: false,
  }
);

// Cada contenedor o vehículo de la operación puede tener su propio proveedor.
const asignacionUnidadSchema = new mongoose.Schema(
  {
    tipo: {
      type: String,
      enum: ["CONTENEDOR", "VEHICULO"],
      default: "CONTENEDOR",
    },
    referencia: campoTexto(),
    descripcion: campoTexto(),
    contenedor_numero: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },
    proveedor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Entidad",
      required: true,
    },
    proveedor_nombre: campoTexto(),
    proveedor_ruc: campoTexto(),
    // Monto acordado con el proveedor por este contenedor/vehículo, sin IGV.
    costo: {
      type: Number,
      min: 0,
      default: 0,
    },
    placa: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },
    conductor_nombre: campoTexto(),
  },
  {
    _id: true,
  }
);

// Se reserva este bloque para Finanzas. Todavía no se muestra en Operaciones.
const facturacionSchema = new mongoose.Schema(
  {
    fecha_facturacion_logistc: campoFecha(),
    nro_factura_logistc: campoTexto(),
    fecha_facturacion_proveedor: campoFecha(),
    nro_factura_proveedor: campoTexto(),
    monto_factura_proveedor_subtotal: {
      type: Number,
      min: 0,
      default: 0,
    },
    igv_factura_proveedor: {
      type: Number,
      min: 0,
      default: 0,
    },
    total_factura_proveedor: {
      type: Number,
      min: 0,
      default: 0,
    },
    fecha_recepcion_docs_fisico: campoFecha(),
    estado_facturacion_completado: {
      type: Boolean,
      default: false,
    },
    nro_detraccion: campoTexto(),
    fecha_detraccion: campoFecha(),
    monto_detraccion: {
      type: Number,
      min: 0,
      default: 0,
    },
    saldo_final_pagar_proveedor: {
      type: Number,
      min: 0,
      default: 0,
    },
    fecha_estimada_pago_proveedor: campoFecha(),
    estado_pago_final: {
      type: String,
      enum: ["PENDIENTE", "PAGADO"],
      default: "PENDIENTE",
    },
  },
  {
    _id: false,
  }
);

const operacionSchema = new mongoose.Schema(
  {
    // Cada operación nace desde una cotización aceptada.
    cotizacion: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Cotizacion",
      required: true,
      unique: true,
    },

    // Proveedor finalmente asignado a la operación.
    proveedor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Entidad",
      required: true,
    },

    // Proveedores por contenedor / unidad de carga. `proveedor` sigue siendo
    // el proveedor principal (el de la cotización) para preliquidación y pagos.
    asignaciones_unidades: {
      type: [asignacionUnidadSchema],
      default: [],
    },

    sub_proveedor_ruc_contratado: campoTexto(),
    sub_proveedor_nombre_contratado: campoTexto(),

    // Usuario que registra/controla la operación.
    responsable: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    datos_cotizados: {
      type: datosCotizadosSchema,
      default: () => ({}),
    },

    conductor: {
      nombre: {
        type: String,
        trim: true,
        default: "",
      },
      nombres: campoTexto(),
      apellidos: campoTexto(),

      documento: {
        type: String,
        trim: true,
        default: "",
      },

      licencia: {
        type: String,
        trim: true,
        default: "",
      },

      telefono: {
        type: String,
        trim: true,
        default: "",
      },
    },

    unidad: {
      placa: {
        type: String,
        trim: true,
        uppercase: true,
        default: "",
      },

      carreta_placa: {
        type: String,
        trim: true,
        uppercase: true,
        default: "",
      },

      tipo: {
        type: String,
        trim: true,
        default: "",
      },

      marca: campoTexto(),

      color: campoTexto(),

      modelo: campoTexto(),

      // Se conserva por compatibilidad con el formulario actual.
      marca_modelo: {
        type: String,
        trim: true,
        default: "",
      },

      mtc_registro: campoTexto(),

      gps_monitoreo: {
        type: Boolean,
        default: false,
      },
    },

    trayecto: {
      type: trayectoSchema,
      default: () => ({}),
    },

    fechas: {
      inicio: {
        type: Date,
        default: null,
      },

      fin: {
        type: Date,
        default: null,
      },
    },

    trazabilidad: {
      type: trazabilidadSchema,
      default: () => ({}),
    },

    horas_extra: {
      type: Number,
      min: 0,
      default: 0,
    },

    incidencias: {
      type: [incidenciaSchema],
      default: [],
    },

    observaciones: {
      type: String,
      trim: true,
      default: "",
    },

    documentos: {
      type: documentosOperacionSchema,
      default: () => ({}),
    },

    facturacion: {
      type: facturacionSchema,
      default: () => ({}),
    },

    estado: {
      type: String,
      enum: [
        "POR_REVISAR",
        "EN_CURSO",
        "FINALIZADA",
      ],
      default: "POR_REVISAR",
    },

    fecha_cierre: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,

    // La documentación conceptual usa "servicios" para almacenar
    // la ejecución operativa.
    collection: "servicios",
  }
);


// Evita horas negativas.
operacionSchema.pre("save", function () {
  if (Number(this.horas_extra || 0) < 0) {
    this.horas_extra = 0;
  }
});

operacionSchema.plugin(require("./plugins/protegerHistorial"));

module.exports = mongoose.model("Operacion", operacionSchema);

