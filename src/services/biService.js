const redondear = (valor, decimales = 2) => {
  const factor = 10 ** decimales;
  return Math.round((Number(valor || 0) + Number.EPSILON) * factor) / factor;
};

const numero = (valor) => {
  const resultado = Number(valor);
  return Number.isFinite(resultado) ? resultado : 0;
};

const idDe = (valor) => String(valor?._id || valor || "");

function esFacturaFiscal(factura) {
  return esDocumentoFiscalProduccion(factura);
}

const fechaValida = (valor) => {
  const fecha = valor ? new Date(valor) : null;
  return fecha && !Number.isNaN(fecha.getTime()) ? fecha : null;
};

const texto = (valor, predeterminado = "") =>
  typeof valor === "string" && valor.trim()
    ? valor.trim()
    : predeterminado;

function dentroDelPeriodo(valor, desde, hasta) {
  const fecha = fechaValida(valor);
  if (!fecha) return false;
  return fecha >= desde && fecha <= hasta;
}

function contarEstados(items) {
  const conteo = new Map();
  items.forEach((item) => {
    const estado = texto(item.estado, "SIN_ESTADO").toUpperCase();
    conteo.set(estado, (conteo.get(estado) || 0) + 1);
  });
  return Array.from(conteo, ([estado, valor]) => ({ estado, valor }))
    .sort((a, b) => b.valor - a.valor);
}

function mesesDelPeriodo(desde, hasta) {
  const inicio = new Date(Date.UTC(desde.getUTCFullYear(), desde.getUTCMonth(), 1));
  const fin = new Date(Date.UTC(hasta.getUTCFullYear(), hasta.getUTCMonth(), 1));
  const meses = [];

  while (inicio <= fin) {
    meses.push(new Date(inicio));
    inicio.setUTCMonth(inicio.getUTCMonth() + 1);
  }

  return meses.slice(-12);
}

function claveMes(valor) {
  const fecha = fechaValida(valor);
  if (!fecha) return "";
  return `${fecha.getUTCFullYear()}-${String(fecha.getUTCMonth() + 1).padStart(2, "0")}`;
}

function etiquetaMes(fecha) {
  const meses = [
    "Ene", "Feb", "Mar", "Abr", "May", "Jun",
    "Jul", "Ago", "Sep", "Oct", "Nov", "Dic",
  ];
  return `${meses[fecha.getUTCMonth()]} ${String(fecha.getUTCFullYear()).slice(-2)}`;
}

function construirSerieMensual({
  desde,
  hasta,
  cotizaciones,
  operaciones,
  preliquidaciones,
  facturas,
}) {
  const meses = mesesDelPeriodo(desde, hasta);
  const serie = new Map(
    meses.map((fecha) => [
      claveMes(fecha),
      {
        clave: claveMes(fecha),
        etiqueta: etiquetaMes(fecha),
        cotizaciones: 0,
        aceptadas: 0,
        operaciones_finalizadas: 0,
        facturado: 0,
        utilidad: 0,
      },
    ])
  );

  cotizaciones.forEach((cotizacion) => {
    const item = serie.get(claveMes(cotizacion.createdAt || cotizacion.fechas?.emision));
    if (!item) return;
    item.cotizaciones += 1;
    if (cotizacion.estado === "ACEPTADA") item.aceptadas += 1;
  });

  operaciones.forEach((operacion) => {
    if (operacion.estado !== "FINALIZADA") return;
    const item = serie.get(
      claveMes(operacion.fecha_cierre || operacion.fechas?.fin || operacion.updatedAt)
    );
    if (item) item.operaciones_finalizadas += 1;
  });

  preliquidaciones.forEach((preliquidacion) => {
    if (preliquidacion.estado !== "APROBADA") return;
    const item = serie.get(
      claveMes(preliquidacion.fecha_aprobacion || preliquidacion.updatedAt)
    );
    if (item) {
      item.utilidad = redondear(
        item.utilidad + numero(preliquidacion.resumen?.utilidad_final)
      );
    }
  });

  facturas.filter(esFacturaFiscal).forEach((factura) => {
    const item = serie.get(
      claveMes(factura.comprobante?.fecha_emision || factura.createdAt)
    );
    if (item) {
      item.facturado = redondear(
        item.facturado + numero(factura.totales?.subtotal)
      );
    }
  });

  return Array.from(serie.values());
}

function nombreCliente(cotizacion, preliquidacion, factura) {
  return texto(
    factura?.cliente?.razon_social ||
      preliquidacion?.cliente?.razon_social ||
      cotizacion?.cliente?.razon_social,
    "Cliente no identificado"
  );
}

function construirFilasDetalle({
  cotizaciones,
  operaciones,
  preliquidaciones,
  facturas,
}) {
  const operacionesPorCotizacion = new Map(
    operaciones.map((item) => [idDe(item.cotizacion), item])
  );
  const preliquidacionesPorCotizacion = new Map(
    preliquidaciones.map((item) => [idDe(item.cotizacion), item])
  );
  const facturasPorCotizacion = new Map(
    facturas.filter(esFacturaFiscal).map((item) => [idDe(item.cotizacion), item])
  );

  return cotizaciones.map((cotizacion) => {
    const cotizacionId = idDe(cotizacion);
    const operacion = operacionesPorCotizacion.get(cotizacionId);
    const preliquidacion = preliquidacionesPorCotizacion.get(cotizacionId);
    const factura = facturasPorCotizacion.get(cotizacionId);
    const cotizacionAceptada = cotizacion.estado === "ACEPTADA";
    const preliquidacionAprobada = preliquidacion?.estado === "APROBADA";
    const venta = numero(
      factura?.totales?.subtotal ??
      (preliquidacionAprobada ? preliquidacion?.resumen?.venta_final : undefined) ??
      (cotizacionAceptada ? cotizacion.valores?.cliente?.subtotal : 0)
    );
    const costo = numero(
      (preliquidacionAprobada ? preliquidacion?.resumen?.costo_final : undefined) ??
      (cotizacionAceptada ? cotizacion.valores?.proveedor?.subtotal : 0)
    );
    const utilidad = redondear(venta - costo);

    return {
      cotizacion_id: cotizacionId,
      fecha: cotizacion.createdAt || cotizacion.fechas?.emision || null,
      orden: texto(cotizacion.numero_orden_servicio, "---"),
      cotizacion: texto(cotizacion.numero_cotizacion, "---"),
      cliente: nombreCliente(cotizacion, preliquidacion, factura),
      servicio: texto(
        cotizacion.servicio?.tipo_servicio ||
          preliquidacion?.datos_base?.tipo_servicio,
        "Servicio logístico"
      ),
      ruta: [
        operacion?.trayecto?.punto_inicio || cotizacion.ruta?.punto_inicio || preliquidacion?.datos_base?.origen,
        operacion?.trayecto?.punto_final || cotizacion.ruta?.punto_final || preliquidacion?.datos_base?.destino,
      ].filter(Boolean).join(" → ") || "Por definir",
      estado_cotizacion: texto(cotizacion.estado, "SIN_ESTADO"),
      estado_operacion: texto(operacion?.estado, "SIN_OPERACION"),
      estado_preliquidacion: texto(preliquidacion?.estado, "SIN_PRELIQUIDACION"),
      factura: texto(factura?.numero, "SIN_FACTURA"),
      venta: redondear(venta),
      costo: redondear(costo),
      utilidad,
      margen_porcentaje: venta > 0
        ? redondear((utilidad / venta) * 100)
        : 0,
      incidencias: Array.isArray(operacion?.incidencias)
        ? operacion.incidencias.length
        : 0,
    };
  }).sort((a, b) => {
    const fechaA = fechaValida(a.fecha)?.getTime() || 0;
    const fechaB = fechaValida(b.fecha)?.getTime() || 0;
    return fechaB - fechaA;
  });
}

function construirTop(filas, campo, limite = 5) {
  const agrupado = new Map();
  filas.forEach((fila) => {
    const clave = texto(fila[campo], "Sin identificar");
    const actual = agrupado.get(clave) || {
      nombre: clave,
      servicios: 0,
      venta: 0,
      utilidad: 0,
    };
    actual.servicios += 1;
    actual.venta = redondear(actual.venta + numero(fila.venta));
    actual.utilidad = redondear(actual.utilidad + numero(fila.utilidad));
    agrupado.set(clave, actual);
  });

  return Array.from(agrupado.values())
    .sort((a, b) => b.venta - a.venta)
    .slice(0, limite)
    .map((item) => ({
      ...item,
      margen_porcentaje: item.venta > 0
        ? redondear((item.utilidad / item.venta) * 100)
        : 0,
    }));
}

function promedioDiasOperaciones(operaciones) {
  const duraciones = operaciones
    .map((operacion) => {
      const inicio = fechaValida(operacion.fechas?.inicio);
      const fin = fechaValida(operacion.fechas?.fin || operacion.fecha_cierre);
      if (!inicio || !fin || fin < inicio) return null;
      return (fin - inicio) / 86_400_000;
    })
    .filter((valor) => valor !== null);

  return duraciones.length
    ? redondear(duraciones.reduce((total, valor) => total + valor, 0) / duraciones.length, 1)
    : 0;
}

function construirReporteBI({
  cotizaciones = [],
  operaciones = [],
  preliquidaciones = [],
  facturas = [],
  desde,
  hasta,
}) {
  const inicio = fechaValida(desde) || new Date(Date.UTC(2000, 0, 1));
  const finBase = fechaValida(hasta) || new Date();
  const fin = new Date(finBase);
  fin.setUTCHours(23, 59, 59, 999);

  const cotizacionesPeriodo = cotizaciones.filter((item) =>
    dentroDelPeriodo(item.createdAt || item.fechas?.emision, inicio, fin)
  );
  const operacionesPeriodo = operaciones.filter((item) =>
    dentroDelPeriodo(item.createdAt || item.fechas?.inicio, inicio, fin)
  );
  const preliquidacionesPeriodo = preliquidaciones.filter((item) =>
    dentroDelPeriodo(item.createdAt || item.fecha_aprobacion, inicio, fin)
  );
  const facturasPeriodo = facturas.filter((item) =>
    dentroDelPeriodo(item.comprobante?.fecha_emision || item.createdAt, inicio, fin)
  );
  const facturasFiscalesPeriodo = facturasPeriodo.filter(esFacturaFiscal);

  const filas = construirFilasDetalle({
    cotizaciones: cotizacionesPeriodo,
    operaciones,
    preliquidaciones,
    facturas,
  });
  const idsCotizaciones = new Set(cotizacionesPeriodo.map(idDe));
  const operacionesCohorte = operaciones.filter((item) =>
    idsCotizaciones.has(idDe(item.cotizacion))
  );
  const preliquidacionesCohorte = preliquidaciones.filter((item) =>
    idsCotizaciones.has(idDe(item.cotizacion))
  );
  const facturasCohorte = facturas.filter((item) =>
    idsCotizaciones.has(idDe(item.cotizacion)) && esFacturaFiscal(item)
  );

  const ventaCotizada = redondear(
    cotizacionesPeriodo.reduce(
      (total, item) => total + numero(item.valores?.cliente?.subtotal),
      0
    )
  );
  const preliquidacionesAprobadasPeriodo = preliquidacionesPeriodo.filter(
    (item) => item.estado === "APROBADA"
  );
  const ventaFinal = redondear(
    preliquidacionesAprobadasPeriodo.reduce(
      (total, item) => total + numero(item.resumen?.venta_final),
      0
    )
  );
  const costoFinal = redondear(
    preliquidacionesAprobadasPeriodo.reduce(
      (total, item) => total + numero(item.resumen?.costo_final),
      0
    )
  );
  const utilidadFinal = redondear(ventaFinal - costoFinal);
  const facturadoSubtotal = redondear(
    facturasFiscalesPeriodo.reduce(
      (total, item) => total + numero(item.totales?.subtotal),
      0
    )
  );
  const facturadoTotal = redondear(
    facturasFiscalesPeriodo.reduce(
      (total, item) => total + numero(item.totales?.total),
      0
    )
  );
  const detracciones = redondear(
    facturasFiscalesPeriodo.reduce(
      (total, item) => total + numero(item.detraccion?.monto),
      0
    )
  );
  const aceptadas = cotizacionesPeriodo.filter(
    (item) => item.estado === "ACEPTADA"
  ).length;
  const finalizadas = operacionesPeriodo.filter(
    (item) => item.estado === "FINALIZADA"
  ).length;
  const aprobadas = preliquidacionesAprobadasPeriodo.length;

  const operacionesPorCotizacion = new Map(
    operaciones.map((item) => [idDe(item.cotizacion), item])
  );
  const preliquidacionesPorOperacion = new Map(
    preliquidaciones.map((item) => [idDe(item.operacion), item])
  );
  const facturasPorPreliquidacion = new Map(
    facturas.filter(esFacturaFiscal).map((item) => [idDe(item.preliquidacion), item])
  );

  const aceptadasSinOperacion = cotizacionesPeriodo.filter(
    (item) => item.estado === "ACEPTADA" && !operacionesPorCotizacion.has(idDe(item))
  ).length;
  const finalizadasSinPreliquidar = operacionesCohorte.filter((item) => {
    const preliquidacion = preliquidacionesPorOperacion.get(idDe(item));
    return item.estado === "FINALIZADA" && preliquidacion?.estado !== "APROBADA";
  }).length;
  const aprobadasSinFactura = preliquidacionesCohorte.filter(
    (item) => item.estado === "APROBADA" && !facturasPorPreliquidacion.has(idDe(item))
  ).length;
  const documentosPendientes = operacionesCohorte.filter((item) => {
    const documentos = item.documentos || {};
    const guiaTransportista =
      documentos.gr_transportista_logistc_world ||
      documentos.gr_transportista_proveedor;
    return !documentos.gr_remitente || !guiaTransportista;
  }).length;
  const margenesNegativos = filas.filter((item) => item.utilidad < 0).length;

  return {
    generado_en: new Date().toISOString(),
    periodo: {
      desde: inicio.toISOString().slice(0, 10),
      hasta: fin.toISOString().slice(0, 10),
    },
    kpis: {
      cotizaciones: cotizacionesPeriodo.length,
      cotizaciones_aceptadas: aceptadas,
      conversion_porcentaje: cotizacionesPeriodo.length
        ? redondear((aceptadas / cotizacionesPeriodo.length) * 100, 1)
        : 0,
      venta_cotizada: ventaCotizada,
      operaciones: operacionesPeriodo.length,
      operaciones_finalizadas: finalizadas,
      tiempo_promedio_dias: promedioDiasOperaciones(operacionesPeriodo),
      incidencias: operacionesPeriodo.reduce(
        (total, item) => total + (Array.isArray(item.incidencias) ? item.incidencias.length : 0),
        0
      ),
      preliquidaciones: preliquidacionesPeriodo.length,
      preliquidaciones_aprobadas: aprobadas,
      venta_final: ventaFinal,
      costo_final: costoFinal,
      utilidad_final: utilidadFinal,
      margen_porcentaje: ventaFinal > 0
        ? redondear((utilidadFinal / ventaFinal) * 100, 1)
        : 0,
      facturas: facturasFiscalesPeriodo.length,
      facturado_subtotal: facturadoSubtotal,
      facturado_total: facturadoTotal,
      detracciones,
      ticket_promedio: facturasFiscalesPeriodo.length
        ? redondear(facturadoSubtotal / facturasFiscalesPeriodo.length)
        : 0,
    },
    embudo: [
      { clave: "COTIZADAS", etiqueta: "Cotizaciones", valor: cotizacionesPeriodo.length },
      { clave: "ACEPTADAS", etiqueta: "Aceptadas", valor: aceptadas },
      { clave: "OPERACIONES", etiqueta: "Con operación", valor: operacionesCohorte.length },
      { clave: "PRELIQUIDADAS", etiqueta: "Preliquidadas", valor: preliquidacionesCohorte.length },
      { clave: "FACTURADAS", etiqueta: "Facturadas", valor: facturasCohorte.length },
    ],
    estados: {
      cotizaciones: contarEstados(cotizacionesPeriodo),
      operaciones: contarEstados(operacionesPeriodo),
      preliquidaciones: contarEstados(preliquidacionesPeriodo),
    },
    serie_mensual: construirSerieMensual({
      desde: inicio,
      hasta: fin,
      cotizaciones,
      operaciones,
      preliquidaciones,
      facturas: facturas.filter(esFacturaFiscal),
    }),
    top_clientes: construirTop(filas, "cliente"),
    top_rutas: construirTop(filas, "ruta"),
    alertas: [
      {
        clave: "SIN_OPERACION",
        etiqueta: "Aceptadas sin operación",
        descripcion: "Cotizaciones aceptadas que aún no iniciaron seguimiento operativo.",
        valor: aceptadasSinOperacion,
        nivel: aceptadasSinOperacion ? "ALTA" : "OK",
      },
      {
        clave: "SIN_PRELIQUIDAR",
        etiqueta: "Finalizadas sin preliquidar",
        descripcion: "Operaciones cerradas que todavía no tienen aprobación económica.",
        valor: finalizadasSinPreliquidar,
        nivel: finalizadasSinPreliquidar ? "MEDIA" : "OK",
      },
      {
        clave: "SIN_FACTURA",
        etiqueta: "Aprobadas sin factura",
        descripcion: "Preliquidaciones aprobadas pendientes de emisión de comprobante.",
        valor: aprobadasSinFactura,
        nivel: aprobadasSinFactura ? "MEDIA" : "OK",
      },
      {
        clave: "DOCUMENTOS",
        etiqueta: "Documentación incompleta",
        descripcion: "Servicios sin ambas guías de remisión registradas.",
        valor: documentosPendientes,
        nivel: documentosPendientes ? "BAJA" : "OK",
      },
      {
        clave: "MARGEN_NEGATIVO",
        etiqueta: "Margen negativo",
        descripcion: "Servicios cuyo costo supera la venta reconocida.",
        valor: margenesNegativos,
        nivel: margenesNegativos ? "ALTA" : "OK",
      },
    ],
    detalle: filas,
  };
}

module.exports = {
  construirReporteBI,
  _internals: {
    construirFilasDetalle,
    contarEstados,
    promedioDiasOperaciones,
  },
};
const { esDocumentoFiscalProduccion } = require("./facturaFiscalService");

