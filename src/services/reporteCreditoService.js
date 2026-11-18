const MILISEGUNDOS_DIA = 24 * 60 * 60 * 1000;
const { saldoFactura, hoyLima } = require("./cobroCalculoService");
const { esDocumentoFiscalProduccion } = require("./facturaFiscalService");

const numero = (valor) => {
  const convertido = Number(valor);
  return Number.isFinite(convertido) ? convertido : 0;
};

const redondear = (valor) =>
  Math.round((numero(valor) + Number.EPSILON) * 100) / 100;

const texto = (valor, predeterminado = "") =>
  String(valor ?? "").trim() || predeterminado;

function inicioDelDia(valor) {
  if (!valor) return null;
  const fecha = valor instanceof Date ? new Date(valor) : new Date(valor);
  if (Number.isNaN(fecha.getTime())) return null;
  return new Date(`${hoyLima(fecha)}T00:00:00Z`);
}

function estadoCuenta(fechaVencimiento, ahora = new Date()) {
  const vencimiento = inicioDelDia(fechaVencimiento);
  const hoy = inicioDelDia(ahora);

  if (!vencimiento || !hoy) {
    return {
      codigo: "SIN_VENCIMIENTO",
      etiqueta: "Sin vencimiento",
      dias_para_vencer: null,
    };
  }

  const dias = Math.round((vencimiento - hoy) / MILISEGUNDOS_DIA);

  if (dias < 0) {
    return {
      codigo: "VENCIDA",
      etiqueta: "Vencida",
      dias_para_vencer: dias,
    };
  }

  if (dias === 0) {
    return {
      codigo: "VENCE_HOY",
      etiqueta: "Vence hoy",
      dias_para_vencer: 0,
    };
  }

  if (dias <= 7) {
    return {
      codigo: "POR_VENCER",
      etiqueta: "Por vencer",
      dias_para_vencer: dias,
    };
  }

  return {
    codigo: "VIGENTE",
    etiqueta: "Vigente",
    dias_para_vencer: dias,
  };
}

function filaCuentaPorCobrar(factura, ahora, cobros) {
  const total = redondear(factura?.totales?.total);
  const vencimiento = factura?.comprobante?.fecha_vencimiento || null;
  const saldo = saldoFactura(factura, cobros);
  const estado = saldo.estado_cobro === "PAGADA" ? { codigo: "PAGADA", etiqueta: "Pagada", dias_para_vencer: null } : estadoCuenta(vencimiento, ahora);

  return {
    id: String(factura?._id || factura?.id || ""),
    factura: texto(factura?.numero, "Sin comprobante"),
    cliente: texto(factura?.cliente?.razon_social, "Cliente no identificado"),
    ruc: texto(factura?.cliente?.ruc),
    orden_servicio: texto(factura?.referencias?.numero_orden_servicio),
    cotizacion: texto(factura?.referencias?.numero_cotizacion),
    servicio: texto(factura?.referencias?.tipo_servicio || factura?.servicio?.descripcion),
    fecha_emision: factura?.comprobante?.fecha_emision || null,
    fecha_vencimiento: vencimiento,
    dias_credito: Math.max(0, numero(factura?.comprobante?.dias_credito)),
    moneda: texto(factura?.comprobante?.moneda, "PEN"),
    total,
    ...saldo,
    forma_pago: factura?.comprobante?.forma_pago || "CREDITO",
    estado: estado.codigo,
    estado_etiqueta: estado.etiqueta,
    dias_para_vencer: estado.dias_para_vencer,
  };
}

function construirReporteCredito(facturas = [], opciones = {}) {
  const ahora = opciones.ahora || new Date();
  const cuentas = (Array.isArray(facturas) ? facturas : [])
    .filter((factura) =>
      (opciones.incluirContado || factura?.comprobante?.forma_pago === "CREDITO") &&
      esDocumentoFiscalProduccion(factura)
    )
    .map((factura) => filaCuentaPorCobrar(factura, ahora, opciones.cobrosPorFactura?.get(String(factura._id || factura.id))))
    .sort((a, b) => {
      const fechaA = inicioDelDia(a.fecha_vencimiento)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const fechaB = inicioDelDia(b.fecha_vencimiento)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      return fechaA - fechaB || a.factura.localeCompare(b.factura, "es");
    });

  const saldoTotal = redondear(
    cuentas.reduce((acumulado, cuenta) => acumulado + cuenta.saldo, 0)
  );
  const saldoVencido = redondear(
    cuentas
      .filter((cuenta) => cuenta.estado === "VENCIDA")
      .reduce((acumulado, cuenta) => acumulado + cuenta.saldo, 0)
  );
  const saldoPorVencer = redondear(
    cuentas
      .filter((cuenta) => ["POR_VENCER", "VENCE_HOY"].includes(cuenta.estado))
      .reduce((acumulado, cuenta) => acumulado + cuenta.saldo, 0)
  );

  return {
    generado_en: ahora,
    resumen: {
      cuentas: cuentas.filter(c => c.saldo > 0).length,
      cuentas_totales: cuentas.length,
      cuentas_pagadas: cuentas.filter(c => c.estado_cobro === "PAGADA").length,
      cobrado_total: redondear(cuentas.reduce((total, c) => total + c.cobrado, 0)),
      saldo_total: saldoTotal,
      saldo_vigente: redondear(saldoTotal - saldoVencido),
      saldo_por_vencer: saldoPorVencer,
      saldo_vencido: saldoVencido,
      cuentas_vencidas: cuentas.filter((cuenta) => cuenta.estado === "VENCIDA").length,
    },
    cuentas,
  };
}

module.exports = {
  construirReporteCredito,
  estadoCuenta,
};
