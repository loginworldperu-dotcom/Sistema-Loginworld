const TIPO_COTIZACION_ACEPTADA = "COTIZACION_ACEPTADA";
const ROLES_OPERACIONES = Object.freeze([
  "DEVELOPER",
  "ADMIN",
  "JEFE_OPERACIONES",
  "OPERACIONES",
]);

function modelosPredeterminados() {
  return {
    Alerta: require("../models/alertaModel"),
    Operacion: require("../models/operacionModel"),
  };
}

async function ejecutarConsulta(consulta, session) {
  if (session && typeof consulta?.session === "function") {
    consulta = consulta.session(session);
  }
  return consulta;
}

function contenidoAlerta(cotizacion, usuarioId) {
  const referencia =
    cotizacion.numero_orden_servicio ||
    cotizacion.numero_cotizacion ||
    String(cotizacion._id);

  return {
    tipo: TIPO_COTIZACION_ACEPTADA,
    cotizacion: cotizacion._id,
    destinatarios_roles: [...ROLES_OPERACIONES],
    titulo: "Nueva cotización aceptada",
    mensaje: `${referencia} está lista para iniciar la fase de Operaciones.`,
    creada_por: usuarioId || null,
    fecha_evento: new Date(),
    activa: true,
    leida_por: [],
  };
}

async function sincronizarAlertaCotizacion({
  anterior,
  posterior,
  usuarioId,
  session,
  modelos,
}) {
  const { Alerta, Operacion } = modelos || modelosPredeterminados();
  const filtro = {
    tipo: TIPO_COTIZACION_ACEPTADA,
    cotizacion: posterior._id,
  };

  if (posterior.estado !== "ACEPTADA") {
    return ejecutarConsulta(
      Alerta.updateOne(filtro, { $set: { activa: false } }),
      session
    );
  }

  const operacionExistente = await ejecutarConsulta(
    Operacion.exists({ cotizacion: posterior._id }),
    session
  );

  if (operacionExistente) {
    return ejecutarConsulta(
      Alerta.updateOne(filtro, { $set: { activa: false } }),
      session
    );
  }

  const contenido = contenidoAlerta(posterior, usuarioId);

  // Guardar nuevamente una cotización ya aceptada no debe borrar las lecturas.
  // Una transición real hacia ACEPTADA sí vuelve a avisar a todo el equipo.
  if (anterior?.estado === "ACEPTADA") {
    return ejecutarConsulta(
      Alerta.updateOne(
        filtro,
        { $setOnInsert: contenido },
        { upsert: true }
      ),
      session
    );
  }

  return ejecutarConsulta(
    Alerta.updateOne(filtro, { $set: contenido }, { upsert: true }),
    session
  );
}

async function resolverAlertaPorOperacion({ cotizacionId, session, modelos }) {
  const { Alerta } = modelos || modelosPredeterminados();
  return ejecutarConsulta(
    Alerta.updateOne(
      {
        tipo: TIPO_COTIZACION_ACEPTADA,
        cotizacion: cotizacionId,
      },
      { $set: { activa: false } }
    ),
    session
  );
}

module.exports = {
  ROLES_OPERACIONES,
  TIPO_COTIZACION_ACEPTADA,
  contenidoAlerta,
  resolverAlertaPorOperacion,
  sincronizarAlertaCotizacion,
};
