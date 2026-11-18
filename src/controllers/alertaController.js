const mongoose = require("mongoose");
const Alerta = require("../models/alertaModel");
const Cotizacion = require("../models/cotizacionModel");
const Operacion = require("../models/operacionModel");
const {
  contenidoAlerta,
  ROLES_OPERACIONES,
  TIPO_COTIZACION_ACEPTADA,
} = require("../services/alertaService");

function rolPuedeRecibirAlertas(rol) {
  return ROLES_OPERACIONES.includes(String(rol || "").toUpperCase());
}

function alertaParaRespuesta(alerta, usuarioId) {
  const lecturas = Array.isArray(alerta.leida_por) ? alerta.leida_por : [];
  return {
    _id: alerta._id,
    tipo: alerta.tipo,
    titulo: alerta.titulo,
    mensaje: alerta.mensaje,
    fecha_evento: alerta.fecha_evento,
    leida: lecturas.some(
      (lectura) => String(lectura.usuario) === String(usuarioId)
    ),
    cotizacion: alerta.cotizacion,
  };
}

// Recupera alertas faltantes de cotizaciones que ya estaban aceptadas antes
// de desplegar esta función o que fueron guardadas mientras el servidor aún
// ejecutaba una versión anterior. No reinicia lecturas de alertas existentes.
async function reconciliarAlertasAceptadas() {
  const cotizaciones = await Cotizacion.find({
    estado: "ACEPTADA",
    archivada: { $ne: true },
    eliminada: { $ne: true },
  })
    .select("numero_cotizacion numero_orden_servicio estado")
    .lean();

  if (!cotizaciones.length) return;

  const ocupadas = new Set(
    (
      await Operacion.distinct("cotizacion", {
        cotizacion: { $in: cotizaciones.map((item) => item._id) },
      })
    ).map(String)
  );
  const pendientes = cotizaciones.filter(
    (item) => !ocupadas.has(String(item._id))
  );

  if (!pendientes.length) return;

  await Alerta.bulkWrite(
    pendientes.map((cotizacion) => {
      const contenido = contenidoAlerta(cotizacion, null);
      delete contenido.activa;
      delete contenido.destinatarios_roles;
      return {
        updateOne: {
          filter: {
            tipo: TIPO_COTIZACION_ACEPTADA,
            cotizacion: cotizacion._id,
          },
          update: {
            $set: {
              activa: true,
              destinatarios_roles: [...ROLES_OPERACIONES],
            },
            $setOnInsert: contenido,
          },
          upsert: true,
        },
      };
    })
  );
}

exports.listar = async (req, res) => {
  try {
    if (!rolPuedeRecibirAlertas(req.usuario?.rol)) {
      return res.status(200).json({ alertas: [], no_leidas: 0 });
    }

    await reconciliarAlertasAceptadas();

    const alertas = await Alerta.find({
      destinatarios_roles: req.usuario.rol,
      activa: true,
    })
      .populate({
        path: "cotizacion",
        select:
          "numero_cotizacion numero_orden_servicio estado cliente servicio fechas ruta archivada eliminada",
        populate: {
          path: "cliente",
          select: "documento razon_social",
        },
      })
      .sort({ fecha_evento: -1 })
      .limit(50)
      .lean();

    const vigentes = alertas.filter(
      (alerta) =>
        alerta.cotizacion?.estado === "ACEPTADA" &&
        alerta.cotizacion.archivada !== true &&
        alerta.cotizacion.eliminada !== true
    );
    const cotizacionesConOperacion = new Set(
      (
        await Operacion.distinct("cotizacion", {
          cotizacion: {
            $in: vigentes.map((alerta) => alerta.cotizacion._id),
          },
        })
      ).map(String)
    );
    const respuesta = vigentes
      .filter(
        (alerta) =>
          !cotizacionesConOperacion.has(String(alerta.cotizacion._id))
      )
      .map((alerta) => alertaParaRespuesta(alerta, req.usuario._id));

    return res.status(200).json({
      alertas: respuesta,
      no_leidas: respuesta.filter((alerta) => !alerta.leida).length,
    });
  } catch (error) {
    console.error("Error al listar alertas de Operaciones:", error);
    return res.status(500).json({
      mensaje: "No fue posible cargar las alertas de Operaciones.",
    });
  }
};

exports.marcarLeida = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ mensaje: "La alerta no es válida." });
    }
    if (!rolPuedeRecibirAlertas(req.usuario?.rol)) {
      return res.status(403).json({
        mensaje: "No tiene permisos para consultar esta alerta.",
      });
    }

    let alerta = await Alerta.findOneAndUpdate(
      {
        _id: req.params.id,
        destinatarios_roles: req.usuario.rol,
        activa: true,
        "leida_por.usuario": { $ne: req.usuario._id },
      },
      {
        $push: {
          leida_por: { usuario: req.usuario._id, fecha: new Date() },
        },
      },
      { new: true }
    ).lean();

    if (!alerta) {
      alerta = await Alerta.findOne({
        _id: req.params.id,
        destinatarios_roles: req.usuario.rol,
        activa: true,
      }).lean();
    }

    if (!alerta) {
      return res.status(404).json({ mensaje: "La alerta ya no está disponible." });
    }

    return res.status(200).json({ mensaje: "Alerta marcada como leída." });
  } catch (error) {
    console.error("Error al marcar la alerta como leída:", error);
    return res.status(500).json({ mensaje: "No fue posible actualizar la alerta." });
  }
};
