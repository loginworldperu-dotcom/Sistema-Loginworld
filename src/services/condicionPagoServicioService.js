const { PERMISOS, tienePermiso } = require("./authService");

// =========================================================
// SERVICIOS · CAMBIO DE CONDICIÓN DE PAGO DESDE EL EXPEDIENTE
// La cotización nace en Contado; aquí se corrige antes de facturar.
// =========================================================

// Facturas que ya no cuentan como emitidas para este control.
const ESTADOS_FACTURA_SIN_EFECTO = Object.freeze(["SIMULADA", "RECHAZADA", "ANULADA", "CANCELADA"]);
const MAX_DIAS_CREDITO = 365;

function fallo(status, mensaje) {
  return Object.assign(new Error(mensaje), { status });
}

function rolDe(usuario) {
  return String(usuario?.rol || "").toUpperCase();
}

// Quien gestiona cotizaciones o facturación. El vendedor solo sus servicios.
function puedeCambiarCondicion(usuario, cotizacion) {
  const rol = rolDe(usuario);
  const permitido = tienePermiso(rol, PERMISOS.COTIZACIONES_GESTIONAR) || tienePermiso(rol, PERMISOS.FACTURACION_GESTIONAR);
  if (!permitido) return false;
  if (rol === "VENDEDOR") return String(cotizacion?.vendedor || "") === String(usuario?._id || "");
  return true;
}

function condicionActual(cotizacion = {}) {
  const dias = Number(cotizacion.dias_credito || 0);
  const condicion = cotizacion.condicion_pago || (dias > 0 ? "CREDITO" : "CONTADO");
  return { condicion_pago: condicion, dias_credito: condicion === "CREDITO" ? dias : 0 };
}

function validarCambioCondicion(entrada = {}) {
  const condicion = String(entrada.condicion_pago || "").trim().toUpperCase();
  if (!["CONTADO", "CREDITO"].includes(condicion)) throw fallo(400, "Seleccione Contado o Crédito.");
  let dias = 0;
  if (condicion === "CREDITO") {
    dias = Number(entrada.dias_credito);
    if (!Number.isInteger(dias) || dias < 1 || dias > MAX_DIAS_CREDITO) {
      throw fallo(400, `Ingrese los días de crédito: un número entero entre 1 y ${MAX_DIAS_CREDITO}.`);
    }
  }
  const motivo = typeof entrada.motivo === "string" ? entrada.motivo.trim() : "";
  if (motivo.length < 5 || motivo.length > 500) throw fallo(400, "Indique un motivo de entre 5 y 500 caracteres.");
  return { condicion_pago: condicion, dias_credito: dias, motivo };
}

// Motivo por el que no se puede cambiar, o "" si se puede.
function motivoBloqueo({ cotizacion, facturasEmitidas = 0 }) {
  if (cotizacion?.eliminada) return "La cotización está en papelera. Restáurela para cambiar la condición de pago.";
  if (cotizacion?.archivada) return "El servicio está archivado. Restáurelo para cambiar la condición de pago.";
  if (facturasEmitidas > 0) return "El servicio ya tiene una factura emitida. La condición de pago no puede cambiarse después de facturar.";
  return "";
}

module.exports = {
  ESTADOS_FACTURA_SIN_EFECTO,
  MAX_DIAS_CREDITO,
  condicionActual,
  motivoBloqueo,
  puedeCambiarCondicion,
  validarCambioCondicion,
};
