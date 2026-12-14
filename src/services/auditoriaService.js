const { AsyncLocalStorage } = require("node:async_hooks");
const Auditoria = require("../models/auditoriaModel");
const { normalizarAcuerdoCobro } = require("./condicionesCobroService");

const contexto = new AsyncLocalStorage();
const MODULOS = Object.freeze({ Cotizacion: "COTIZACIONES", Operacion: "OPERACIONES", GuiaRemision: "GUIAS", Preliquidacion: "PRELIQUIDACIONES", Factura: "FACTURAS", Cobro: "COBROS", CuentaProveedor: "CUENTAS_PROVEEDORES", PagoProveedor: "PAGOS_PROVEEDORES", DocumentoSunat: "DOCUMENTOS_SUNAT" });
const OMITIDOS = new Set(["__v", "updatedAt", "revision_historial", "archivo_xml_base64", "pdf_zip_base64", "xml_zip_base64", "cdr_zip_base64", "intentos", "valor_firma", "resumen_firma", "pass", "password", "token", "secret", "clave"]);
OMITIDOS.add("revision_facturacion");
OMITIDOS.add("revision_cobranza");
OMITIDOS.add("revision_pagos");
OMITIDOS.add("clave_alta");
OMITIDOS.add("archivo_sustento");
OMITIDOS.add("huella_solicitud");
OMITIDOS.add("archivo_pdf");
OMITIDOS.add("archivo_xml");

function contextoAuditoria(req, _res, next) {
  return contexto.run({ usuario: req.usuario }, next);
}

function normalizar(valor) {
  if (valor === undefined || valor === null) return null;
  if (valor instanceof Date) return valor.toISOString();
  if (valor?._bsontype === "ObjectId") return String(valor);
  if (typeof valor?.toObject === "function") valor = valor.toObject({ depopulate: true });
  if (Array.isArray(valor)) return valor.map(normalizar);
  if (typeof valor === "object") {
    return Object.fromEntries(Object.entries(valor)
      .filter(([campo]) => !OMITIDOS.has(campo))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([campo, contenido]) => [campo, normalizar(contenido)]));
  }
  return valor;
}

function cambiosEntre(anterior, posterior, prefijo = "") {
  const antes = normalizar(anterior) || {};
  const despues = normalizar(posterior) || {};
  const cambios = [];
  for (const campo of new Set([...Object.keys(antes), ...Object.keys(despues)])) {
    const ruta = prefijo ? `${prefijo}.${campo}` : campo;
    const a = antes[campo] ?? null;
    const b = despues[campo] ?? null;
    if (JSON.stringify(a) === JSON.stringify(b)) continue;
    if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
      cambios.push(...cambiosEntre(a, b, ruta));
    } else {
      cambios.push({ campo: ruta, anterior: a, nuevo: b });
    }
  }
  return cambios;
}

function errorConflicto(mensaje) {
  return Object.assign(new Error(mensaje), { status: 409 });
}

async function registrarCambio(modelo, anterior, posterior, session, opciones = {}) {
  const cambios = cambiosEntre(anterior, posterior);
  if (!cambios.length) return;
  const usuario = contexto.getStore()?.usuario;
  const modulo = MODULOS[modelo.modelName];
  if (!modulo) throw new Error("Modelo no habilitado para auditoría.");
  await Auditoria.create([{
    modulo,
    registro: posterior._id,
    referencia: posterior.numero_cotizacion || posterior.numero || posterior.referencia_factura || posterior.numero_orden_servicio || posterior.datos_base?.numero_orden_servicio || posterior.transportista?.numero || String(posterior._id),
    accion: opciones.accion || (anterior ? "MODIFICAR" : "CREAR"),
    usuario: { id: usuario?._id || null, nombre: usuario?.nombre || usuario?.email || "Sistema", rol: usuario?.rol || "SISTEMA" },
    motivo: opciones.motivo || "",
    cambios,
  }], { session });
}

async function protegerCotizacionOrigen(documento, session) {
  if (documento.constructor.modelName !== "Operacion" || !documento.isNew) return;
  // Crear la operación y enviar a papelera escriben la misma cotización: una
  // carrera provoca conflicto/reintento, nunca una operación sobre la papelera.
  const Cotizacion = documento.constructor.db.model("Cotizacion");
  const activa = await Cotizacion.updateOne(
    { _id: documento.cotizacion, archivada: { $ne: true }, eliminada: { $ne: true } },
    { $inc: { revision_historial: 1 } }, { session }
  );
  if (!activa.matchedCount) throw errorConflicto("La cotización está archivada, en papelera o ya no existe. Restáurela antes de crear una operación.");
}

async function guardarConAuditoria(documento, opciones = {}) {
  const Modelo = documento.constructor;
  const sesionAnterior = documento.$session();
  try {
    const guardar = async (session) => {
      const anterior = documento.isNew ? null : await Modelo.findById(documento._id).session(session).lean();
      if (!documento.isNew && !anterior) throw errorConflicto("El registro ya no existe.");
      if (anterior && Number(anterior.__v || 0) !== Number(documento.__v || 0)) {
        throw errorConflicto("Otro usuario modificó el registro. Actualice la pantalla antes de guardar.");
      }
      if (Modelo.modelName === "Cotizacion" && (anterior?.archivada || anterior?.eliminada) && !opciones.permitirArchivada) {
        throw errorConflicto("La cotización está archivada o en papelera. Restáurela antes de editarla.");
      }
      await protegerAcuerdoCobro(documento, anterior, session);
      if (Modelo.modelName === 'Preliquidacion' && anterior && await require('../models/cuentaProveedorModel').exists({ preliquidacion: documento._id }).session(session)) {
        throw errorConflicto('La preliquidación tiene una cuenta por pagar vinculada y conserva su costo aprobado.');
      }
      await protegerCotizacionOrigen(documento, session);
      await protegerAprobacionFacturada(documento, session);
      await documento.save({ session });
      // Leer lo persistido evita registrar populate o valores que no se guardaron.
      const posterior = await Modelo.findById(documento._id).session(session).lean();
      if (Modelo.modelName === "Cotizacion") {
        const { sincronizarAlertaCotizacion } = require("./alertaService");
        await sincronizarAlertaCotizacion({
          anterior,
          posterior,
          usuarioId: contexto.getStore()?.usuario?._id,
          session,
        });
      }
      if (Modelo.modelName === "Operacion" && !anterior) {
        const { resolverAlertaPorOperacion } = require("./alertaService");
        await resolverAlertaPorOperacion({
          cotizacionId: posterior.cotizacion,
          session,
        });
      }
      await registrarCambio(Modelo, anterior, posterior, session, opciones);
      return documento;
    };
    return opciones.session ? await guardar(opciones.session) : await Modelo.db.transaction(guardar);
  } finally {
    documento.$session(sesionAnterior);
  }
}

async function protegerAprobacionFacturada(documento, session) {
  if (documento.constructor.modelName !== "Factura" || !documento.isNew) return;
  // Las facturas manuales no provienen de una preliquidación.
  if (documento.origen === "MANUAL") return;
  const Preliquidacion = documento.constructor.db.model("Preliquidacion");
  const preliquidacion = await Preliquidacion.findById(documento.preliquidacion).session(session);
  if (!preliquidacion || preliquidacion.estado !== "APROBADA") throw errorConflicto("La preliquidación debe permanecer aprobada para generar una factura.");
  if (preliquidacion.flujo_aprobacion === 1 && (!preliquidacion.aprobado_por || !preliquidacion.fecha_aprobacion || preliquidacion.revision_aprobada !== preliquidacion.revision)) {
    throw errorConflicto("La revisión de la preliquidación no tiene una aprobación vigente.");
  }
  const version = Number(preliquidacion.__v || 0);
  if (documento.version_preliquidacion !== undefined && documento.version_preliquidacion !== version) throw errorConflicto("La preliquidación cambió antes de preparar la factura. Actualice y revise sus importes.");
  documento.version_preliquidacion = version;
  documento.revision_preliquidacion = Number(preliquidacion.revision || 1);
  // Facturar y reabrir escriben la misma preliquidación: la transacción que
  // pierda la carrera debe volver a comprobar la aprobación y las facturas.
  await Preliquidacion.updateOne({ _id: preliquidacion._id }, { $inc: { revision_facturacion: 1 } }, { session });
}

async function protegerAcuerdoCobro(documento, anterior, session) {
  const nombre = documento.constructor.modelName;
  if (!["Cotizacion", "Factura"].includes(nombre)) return;
  const acuerdo = normalizarAcuerdoCobro(documento.acuerdo_cobro);
  const anteriorAcuerdo = normalizarAcuerdoCobro(anterior?.acuerdo_cobro);
  const cambio = JSON.stringify(acuerdo) !== JSON.stringify(anteriorAcuerdo);
  if (nombre === "Cotizacion") {
    if (anterior && cambio) {
      const Operacion = require("../models/operacionModel");
      const Factura = require("../models/facturaModel");
      if (anterior.estado !== "EN_NEGOCIACION" || await Operacion.exists({ cotizacion: documento._id }).session(session) || await Factura.exists({ cotizacion: documento._id }).session(session)) {
        throw errorConflicto("El acuerdo de cobro solo puede definirse durante la negociación, antes de aceptar o iniciar el servicio.");
      }
    }
    documento.acuerdo_cobro = acuerdo;
  } else if (documento.isNew && documento.origen === "MANUAL") {
    // Sin cotización de origen: cobro en una sola cuota, sin fraccionamiento.
    documento.acuerdo_cobro = normalizarAcuerdoCobro(null);
  } else if (documento.isNew) {
    const Cotizacion = require("../models/cotizacionModel");
    const origen = await Cotizacion.findById(documento.cotizacion).session(session);
    if (!origen) throw errorConflicto("La cotización de origen no existe.");
    // La factura conserva el acuerdo de origen; el formulario de cobro no
    // puede habilitar fraccionamiento ni cambiar lo negociado.
    documento.acuerdo_cobro = normalizarAcuerdoCobro(origen.acuerdo_cobro);
    await Cotizacion.updateOne({ _id: origen._id }, { $inc: { revision_historial: 1 } }, { session });
  } else if (cambio) throw errorConflicto("El acuerdo de cobro de una factura no puede modificarse.");
}

function crearConAuditoria(Modelo, datos) {
  return guardarConAuditoria(new Modelo(datos));
}

async function auditarConsulta(consulta, prepararActualizacion, sesionExterna) {
  const Modelo = consulta.model;
  // Las reservas SUNAT siguen siendo actualizaciones condicionales atómicas.
  // La comunicación externa ocurre después de confirmar esta transacción.
  const actualizacion = consulta.getUpdate();
  actualizacion.$inc = { ...actualizacion.$inc, __v: 1 };
  if (actualizacion.$setOnInsert) delete actualizacion.$setOnInsert.__v;
  consulta.setUpdate(actualizacion);
  const ejecutar = async (session) => {
    const anterior = await Modelo.findOne(consulta.getFilter()).session(session).lean();
    const consultaTransaccional = consulta.clone().session(session);
    if (prepararActualizacion) {
      if (!anterior) return null;
      consultaTransaccional.setUpdate(await prepararActualizacion(consultaTransaccional.getUpdate(), session));
    }
    const resultado = await consultaTransaccional;
    if (!resultado) return resultado;
    const posterior = await Modelo.findById(resultado._id).session(session).lean();
    await registrarCambio(Modelo, anterior, posterior, session);
    return resultado;
  };
  const resultado = sesionExterna ? await ejecutar(sesionExterna) : await Modelo.db.transaction(ejecutar);
  if (resultado?.$session) resultado.$session(null);
  return resultado;
}

module.exports = { MODULOS, contexto, contextoAuditoria, normalizar, cambiosEntre, errorConflicto, registrarCambio, guardarConAuditoria, crearConAuditoria, auditarConsulta };
