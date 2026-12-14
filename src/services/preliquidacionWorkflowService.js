const mongoose = require("mongoose");
const crypto = require("node:crypto");
const Preliquidacion = require("../models/preliquidacionModel");
const Operacion = require("../models/operacionModel");
const Factura = require("../models/facturaModel");
const CuentaProveedor = require("../models/cuentaProveedorModel");
const { registrarCambio } = require("./auditoriaService");
const { tienePermiso, PERMISOS } = require("./authService");
const { costosDesdeOperacion, sumaCostosBase } = require("./costoProveedoresService");

const idDe = valor => String(valor?._id || valor || "");
const texto = valor => typeof valor === "string" ? valor.trim() : "";
const fallo = (status, mensaje) => Object.assign(new Error(mensaje), { status });
const editable = estado => ["BORRADOR", "OBSERVADA"].includes(estado);
const preparadoPor = (documento, usuario) => [documento.responsable, ...(documento.preparadores || [])].some(id => idDe(id) === idDe(usuario));

// Textos de relleno que no aportan información operativa: no obligan a confirmar lectura.
const SIN_CONTENIDO_OPERATIVO = /^(?:[\s\-–—_.,;:*/\\]*|n\/?a|ok|okey|conforme|todo (?:ok|conforme|bien|correcto)|ningun[oa]?s?|nada|no (?:hay|aplica|registra)|sin (?:nota|notas|observaci[oó]n(?:es)?|obs\.?|incidencias?|incidentes?|comentarios?|novedad(?:es)?|detalles?))[\s.!]*$/i;
const conContenido = valor => Boolean(valor) && !SIN_CONTENIDO_OPERATIVO.test(valor);

function contenidoOperativo(operacion) {
  const nota = texto(operacion?.observaciones);
  return {
    incidencias: (operacion?.incidencias || [])
      .map(item => ({
        fecha: item.fecha || null,
        tipo: texto(item.tipo),
        descripcion: texto(item.descripcion),
      }))
      .filter(item => conContenido(item.descripcion)),
    nota: conContenido(nota) ? nota : "",
  };
}

function estadoLecturaOperativa(documento, usuario, operacion = documento?.operacion) {
  const contenido = contenidoOperativo(operacion);
  const requerida = contenido.incidencias.length > 0 || Boolean(contenido.nota);
  const huella = crypto.createHash("sha256").update(JSON.stringify(contenido)).digest("hex");
  const confirmada = !requerida || (documento?.lecturas_operativas || []).some(lectura =>
    idDe(lectura.usuario) === idDe(usuario?._id) &&
    Number(lectura.revision) === Number(documento.revision) &&
    lectura.huella === huella
  );
  return { requerida, confirmada, huella };
}

function exigirPermiso(usuario, permiso) {
  if (!usuario?._id) throw fallo(401, "Debe iniciar sesión.");
  if (!tienePermiso(usuario.rol, permiso)) throw fallo(403, "No tiene permiso para realizar esta acción.");
}

function exigirVersion(documento, version) {
  if (!Number.isInteger(version) || version < 0) throw fallo(400, "Debe enviar la versión del documento que está revisando.");
  if (version !== Number(documento.__v || 0)) throw fallo(409, "La preliquidación cambió. Actualice y revise la nueva versión antes de continuar.");
}

function validarCampos(datos, usuario, estado) {
  if (datos.estado !== undefined && datos.estado !== estado) throw fallo(400, "El estado se cambia mediante las acciones de revisión, no desde el formulario.");
  if (datos.responsable !== undefined && idDe(datos.responsable) !== idDe(usuario)) throw fallo(400, "El responsable se obtiene del usuario autenticado.");
  const protegidos = ["aprobado_por", "fecha_aprobacion", "revision_aprobada", "revision", "preparadores", "presentado_por", "revisado_por", "flujo_aprobacion"];
  if (protegidos.some(campo => datos[campo] !== undefined)) throw fallo(400, "La identidad y los datos de revisión los registra el servidor.");
}

function normalizarAjustes(ajustes) {
  if (ajustes !== undefined && !Array.isArray(ajustes)) throw fallo(400, "Los ajustes deben ser una lista.");
  return (ajustes || []).map(ajuste => {
    const cantidad = Number(ajuste?.cantidad ?? 1);
    const precio = Number(ajuste?.precio_unitario ?? 0);
    if (!Number.isFinite(cantidad) || cantidad < 0 || !Number.isFinite(precio) || precio < 0) throw fallo(400, "Las cantidades y precios de ajustes deben ser números no negativos.");
    if (!texto(ajuste?.concepto) || (ajuste.aplica_cliente !== true && ajuste.aplica_proveedor !== true)) throw fallo(400, "Cada ajuste requiere un concepto y debe aplicarse al cliente o proveedor.");
    if (!["CARGO", "DESCUENTO"].includes(ajuste.naturaleza)) throw fallo(400, "La naturaleza del ajuste no es válida.");
    return { concepto: texto(ajuste.concepto), descripcion: texto(ajuste.descripcion), naturaleza: ajuste.naturaleza, cantidad, precio_unitario: precio,
      aplica_cliente: ajuste.aplica_cliente === true, aplica_proveedor: ajuste.aplica_proveedor === true,
      proveedor_referencia: ajuste.aplica_proveedor === true && idDe(ajuste.proveedor_referencia) ? idDe(ajuste.proveedor_referencia) : null };
  });
}

// Un ajuste del proveedor solo puede imputarse a un proveedor del servicio.
function validarProveedoresAjustes(ajustes, costos) {
  const ids = new Set(costos.map(fila => idDe(fila.referencia)));
  for (const ajuste of ajustes) {
    if (ajuste.proveedor_referencia && !ids.has(idDe(ajuste.proveedor_referencia))) {
      throw fallo(400, `El ajuste "${ajuste.concepto}" indica un proveedor que no participa en la operación.`);
    }
  }
  return ajustes;
}

// Costo por proveedor: montos por contenedor de Operaciones o, si no se
// registraron, el costo de la cotización para el proveedor principal.
function costosProveedoresOperacion(op) {
  const porFila = costosDesdeOperacion(op);
  if (porFila) return porFila;
  return [{ ...entidad(op.proveedor), referencia: op.proveedor?._id || op.proveedor,
    unidades: op.asignaciones_unidades?.length || 1, costo_base: Number(op.cotizacion?.valores?.proveedor?.subtotal || 0) }];
}

async function operacionFinalizada(id, session) {
  if (!mongoose.isValidObjectId(id)) throw fallo(400, "La operación no es válida.");
  const operacion = await Operacion.findById(id).session(session)
    .populate({ path: "cotizacion", populate: { path: "cliente" } }).populate("proveedor");
  if (!operacion?.cotizacion || operacion.cotizacion.eliminada) throw fallo(404, "La operación o su cotización no están disponibles.");
  if (!["FINALIZADA", "CERRADA"].includes(operacion.estado)) throw fallo(409, "Solo se pueden preliquidar operaciones finalizadas.");
  return operacion;
}

function datosOperacion(operacion) {
  const cot = operacion.cotizacion;
  const trayecto = operacion.trayecto || cot.ruta || {};
  const venta = Number(cot.valores?.cliente?.subtotal || 0);
  const costoCotizacion = Number(cot.valores?.proveedor?.subtotal || 0);
  const porFila = costosDesdeOperacion(operacion);
  const costo = porFila ? sumaCostosBase(porFila) : costoCotizacion;
  return { costo_cotizacion: costoCotizacion, costo_por_unidades: Boolean(porFila), numero_orden_servicio: cot.numero_orden_servicio || operacion.datos_cotizados?.numero_orden_servicio || "",
    numero_cotizacion: cot.numero_cotizacion || "", tipo_servicio: cot.servicio?.tipo_servicio || "",
    origen: trayecto.punto_inicio || "", destino: trayecto.punto_final || "", fecha_inicio: operacion.fechas?.inicio,
    fecha_fin: operacion.fechas?.fin, horas_extra: operacion.horas_extra || 0, incidencias: operacion.incidencias?.length || 0,
    venta_cotizada: venta, costo_cotizado: costo, margen_cotizado: venta - costo };
}
const entidad = valor => ({ referencia: valor?._id || null, documento: valor?.documento || "", razon_social: valor?.razon_social || "" });

function accionesPreliquidacion(documento, usuario, facturada, conCuentaProveedor = false) {
  const gestionar = tienePermiso(usuario?.rol, PERMISOS.PRELIQUIDACIONES_GESTIONAR);
  const revisar = tienePermiso(usuario?.rol, PERMISOS.PRELIQUIDACIONES_APROBAR);
  const propia = !["DEVELOPER", "ADMIN"].includes(usuario?.rol) && preparadoPor(documento, usuario);
  if (conCuentaProveedor) return { editar: false, presentar: false, aprobar: false, observar: false, reabrir: false, motivo_bloqueo: 'Tiene una cuenta por pagar vinculada. Se conserva el costo aprobado.' };
  return {
    editar: !facturada && gestionar && editable(documento.estado),
    presentar: !facturada && gestionar && editable(documento.estado),
    aprobar: !facturada && revisar && !propia && documento.estado === "PENDIENTE",
    observar: !facturada && revisar && !propia && documento.estado === "PENDIENTE",
    reabrir: !facturada && tienePermiso(usuario?.rol, PERMISOS.PRELIQUIDACIONES_REABRIR) && documento.estado === "APROBADA",
    motivo_bloqueo: facturada ? "Tiene una factura vinculada. La preliquidación no se puede modificar ni reabrir." :
      documento.estado === "PENDIENTE" && propia && revisar ? "Participó en la preparación; otro revisor debe aprobar u observar." :
      documento.estado === "PENDIENTE" ? "En revisión. Sus importes no se pueden editar." :
      documento.estado === "APROBADA" ? "Aprobada. Requiere reapertura para corregirla antes de facturar." : "",
  };
}

async function persistir(documento, anterior, session, accion, motivo = "") {
  await documento.save({ session });
  await registrarCambio(Preliquidacion, anterior, documento.toObject(), session, { accion, motivo });
  return documento._id;
}

async function crear({ datos, usuario }) {
  exigirPermiso(usuario, PERMISOS.PRELIQUIDACIONES_GESTIONAR);
  validarCampos(datos, usuario, "BORRADOR");
  return Preliquidacion.db.transaction(async session => {
    const op = await operacionFinalizada(datos.operacion, session);
    const costos = costosProveedoresOperacion(op);
    const documento = new Preliquidacion({ operacion: op._id, cotizacion: op.cotizacion._id, responsable: usuario._id,
      cliente: entidad(op.cotizacion.cliente), proveedor: entidad(op.proveedor), datos_base: datosOperacion(op),
      costos_proveedores: costos, ajustes: validarProveedoresAjustes(normalizarAjustes(datos.ajustes), costos),
      observaciones: texto(datos.observaciones), estado: "BORRADOR", flujo_aprobacion: 1, revision: 1,
      preparadores: [usuario._id], ultima_modificacion_por: usuario._id });
    return persistir(documento, null, session, "CREAR");
  });
}

async function modificar({ id, datos, usuario }) {
  exigirPermiso(usuario, PERMISOS.PRELIQUIDACIONES_GESTIONAR);
  return Preliquidacion.db.transaction(async session => {
    const documento = await Preliquidacion.findById(id).session(session);
    if (!documento) throw fallo(404, "La preliquidación no existe.");
    exigirVersion(documento, datos.version);
    validarCampos(datos, usuario, documento.estado);
    if (!editable(documento.estado)) throw fallo(409, "Solo puede editar borradores o documentos observados. Use el procedimiento de revisión.");
    if (await Factura.exists({ preliquidacion: id }).session(session)) throw fallo(409, "La preliquidación tiene una factura y no puede modificarse.");
    if (await CuentaProveedor.exists({ preliquidacion: id }).session(session)) throw fallo(409, 'La preliquidación tiene una cuenta por pagar y no puede modificarse.');
    const anterior = documento.toObject();
    const op = await operacionFinalizada(documento.operacion, session);
    documento.datos_base = datosOperacion(op);
    const costos = costosProveedoresOperacion(op);
    documento.costos_proveedores = costos;
    documento.ajustes = validarProveedoresAjustes(normalizarAjustes(datos.ajustes), costos);
    documento.observaciones = texto(datos.observaciones);
    documento.revision = Number(documento.revision || 1) + 1;
    documento.flujo_aprobacion = 1;
    if (!documento.preparadores.some(id => idDe(id) === idDe(usuario))) documento.preparadores.push(usuario._id);
    documento.ultima_modificacion_por = usuario._id;
    return persistir(documento, anterior, session, "MODIFICAR");
  });
}

async function confirmarLecturaOperativa({ id, version, huella, usuario }) {
  exigirPermiso(usuario, PERMISOS.PRELIQUIDACIONES_VER);
  return Preliquidacion.db.transaction(async session => {
    const documento = await Preliquidacion.findById(id).session(session);
    if (!documento) throw fallo(404, "La preliquidación no existe.");
    exigirVersion(documento, version);
    const facturada = Boolean(await Factura.exists({ preliquidacion: id }).session(session));
    const conCuentaProveedor = Boolean(await CuentaProveedor.exists({ preliquidacion: id }).session(session));
    const acciones = accionesPreliquidacion(documento, usuario, facturada, conCuentaProveedor);
    if (!acciones.presentar && !acciones.aprobar) throw fallo(403, "No puede confirmar la lectura para esta etapa de revisión.");
    const operacion = await Operacion.findById(documento.operacion).session(session).select("incidencias observaciones");
    if (!operacion) throw fallo(404, "La operación vinculada no existe.");
    const lectura = estadoLecturaOperativa(documento, usuario, operacion);
    if (!lectura.requerida || lectura.confirmada) return documento._id;
    if (huella !== lectura.huella) throw fallo(409, "Las incidencias o la nota operativa cambiaron. Actualice y vuelva a leerlas.");
    const anterior = documento.toObject();
    documento.lecturas_operativas.push({ usuario: usuario._id, revision: documento.revision, huella: lectura.huella });
    return persistir(documento, anterior, session, "MODIFICAR", "Lectura de incidencias y nota operativa confirmada");
  });
}

async function transicionar({ id, accion, version, motivo, usuario }) {
  const permiso = accion === "presentar" ? PERMISOS.PRELIQUIDACIONES_GESTIONAR : accion === "reabrir" ? PERMISOS.PRELIQUIDACIONES_REABRIR : PERMISOS.PRELIQUIDACIONES_APROBAR;
  exigirPermiso(usuario, permiso);
  if (!["presentar", "aprobar", "observar", "reabrir"].includes(accion)) throw fallo(400, "Acción no válida.");
  motivo = texto(motivo);
  if ((["observar", "reabrir"].includes(accion) && motivo.length < 5) || motivo.length > 500) throw fallo(400, "Indique un motivo de entre 5 y 500 caracteres.");
  return Preliquidacion.db.transaction(async session => {
    const documento = await Preliquidacion.findById(id).session(session);
    if (!documento) throw fallo(404, "La preliquidación no existe.");
    exigirVersion(documento, version);
    if (await Factura.exists({ preliquidacion: id }).session(session)) throw fallo(409, "Existe una factura vinculada. No se puede modificar ni reabrir esta preliquidación.");
    if (await CuentaProveedor.exists({ preliquidacion: id }).session(session)) throw fallo(409, 'Existe una cuenta por pagar vinculada. No se puede modificar ni reabrir esta preliquidación.');
    const acciones = accionesPreliquidacion(documento, usuario, false);
    if (!acciones[accion]) throw fallo(!["DEVELOPER", "ADMIN"].includes(usuario?.rol) && preparadoPor(documento, usuario) && ["aprobar", "observar"].includes(accion) ? 403 : 409,
      acciones.motivo_bloqueo || "Esta acción no corresponde al estado actual de la preliquidación.");
    const anterior = documento.toObject();
    documento.flujo_aprobacion = 1;
    if (["presentar", "aprobar"].includes(accion)) {
      const operacion = await Operacion.findById(documento.operacion).session(session).select("incidencias observaciones");
      if (!operacion) throw fallo(404, "La operación vinculada no existe.");
      const lectura = estadoLecturaOperativa(documento, usuario, operacion);
      if (!lectura.confirmada) throw fallo(409, "Debe leer y confirmar las incidencias y la nota operativa antes de continuar.");
    }
    if (accion === "presentar") {
      await operacionFinalizada(documento.operacion, session);
      documento.estado = "PENDIENTE";
      documento.presentado_por = usuario._id;
      documento.fecha_presentacion = new Date();
      documento.comentario_revision = "";
    } else if (accion === "aprobar") {
      documento.estado = "APROBADA";
      documento.aprobado_por = usuario._id;
      documento.fecha_aprobacion = new Date();
      documento.revision_aprobada = documento.revision;
    } else {
      documento.estado = accion === "observar" ? "OBSERVADA" : "BORRADOR";
      documento.aprobado_por = null;
      documento.fecha_aprobacion = null;
      documento.revision_aprobada = null;
      if (accion === "reabrir") documento.lecturas_operativas = [];
    }
    if (accion !== "presentar") {
      documento.revisado_por = usuario._id;
      documento.fecha_revision = new Date();
      documento.comentario_revision = motivo;
    }
    return persistir(documento, anterior, session, { presentar: "PRESENTAR", aprobar: "APROBAR", observar: "OBSERVAR", reabrir: "REABRIR" }[accion], motivo);
  });
}

module.exports = { crear, modificar, transicionar, confirmarLecturaOperativa, accionesPreliquidacion, estadoLecturaOperativa, _internals: { exigirVersion, validarCampos, normalizarAjustes, preparadoPor, contenidoOperativo, datosOperacion, costosProveedoresOperacion, validarProveedoresAjustes } };
