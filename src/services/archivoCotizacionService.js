const { contexto, errorConflicto, registrarCambio } = require("./auditoriaService");

async function comprobarSinDerivados(cotizacionId, modelos, session) {
  const { Operacion, GuiaRemision, Preliquidacion, Factura } = modelos;
  const opciones = { session };
  const operaciones = await Operacion.distinct("_id", { cotizacion: cotizacionId }, opciones);
  const filtro = { $or: [{ cotizacion: cotizacionId }, { operacion: { $in: operaciones } }] };
  const preliquidaciones = await Preliquidacion.distinct("_id", filtro, opciones);
  const guia = await GuiaRemision.exists(filtro).session(session);
  const factura = await Factura.exists({ $or: [
    ...filtro.$or, { preliquidacion: { $in: preliquidaciones } },
  ] }).session(session);
  const documentoSunat = modelos.DocumentoSunat
    ? await modelos.DocumentoSunat.exists({ cotizacion: cotizacionId, retirado: { $ne: true } }).session(session)
    : null;
  if (operaciones.length || preliquidaciones.length || guia || factura || documentoSunat) {
    throw errorConflicto("No se puede eliminar: existen operaciones o documentos relacionados. Puede archivar el servicio conservando su expediente.");
  }
}

async function cambiarArchivoCotizacion({ cotizacionId, modelos, archivar, motivo }) {
  return cambiarDisponibilidad({ cotizacionId, modelos, motivo, accion: archivar ? "ARCHIVAR" : "RESTAURAR_ARCHIVO" });
}

async function cambiarPapeleraCotizacion({ cotizacionId, modelos, eliminar, motivo }) {
  return cambiarDisponibilidad({ cotizacionId, modelos, motivo, accion: eliminar ? "ELIMINAR" : "RESTAURAR_PAPELERA" });
}

async function cambiarDisponibilidad({ cotizacionId, modelos, motivo, accion }) {
  motivo = typeof motivo === "string" ? motivo.trim() : "";
  if (motivo.length < 5 || motivo.length > 500) {
    throw Object.assign(new Error("Indique un motivo de entre 5 y 500 caracteres."), { status: 400 });
  }
  const { Cotizacion } = modelos;
  return Cotizacion.db.transaction(async (session) => {
    const cotizacion = await Cotizacion.findById(cotizacionId).session(session);
    if (!cotizacion) throw Object.assign(new Error("La cotización no existe."), { status: 404 });
    const archivar = accion === "ARCHIVAR";
    const eliminar = accion === "ELIMINAR";
    if (accion === "RESTAURAR_PAPELERA" ? !cotizacion.eliminada : cotizacion.eliminada) {
      throw errorConflicto(accion === "RESTAURAR_PAPELERA" ? "La cotización no está en papelera." : "Restaure la cotización desde la papelera antes de realizar esta acción.");
    }
    if (accion === "RESTAURAR_ARCHIVO" && !cotizacion.archivada) throw errorConflicto("El servicio ya está activo.");
    if (archivar && cotizacion.archivada) throw errorConflicto("El servicio ya está archivado.");
    if (eliminar) {
      if (cotizacion.archivada) throw errorConflicto("Restaure el servicio archivado antes de enviarlo a papelera.");
      await comprobarSinDerivados(cotizacionId, modelos, session);
    }
    const anterior = cotizacion.toObject();
    cotizacion.archivada = archivar;
    cotizacion.eliminada = eliminar;
    cotizacion.archivo = archivar ? {
      fecha: new Date(), usuario: contexto.getStore()?.usuario?._id || null, motivo,
    } : undefined;
    cotizacion.papelera = eliminar ? {
      fecha: new Date(), usuario: contexto.getStore()?.usuario?._id || null, motivo,
    } : undefined;
    await cotizacion.save({ session });
    await registrarCambio(Cotizacion, anterior, cotizacion.toObject(), session, {
      accion: archivar ? "ARCHIVAR" : eliminar ? "ELIMINAR" : "RESTAURAR", motivo,
    });
    return cotizacion;
  });
}

module.exports = { comprobarSinDerivados, cambiarArchivoCotizacion, cambiarPapeleraCotizacion };
