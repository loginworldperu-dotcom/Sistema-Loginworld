const mongoose = require("mongoose");
const Cotizacion = require("../models/cotizacionModel");
const Operacion = require("../models/operacionModel");
const GuiaRemision = require("../models/guiaRemisionModel");
const Preliquidacion = require("../models/preliquidacionModel");
const Factura = require("../models/facturaModel");
const { tienePermiso, PERMISOS } = require("../services/authService");
const { cambiarArchivoCotizacion, cambiarPapeleraCotizacion } = require("../services/archivoCotizacionService");

const modelos = { Cotizacion, Operacion, GuiaRemision, Preliquidacion, Factura };
const seleccion = "numero_orden_servicio numero_cotizacion cliente vendedor proveedor_sugerido pago_proveedor estado servicio.tipo_servicio servicio.tipo_carga ruta.punto_inicio ruta.punto_final fechas.carga createdAt archivada archivo eliminada papelera";
const permitido = (req, permiso) => tienePermiso(req.usuario?.rol, permiso);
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
    const derivados = Boolean(op || g.length || p.length || f.length);
    return {
      id, orden: c.numero_orden_servicio, cotizacion: c.numero_cotizacion,
      cliente: c.cliente?.razon_social || "Cliente no disponible", tipo_servicio: c.servicio?.tipo_servicio || c.servicio?.tipo_carga || "—",
      ruta: [trayecto.punto_inicio, trayecto.punto_final].filter(Boolean).join(" → "),
      fecha: c.fechas?.carga || c.createdAt, estado_comercial: c.estado,
      pendientes_cotizacion: pendientesCotizacion,
      operacion: op ? { id: String(op._id), estado: op.estado } : null,
      documentos: {
        guias: g.map(d => ({ remitente: d.remitente?.numero || "", transportista: d.transportista?.numero || "", estado: d.transportista?.estado || "" })),
        preliquidaciones: p.map(d => ({ estado: d.estado })),
        facturas: f.map(d => ({ estado: d.estado, ...(permitido(req, PERMISOS.FACTURACION_VER) ? { numero: d.numero } : {}) })),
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

exports.listar = async (req, res) => {
  try {
    const filtro = filtroServicios(req);
    const pagina = Number(req.query.pagina || 1);
    if (!Number.isInteger(pagina) || pagina < 1 || pagina > 100000) return res.status(400).json({ mensaje: "Página no válida." });
    if (req.query.q?.trim()) {
      const Entidad = require("../models/entidadModel");
      const patron = filtro.$or[0].numero_orden_servicio;
      const [clientes, operacionesPorDocumento] = await Promise.all([
        Entidad.find({ razon_social: patron }).select("_id").lean(),
        Operacion.find(filtroDocumentosOperacion(patron)).select("cotizacion").lean(),
      ]);
      filtro.$or.push({ cliente: { $in: clientes.map(c => c._id) } });
      filtro.$or.push({
        _id: {
          $in: operacionesPorDocumento
            .map(operacion => operacion.cotizacion)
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
    expediente.operacion_detalle = await obtenerOperacionCompleta(cotizacion._id);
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
};
