const mongoose = require("mongoose");
const { calcularCostosProveedores } = require("../services/costoProveedoresService");

const redondear = (valor) =>
  Math.round((Number(valor || 0) + Number.EPSILON) * 100) / 100;

const entidadResumenSchema = new mongoose.Schema(
  {
    referencia: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Entidad",
      default: null,
    },
    documento: {
      type: String,
      trim: true,
      default: "",
    },
    razon_social: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { _id: false }
);

const ajusteSchema = new mongoose.Schema(
  {
    concepto: {
      type: String,
      trim: true,
      required: true,
    },
    descripcion: {
      type: String,
      trim: true,
      default: "",
    },
    naturaleza: {
      type: String,
      enum: ["CARGO", "DESCUENTO"],
      default: "CARGO",
    },
    cantidad: {
      type: Number,
      min: 0,
      default: 1,
    },
    precio_unitario: {
      type: Number,
      min: 0,
      default: 0,
    },
    importe: {
      type: Number,
      min: 0,
      default: 0,
    },
    aplica_cliente: {
      type: Boolean,
      default: false,
    },
    aplica_proveedor: {
      type: Boolean,
      default: false,
    },
    // Con varios proveedores, a cuál se imputa el ajuste (por defecto, el principal).
    proveedor_referencia: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Entidad",
      default: null,
    },
  },
  { _id: true }
);

// Costo por proveedor cuando la operación tiene varios proveedores.
const costoProveedorSchema = new mongoose.Schema(
  {
    referencia: { type: mongoose.Schema.Types.ObjectId, ref: "Entidad", required: true },
    documento: { type: String, trim: true, default: "" },
    razon_social: { type: String, trim: true, default: "" },
    unidades: { type: Number, min: 0, default: 0 },
    costo_base: { type: Number, min: 0, default: 0 },
    cargos: { type: Number, min: 0, default: 0 },
    descuentos: { type: Number, min: 0, default: 0 },
    costo_final: { type: Number, min: 0, default: 0 },
  },
  { _id: false }
);

const preliquidacionSchema = new mongoose.Schema(
  {
    operacion: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Operacion",
      required: true,
      unique: true,
    },
    cotizacion: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Cotizacion",
      required: true,
    },
    responsable: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    cliente: {
      type: entidadResumenSchema,
      default: () => ({}),
    },
    proveedor: {
      type: entidadResumenSchema,
      default: () => ({}),
    },
    datos_base: {
      numero_orden_servicio: {
        type: String,
        trim: true,
        default: "",
      },
      numero_cotizacion: {
        type: String,
        trim: true,
        default: "",
      },
      tipo_servicio: {
        type: String,
        trim: true,
        default: "",
      },
      origen: {
        type: String,
        trim: true,
        default: "",
      },
      destino: {
        type: String,
        trim: true,
        default: "",
      },
      fecha_inicio: {
        type: Date,
        default: null,
      },
      fecha_fin: {
        type: Date,
        default: null,
      },
      horas_extra: {
        type: Number,
        min: 0,
        default: 0,
      },
      incidencias: {
        type: Number,
        min: 0,
        default: 0,
      },
      venta_cotizada: {
        type: Number,
        min: 0,
        default: 0,
      },
      costo_cotizado: {
        type: Number,
        min: 0,
        default: 0,
      },
      // Subtotal proveedor de la cotización (referencia cuando el costo base
      // proviene de los montos por contenedor registrados en Operaciones).
      costo_cotizacion: {
        type: Number,
        min: 0,
        default: 0,
      },
      costo_por_unidades: {
        type: Boolean,
        default: false,
      },
      margen_cotizado: {
        type: Number,
        default: 0,
      },
    },
    ajustes: {
      type: [ajusteSchema],
      default: [],
    },
    costos_proveedores: {
      type: [costoProveedorSchema],
      default: [],
    },
    resumen: {
      cargos_cliente: { type: Number, min: 0, default: 0 },
      descuentos_cliente: { type: Number, min: 0, default: 0 },
      cargos_proveedor: { type: Number, min: 0, default: 0 },
      descuentos_proveedor: { type: Number, min: 0, default: 0 },
      venta_final: { type: Number, min: 0, default: 0 },
      costo_final: { type: Number, min: 0, default: 0 },
      utilidad_final: { type: Number, default: 0 },
      margen_porcentaje: { type: Number, default: 0 },
    },
    estado: {
      type: String,
      enum: ["BORRADOR", "PENDIENTE", "OBSERVADA", "APROBADA"],
      default: "BORRADOR",
    },
    observaciones: {
      type: String,
      trim: true,
      default: "",
    },
    lecturas_operativas: {
      type: [new mongoose.Schema({
        usuario: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        revision: { type: Number, required: true },
        huella: { type: String, required: true },
        fecha: { type: Date, default: Date.now },
      }, { _id: false })],
      default: [],
    },
    aprobado_por: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    fecha_aprobacion: {
      type: Date,
      default: null,
    },
    flujo_aprobacion: { type: Number },
    revision: { type: Number, min: 1, default: 1 },
    revision_aprobada: { type: Number, default: null },
    preparadores: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], default: [] },
    ultima_modificacion_por: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    presentado_por: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    fecha_presentacion: { type: Date, default: null },
    revisado_por: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    fecha_revision: { type: Date, default: null },
    comentario_revision: { type: String, trim: true, maxlength: 500, default: "" },
    revision_facturacion: { type: Number, default: 0, select: false },
    revision_pagos: { type: Number, default: 0, select: false },
  },
  {
    timestamps: true,
    collection: "preliquidaciones",
  }
);

preliquidacionSchema.pre("validate", function () {
  let cargosCliente = 0;
  let descuentosCliente = 0;
  let cargosProveedor = 0;
  let descuentosProveedor = 0;

  this.ajustes.forEach((ajuste) => {
    ajuste.cantidad = redondear(Math.max(0, Number(ajuste.cantidad || 0)));
    ajuste.precio_unitario = redondear(
      Math.max(0, Number(ajuste.precio_unitario || 0))
    );
    ajuste.importe = redondear(
      ajuste.cantidad * ajuste.precio_unitario
    );

    if (ajuste.aplica_cliente) {
      if (ajuste.naturaleza === "DESCUENTO") {
        descuentosCliente += ajuste.importe;
      } else {
        cargosCliente += ajuste.importe;
      }
    }

    if (ajuste.aplica_proveedor) {
      if (ajuste.naturaleza === "DESCUENTO") {
        descuentosProveedor += ajuste.importe;
      } else {
        cargosProveedor += ajuste.importe;
      }
    }
  });

  const ventaBase = Number(this.datos_base?.venta_cotizada || 0);
  const costoBase = Number(this.datos_base?.costo_cotizado || 0);
  const ventaFinal = Math.max(
    0,
    ventaBase + cargosCliente - descuentosCliente
  );
  let costoFinal = Math.max(
    0,
    costoBase + cargosProveedor - descuentosProveedor
  );

  // Varios proveedores: el costo final es la suma de lo que se debe a cada uno.
  if (this.costos_proveedores?.length) {
    const filas = calcularCostosProveedores(
      this.costos_proveedores.map((fila) => fila.toObject?.() || fila),
      this.ajustes,
      this.proveedor?.referencia
    );
    const actuales = this.costos_proveedores.map((fila) => {
      const plano = fila.toObject?.() || fila;
      return { ...plano, referencia: String(plano.referencia) };
    });
    const nuevas = filas.map((fila) => ({ ...fila, referencia: String(fila.referencia) }));
    if (JSON.stringify(actuales) !== JSON.stringify(nuevas)) {
      this.costos_proveedores = filas;
    }
    costoFinal = filas.reduce((total, fila) => total + fila.costo_final, 0);
  }
  const utilidadFinal = ventaFinal - costoFinal;

  this.resumen = {
    cargos_cliente: redondear(cargosCliente),
    descuentos_cliente: redondear(descuentosCliente),
    cargos_proveedor: redondear(cargosProveedor),
    descuentos_proveedor: redondear(descuentosProveedor),
    venta_final: redondear(ventaFinal),
    costo_final: redondear(costoFinal),
    utilidad_final: redondear(utilidadFinal),
    margen_porcentaje:
      ventaFinal > 0
        ? redondear((utilidadFinal / ventaFinal) * 100)
        : 0,
  };
});

preliquidacionSchema.plugin(require("./plugins/protegerHistorial"));

module.exports = mongoose.model("Preliquidacion", preliquidacionSchema);
