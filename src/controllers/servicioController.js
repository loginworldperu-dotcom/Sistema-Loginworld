const mongoose = require("mongoose");
const Cotizacion = require("../models/cotizacionModel");
const Operacion = require("../models/operacionModel");
const GuiaRemision = require("../models/guiaRemisionModel");
const Preliquidacion = require("../models/preliquidacionModel");
const Factura = require("../models/facturaModel");
const DocumentoSunat = require("../models/documentoSunatModel");
const { TIPOS_GUIA, documentoParaExpediente, puedeGestionar, puedeVer } = require("../services/documentoSunatService");
const { tienePermiso, PERMISOS, ROLES } = require("../services/authService");
const { cambiarArchivoCotizacion, cambiarPapeleraCotizacion } = require("../services/archivoCotizacionService");

const modelos = { Cotizacion, Operacion, GuiaRemision, Preliquidacion, Factura, DocumentoSunat };
const seleccion = "numero_orden_servicio numero_cotizacion cliente vendedor proveedor_sugerido pago_proveedor estado servicio.tipo_servicio servicio.tipo_carga ruta.punto_inicio ruta.punto_final fechas.carga createdAt archivada archivo eliminada papelera";
const permitido = (req, permiso) => tienePermiso(req.usuario?.rol, permiso);
// Solo estos roles visualizan las guías de remisión transportista en Servicios.
const ROLES_VER_GUIA_TRANSPORTISTA = Object.freeze([ROLES.ADMIN, ROLES.DEVELOPER, ROLES.JEFE_OPERACIONES]);
const puedeVerGuiaTransportista = (req) => ROLES_VER_GUIA_TRANSPORTISTA.includes(String(req.usuario?.rol || "").toUpperCase());
const documentosOperacionBuscables = Object.freeze([
  "documento_bl",
  "documento_bk",
  "gr_transportista_proveedor",
  "gr_remitente",
  "factura_cliente",
  "gr_transportista_logistc_world",
]);

function filtroDocumentosOperacion(patron) {
  return {
    $or: documentosOperacionBuscables.map(campo => ({
      [`documentos.${campo}`]: patron,
    })),
  };
}

function filtroServicios(req) {
  const vista = req.query.vista || "activos";
  if (!["activos", "archivados", "papelera"].includes(vista)) throw Object.assign(new Error("Vista de servicios no válida."), { status: 400 });
  if (vista === "papelera" && !permitido(req, PERMISOS.COTIZACIONES_ELIMINAR)) throw Object.assign(new Error("No tiene permisos para consultar la papelera."), { status: 403 });
  const filtro = vista === "papelera" ? { eliminada: true } : { eliminada: { $ne: true }, archivada: vista === "archivados" ? true : { $ne: true } };
  if (req.usuario?.rol === "VENDEDOR") filtro.vendedor = req.usuario._id;
  const q = req.query.q || "";
  if (typeof q !== "string" || q.length > 100) throw Object.assign(new Error("La búsqueda debe tener como máximo 100 caracteres."), { status: 400 });
  if (q.trim()) {
    const patron = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    // Se agrega el cliente por su identificador para conservar la paginación.
    filtro.$or = [{ numero_orden_servicio: patron }, { numero_cotizacion: patron }, { "servicio.tipo_servicio": patron }];
  }
  return filtro;
}

async function resumir(cotizaciones, req) {
  const ids = cotizaciones.map(c => c._id);
  const operaciones = await Operacion.find({ cotizacion: { $in: ids } }).select("cotizacion estado fechas trayecto").lean();
  const filtro = { $or: [{ cotizacion: { $in: ids } }, { operacion: { $in: operaciones.map(o => o._id) } }] };
  const [guias, preliquidaciones] = await Promise.all([
    GuiaRemision.find(filtro).select("cotizacion operacion remitente.numero transportista.numero transportista.estado").lean(),
    Preliquidacion.find(filtro).select("cotizacion operacion estado").lean(),
  ]);
  const facturas = await Factura.find({ $or: [...filtro.$or, { preliquidacion: { $in: preliquidaciones.map(p => p._id) } }] })
    .select("cotizacion operacion preliquidacion numero estado").lean();
  const documentosSunat = await DocumentoSunat.find({ cotizacion: { $in: ids }, retirado: { $ne: true } })
    .select("cotizacion tipo numero").lean();
  const porOperacion = new Map(operaciones.map(o => [String(o._id), String(o.cotizacion)]));
  const porPreliquidacion = new Map(preliquidaciones.map(p => [String(p._id), String(p.cotizacion || porOperacion.get(String(p.operacion)))]));
  const cotizacionDe = d => String(d.cotizacion || porOperacion.get(String(d.operacion)) || porPreliquidacion.get(String(d.preliquidacion)));
  return cotizaciones.map(c => {
    const id = String(c._id);
    const op = operaciones.find(o => String(o.cotizacion) === id);
    const g = guias.filter(d => cotizacionDe(d) === id);
    const p = preliquidaciones.filter(d => cotizacionDe(d) === id);
    const f = facturas.filter(d => cotizacionDe(d) === id);
    const trayecto = op?.trayecto || c.ruta || {};
    const pendientesCotizacion = [
      ...(!c.proveedor_sugerido ? ["Proveedor"] : []),
    ];
    const gestionar = permitido(req, PERMISOS.COTIZACIONES_ELIMINAR);
    const sunat = documentosSunat.filter(d => String(d.cotizacion) === id);
    const derivados = Boolean(op || g.length || p.length || f.length || sunat.length);
    return {
      id, orden: c.numero_orden_servicio, cotizacion: c.numero_cotizacion,
      cliente: c.cliente?.razon_social || "Cliente no disponible", tipo_servicio: c.servicio?.tipo_servicio || c.servicio?.tipo_carga || "—",
      ruta: [trayecto.punto_inicio, trayecto.punto_final].filter(Boolean).join(" → "),
      fecha: c.fechas?.carga || c.createdAt, estado_comercial: c.estado,
      pendientes_cotizacion: pendientesCotizacion,
      operacion: op ? { id: String(op._id), estado: op.estado } : null,
      documentos: {
        guias: g.map(d => ({
          remitente: d.remitente?.numero || "",
          ...(puedeVerGuiaTransportista(req) ? { transportista: d.transportista?.numero || "", estado: d.transportista?.estado || "" } : { transportista: "", estado: "" }),
        })),
        preliquidaciones: p.map(d => ({ estado: d.estado })),
        facturas: f.map(d => ({ estado: d.estado, ...(permitido(req, PERMISOS.FACTURACION_VER) ? { numero: d.numero } : {}) })),
        sunat: {
          guias: sunat.filter(d => TIPOS_GUIA.includes(d.tipo)).length,
          facturas: sunat.filter(d => d.tipo === "FACTURA").length,
        },
      },
      archivada: Boolean(c.archivada), eliminada: Boolean(c.eliminada),
      archivo: c.archivo, papelera: c.papelera,
      acciones: {
        archivar: gestionar && !c.archivada && !c.eliminada,
        eliminar: gestionar && !c.archivada && !c.eliminada && !derivados,
        restaurar: gestionar && Boolean(c.archivada || c.eliminada),
      },
      motivo_bloqueo_eliminar: derivados ? "El servicio tiene operaciones o documentos. Puede archivarlo conservando el expediente." : "",
    };
  });
}

function operacionParaExpediente(operacion) {
  if (!operacion) return null;
  const proveedor = operacion.proveedor || null;
  const responsable = operacion.responsable || null;

  return {
    id: String(operacion._id),
    cotizacion: String(operacion.cotizacion?._id || operacion.cotizacion || ""),
    estado: operacion.estado || "",
    proveedor: proveedor && typeof proveedor === "object" ? {
      id: String(proveedor._id || ""),
      documento: proveedor.documento || "",
      razon_social: proveedor.razon_social || "",
      direccion_fiscal: proveedor.direccion_fiscal || "",
      tipo: proveedor.tipo || [],
    } : { id: String(proveedor || "") },
    sub_proveedor_ruc_contratado: operacion.sub_proveedor_ruc_contratado || "",
    sub_proveedor_nombre_contratado: operacion.sub_proveedor_nombre_contratado || "",
    responsable: responsable && typeof responsable === "object" ? {
      id: String(responsable._id || ""),
      nombre: responsable.nombre || "",
      email: responsable.email || "",
      rol: responsable.rol || "",
    } : { id: String(responsable || "") },
    datos_cotizados: operacion.datos_cotizados || {},
    conductor: operacion.conductor || {},
    unidad: operacion.unidad || {},
    trayecto: operacion.trayecto || {},
    fechas: operacion.fechas || {},
    trazabilidad: operacion.trazabilidad || {},
    horas_extra: Number(operacion.horas_extra || 0),
    incidencias: Array.isArray(operacion.incidencias) ? operacion.incidencias : [],
    observaciones: operacion.observaciones || "",
    documentos: operacion.documentos || {},
    facturacion: operacion.facturacion || {},
    fecha_cierre: operacion.fecha_cierre || null,
    createdAt: operacion.createdAt || null,
    updatedAt: operacion.updatedAt || null,
  };
}

async function obtenerOperacionCompleta(cotizacionId) {
  const operacion = await Operacion.findOne({ cotizacion: cotizacionId })
    .populate("proveedor", "documento razon_social direccion_fiscal tipo")
    .populate("responsable", "nombre email rol")
    .lean();
  return operacionParaExpediente(operacion);
}

// =========================================================
// SECCIONES DEL EXPEDIENTE: COTIZACIÓN, GUÍA TRANSPORTISTA Y FACTURA
// =========================================================

const ESTADOS_CON_ARTEFACTOS_NUBEFACT = Object.freeze(["ACEPTADA", "OBSERVADA", "RECHAZADA", "ANULADA", "CANCELADA"]);
const seleccionCotizacionExpediente = "numero_cotizacion numero_orden_servicio cliente proveedor_sugerido vendedor solicitante condicion_pago dias_credito pago_proveedor pagador_flete fechas servicio ruta valores estado observaciones createdAt updatedAt";
const seleccionGuiaExpediente = "cotizacion operacion numero_orden_servicio remitente.numero remitente.fecha_emision transportista.estado transportista.numero transportista.fecha_emision transportista.fecha_inicio_traslado transportista.fecha_entrega_transportista transportista.punto_partida transportista.punto_llegada transportista.remitente transportista.destinatario transportista.pagador transportista.guia_remitente_numero transportista.carga transportista.vehiculo transportista.conductor transportista.observaciones transportista.sunat.modo transportista.sunat.codigo transportista.sunat.descripcion transportista.nubefact.modo transportista.nubefact.codigo transportista.nubefact.descripcion transportista.nubefact.enviado_en createdAt";
const seleccionFacturaExpediente = "numero estado origen cotizacion operacion preliquidacion cliente comprobante servicio referencias totales detraccion sunat.codigo sunat.descripcion nubefact.modo nubefact.codigo nubefact.descripcion nubefact.enviado_en createdAt";

const entidadSimple = (e) => ({ ruc: e?.ruc || e?.documento || "", razon_social: e?.razon_social || "", direccion: e?.direccion || e?.direccion_fiscal || "" });
const respuestaFiscal = (doc) => {
  const nubefact = doc?.nubefact || {};
  const sunat = doc?.sunat || {};
  const enviadaNubefact = Boolean(nubefact.enviado_en);
  return {
    canal: enviadaNubefact ? "NUBEFACT" : sunat.codigo || sunat.descripcion ? "SUNAT" : "",
    modo: nubefact.modo || sunat.modo || "",
    codigo: (enviadaNubefact ? nubefact.codigo : sunat.codigo) || "",
    descripcion: (enviadaNubefact ? nubefact.descripcion : sunat.descripcion) || "",
    tiene_archivos_nubefact: enviadaNubefact && ESTADOS_CON_ARTEFACTOS_NUBEFACT.includes(doc?.estado),
  };
};

function cotizacionParaExpediente(c, { verValores = false, verCostos = false } = {}) {
  if (!c) return null;
  const servicio = c.servicio || {};
  const valores = c.valores || {};
  return {
    id: String(c._id),
    numero_cotizacion: c.numero_cotizacion || "",
    numero_orden_servicio: c.numero_orden_servicio || "",
    estado: c.estado || "",
    cliente: c.cliente && typeof c.cliente === "object" ? { razon_social: c.cliente.razon_social || "", documento: c.cliente.documento || "" } : { razon_social: "", documento: "" },
    proveedor_sugerido: verCostos && c.proveedor_sugerido && typeof c.proveedor_sugerido === "object" ? c.proveedor_sugerido.razon_social || "" : "",
    vendedor: c.vendedor && typeof c.vendedor === "object" ? c.vendedor.nombre || "" : "",
    solicitante: { nombre: c.solicitante?.nombre || "", telefono: c.solicitante?.telefono || "", email: c.solicitante?.email || "" },
    condicion_pago: c.condicion_pago || "",
    dias_credito: Number(c.dias_credito || 0),
    pagador_flete: c.pagador_flete || "",
    fechas: { emision: c.fechas?.emision || c.createdAt || null, carga: c.fechas?.carga || null, limite_confirmacion: c.fechas?.limite_confirmacion || null },
    servicio: {
      tipo_servicio: servicio.tipo_servicio || "",
      tipo_transporte: servicio.tipo_transporte || "",
      tipo_carga: servicio.tipo_carga || "",
      modalidad: servicio.modalidad || "",
      descripcion_carga: servicio.descripcion_carga || "",
      peso: Number(servicio.peso || 0),
      unidad_medida: servicio.unidad_medida || "",
      cantidad: Number(servicio.cantidad || 0),
      medidas: servicio.medidas || "",
      volumen_total_m3: servicio.volumen_total_m3 ?? null,
      contenedores: Array.isArray(servicio.contenedores) ? servicio.contenedores.map(x => ({ tamano: x.tamano, modelo: x.modelo, cantidad: x.cantidad })) : [],
      unidades_carga: Array.isArray(servicio.unidades_carga) ? servicio.unidades_carga.map(x => ({ tipo_unidad: x.tipo_unidad, cantidad: x.cantidad })) : [],
      detalle_carga_suelta: Array.isArray(servicio.detalle_carga_suelta) ? servicio.detalle_carga_suelta.map(x => ({ tipo: x.tipo === "OTRO" ? x.tipo_otro || "OTRO" : x.tipo, cantidad: x.cantidad, peso_total_kg: x.peso_total_kg })) : [],
    },
    ruta: { punto_inicio: c.ruta?.punto_inicio || "", hora_inicio: c.ruta?.hora_inicio || "", punto_final: c.ruta?.punto_final || "", punto_devolucion: c.ruta?.punto_devolucion || "" },
    valores: verValores ? {
      cliente: { subtotal: Number(valores.cliente?.subtotal || 0), igv: Number(valores.cliente?.igv || 0), total: Number(valores.cliente?.total || 0) },
      ...(verCostos ? {
        proveedor: { subtotal: Number(valores.proveedor?.subtotal || 0), igv: Number(valores.proveedor?.igv || 0), total: Number(valores.proveedor?.total || 0) },
        margen_monto: Number(valores.margen_monto || 0),
        margen_porcentaje: Number(valores.margen_porcentaje || 0),
      } : {}),
    } : null,
    observaciones: c.observaciones || "",
  };
}

function guiaTransportistaParaExpediente(g) {
  const t = g?.transportista || {};
  return {
    id: String(g._id),
    numero: t.numero || "",
    estado: t.estado || (t.numero ? "BORRADOR" : "SIN_EMITIR"),
    fecha_emision: t.fecha_emision || null,
    fecha_inicio_traslado: t.fecha_inicio_traslado || null,
    fecha_entrega_transportista: t.fecha_entrega_transportista || null,
    guia_remitente: t.guia_remitente_numero || g.remitente?.numero || "",
    punto_partida: t.punto_partida || "",
    punto_llegada: t.punto_llegada || "",
    remitente: entidadSimple(t.remitente),
    destinatario: entidadSimple(t.destinatario),
    pagador: entidadSimple(t.pagador),
    vehiculo: { placa_principal: t.vehiculo?.placa_principal || "", placa_secundaria: t.vehiculo?.placa_secundaria || "", registro_mtc: t.vehiculo?.registro_mtc || "" },
    conductor: {
      nombre: t.conductor?.nombre || [t.conductor?.nombres, t.conductor?.apellidos].filter(Boolean).join(" "),
      documento: t.conductor?.documento || "",
      licencia: t.conductor?.licencia || "",
    },
    carga: {
      descripcion: t.carga?.descripcion || "",
      cantidad: Number(t.carga?.cantidad || 0),
      unidad_medida: t.carga?.unidad_medida || "",
      peso_bruto: Number(t.carga?.peso_bruto || 0),
      unidad_peso: t.carga?.unidad_peso || "",
      contenedor_numero: t.carga?.contenedor_numero || "",
      precinto_numero: t.carga?.precinto_numero || "",
    },
    observaciones: t.observaciones || "",
    respuesta: respuestaFiscal(t),
  };
}

function facturaParaExpediente(f) {
  return {
    id: String(f._id),
    numero: f.numero || "",
    estado: f.estado || "",
    origen: f.origen || "SERVICIO",
    cliente: { ruc: f.cliente?.ruc || "", razon_social: f.cliente?.razon_social || "" },
    fecha_emision: f.comprobante?.fecha_emision || null,
    fecha_vencimiento: f.comprobante?.fecha_vencimiento || null,
    forma_pago: f.comprobante?.forma_pago || "",
    dias_credito: Number(f.comprobante?.dias_credito || 0),
    moneda: f.comprobante?.moneda || "PEN",
    descripcion: f.servicio?.descripcion || "",
    referencias: {
      guia_remision_transportista: f.referencias?.guia_remision_transportista || "",
      guia_remision_remitente: f.referencias?.guia_remision_remitente || "",
      contenedor_numero: f.referencias?.contenedor_numero || "",
    },
    totales: { subtotal: Number(f.totales?.subtotal || 0), igv: Number(f.totales?.igv || 0), total: Number(f.totales?.total || 0) },
    detraccion: { aplica: Boolean(f.detraccion?.aplica), porcentaje: Number(f.detraccion?.porcentaje || 0), monto: Number(f.detraccion?.monto || 0) },
    respuesta: respuestaFiscal(f),
  };
}

function documentosSunatParaExpediente(documentos = [], usuario) {
  const apartado = (tipos, tipoReferencia) => {
    const visible = puedeVer(usuario, tipoReferencia);
    const registros = visible ? documentos.filter(d => tipos.includes(d.tipo)).map(d => documentoParaExpediente(d, usuario)) : [];
    return {
      permitido: visible,
      puede_subir: puedeGestionar(usuario, tipoReferencia),
      total: registros.filter(d => !d.retirado).length,
      registros,
    };
  };
  return {
    guias: apartado(TIPOS_GUIA, "GRE_TRANSPORTISTA"),
    facturas: apartado(["FACTURA"], "FACTURA"),
  };
}

function seccionesParaExpediente({ cotizacion, guias = [], facturas = [] }, permisos = {}) {
  const verGuias = Boolean(permisos.verGuias);
  const verFacturas = Boolean(permisos.verFacturas);
  const conTransportista = guias.filter(g => g?.transportista);
  return {
    cotizacion: cotizacionParaExpediente(cotizacion, { verValores: permisos.verValores, verCostos: permisos.verCostos }),
    guias_transportista: {
      permitido: verGuias,
      total: verGuias ? conTransportista.length : 0,
      registros: verGuias ? conTransportista.map(guiaTransportistaParaExpediente) : [],
    },
    facturas: {
      permitido: verFacturas,
      total: facturas.length,
      registros: verFacturas ? facturas.map(facturaParaExpediente).map(f => (verGuias ? f : { ...f, referencias: { ...f.referencias, guia_remision_transportista: "" } })) : [],
    },
  };
}

async function obtenerSeccionesExpediente(cotizacionId, req) {
  const operaciones = await Operacion.find({ cotizacion: cotizacionId }).select("_id").lean();
  const idsOperacion = operaciones.map(o => o._id);
  const filtro = { $or: [{ cotizacion: cotizacionId }, ...(idsOperacion.length ? [{ operacion: { $in: idsOperacion } }] : [])] };
  const preliquidaciones = await Preliquidacion.find(filtro).select("_id").lean();
  const filtroFacturas = { $or: [...filtro.$or, ...(preliquidaciones.length ? [{ preliquidacion: { $in: preliquidaciones.map(p => p._id) } }] : [])] };
  const verCostos = permitido(req, PERMISOS.COTIZACIONES_VER);
  const permisos = {
    verGuias: puedeVerGuiaTransportista(req),
    verFacturas: permitido(req, PERMISOS.FACTURACION_VER),
    verCostos,
    verValores: verCostos || permitido(req, PERMISOS.FACTURACION_VER),
  };
  let consultaCotizacion = Cotizacion.findById(cotizacionId).select(seleccionCotizacionExpediente)
    .populate("cliente", "razon_social documento")
    .populate("vendedor", "nombre");
  if (verCostos) consultaCotizacion = consultaCotizacion.populate("proveedor_sugerido", "razon_social");
  const [cotizacion, guias, facturas, documentosSunat] = await Promise.all([
    consultaCotizacion.lean(),
    GuiaRemision.find(filtro).select(seleccionGuiaExpediente).sort({ createdAt: 1 }).lean(),
    Factura.find(filtroFacturas).select(seleccionFacturaExpediente).sort({ createdAt: 1 }).lean(),
    DocumentoSunat.find({ cotizacion: cotizacionId }).populate("registrado_por", "nombre email").sort({ createdAt: 1 }).lean(),
  ]);
  return {
    ...seccionesParaExpediente({ cotizacion, guias, facturas }, permisos),
    documentos_sunat: documentosSunatParaExpediente(documentosSunat, req.usuario),
  };
}

exports.listar = async (req, res) => {
  try {
    const filtro = filtroServicios(req);
    const pagina = Number(req.query.pagina || 1);
    if (!Number.isInteger(pagina) || pagina < 1 || pagina > 100000) return res.status(400).json({ mensaje: "Página no válida." });
    if (req.query.q?.trim()) {
      const Entidad = require("../models/entidadModel");
      const patron = filtro.$or[0].numero_orden_servicio;
      const [clientes, operacionesPorDocumento, documentosSunat] = await Promise.all([
        Entidad.find({ razon_social: patron }).select("_id").lean(),
        Operacion.find(filtroDocumentosOperacion(patron)).select("cotizacion").lean(),
        DocumentoSunat.find({ numero: patron, retirado: { $ne: true } }).select("cotizacion").lean(),
      ]);
      filtro.$or.push({ cliente: { $in: clientes.map(c => c._id) } });
      filtro.$or.push({
        _id: {
          $in: [...operacionesPorDocumento, ...documentosSunat]
            .map(registro => registro.cotizacion)
            .filter(Boolean),
        },
      });
    }
    const [cotizaciones, total] = await Promise.all([
      Cotizacion.find(filtro).select(seleccion).populate("cliente", "razon_social").sort({ _id: -1 }).skip((pagina - 1) * 20).limit(20).lean(),
      Cotizacion.countDocuments(filtro),
    ]);
    return res.json({ servicios: await resumir(cotizaciones, req), total, pagina, paginas: Math.max(1, Math.ceil(total / 20)) });
  } catch (error) {
    return res.status(error.status || 500).json({ mensaje: error.status ? error.message : "No fue posible cargar los servicios." });
  }
};

exports.obtener = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ mensaje: "Identificador no válido." });
    const filtro = { _id: req.params.id };
    if (req.usuario.rol === "VENDEDOR") filtro.vendedor = req.usuario._id;
    if (!permitido(req, PERMISOS.COTIZACIONES_ELIMINAR)) filtro.eliminada = { $ne: true };
    const cotizacion = await Cotizacion.findOne(filtro).select(seleccion).populate("cliente", "razon_social").lean();
    if (!cotizacion) return res.status(404).json({ mensaje: "El servicio no existe o no está disponible para su cuenta." });
    const expediente = (await resumir([cotizacion], req))[0];
    const [operacionDetalle, secciones] = await Promise.all([
      obtenerOperacionCompleta(cotizacion._id),
      obtenerSeccionesExpediente(cotizacion._id, req),
    ]);
    if (operacionDetalle && !puedeVerGuiaTransportista(req)) {
      const { gr_transportista_proveedor, gr_transportista_logistc_world, ...documentos } = operacionDetalle.documentos || {};
      operacionDetalle.documentos = documentos;
    }
    expediente.operacion_detalle = operacionDetalle;
    expediente.secciones = secciones;
    return res.json(expediente);
  } catch { return res.status(500).json({ mensaje: "No fue posible consultar el expediente." }); }
};

function cambiar(accion) {
  return async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ mensaje: "Identificador no válido." });
      const datos = { cotizacionId: req.params.id, modelos, motivo: req.body?.motivo };
      if (accion === "archivar" || accion === "desarchivar") await cambiarArchivoCotizacion({ ...datos, archivar: accion === "archivar" });
      else await cambiarPapeleraCotizacion({ ...datos, eliminar: accion === "eliminar" });
      const mensajes = { archivar: "Servicio archivado. Su expediente y documentos se conservan.", desarchivar: "Servicio restaurado al listado activo.", eliminar: "Cotización enviada a la papelera. Puede recuperarla desde Servicios.", recuperar: "Cotización recuperada al listado activo." };
      return res.json({ mensaje: mensajes[accion] });
    } catch (error) { return res.status(error.status || 500).json({ mensaje: error.status ? error.message : "No fue posible realizar la acción." }); }
  };
}
exports.archivar = cambiar("archivar");
exports.desarchivar = cambiar("desarchivar");
exports.eliminar = cambiar("eliminar");
exports.recuperar = cambiar("recuperar");
exports._internals = {
  documentosOperacionBuscables,
  filtroDocumentosOperacion,
  filtroServicios,
  operacionParaExpediente,
  seccionesParaExpediente,
  documentosSunatParaExpediente,
  puedeVerGuiaTransportista,
  ROLES_VER_GUIA_TRANSPORTISTA,
};
