// Conservado para que consumidores antiguos reciban un error explícito.
async function eliminarCotizacionCorrelacionada() {
  throw Object.assign(new Error("La eliminación en cascada fue deshabilitada. Use archivoCotizacionService."), { status: 409 });
}
module.exports = { eliminarCotizacionCorrelacionada };
