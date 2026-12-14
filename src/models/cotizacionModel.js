const mongoose = require("mongoose");
const {
    generarNumeroOrdenServicio
} = require("../services/ordenServicioService");

const detalleCargaSueltaSchema = new mongoose.Schema(
    {
        tipo: {
            type: String,
            enum: ["PALETA", "CAJA", "IBC", "BIGBAG", "RESMAS", "ROLLOS", "BOBINAS", "BOLSAS", "OTRO"],
            required: true
        },
        tipo_otro: {
            type: String,
            trim: true,
            default: ""
        },
        cantidad: {
            type: Number,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "La cantidad de carga suelta debe ser un número entero."
            },
            required: true
        },
        peso_unitario: {
            type: Number,
            min: 0,
            required: true
        },
        unidad_peso: {
            type: String,
            enum: ["KG", "TM"],
            required: true
        },
        peso_total_kg: {
            type: Number,
            min: 0,
            required: true
        },
        unidad_dimensiones: {
            type: String,
            enum: ["CM", "M"],
            default: "CM"
        },
        largo: { type: Number, min: 0, default: null },
        ancho: { type: Number, min: 0, default: null },
        alto: { type: Number, min: 0, default: null },
        volumen_unitario_m3: { type: Number, min: 0, default: null },
        volumen_total_m3: { type: Number, min: 0, default: null }
    },
    { _id: false }
);

// Contenedores cotizados: varias filas, cada una con tamaño, modelo y cantidad.
const contenedorCotizadoSchema = new mongoose.Schema(
    {
        tamano: { type: String, enum: ["20_FT", "40_FT"], required: true },
        modelo: {
            type: String,
            enum: ["DRY_STANDARD", "HIGH_CUBE", "OPEN_TOP", "FLAT_RACK", "REFRIGERADO"],
            required: true
        },
        cantidad: {
            type: Number,
            min: 1,
            default: 1,
            validate: { validator: Number.isInteger, message: "La cantidad de contenedores debe ser entera." }
        }
    },
    { _id: false }
);

// Unidades de transporte (vehículos) para carga suelta.
const unidadCargaSchema = new mongoose.Schema(
    {
        tipo_unidad: { type: String, trim: true, uppercase: true, default: "" },
        cantidad: {
            type: Number,
            min: 1,
            default: 1,
            validate: { validator: Number.isInteger, message: "La cantidad de unidades debe ser entera." }
        }
    },
    { _id: false }
);


//Esta parte fue modificada//

// =========================================================
// FASE 1 - MODELO DE COTIZACIONES
// =========================================================

const cotizacionSchema = new mongoose.Schema(
    {

        // =====================================================
        // 1. IDENTIFICACIÓN
        // =====================================================

        numero_cotizacion: {
            type: String,
            unique: true,
            index: true
        },

        numero_orden_servicio: {
            type: String,
            unique: true,
            sparse: true,
            index: true,
            match: /^LWD\d{4,}$/
        },


        // =====================================================
        // 2. USUARIO / VENDEDOR
        // =====================================================

        vendedor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },


        // =====================================================
        // 3. CLIENTE
        // =====================================================

        cliente: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Entidad",
            required: true,
            index: true
        },


        // =====================================================
        // 4. PROVEEDOR SUGERIDO
        // =====================================================

        proveedor_sugerido: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Entidad",
            default: null
        },


        // =====================================================
        // 5. SOLICITANTE
        // =====================================================

        solicitante: {

            referencia: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Solicitante",
                default: null
            },

            nombre: {
                type: String,
                trim: true,
                uppercase: true
            },

            dni: {
                type: String,
                trim: true
            },

            telefono: {
                type: String,
                trim: true
            },

            email: {
                type: String,
                trim: true,
                lowercase: true
            }

        },


        // =====================================================
        // 6. CONDICIÓN COMERCIAL
        // =====================================================

        condicion_pago: {
            type: String,
            enum: ["CONTADO", "CREDITO"]
        },

        dias_credito: {
            type: Number,
            min: 0,
            default: 0
        },

        pago_proveedor: {
            type: String,
            enum: ["", "CONTADO", "CREDITO"],
            default: ""
        },

        acuerdo_cobro: {
            permite_parciales: { type: Boolean, default: false },
            detalle: { type: String, trim: true, maxlength: 500, default: "" }
        },

        pagador_flete: {
            type: String,
            enum: ["", "REMITENTE", "SUBCONTRATADOR", "TERCEROS"],
            default: ""
        },


  // =========================================================
// 7. FECHAS
// =========================================================

fechas: {

    emision: {
        type: Date,
        default: Date.now
    },

    carga: {
        type: Date,
        default: null
    },

    //Esta parte fue modificada//
    limite_confirmacion: {
        type: Date,
        default: null
    }
    //Fin de parte modificada//

},


        // =====================================================
        // 8. INFORMACIÓN DEL SERVICIO
        // =====================================================

        servicio: {

            //Esta parte fue modificada//

modalidad: {
  type: String,
  enum: [
    "",
    "REFRIGERADO",
    "IMO_CONTROLADO",
    "IQBF_SOLO",
    "IMO_IQBF",
    "IMO",
    "CARGA_GENERAL"
  ],
  default: ""
},


tamano_contenedor: {
  type: String,
  enum: [
    "",
    "20_FT",
    "40_FT"
  ],
  default: ""
},


modelo_contenedor: {
  type: String,
  enum: [
    "",
    "DRY_STANDARD",
    "HIGH_CUBE",
    "OPEN_TOP",
    "FLAT_RACK",
    "REFRIGERADO"
  ],
  default: ""
},


tipo_carga_suelta: {
  type: String,
  enum: [
    "",
    "PALETA",
    "CAJA",
    "IBC",
    "BIGBAG",
    "RESMAS",
    "ROLLOS",
    "BOBINAS",
    "OTRO"
  ],
  default: ""
},


tipo_carga_otro: {
  type: String,
  trim: true,
  default: ""
},

//Fin de parte modificada//




            tipo_servicio: {
                type: String,
                trim: true
            },

            tipo_transporte: {
                type: String,
                trim: true
            },

            //Esta parte fue modificada//

tipo_carga: {

    type: String,

    enum: [
        "CARGA_SUELTA",
        "CONTENEDOR"
    ],

    required: true,

    trim: true

},

//Fin de parte modificada//

            descripcion_carga: {
                type: String,
                trim: true
            },

            peso: {
                type: Number,
                min: 0,
                default: 0
            },

            unidad_medida: {
                type: String,
                trim: true
            },

            cantidad: {
                type: Number,
                min: 0,
                default: 1
            },

            medidas: {
                type: String,
                trim: true
            },

            detalle_carga_suelta: {
                type: [detalleCargaSueltaSchema],
                default: []
            },

            volumen_total_m3: {
                type: Number,
                min: 0,
                default: null
            },

            volumen_completo: {
                type: Boolean,
                default: false
            },

            // Varios contenedores (tipo_carga = CONTENEDOR). Se conservan
            // tamano_contenedor/modelo_contenedor con la primera fila.
            contenedores: {
                type: [contenedorCotizadoSchema],
                default: []
            },

            // Varias unidades de carga/vehículos (tipo_carga = CARGA_SUELTA).
            unidades_carga: {
                type: [unidadCargaSchema],
                default: []
            },

            // Total de contenedores o vehículos cotizados.
            total_unidades: {
                type: Number,
                min: 0,
                default: 0
            }

        },


        // =====================================================
        // 9. TRAYECTO
        // =====================================================

        /*
        Como acordamos, no existe por ahora:

        - Maestro de rutas
        - Zona
        - Punto intermedio

        Solamente:

        Punto de inicio -> Punto final
        */

     ruta: {

    punto_inicio: {
        type: String,
        trim: true,
        default: ""
    },

    //Esta parte fue modificada//
    hora_inicio: {
        type: String,
        trim: true,
        default: ""
    },
    //Fin de parte modificada//

    punto_final: {
        type: String,
        trim: true,
        default: ""
    },

    //Esta parte fue modificada//
    punto_devolucion: {
        type: String,
        trim: true,
        default: ""
    }
    //Fin de parte modificada//

},

        // =====================================================
        // 10. INFORMACIÓN ECONÓMICA
        // =====================================================

        valores: {


            // -----------------------------
            // CLIENTE
            // -----------------------------

            // -----------------------------
            // PERCNOTE AL CLIENTE (opcional, soles enteros)
            // -----------------------------

            percnote: {
                activo: { type: Boolean, default: false },
                monto: {
                    type: Number,
                    min: 0,
                    default: 0,
                    validate: {
                        validator: Number.isInteger,
                        message: "El percnote debe ser un monto entero en soles."
                    }
                }
            },

            cliente: {

                // Subtotal ingresado, antes del percnote.
                subtotal_base: {
                    type: Number,
                    min: 0,
                    default: null
                },

                // Subtotal de venta final (base + percnote).
                subtotal: {
                    type: Number,
                    min: 0,
                    default: 0
                },

                igv_porcentaje: {
                    type: Number,
                    enum: [18],
                    default: 18
                },

                igv: {
                    type: Number,
                   
                    default: 0
                },

                total: {
                    type: Number,
                    min: 0,
                    default: 0
                },



total_neto: {
    type: Number,
    default: 0,
    min: 0
}



            },


            // -----------------------------
            // PROVEEDOR
            // -----------------------------

            proveedor: {

                subtotal: {
                    type: Number,
                    min: 0,
                    default: 0
                },

                igv_porcentaje: {
                    type: Number,
                    enum: [18],
                    default: 18
                },

                igv: {
                    type: Number,
                    min: 0,
                    default: 0
                },

                total: {
                    type: Number,
                    min: 0,
                    default: 0
                }

            },


            // -----------------------------
            // DETRACCIONES
            // -----------------------------

            /*
            Todavía son montos registrados manualmente.

            No aplicamos automáticamente porcentajes
            ni reglas tributarias.
            */

            detraccion_cliente: {
                type: Number,
                min: 0,
                default: 0
            },

            detraccion_proveedor: {
                type: Number,
                min: 0,
                default: 0
            },


            // -----------------------------
            // COMISIÓN
            // -----------------------------

            comision_venta: {
                type: Number,
                min: 0,
                default: 0
            },


            // -----------------------------
            // MARGEN
            // -----------------------------

            margen_monto: {
                type: Number,
                default: 0
            },

            margen_porcentaje: {
                type: Number,
                default: 0
            }

        },


        // =====================================================
        // 11. ESTADO
        // =====================================================

        estado: {

            type: String,

            enum: [
                "EN_NEGOCIACION",
                "ACEPTADA",
                "RECHAZADA"
                
            ],

            default: "EN_NEGOCIACION",

            index: true

        },


        // =====================================================
        // 12. OBSERVACIONES
        // =====================================================

        observaciones: {
            type: String,
            trim: true
        }

    },

    {

        /*
        Mongoose crea automáticamente:

        createdAt
        updatedAt
        */

        timestamps: true,


        /*
        Nombre de la colección que veremos
        posteriormente en MongoDB Atlas.
        */

        collection: "cotizaciones"

    }
);


// =========================================================
// 13. GENERACIÓN DEL NÚMERO DE COTIZACIÓN
// =========================================================

cotizacionSchema.pre(
    "save",
    function generarNumeroCotizacion() {

        if (!this.numero_cotizacion) {

            const fecha = new Date();

            const anio =
                fecha.getFullYear();

            const mes =
                String(
                    fecha.getMonth() + 1
                ).padStart(2, "0");

            const dia =
                String(
                    fecha.getDate()
                ).padStart(2, "0");

            const sufijo =
                this._id
                    .toString()
                    .slice(-6)
                    .toUpperCase();


            this.numero_cotizacion =
                `COT-${anio}${mes}${dia}-${sufijo}`;

        }

    }
);

cotizacionSchema.pre(
    "save",
    async function generarOrdenServicio() {
        if (!this.numero_orden_servicio) {
            this.numero_orden_servicio =
                await generarNumeroOrdenServicio(
                    this.constructor
                );
        }
    }
);


// =========================================================
// 14. EXPORTACIÓN DEL MODELO
// =========================================================

/*
Esta parte es especialmente importante.

Cotizacion debe ser un MODELO de Mongoose.

Por eso, al hacer posteriormente:

Cotizacion.find()

Cotizacion.findById()

Cotizacion.create()

esas funciones estarán disponibles.
*/

cotizacionSchema.add({
  archivada: { type: Boolean, default: false, index: true },
  eliminada: { type: Boolean, default: false, index: true },
  papelera: {
    fecha: { type: Date },
    usuario: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    motivo: { type: String, maxlength: 500 },
  },
  archivo: {
    fecha: { type: Date },
    usuario: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    motivo: { type: String, maxlength: 500 },
  },
  revision_historial: { type: Number, default: 0, select: false },
});
cotizacionSchema.plugin(require("./plugins/protegerHistorial"));

const Cotizacion =
    mongoose.models.Cotizacion ||
    mongoose.model(
        "Cotizacion",
        cotizacionSchema
    );


module.exports = Cotizacion;


//Fin de parte modificada//
